import crypto from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { requireUser, signPlayerToken, tokenHash, verifyPlayerToken } from '../auth.js';
import { pool } from '../db.js';
import { publishRoomEvent } from '../centrifugo.js';
import { mapAnswer, mapParticipant, mapQuestion, mapRoom } from '../serializers.js';

async function requireRoomOwner(request: any, reply: any, roomId: string) {
  let user;
  try {
    user = await requireUser(request);
  } catch {
    reply.code(401).send({ error: 'UNAUTHORIZED' });
    return null;
  }

  if (!['admin', 'instructor'].includes(user.role)) {
    reply.code(403).send({ error: 'FORBIDDEN_ROLE' });
    return null;
  }

  const room = await pool.query('SELECT host_id FROM rooms WHERE id = $1 LIMIT 1', [roomId]);
  if (!room.rows[0]) {
    reply.code(404).send({ error: 'ROOM_NOT_FOUND' });
    return null;
  }
  if (room.rows[0].host_id !== user.id) {
    reply.code(403).send({ error: 'ROOM_FORBIDDEN' });
    return null;
  }

  return user;
}

async function publishState(roomId: string, type: string, payload: Record<string, unknown>) {
  await publishRoomEvent(roomId, {
    type,
    eventId: crypto.randomUUID(),
    roomId,
    serverTime: new Date().toISOString(),
    payload
  });
}

async function buildRoomState(roomId: string, viewer: 'host' | 'player', playerId?: string) {
  const roomResult = await pool.query('SELECT * FROM rooms WHERE id = $1 LIMIT 1', [roomId]);
  const room = roomResult.rows[0];
  if (!room) return null;

  const questionsResult = await pool.query(
    'SELECT * FROM questions WHERE quiz_id = $1 ORDER BY order_index ASC',
    [room.quiz_id]
  );
  const participantsResult = await pool.query(
    'SELECT * FROM participants WHERE room_id = $1 ORDER BY created_at DESC',
    [roomId]
  );
  const answersResult = await pool.query(
    'SELECT * FROM answers WHERE room_id = $1 AND question_index = $2',
    [roomId, room.current_question_index || 0]
  );

  const includeCorrect = viewer === 'host' || String(room.status).toLowerCase() !== 'playing';
  const participant = playerId
    ? participantsResult.rows.find((row) => row.id === playerId)
    : null;
  const currentAnswer = playerId
    ? answersResult.rows.find((row) => row.uid === playerId)
    : null;

  const roomStatus = String(room.status || 'waiting').toLowerCase();

  return {
    room: mapRoom(room),
    questions: questionsResult.rows.map((row) => mapQuestion(row, includeCorrect)),
    participants: viewer === 'host' || roomStatus === 'finished'
      ? participantsResult.rows.map(mapParticipant)
      : participant
        ? [mapParticipant(participant)]
        : [],
    answers: viewer === 'host' ? answersResult.rows.map(mapAnswer) : [],
    answerCount: answersResult.rowCount || 0,
    participant: participant ? mapParticipant(participant) : null,
    answered: Boolean(currentAnswer),
    serverTime: new Date().toISOString()
  };
}

export async function registerRoomRoutes(app: FastifyInstance) {
  app.post('/api/rooms', async (request, reply) => {
    let user;
    try {
      user = await requireUser(request);
    } catch {
      return reply.code(401).send({ error: 'UNAUTHORIZED' });
    }
    if (!['admin', 'instructor'].includes(user.role)) {
      return reply.code(403).send({ error: 'FORBIDDEN_ROLE' });
    }

    const body = z.object({ quizId: z.string().uuid() }).parse(request.body);
    const quiz = await pool.query('SELECT id, mode FROM quizzes WHERE id = $1 AND created_by = $2 LIMIT 1', [body.quizId, user.id]);
    if (!quiz.rows[0]) return reply.code(404).send({ error: 'QUIZ_NOT_FOUND' });

    for (let i = 0; i < 10; i++) {
      const pin = Math.floor(100000 + Math.random() * 900000).toString();
      try {
        const room = await pool.query(
          `
            INSERT INTO rooms (id, quiz_id, host_id, mode, status, current_question_index)
            VALUES ($1, $2, $3, $4, 'waiting', 0)
            RETURNING *
          `,
          [pin, body.quizId, user.id, quiz.rows[0].mode || 'classic']
        );
        return { room: mapRoom(room.rows[0]) };
      } catch (error: any) {
        if (error?.code !== '23505') throw error;
      }
    }

    return reply.code(500).send({ error: 'ROOM_PIN_GENERATION_FAILED' });
  });

  app.post('/api/rooms/:roomId/join', async (request, reply) => {
    const params = z.object({ roomId: z.string().min(1) }).parse(request.params);
    const body = z.object({ name: z.string().min(1).max(32) }).parse(request.body);

    const room = await pool.query('SELECT * FROM rooms WHERE id = $1 LIMIT 1', [params.roomId]);
    if (!room.rows[0]) return reply.code(404).send({ error: 'ROOM_NOT_FOUND' });
    if (String(room.rows[0].status).toLowerCase() !== 'waiting') return reply.code(409).send({ error: 'ROOM_NOT_WAITING' });

    const playerId = crypto.randomUUID();
    const token = signPlayerToken({ playerId, roomId: params.roomId });
    const inserted = await pool.query(
      `
        INSERT INTO participants (id, room_id, name, score, current_floor, session_token_hash)
        VALUES ($1, $2, $3, 0, 0, $4)
        RETURNING *
      `,
      [playerId, params.roomId, body.name.trim().toUpperCase(), tokenHash(token)]
    );

    publishState(params.roomId, 'player_joined', { player: mapParticipant(inserted.rows[0]) }).catch(() => {});

    return {
      player: mapParticipant(inserted.rows[0]),
      playerToken: token,
      state: await buildRoomState(params.roomId, 'player', playerId)
    };
  });

  app.get('/api/rooms/:roomId/state', async (request, reply) => {
    const params = z.object({ roomId: z.string().min(1) }).parse(request.params);
    const query = z.object({
      role: z.enum(['host', 'player']).default('player'),
      playerToken: z.string().optional()
    }).parse(request.query);

    let playerId: string | undefined;
    if (query.role === 'host') {
      const user = await requireRoomOwner(request, reply, params.roomId);
      if (!user) return reply;
    } else if (query.playerToken) {
      try {
        const player = verifyPlayerToken(query.playerToken);
        if (player.roomId !== params.roomId) return reply.code(401).send({ error: 'INVALID_PLAYER_TOKEN' });
        const stored = await pool.query('SELECT session_token_hash FROM participants WHERE id = $1 AND room_id = $2', [player.playerId, params.roomId]);
        if (!stored.rows[0] || stored.rows[0].session_token_hash !== tokenHash(query.playerToken)) {
          return reply.code(401).send({ error: 'INVALID_PLAYER_TOKEN' });
        }
        playerId = player.playerId;
      } catch {
        return reply.code(401).send({ error: 'INVALID_PLAYER_TOKEN' });
      }
    } else {
      return reply.code(401).send({ error: 'PLAYER_TOKEN_REQUIRED' });
    }

    const state = await buildRoomState(params.roomId, query.role, playerId);
    if (!state) return reply.code(404).send({ error: 'ROOM_NOT_FOUND' });
    return state;
  });

  app.post('/api/rooms/:roomId/start', async (request, reply) => {
    const params = z.object({ roomId: z.string().min(1) }).parse(request.params);
    const user = await requireRoomOwner(request, reply, params.roomId);
    if (!user) return reply;
    const room = await pool.query(
      `
        UPDATE rooms
        SET status = 'playing', current_question_index = 0, current_question_start_time = NOW()
        WHERE id = $1
        RETURNING *
      `,
      [params.roomId]
    );
    if (!room.rows[0]) return reply.code(404).send({ error: 'ROOM_NOT_FOUND' });
    const state = await buildRoomState(params.roomId, 'host');
    publishState(params.roomId, 'game_started', { room: mapRoom(room.rows[0]) }).catch(() => {});
    return state;
  });

  app.post('/api/rooms/:roomId/next', async (request, reply) => {
    const params = z.object({ roomId: z.string().min(1) }).parse(request.params);
    const user = await requireRoomOwner(request, reply, params.roomId);
    if (!user) return reply;
    const current = await pool.query('SELECT * FROM rooms WHERE id = $1 LIMIT 1', [params.roomId]);
    if (!current.rows[0]) return reply.code(404).send({ error: 'ROOM_NOT_FOUND' });

    const count = await pool.query('SELECT COUNT(*)::int AS count FROM questions WHERE quiz_id = $1', [current.rows[0].quiz_id]);
    const nextIdx = (current.rows[0].current_question_index || 0) + 1;
    const finished = nextIdx >= (count.rows[0]?.count || 0);

    const room = await pool.query(
      `
        UPDATE rooms
        SET
          status = $2,
          current_question_index = CASE WHEN $3 THEN current_question_index ELSE $4 END,
          current_question_start_time = CASE WHEN $3 THEN current_question_start_time ELSE NOW() END
        WHERE id = $1
        RETURNING *
      `,
      [params.roomId, finished ? 'finished' : 'playing', finished, nextIdx]
    );

    await pool.query("UPDATE participants SET last_answer_status = 'pending' WHERE room_id = $1", [params.roomId]);
    const state = await buildRoomState(params.roomId, 'host');
    publishState(params.roomId, finished ? 'game_finished' : 'question_started', { room: mapRoom(room.rows[0]) }).catch(() => {});
    return state;
  });

  app.post('/api/rooms/:roomId/end', async (request, reply) => {
    const params = z.object({ roomId: z.string().min(1) }).parse(request.params);
    const user = await requireRoomOwner(request, reply, params.roomId);
    if (!user) return reply;
    const room = await pool.query("UPDATE rooms SET status = 'finished' WHERE id = $1 RETURNING *", [params.roomId]);
    if (!room.rows[0]) return reply.code(404).send({ error: 'ROOM_NOT_FOUND' });
    publishState(params.roomId, 'game_finished', { room: mapRoom(room.rows[0]) }).catch(() => {});
    return await buildRoomState(params.roomId, 'host');
  });
}
