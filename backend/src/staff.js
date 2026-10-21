// Staff (support/admin) account management from the shell.
//
//   node src/staff.js list [--role support|admin]
//   node src/staff.js create <email> [--role support|admin] [--name "First Last"] [--username handle] [--generate]
//   node src/staff.js reset  <email> [--generate]
//   node src/staff.js role   <email> <support|admin>
//
// Passwords never go on the command line (shell history, `ps`): they are prompted for
// twice with no echo, read from STAFF_PASSWORD (non-interactive), or generated with
// --generate and printed once. `reset` and `role` bump the user's sessionVersion, so
// every existing token for that account stops working. Each change writes an audit row.
require('dotenv').config();
const crypto = require('crypto');
const os = require('os');
const { parseArgs } = require('util');
const bcrypt = require('bcryptjs');
const { Op } = require('sequelize');
const { sequelize, User } = require('./models');
const { audit } = require('./lib/audit');
const { changeCredentials } = require('./lib/sessions');
const { normalizeEmail, isValidEmail, isValidPassword, emailWhere } = require('./lib/validation');

const ROLES = ['support', 'admin'];

class UsageError extends Error {}

function readHidden(label) {
  process.stdout.write(label);
  const { stdin } = process;
  stdin.setRawMode(true);
  stdin.resume();
  stdin.setEncoding('utf8');
  let buf = '';
  return new Promise((resolve) => {
    stdin.on('data', function onData(chunk) {
      for (const c of chunk) {
        if (c === '\r' || c === '\n') {
          stdin.setRawMode(false);
          stdin.pause();
          stdin.removeListener('data', onData);
          process.stdout.write('\n');
          return resolve(buf);
        }
        if (c === '\u0003') { stdin.setRawMode(false); process.stdout.write('\n'); process.exit(130); }
        if (c === '\u007f') buf = buf.slice(0, -1);
        else buf += c;
      }
    });
  });
}

// Returns { password, generated }.
async function getPassword(generate) {
  let password;
  if (generate) password = crypto.randomBytes(12).toString('base64url');
  else if (process.env.STAFF_PASSWORD) password = process.env.STAFF_PASSWORD;
  else if (process.stdin.isTTY) {
    password = await readHidden('New password: ');
    if (password !== await readHidden('Repeat password: ')) throw new UsageError('Passwords do not match');
  } else throw new UsageError('No TTY: set STAFF_PASSWORD or pass --generate');
  if (!isValidPassword(password)) throw new UsageError('Password must be at least 8 characters and at most 72 bytes');
  return { password, generated: !!generate };
}

async function findStaff(emailArg) {
  const email = normalizeEmail(emailArg);
  if (!email) throw new UsageError('Email is required');
  const users = await User.findAll({ where: { [Op.and]: [emailWhere(email)] }, limit: 2 });
  if (users.length > 1) throw new Error('Several users share this email (case variants); resolve by hand');
  const user = users[0];
  if (!user) throw new UsageError('No user with email ' + email);
  if (!ROLES.includes(user.role)) throw new UsageError(email + ' is a ' + user.role + ', not staff; refusing');
  return user;
}

function record(action, user, details) {
  return audit({ action, entity: 'user', entityId: user.id, details: { via: 'cli', osUser: os.userInfo().username, ...details } });
}

const commands = {
  async list({ values }) {
    if (values.role && !ROLES.includes(values.role)) throw new UsageError('--role must be support or admin');
    const users = await User.findAll({
      where: { role: values.role ? values.role : { [Op.in]: ROLES } },
      order: [['role', 'ASC'], ['createdAt', 'ASC']],
    });
    if (!users.length) return console.log('No staff accounts.');
    console.table(users.map((u) => ({
      email: u.email, role: u.role, name: [u.firstName, u.lastName].join(' '), username: u.username,
      created: u.createdAt.toISOString().slice(0, 10), sessionVersion: u.sessionVersion,
    })));
  },

  async create({ values, positionals: [email] }) {
    email = normalizeEmail(email);
    const role = values.role || 'support';
    if (!isValidEmail(email)) throw new UsageError('A valid email is required');
    if (!ROLES.includes(role)) throw new UsageError('--role must be support or admin');
    if (await User.findOne({ where: { [Op.and]: [emailWhere(email)] } })) throw new UsageError(email + ' already exists; use reset');
    const [firstName, ...rest] = (values.name || (role === 'admin' ? 'Admin' : 'Support') + ' User').trim().split(/\s+/);
    const { password, generated } = await getPassword(values.generate);
    const user = await User.create({
      role, email, firstName, lastName: rest.join(' ') || 'User', username: values.username || null,
      // Staff have no real mobile; the column is NOT NULL UNIQUE, so use a random placeholder.
      mobile: '00000' + crypto.randomInt(1e7).toString().padStart(7, '0'),
      mobileVerified: true, flow: 'new', passwordHash: await bcrypt.hash(password, 10),
    });
    await record('staff.created', user, { role });
    console.log('Created ' + role + ': ' + email);
    if (generated) console.log('Password (shown once): ' + password);
  },

  async reset({ values, positionals: [email] }) {
    const user = await findStaff(email);
    const { password, generated } = await getPassword(values.generate);
    await changeCredentials(user, { passwordHash: await bcrypt.hash(password, 10) });
    await record('staff.password_reset', user, {});
    console.log('Password reset for ' + user.email + '; existing sessions invalidated.');
    if (generated) console.log('Password (shown once): ' + password);
  },

  async role({ positionals: [email, role] }) {
    if (!ROLES.includes(role)) throw new UsageError('Usage: role <email> <support|admin>');
    const user = await findStaff(email);
    if (user.role === role) return console.log(user.email + ' is already ' + role);
    const from = user.role;
    await changeCredentials(user, { role });
    await record('staff.role_changed', user, { from, to: role });
    console.log(user.email + ': ' + from + ' -> ' + role + '; existing sessions invalidated.');
  },
};

(async () => {
  const { values, positionals: [command, ...positionals] } = parseArgs({
    allowPositionals: true,
    options: {
      role: { type: 'string' }, name: { type: 'string' }, username: { type: 'string' }, generate: { type: 'boolean' },
    },
  });
  if (!commands[command]) throw new UsageError('Commands: list | create <email> | reset <email> | role <email> <support|admin>');
  await sequelize.authenticate();
  try { await commands[command]({ values, positionals }); } finally { await sequelize.close(); }
})().catch((e) => {
  console.error(e instanceof UsageError ? e.message : e);
  process.exit(e instanceof UsageError ? 2 : 1);
});
