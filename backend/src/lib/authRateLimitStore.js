const { createHmac } = require('node:crypto');
const { sequelize } = require('../db');

// Counters are shared across API processes. Only keyed hashes are persisted.
class AuthRateLimitStore {
  constructor(prefix) { this.prefix = prefix; this.localKeys = false; }
  init({ windowMs }) { this.windowMs = windowMs; }
  key(value) {
    if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET must be configured');
    return createHmac('sha256', process.env.JWT_SECRET).update(this.prefix + ':' + value).digest('hex');
  }
  async increment(value) {
    const [rows] = await sequelize.query(`
      INSERT INTO auth_rate_limits (key, hits, reset_at)
      VALUES ($key, 1, NOW() + $window::bigint * INTERVAL '1 millisecond')
      ON CONFLICT (key) DO UPDATE SET
        hits = CASE WHEN auth_rate_limits.reset_at <= NOW() THEN 1 ELSE auth_rate_limits.hits + 1 END,
        reset_at = CASE WHEN auth_rate_limits.reset_at <= NOW()
          THEN NOW() + $window::bigint * INTERVAL '1 millisecond' ELSE auth_rate_limits.reset_at END
      RETURNING hits, reset_at`, { bind: { key: this.key(value), window: this.windowMs } });
    return { totalHits: rows[0].hits, resetTime: new Date(rows[0].reset_at) };
  }
  async decrement(value) {
    await sequelize.query('UPDATE auth_rate_limits SET hits = GREATEST(hits - 1, 0) WHERE key = $key', { bind: { key: this.key(value) } });
  }
  async resetKey(value) {
    await sequelize.query('DELETE FROM auth_rate_limits WHERE key = $key', { bind: { key: this.key(value) } });
  }
}
module.exports = { AuthRateLimitStore };
