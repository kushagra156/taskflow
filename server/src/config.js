require('dotenv').config();

module.exports = {
  port: process.env.PORT || 4000,
  jwtSecret: process.env.JWT_SECRET || 'dev-secret-change-me',
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  accessTtl: '15m',
  refreshTtlMs: 7 * 24 * 60 * 60 * 1000,
};
