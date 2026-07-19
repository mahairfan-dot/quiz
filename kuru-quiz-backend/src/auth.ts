import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { createHash } from 'node:crypto';
import type { FastifyRequest } from 'fastify';
import { config } from './config.js';
import { pool } from './db.js';

export type AuthUser = {
  id: string;
  email: string;
  role: 'admin' | 'instructor';
};

const BCRYPT_ROUNDS = 12;

export function hashPassword(password: string) {
  return bcrypt.hashSync(password, BCRYPT_ROUNDS);
}

export function verifyPassword(password: string, storedHash: string) {
  if (!storedHash.startsWith('$2')) return false;
  return bcrypt.compareSync(password, storedHash);
}

export function signUserToken(user: AuthUser) {
  return jwt.sign({ id: user.id }, config.appJwtSecret, {
    subject: user.id,
    expiresIn: '7d'
  });
}

export function signPlayerToken(payload: { playerId: string; roomId: string }) {
  return jwt.sign(payload, config.appJwtSecret, {
    subject: payload.playerId,
    expiresIn: '12h'
  });
}

export function verifyPlayerToken(token: string) {
  return jwt.verify(token, config.appJwtSecret) as { playerId: string; roomId: string; sub: string };
}

export function getBearerToken(request: FastifyRequest) {
  const header = request.headers.authorization;
  if (!header?.startsWith('Bearer ')) return null;
  return header.slice('Bearer '.length);
}

export async function requireUser(request: FastifyRequest) {
  const token = getBearerToken(request);
  if (!token) throw new Error('UNAUTHORIZED');

  const payload = jwt.verify(token, config.appJwtSecret) as { id?: string; sub?: string };
  const userId = payload.sub || payload.id;
  if (!userId) throw new Error('UNAUTHORIZED');

  const user = await pool.query(
    'SELECT id, email, role FROM users WHERE id = $1 LIMIT 1',
    [userId]
  );

  if (!user.rows[0]) throw new Error('UNAUTHORIZED');

  return {
    id: user.rows[0].id,
    email: user.rows[0].email,
    role: (user.rows[0].role || 'instructor') as AuthUser['role']
  };
}

export function tokenHash(token: string) {
  return createHash('sha256').update(token).digest('hex');
}
