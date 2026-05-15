// Standalone migration runner. Use `npm run migrate` from CLI, or `runMigrations`
// from server boot. Each migration in `backend/migrations/` exports `up({ context })`
// where `context` is a Sequelize QueryInterface.
require('dotenv').config();
const path = require('path');
const { Umzug, SequelizeStorage } = require('umzug');
const { sequelize } = require('./models');
const logger = require('./logger');

function makeUmzug() {
  return new Umzug({
    migrations: { glob: path.join(__dirname, '..', 'migrations', '*.js') },
    context: sequelize.getQueryInterface(),
    storage: new SequelizeStorage({ sequelize, tableName: 'sequelize_meta' }),
    logger: { info: (m) => logger.info(m), warn: (m) => logger.warn(m), error: (m) => logger.error(m), debug: () => {} },
  });
}

async function runMigrations() {
  const umzug = makeUmzug();
  const pending = await umzug.pending();
  if (pending.length === 0) {
    logger.info('No pending migrations');
    return;
  }
  logger.info({ count: pending.length, names: pending.map((p) => p.name) }, 'Running pending migrations');
  await umzug.up();
  logger.info('Migrations applied');
}

module.exports = { runMigrations, makeUmzug };

// CLI entrypoint: `node src/migrate.js [up|down|status]`
if (require.main === module) {
  (async () => {
    const cmd = process.argv[2] || 'up';
    const umzug = makeUmzug();
    try {
      if (cmd === 'up') await umzug.up();
      else if (cmd === 'down') await umzug.down();
      else if (cmd === 'status') {
        const executed = await umzug.executed();
        const pending = await umzug.pending();
        console.log('Executed:', executed.map((m) => m.name));
        console.log('Pending: ', pending.map((m) => m.name));
      } else {
        console.error('Unknown command:', cmd);
        process.exit(1);
      }
      await sequelize.close();
    } catch (e) {
      logger.error(e, 'Migration failed');
      process.exit(1);
    }
  })();
}
