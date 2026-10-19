#!/usr/bin/env node
// Only synthetic local accounts. Never imports or changes real customer data.
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
require(path.join(root, 'backend/node_modules/dotenv')).config({ path: path.join(root, 'backend/.env') });
const url = new URL(process.env.DATABASE_URL);
if (process.env.NODE_ENV !== 'development' || url.hostname !== '127.0.0.1' ||
    url.port !== '55434' || url.pathname !== '/roco_kyc_dev') {
  throw new Error('Review accounts require the isolated local development database on port 55434.');
}
const bcrypt = require(path.join(root, 'backend/node_modules/bcryptjs'));
const { sequelize, User, Wallet, ClientAccount } = require(path.join(root, 'backend/src/models'));
const password = 'LocalReview!2026'; // Deliberately public test password; local DB only.

(async () => {
  const credentials = [];
  await sequelize.transaction(async transaction => {
    for (const [role, email, mobile, firstName] of [
      ['admin', 'admin@review.roco.local', '09000008991', 'مدیر آزمایشی'],
      ['client', 'client@review.roco.local', '09000008992', 'مشتری آزمایشی'],
    ]) {
      const [user] = await User.findOrCreate({
        where: { email }, transaction,
        defaults: { email, mobile, role, firstName, lastName: 'بررسی محلی' },
      });
      if (user.role !== role || user.mobile !== mobile) throw new Error('Existing account is not a review fixture.');
      await user.update({
        passwordHash: await bcrypt.hash(password, 10),
        mobileVerified: true, kycStatus: 'approved',
        mustVerifyLoginOtp: false, mustChangePassword: false,
        sessionVersion: (user.sessionVersion || 0) + 1,
      }, { transaction });
      if (role === 'client') {
        await Wallet.findOrCreate({ where: { userId: user.id }, transaction, defaults: {
          userId: user.id, platformBalance: '2500.00', network: 'trc20',
          address: 'TEST-ONLY-NOT-A-REAL-WALLET', notes: 'Synthetic local review balance; no real funds.',
        } });
        await ClientAccount.findOrCreate({ where: { userId: user.id, accountType: 'lion' }, transaction,
          defaults: { userId: user.id, accountType: 'lion', status: 'active', source: 'local_review' } });
      }
      credentials.push({ role, email, password });
    }
  });
  fs.mkdirSync(path.join(root, '.local'), { recursive: true });
  fs.writeFileSync(path.join(root, '.local/local-review-accounts.json'), JSON.stringify(credentials, null, 2), { mode: 0o600 });
  console.log('Two synthetic password-only local review accounts are ready.');
})().catch(error => {
  console.error('Local review setup failed:', error.name);
  process.exitCode = 1;
}).finally(() => sequelize.close());
