function configuredOrigins() {
  return [...new Set([
    process.env.CLIENT_ORIGIN,
    ...(process.env.GUEST_CHAT_ORIGINS || '').split(','),
    ...(process.env.NODE_ENV === 'production' ? [] : ['http://localhost:3000', 'http://127.0.0.1:3000']),
  ].map((value) => value?.trim().replace(/\/$/, '')).filter(Boolean))];
}

function corsOrigin(origin, callback) {
  if (!origin || configuredOrigins().includes(origin)) return callback(null, true);
  return callback(new Error('Origin not allowed'));
}

module.exports = { configuredOrigins, corsOrigin };
