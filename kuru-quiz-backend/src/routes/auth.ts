import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { pool } from '../db.js';
import { hashPassword, requireUser, signUserToken, verifyPassword } from '../auth.js';

function normalizeLogin(username: string, password: string) {
  return {
    email: username.includes('@') ? username : `${username}@kuruquiz.com`,
    password
  };
}

export async function registerAuthRoutes(app: FastifyInstance) {
  app.get('/api/auth/me', async (request, reply) => {
    try {
      const user = await requireUser(request);
      return { user: { id: user.id, email: user.email, role: user.role } };
    } catch {
      return reply.code(401).send({ error: 'UNAUTHORIZED' });
    }
  });

  app.post('/api/auth/login', async (request, reply) => {
    const body = z.object({
      username: z.string().min(1),
      password: z.string().min(1)
    }).parse(request.body);

    const { email, password } = normalizeLogin(body.username, body.password);
    const existing = await pool.query(
      'SELECT id, email, role, password_hash FROM users WHERE email = $1 LIMIT 1',
      [email]
    );

    let user = existing.rows[0];

    if (!user || !user.password_hash || !verifyPassword(password, user.password_hash)) {
      return reply.code(401).send({ error: 'INVALID_CREDENTIALS' });
    }

    const authUser = {
      id: user.id,
      email: user.email,
      role: (user.role || 'instructor') as 'admin' | 'instructor'
    };

    return {
      token: signUserToken(authUser),
      user: authUser
    };
  });

  app.post('/api/auth/signup', async (request, reply) => {
    const body = z.object({
      name: z.string().trim().min(2).max(80).optional(),
      username: z.string().trim().min(3).max(120),
      password: z.string().min(8).max(128)
    }).parse(request.body);

    const { email, password } = normalizeLogin(body.username, body.password);
    const name = body.name?.trim() || email.split('@')[0];

    try {
      const inserted = await pool.query(
        `
          INSERT INTO users (email, name, role, password_hash)
          VALUES ($1, $2, 'instructor', $3)
          RETURNING id, email, role
        `,
        [email.toLowerCase(), name, hashPassword(password)]
      );

      const user = inserted.rows[0];
      const authUser = {
        id: user.id,
        email: user.email,
        role: (user.role || 'instructor') as 'admin' | 'instructor'
      };

      return reply.code(201).send({
        token: signUserToken(authUser),
        user: authUser
      });
    } catch (error: any) {
      if (error?.code === '23505') {
        return reply.code(409).send({ error: 'EMAIL_ALREADY_REGISTERED' });
      }
      throw error;
    }
  });
}
