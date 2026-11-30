require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');             // #3
const http = require('http');
const path = require('path');
const { Server } = require('socket.io');
const logger = require('./logger');           // #7
const { sequelize } = require('./models');
const { runMigrations } = require('./migrate');
const { attachChat } = require('./sockets/chat');
const { apiLimiter } = require('./middleware/rateLimiter'); // #1
const { createPulseReadiness } = require('./lib/pulse-readiness');
const { corsOrigin } = require('./lib/origins');

const app = express();

// Trust the reverse proxy (Runflare/Nginx) so req.ip and X-Forwarded-For
// are honored correctly by express-rate-limit and friends.
const proxySetting = process.env.TRUST_PROXY;
if (proxySetting === 'true') throw new Error('TRUST_PROXY must be a hop count or explicit trusted proxy addresses');
app.set('trust proxy', proxySetting === undefined
  ? (process.env.NODE_ENV === 'production' ? 1 : false)
  : /^\d+$/.test(proxySetting) ? Number(proxySetting) : proxySetting.split(',').map(value => value.trim()));

// #3: Security headers. The API itself serves JSON + uploaded media; it's
// not the document host (Next.js is). The CSP below is scoped to anything
// this server renders (uploads, error pages). The browser app's CSP is set
// on the Next.js side (frontend/next.config.js).
app.use(helmet({
  contentSecurityPolicy: {
    useDefaults: true,
    directives: {
      defaultSrc: ["'none'"],
      imgSrc: ["'self'", 'data:', 'https:'],
      mediaSrc: ["'self'", 'https:'],
      connectSrc: ["'self'"],
      frameAncestors: ["'none'"],
      baseUri: ["'none'"],
      formAction: ["'none'"],
    },
  },
  crossOriginEmbedderPolicy: false,
  crossOriginResourcePolicy: { policy: 'cross-origin' },
}));
app.use(cors({ origin: corsOrigin, exposedHeaders: ['Retry-After'] }));
app.use(express.json({ limit: '2mb' }));

// #7: Request logging
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    logger.info({ method: req.method, url: req.originalUrl, status: res.statusCode, ms: Date.now() - start }, 'req');
  });
  next();
});

const uploadDir = process.env.UPLOAD_DIR || path.join(__dirname, '..', 'uploads');
app.use('/api', apiLimiter);
app.use('/uploads', express.static(uploadDir));

// #8: Health check with DB ping
app.get('/api/health', async (_, res) => {
  try {
    await sequelize.query('SELECT 1');
    res.json({ ok: true, db: 'connected' });
  } catch (e) {
    res.status(503).json({ ok: false, db: 'disconnected', error: e.message });
  }
});

app.get('/api/pulse-ready', createPulseReadiness({
  token: process.env.PORTAL_HEALTH_TOKEN,
  ping: () => sequelize.query('SELECT 1'),
  logger,
}));

app.use('/api/auth', require('./routes/auth'));
app.use('/api/kyc', require('./routes/kyc'));
app.use('/api/tickets', require('./routes/tickets'));
app.use('/api/chat', require('./routes/chat'));
app.use('/api/staff-chat', require('./routes/staffChat'));
app.use('/api/stats', require('./routes/stats'));
app.use('/api/wallet', require('./routes/wallet'));
app.use('/api/social-trading', require('./routes/socialTrading'));
app.use('/api/providers', require('./routes/providers'));
app.use('/api/notifications', require('./routes/notifications'));
app.use('/api/users', require('./routes/users'));
app.use('/api/tasks', require('./routes/tasks'));
app.use('/api/posts', require('./routes/posts'));
app.use('/api/post-categories', require('./routes/postCategories'));
app.use('/api/post-tags', require('./routes/postTags'));

// SEC4 — refuse to boot in production without an explicit CORS origin.
// Without this, `process.env.CLIENT_ORIGIN || '*'` below would silently
// open authenticated websockets (and the HTTP API) to any origin.
if (process.env.NODE_ENV === 'production' && !process.env.CLIENT_ORIGIN) {
  throw new Error('CLIENT_ORIGIN must be set in production (refusing to fall back to "*")');
}

const server = http.createServer(app);
const io = new Server(server, { cors: { origin: corsOrigin } });
attachChat(io);
require('./lib/notify').setIo(io);
app.locals.io = io;

const PORT = process.env.PORT || 4000;
(async () => {
  try {
    await sequelize.authenticate();
    logger.info('Postgres connected');
    if (process.env.NODE_ENV === 'production') {
      // Prod: never alter; create missing tables from models, then apply migrations.
      // All schema changes after first deploy must be migrations under backend/migrations/.
      await sequelize.sync({ alter: false });
      logger.info('Schema synced (no-alter)');
      await runMigrations();
    } else {
      // Dev: alter on the fly so model edits are immediate.
      await sequelize.sync({ alter: true });
      logger.info('Schema synced (alter)');
    }
    server.listen(PORT, process.env.HOST || undefined, () => logger.info('API listening on :' + PORT));

    const { runGuestChatRetention } = require('./lib/guestChatRetention');
    runGuestChatRetention().catch((error) => logger.error(error, 'Initial guest chat retention failed'));
    setInterval(() => {
      runGuestChatRetention().catch((error) => logger.error(error, 'Scheduled guest chat retention failed'));
    }, 24 * 60 * 60 * 1000);

    // Cleanup expired OTPs every 5 minutes
      const { OtpCode, AuthRateLimit } = require('./models');
    const { Op } = require('sequelize');
    setInterval(async () => {
        try {
          await OtpCode.destroy({ where: { expiresAt: { [Op.lt]: new Date() } } });
          await AuthRateLimit.destroy({ where: { resetAt: { [Op.lt]: new Date() } } });
        }
      catch (e) { logger.error(e, 'OTP cleanup error'); }
    }, 5 * 60 * 1000);
  } catch (e) { logger.error(e, 'Boot error'); process.exit(1); }
})();

// #9: Graceful shutdown
function shutdown(signal) {
  logger.info({ signal }, 'Shutdown signal received');
  server.close(() => {
    logger.info('HTTP server closed');
    io.close(() => {
      logger.info('Socket.IO closed');
      sequelize.close().then(() => {
        logger.info('DB connection closed');
        process.exit(0);
      });
    });
  });
  // Force exit after 10s
  setTimeout(() => { logger.warn('Forced exit'); process.exit(1); }, 10000);
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
