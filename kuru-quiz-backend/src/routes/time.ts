import type { FastifyInstance } from 'fastify';

export async function registerTimeRoutes(app: FastifyInstance) {
  app.get('/api/time', async () => ({
    serverTime: Date.now(),
    serverTimeIso: new Date().toISOString()
  }));
}
