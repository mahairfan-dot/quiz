import pg from 'pg';
import { config } from './config.js';

const { Pool } = pg;

export const pool = new Pool({
  connectionString: config.databaseUrl || undefined,
  max: 10
});

export async function assertDatabaseConfigured() {
  if (!config.databaseUrl) {
    throw new Error('DATABASE_URL is required for gameplay API routes');
  }
}
