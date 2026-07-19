import Fastify from 'fastify';
import cors from '@fastify/cors';
import { ZodError } from 'zod';
import { bootstrapAdmin } from './bootstrap.js';
import { config } from './config.js';
import { registerAnswerRoutes } from './routes/answers.js';
import { registerAuthRoutes } from './routes/auth.js';
import { registerHealthRoutes } from './routes/health.js';
import { registerQuizRoutes } from './routes/quizzes.js';
import { registerRealtimeRoutes } from './routes/realtime.js';
import { registerRoomRoutes } from './routes/rooms.js';
import { registerTimeRoutes } from './routes/time.js';

const app = Fastify({
  logger: true
});

if (process.env.NODE_ENV === 'production' && config.corsOrigin === '*') {
  throw new Error('CORS_ORIGIN must not be "*" in production');
}

await app.register(cors, {
  origin: config.corsOrigin === '*' ? true : config.corsOrigin.split(',').map((origin) => origin.trim()),
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
});

app.setErrorHandler((error, request, reply) => {
  if (error instanceof ZodError) {
    return reply.code(400).send({
      error: 'VALIDATION_ERROR',
      message: 'Data yang dikirim tidak valid.',
      details: error.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message
      }))
    });
  }

  const pgError = error as NodeJS.ErrnoException & { code?: string };
  if (pgError.code === '42501') {
    request.log.error(error);
    return reply.code(500).send({
      error: 'DATABASE_PERMISSION_DENIED',
      message: 'User PostgreSQL belum punya izin yang cukup untuk operasi ini.'
    });
  }

  request.log.error(error);
  return reply.send(error);
});

await registerHealthRoutes(app);
await registerTimeRoutes(app);
await registerAuthRoutes(app);
await registerQuizRoutes(app);
await registerRoomRoutes(app);
await registerAnswerRoutes(app);
await registerRealtimeRoutes(app);

try {
  await bootstrapAdmin();
  await app.listen({ port: config.port, host: config.host });
} catch (error) {
  app.log.error(error);
  process.exit(1);
}
