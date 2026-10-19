const { DataTypes } = require('sequelize');
module.exports = {
  async up({ context }) {
    const users = await context.describeTable('users');
    if (!users.session_version) await context.addColumn('users', 'session_version', {
      type: DataTypes.INTEGER, allowNull: false, defaultValue: 0,
    });
    await context.sequelize.query(`CREATE TABLE IF NOT EXISTS auth_rate_limits (
      key VARCHAR(64) PRIMARY KEY, hits INTEGER NOT NULL DEFAULT 0, reset_at TIMESTAMPTZ NOT NULL
    )`);
    await context.sequelize.query('CREATE INDEX IF NOT EXISTS auth_rate_limits_reset_at ON auth_rate_limits (reset_at)');
  },
  async down({ context }) {
    // Explicit rollback discards transient throttle counters and revocation state.
    await context.dropTable('auth_rate_limits');
    await context.removeColumn('users', 'session_version');
  },
};
