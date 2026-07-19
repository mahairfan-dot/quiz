import { hashPassword } from './auth.js';
import { config } from './config.js';
import { pool } from './db.js';

export async function bootstrapAdmin() {
  if (!config.bootstrapAdminEmail || !config.bootstrapAdminPassword) return;

  const existing = await pool.query('SELECT id FROM users WHERE email = $1 LIMIT 1', [config.bootstrapAdminEmail]);
  if (existing.rows[0]) return;

  await pool.query(
    `
      INSERT INTO users (email, role, password_hash)
      VALUES ($1, 'admin', $2)
    `,
    [config.bootstrapAdminEmail, hashPassword(config.bootstrapAdminPassword)]
  );
}
