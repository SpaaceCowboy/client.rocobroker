// Usage:
//   node src/seed-support.js                                                (defaults: support@roco.local / support123)
//   node src/seed-support.js email pass                                     (custom email + password)
//   node src/seed-support.js email pass admin                               (as admin)
//   node src/seed-support.js email pass support https://...avatar.jpg       (with avatar #2)
require('dotenv').config();
const bcrypt = require('bcryptjs');
const { sequelize, User } = require('./models');

(async () => {
  const [, , emailArg, passArg, roleArg, avatarArg] = process.argv;
  const email = emailArg || 'support@roco.local';
  const password = passArg || 'support123';
  const role = roleArg || 'support';
  const avatarUrl = avatarArg || null;

  if (!['support', 'admin'].includes(role)) {
    console.error('role must be "support" or "admin"');
    process.exit(1);
  }

  await sequelize.authenticate();
  await sequelize.sync();

  const passwordHash = await bcrypt.hash(password, 10);
  const existing = await User.findOne({ where: { email } });

  if (existing) {
    const updates = { passwordHash, role };
    if (avatarUrl) updates.avatarUrl = avatarUrl;
    await existing.update(updates);
    console.log('Updated: ' + email + ' (' + role + ')' + (avatarUrl ? ' with avatar' : ''));
  } else {
    await User.create({
      role, email,
      mobile: '00000' + Date.now().toString().slice(-7),
      mobileVerified: true,
      flow: 'new',  // optional for support
      passwordHash,
      firstName: role === 'admin' ? 'Admin' : 'Support',
      lastName: 'User',
      avatarUrl,
    });
    console.log('Created ' + role + ': ' + email + ' / ' + password + (avatarUrl ? ' with avatar' : ''));
  }
  await sequelize.close();
})().catch((e) => { console.error(e); process.exit(1); });
