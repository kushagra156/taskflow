require('dotenv').config();

const isProd = process.env.NODE_ENV === 'production';
const jwtSecret = process.env.JWT_SECRET || 'dev-secret-change-me';

if (isProd) {
  if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL must be set in production');
  }
  if (
    !process.env.JWT_SECRET ||
    jwtSecret === 'dev-secret-change-me' ||
    jwtSecret === 'change-me-to-a-long-random-string'
  ) {
    throw new Error('JWT_SECRET must be set to a strong random value in production');
  }
}

const rawClientUrl = process.env.CLIENT_URL || 'http://localhost:5173';
const clientOrigins = rawClientUrl
  .split(',')
  .map((u) => u.trim().replace(/\/+$/, ''))
  .filter(Boolean);

function corsOrigin(origin, callback) {
  if (!origin) return callback(null, true);
  const normalized = origin.replace(/\/+$/, '');
  if (clientOrigins.includes(normalized)) return callback(null, true);
  const err = new Error('Not allowed by CORS');
  err.status = 403;
  return callback(err);
}

module.exports = {
  port: process.env.PORT || 4000,
  jwtSecret,
  clientUrl: clientOrigins[0] || 'http://localhost:5173',
  clientOrigins,
  corsOrigin,
  accessTtl: '15m',
  refreshTtlMs: 7 * 24 * 60 * 60 * 1000,
};
