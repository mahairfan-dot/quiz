import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { requireUser } from '../auth.js';
import { pool } from '../db.js';
import { mapQuestion, mapQuiz } from '../serializers.js';

const questionSchema = z.object({
  type: z.enum(['multiple-choice', 'true-false', 'puzzle']),
  questionText: z.string().trim().min(1),
  options: z.array(z.string().trim().min(1)).min(2),
  correctAnswerIndex: z.number().int(),
  duration: z.number().int().positive(),
  points: z.enum(['normal', 'double']).default('normal'),
  order: z.number().int().nonnegative()
}).superRefine((question, ctx) => {
  if (question.type === 'puzzle') return;
  if (question.correctAnswerIndex < 0 || question.correctAnswerIndex >= question.options.length) {
    ctx.addIssue({
      code: 'custom',
      path: ['correctAnswerIndex'],
      message: 'Kunci jawaban harus menunjuk ke pilihan jawaban yang terisi.'
    });
  }
});

const quizSchema = z.object({
  title: z.string().min(1),
  description: z.string().optional().default(''),
  mode: z.enum(['classic', 'pyramid']).default('classic'),
  questions: z.array(questionSchema).min(1)
});

export async function registerQuizRoutes(app: FastifyInstance) {
  app.get('/api/stats', async () => {
    const users = await pool.query('SELECT COUNT(*)::int AS count FROM users');
    const quizzes = await pool.query('SELECT COUNT(*)::int AS count FROM quizzes');
    return {
      totalUsers: users.rows[0]?.count || 0,
      activeQuizzes: quizzes.rows[0]?.count || 0
    };
  });

  app.get('/api/quizzes', async (request, reply) => {
    let user;
    try {
      user = await requireUser(request);
    } catch {
      return reply.code(401).send({ error: 'UNAUTHORIZED' });
    }

    const result = await pool.query(
      `
        SELECT q.*, COUNT(questions.id)::int AS question_count
        FROM quizzes q
        LEFT JOIN questions ON questions.quiz_id = q.id
        WHERE q.created_by = $1
        GROUP BY q.id
        ORDER BY q.created_at DESC
      `,
      [user.id]
    );

    return { quizzes: result.rows.map((row) => mapQuiz(row, row.question_count)) };
  });

  app.get('/api/quizzes/:quizId', async (request, reply) => {
    let user;
    try {
      user = await requireUser(request);
    } catch {
      return reply.code(401).send({ error: 'UNAUTHORIZED' });
    }

    const params = z.object({ quizId: z.string().uuid() }).parse(request.params);
    const quiz = await pool.query('SELECT * FROM quizzes WHERE id = $1 AND created_by = $2 LIMIT 1', [params.quizId, user.id]);
    if (!quiz.rows[0]) return reply.code(404).send({ error: 'QUIZ_NOT_FOUND' });

    const questions = await pool.query(
      'SELECT * FROM questions WHERE quiz_id = $1 ORDER BY order_index ASC',
      [params.quizId]
    );

    return {
      quiz: mapQuiz(quiz.rows[0], questions.rowCount || 0),
      questions: questions.rows.map((row) => mapQuestion(row, true))
    };
  });

  app.post('/api/quizzes', async (request, reply) => {
    let user;
    try {
      user = await requireUser(request);
    } catch {
      return reply.code(401).send({ error: 'UNAUTHORIZED' });
    }

    const body = quizSchema.parse(request.body);
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const quiz = await client.query(
        `
          INSERT INTO quizzes (title, description, mode, created_by)
          VALUES ($1, $2, $3, $4)
          RETURNING *
        `,
        [body.title, body.description, body.mode, user.id]
      );

      for (const question of body.questions) {
        await client.query(
          `
            INSERT INTO questions (quiz_id, type, question, options, correct_answer_index, duration, points, order_index)
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
          `,
          [
            quiz.rows[0].id,
            question.type,
            question.questionText,
            JSON.stringify(question.options),
            question.correctAnswerIndex,
            question.duration,
            question.points,
            question.order
          ]
        );
      }

      await client.query('COMMIT');
      return { quiz: mapQuiz(quiz.rows[0], body.questions.length) };
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  });

  app.put('/api/quizzes/:quizId', async (request, reply) => {
    let user;
    try {
      user = await requireUser(request);
    } catch {
      return reply.code(401).send({ error: 'UNAUTHORIZED' });
    }

    const params = z.object({ quizId: z.string().uuid() }).parse(request.params);
    const body = quizSchema.parse(request.body);
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const quiz = await client.query(
        `
          UPDATE quizzes
          SET title = $1, description = $2, mode = $3, updated_at = NOW()
          WHERE id = $4 AND created_by = $5
          RETURNING *
        `,
        [body.title, body.description, body.mode, params.quizId, user.id]
      );

      if (!quiz.rows[0]) {
        await client.query('ROLLBACK');
        return reply.code(404).send({ error: 'QUIZ_NOT_FOUND' });
      }

      await client.query('DELETE FROM questions WHERE quiz_id = $1', [params.quizId]);

      for (const question of body.questions) {
        await client.query(
          `
            INSERT INTO questions (quiz_id, type, question, options, correct_answer_index, duration, points, order_index)
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
          `,
          [
            params.quizId,
            question.type,
            question.questionText,
            JSON.stringify(question.options),
            question.correctAnswerIndex,
            question.duration,
            question.points,
            question.order
          ]
        );
      }

      await client.query('COMMIT');
      return { quiz: mapQuiz(quiz.rows[0], body.questions.length) };
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  });

  app.delete('/api/quizzes/:quizId', async (request, reply) => {
    let user;
    try {
      user = await requireUser(request);
    } catch {
      return reply.code(401).send({ error: 'UNAUTHORIZED' });
    }

    const params = z.object({ quizId: z.string().uuid() }).parse(request.params);
    await pool.query('DELETE FROM quizzes WHERE id = $1 AND created_by = $2', [params.quizId, user.id]);
    return { ok: true };
  });

  app.post('/api/quizzes/:quizId/duplicate', async (request, reply) => {
    let user;
    try {
      user = await requireUser(request);
    } catch {
      return reply.code(401).send({ error: 'UNAUTHORIZED' });
    }

    const params = z.object({ quizId: z.string().uuid() }).parse(request.params);
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const original = await client.query('SELECT * FROM quizzes WHERE id = $1 AND created_by = $2', [params.quizId, user.id]);
      if (!original.rows[0]) {
        await client.query('ROLLBACK');
        return reply.code(404).send({ error: 'QUIZ_NOT_FOUND' });
      }

      const created = await client.query(
        `
          INSERT INTO quizzes (title, description, cover_url, mode, created_by)
          VALUES ($1, $2, $3, $4, $5)
          RETURNING *
        `,
        [
          `${original.rows[0].title} (Copy)`,
          original.rows[0].description,
          original.rows[0].cover_url,
          original.rows[0].mode,
          user.id
        ]
      );

      const questions = await client.query('SELECT * FROM questions WHERE quiz_id = $1 ORDER BY order_index ASC', [params.quizId]);
      for (const q of questions.rows) {
        await client.query(
          `
            INSERT INTO questions (quiz_id, type, question, options, correct_answer_index, duration, points, order_index)
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
          `,
          [created.rows[0].id, q.type, q.question, JSON.stringify(q.options), q.correct_answer_index, q.duration, q.points, q.order_index]
        );
      }
      await client.query('COMMIT');
      return { quiz: mapQuiz(created.rows[0], questions.rowCount || 0) };
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  });
}
