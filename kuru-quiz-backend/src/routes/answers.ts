import crypto from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { tokenHash, verifyPlayerToken } from '../auth.js';
import { assertDatabaseConfigured, pool } from '../db.js';
import { publishRoomEvent } from '../centrifugo.js';
import { calculatePoints, gradePuzzleLabels, gradePuzzleOrder } from '../services/scoring.js';

const answerSchema = z.object({
  playerToken: z.string().min(1),
  selectedOption: z.number().int().nullable().optional(),
  puzzleOrder: z.array(z.number().int().nonnegative()).optional(),
  puzzleOrderLabels: z.array(z.string()).optional()
});

function mapStatus(status: string) {
  return status.toLowerCase();
}

export async function registerAnswerRoutes(app: FastifyInstance) {
  app.post('/api/rooms/:roomId/answers', async (request, reply) => {
    await assertDatabaseConfigured();

    const params = z.object({ roomId: z.string().min(1) }).parse(request.params);
    const body = answerSchema.parse(request.body);
    let playerToken;
    try {
      playerToken = verifyPlayerToken(body.playerToken);
    } catch {
      return reply.code(401).send({ error: 'INVALID_PLAYER_TOKEN' });
    }
    if (playerToken.roomId !== params.roomId) {
      return reply.code(401).send({ error: 'INVALID_PLAYER_TOKEN' });
    }
    const now = new Date();

    const client = await pool.connect();

    try {
      await client.query('BEGIN');

      const roomResult = await client.query(
        `
          SELECT id, quiz_id, status, current_question_index, current_question_start_time, mode
          FROM rooms
          WHERE id = $1
          FOR UPDATE
        `,
        [params.roomId]
      );

      const room = roomResult.rows[0];
      if (!room) {
        await client.query('ROLLBACK');
        return reply.code(404).send({ error: 'ROOM_NOT_FOUND' });
      }

      if (mapStatus(room.status) !== 'playing') {
        await client.query('ROLLBACK');
        return reply.code(409).send({ error: 'ROOM_NOT_PLAYING' });
      }

      const playerResult = await client.query(
        `
          SELECT id, room_id, score, current_floor
          FROM participants
          WHERE id = $1 AND room_id = $2 AND session_token_hash = $3
          FOR UPDATE
        `,
        [playerToken.playerId, params.roomId, tokenHash(body.playerToken)]
      );

      const player = playerResult.rows[0];
      if (!player) {
        await client.query('ROLLBACK');
        return reply.code(401).send({ error: 'PLAYER_NOT_IN_ROOM' });
      }

      const questionResult = await client.query(
        `
          SELECT id, type, options, correct_answer_index, duration, points, order_index
          FROM questions
          WHERE quiz_id = $1 AND order_index = $2
          LIMIT 1
        `,
        [room.quiz_id, room.current_question_index]
      );

      const question = questionResult.rows[0];
      if (!question) {
        await client.query('ROLLBACK');
        return reply.code(404).send({ error: 'QUESTION_NOT_FOUND' });
      }

      const startedAt = room.current_question_start_time
        ? new Date(room.current_question_start_time)
        : null;

      if (!startedAt || Number.isNaN(startedAt.getTime())) {
        await client.query('ROLLBACK');
        return reply.code(409).send({ error: 'QUESTION_NOT_STARTED' });
      }

      const responseTimeMs = Math.max(0, now.getTime() - startedAt.getTime());
      const durationMs = Number(question.duration) * 1000;

      if (responseTimeMs > durationMs) {
        await client.query('ROLLBACK');
        return reply.code(409).send({ error: 'ANSWER_TOO_LATE' });
      }

      const duplicateResult = await client.query(
        `
          SELECT id, is_correct, points_awarded, puzzle_score
          FROM answers
          WHERE room_id = $1 AND uid = $2 AND question_index = $3
          LIMIT 1
        `,
        [params.roomId, playerToken.playerId, room.current_question_index]
      );

      if (duplicateResult.rows[0]) {
        await client.query('ROLLBACK');
        const existing = duplicateResult.rows[0];
        return reply.code(409).send({
          error: 'DUPLICATE_ANSWER',
          feedback: {
            correct: Boolean(existing.is_correct),
            scoreAdded: Number(existing.points_awarded || 0),
            puzzleScore: existing.puzzle_score ?? undefined
          }
        });
      }

      const options = Array.isArray(question.options) ? question.options : [];
      let selectedOption = body.selectedOption ?? null;
      let isCorrect = false;
      let puzzleScore: number | null = null;

      if (question.type === 'puzzle') {
        const graded = body.puzzleOrderLabels
          ? gradePuzzleLabels(body.puzzleOrderLabels, options)
          : gradePuzzleOrder(body.puzzleOrder || [], options.length);
        isCorrect = graded.isCorrect;
        puzzleScore = graded.score;
        selectedOption = -1;
      } else {
        if (typeof selectedOption !== 'number') {
          await client.query('ROLLBACK');
          return reply.code(400).send({ error: 'SELECTED_OPTION_REQUIRED' });
        }
        isCorrect = selectedOption === Number(question.correct_answer_index);
      }

      const pointsAwarded = calculatePoints({
        mode: room.mode,
        questionType: question.type,
        durationSeconds: Number(question.duration),
        responseTimeMs,
        isCorrect,
        puzzleScore: puzzleScore ?? undefined
      });

      await client.query(
        `
          INSERT INTO answers (
            room_id,
            uid,
            question_index,
            selected_option,
            is_correct,
            puzzle_score,
            answer_time,
            server_answered_at,
            response_time_ms,
            points_awarded
          )
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
        `,
        [
          params.roomId,
          playerToken.playerId,
          room.current_question_index,
          selectedOption,
          isCorrect,
          puzzleScore,
          now.getTime(),
          now.toISOString(),
          responseTimeMs,
          pointsAwarded
        ]
      );

      await client.query(
        `
          UPDATE participants
          SET
            score = score + $1,
            last_answer_time = $2,
            last_answer_status = $3,
            current_floor = CASE
              WHEN $6 = 'pyramid' THEN LEAST(20, GREATEST(-10, current_floor + CASE WHEN $7 THEN 1 ELSE -1 END))
              ELSE current_floor
            END
          WHERE id = $4 AND room_id = $5
        `,
        [
          pointsAwarded,
          now.getTime(),
          isCorrect ? 'correct' : 'wrong',
          playerToken.playerId,
          params.roomId,
          room.mode,
          isCorrect
        ]
      );

      const countResult = await client.query(
        `
          SELECT COUNT(*)::int AS count
          FROM answers
          WHERE room_id = $1 AND question_index = $2
        `,
        [params.roomId, room.current_question_index]
      );

      await client.query('COMMIT');

      const event = {
        type: 'answer_count_updated',
        eventId: crypto.randomUUID(),
        roomId: params.roomId,
        serverTime: now.toISOString(),
        payload: {
          questionIndex: room.current_question_index,
          answerCount: countResult.rows[0]?.count ?? 0,
          playerId: playerToken.playerId
        }
      };

      publishRoomEvent(params.roomId, event).catch((error) => {
        request.log.warn({ error }, 'failed to publish answer_count_updated');
      });

      return {
        feedback: {
          correct: isCorrect,
          scoreAdded: pointsAwarded,
          puzzleScore: puzzleScore ?? undefined
        },
        serverTime: now.toISOString()
      };
    } catch (error: any) {
      await client.query('ROLLBACK');

      if (error?.code === '23505') {
        return reply.code(409).send({ error: 'DUPLICATE_ANSWER' });
      }

      request.log.error({ error }, 'answer submission failed');
      return reply.code(500).send({ error: 'ANSWER_SUBMISSION_FAILED' });
    } finally {
      client.release();
    }
  });
}
