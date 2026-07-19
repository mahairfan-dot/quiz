export const config = {
  port: Number(process.env.PORT || process.env.SERVER_PORT || 3012),
  host: process.env.HOST || '0.0.0.0',
  databaseUrl: process.env.DATABASE_URL || '',
  appJwtSecret: process.env.APP_JWT_SECRET || 'change-me-in-production',
  bootstrapAdminEmail: process.env.BOOTSTRAP_ADMIN_EMAIL || '',
  bootstrapAdminPassword: process.env.BOOTSTRAP_ADMIN_PASSWORD || '',
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:3011',
  centrifugoApiUrl: process.env.CENTRIFUGO_API_URL || 'http://centrifugo:9000/api',
  centrifugoApiKey: process.env.CENTRIFUGO_HTTP_API_KEY || '',
  centrifugoClientSecret: process.env.CENTRIFUGO_CLIENT_TOKEN_HMAC_SECRET_KEY || ''
};
