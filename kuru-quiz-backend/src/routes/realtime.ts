import jwt from 'jsonwebtoken';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { getBearerToken, requireUser, tokenHash, verifyPlayerToken } from '../auth.js';
import { config } from '../config.js';
import { pool } from '../db.js';

export async function registerRealtimeRoutes(app: FastifyInstance) {
  app.post('/api/realtime/token', async (request, reply) => {
    const body = z.object({
      user: z.string().min(1),
      roomId: z.string().min(1),
      playerToken: z.string().optional()
    }).parse(request.body);

    if (!config.centrifugoClientSecret) {
      return reply.code(503).send({ error: 'CENTRIFUGO_CLIENT_SECRET_REQUIRED' });
    }

    let subject = body.user;

    if (body.playerToken) {
      try {
        const player = verifyPlayerToken(body.playerToken);
        if (player.roomId !== body.roomId) return reply.code(401).send({ error: 'INVALID_PLAYER_TOKEN' });
        const stored = await pool.query('SELECT session_token_hash FROM participants WHERE id = $1 AND room_id = $2', [player.playerId, body.roomId]);
        if (!stored.rows[0] || stored.rows[0].session_token_hash !== tokenHash(body.playerToken)) {
          return reply.code(401).send({ error: 'INVALID_PLAYER_TOKEN' });
        }
        subject = player.playerId;
      } catch {
        return reply.code(401).send({ error: 'INVALID_PLAYER_TOKEN' });
      }
    } else if (getBearerToken(request)) {
      let user;
      try {
        user = await requireUser(request);
      } catch {
        return reply.code(401).send({ error: 'UNAUTHORIZED' });
      }
      const room = await pool.query('SELECT host_id FROM rooms WHERE id = $1 LIMIT 1', [body.roomId]);
      if (!room.rows[0]) return reply.code(404).send({ error: 'ROOM_NOT_FOUND' });
      if (room.rows[0].host_id !== user.id) return reply.code(403).send({ error: 'ROOM_FORBIDDEN' });
      subject = user.id;
    } else {
      return reply.code(401).send({ error: 'UNAUTHORIZED' });
    }

    return {
      token: jwt.sign(
        {
          sub: subject,
          channels: [`kuruquiz.room.${body.roomId}`]
        },
        config.centrifugoClientSecret,
        { expiresIn: '1h' }
      ),
      channels: [`kuruquiz.room.${body.roomId}`]
    };
  });
}
