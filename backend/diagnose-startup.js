// diagnose-startup.js
const start = process.hrtime.bigint();
let stepTime = start;

function logStep(stepName) {
  const now = process.hrtime.bigint();
  const elapsedMs = Number(now - stepTime) / 1_000_000;
  console.log(`${stepName}: ${elapsedMs.toFixed(2)}ms`);
  stepTime = now;
}

logStep('✅ Script started');

(async () => {
  // 1. Import Sequelize
  const { Sequelize } = require('sequelize');
  logStep('⏳ Sequelize module loaded');

  // 2. Create instance (use your actual connection string)
  const sequelize = new Sequelize('postgresql://roco-kyc:Garrdes69@127.0.0.1:5432/roco_kyc');
  logStep('⏳ Sequelize instance created');

  // 3. Authenticate (actual DB handshake)
  await sequelize.authenticate();
  logStep('🔌 Database authenticated');

  // 4. If you have models, uncomment to measure sync time
  // const { User, ... } = require('./src/models');
  // await sequelize.sync({ alter: false }); // or force/alter
  // logStep('🗄️ Models synced');

  const totalTime = Number(process.hrtime.bigint() - start) / 1_000_000;
  console.log(`\n✨ TOTAL STARTUP TIME: ${totalTime.toFixed(2)}ms`);

  process.exit(0);
})();