require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');             // #3
const http = require('http');
const path = require('path');
const { Server } = require('socket.io');
const logger = require('./logger');           // #7
const { sequelize } = require('./models');
const { attachChat } = require('./sockets/chat');
const { apiLimiter } = require('./middleware/rateLimiter'); // #1

const app = express();

// #3: Security headers
app.use(helmet({ contentSecurityPolicy: false, crossOriginEmbedderPolicy: false, crossOriginResourcePolicy: { policy: "cross-origin" } }));
app.use(cors({ origin: process.env.CLIENT_ORIGIN || '*' }));
app.use(express.json({ limit: '2mb' }));

// #1: General rate limit
app.use('/api', apiLimiter);

// #7: Request logging
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    logger.info({ method: req.method, url: req.originalUrl, status: res.statusCode, ms: Date.now() - start }, 'req');
  });
  next();
});

const uploadDir = process.env.UPLOAD_DIR || path.join(__dirname, '..', 'uploads');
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

app.use('/api/auth', require('./routes/auth'));
app.use('/api/kyc', require('./routes/kyc'));
app.use('/api/tickets', require('./routes/tickets'));
app.use('/api/chat', require('./routes/chat'));
app.use('/api/stats', require('./routes/stats'));
app.use('/api/wallet', require('./routes/wallet'));
app.use('/api/social-trading', require('./routes/socialTrading'));

const server = http.createServer(app);
const io = new Server(server, { cors: { origin: process.env.CLIENT_ORIGIN || '*' } });
attachChat(io);
app.locals.io = io;

const PORT = process.env.PORT || 4000;
(async () => {
  try {
    await sequelize.authenticate();
    logger.info('Postgres connected');
    await sequelize.sync({ alter: process.env.NODE_ENV !== 'production' });
    logger.info('Schema synced');
    server.listen(PORT, () => logger.info('API listening on :' + PORT));

    // Cleanup expired OTPs every 5 minutes
    const { OtpCode } = require('./models');
    const { Op } = require('sequelize');
    setInterval(async () => {
      try { await OtpCode.destroy({ where: { expiresAt: { [Op.lt]: new Date() } } }); }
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
