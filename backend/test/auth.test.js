const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const v = require('../src/lib/validation');

test('normalization, field types, national ID and bcrypt input boundaries', () => {
  assert.equal(v.normalizeMobile('۰۹۱۲ ۳۴۵-۶۷۸۹'), '09123456789');
  assert.equal(v.normalizeMobile({}), '');
  assert.equal(v.normalizeCode('۱۲۳۴۵۶'), '123456');
  assert.equal(v.normalizeEmail(' USER@Example.Test '), 'user@example.test');
  assert.equal(v.isValidName(42), false);
  assert.equal(v.isValidName('x'), false);
  assert.equal(v.isValidName('نام خانوادگی'), true);
  assert.equal(v.isValidNationalId('1111111111'), false);
  assert.equal(v.isValidNationalId('0000000000'), false);
  assert.equal(v.isValidNationalId('1234567891'), true);
  assert.equal(v.isValidPassword({ length: 12 }), false);
  assert.equal(v.isValidPassword('a'.repeat(73)), false);
  assert.equal(v.isValidPassword('رمزعبورجدید'), true);
  assert.equal(v.validBirthDate('2024-02-31'), false);
  assert.equal(v.validBirthDate('2999-01-01'), false);
});

test('frontend keeps valid sessions on credential errors and preserves retry timing', async () => {
  const ts = require('../../frontend/node_modules/typescript');
  const source = fs.readFileSync(require.resolve('../../frontend/src/lib/api.ts'), 'utf8');
  const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const exports = {};
  const values = new Map([['token', 'synthetic-valid-token']]);
  const local = { getItem: key => values.get(key) || null, setItem: (key,value) => values.set(key,value), removeItem: key => values.delete(key) };
  const sessionValues = new Map();
  const session = { getItem: key => sessionValues.get(key) || null, setItem: (key,value) => sessionValues.set(key,value), removeItem: key => sessionValues.delete(key) };
  const window = { location: { pathname: '/account/settings', href: '' } };
  let status = 401, body = { error: 'Wrong current password' };
  new Function('exports','require','process','window','localStorage','sessionStorage','fetch',js)(exports,
    () => ({ begin() {}, end() {} }), { env: {} }, window, local, session,
    async () => new Response(JSON.stringify(body), { status }));
  await assert.rejects(exports.api('/api/users/me/credentials'), error => error.status === 401);
  assert.equal(local.getItem('token'), 'synthetic-valid-token');
  assert.equal(window.location.href, '');
  status = 429; body = { error: 'Wait', retryAfterSeconds: 42 };
  await assert.rejects(exports.api('/api/auth/login'), error => error.status === 429 && error.retryAfterSeconds === 42);
  assert.equal(local.getItem('token'), 'synthetic-valid-token');
  status = 401; body = { error: 'Invalid session', code: 'SESSION_INVALID' };
  await assert.rejects(exports.api('/api/auth/me'));
  assert.equal(local.getItem('token'), null);
  assert.equal(window.location.href, '/client-login');
});

test('authentication integration against an explicitly selected local test database', {
  skip: !process.env.TEST_DATABASE_URL,
}, async t => {
  const url = new URL(process.env.TEST_DATABASE_URL);
  assert.ok(['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname), 'Tests require a local database');
  assert.match(url.pathname, /_test$/, 'Database name must end in _test');
  process.env.DATABASE_URL = url.href;
  process.env.JWT_SECRET = crypto.randomBytes(48).toString('hex');
  process.env.NODE_ENV = 'test';
  process.env.UPLOAD_DIR = fs.mkdtempSync('/tmp/roco-auth-uploads-');
  const uploadDir = process.env.UPLOAD_DIR;
  function stub(file, exports) {
    const id = require.resolve('../src/' + file);
    require.cache[id] = { id, filename: id, loaded: true, exports };
  }
  stub('logger.js', { info() {}, warn() {}, error() {}, debug() {} });
  // No external messages, delivery secrets, or production integrations in tests.
  stub('lib/hamkaran.js', { sendOtp: async () => ({ ok: true, dev: true }) });
  stub('lib/email.js', { sendEmail: async () => {} });
  stub('lib/audit.js', { audit: async () => {} });
  let notificationFailure = false;
  stub('lib/notify.js', { notify: async () => { if (notificationFailure) throw new Error('Synthetic notification outage'); }, staffUserIds: async () => [] });
  const express = require('express');
  const bcrypt = require('bcryptjs');
  const jwt = require('jsonwebtoken');
  const { Server } = require('socket.io');
  const { io: connectSocket } = require('../../frontend/node_modules/socket.io-client');
  const { sequelize, User, OtpCode, PasswordReset, Kyc } = require('../src/models');
  const { signToken } = require('../src/lib/sessions');
  const { AuthRateLimitStore } = require('../src/lib/authRateLimitStore');
  const migration = require('../migrations/202610191200-authentication-security');
  const fixtures = [];
  const network = crypto.randomBytes(4).toString('hex');
  let addressIndex = 0;
  const ip = () => `2001:db8:${network.slice(0,4)}:${network.slice(4)}::${(++addressIndex).toString(16)}`;
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json());
  app.use('/api/auth', require('../src/routes/auth'));
  app.use('/api/users', require('../src/routes/users'));
  app.use('/api/kyc', require('../src/routes/kyc'));
  const server = require('node:http').createServer(app);
  const io = new Server(server);
  require('../src/sockets/chat').attachChat(io);
  app.locals.io = io;
  await sequelize.sync();
  await migration.up({ context: sequelize.getQueryInterface() });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  async function request(route, body, { token, source = ip(), method = 'POST' } = {}) {
    const form = body instanceof FormData;
    const response = await fetch(base + '/api/' + route, {
      method, headers: { 'X-Forwarded-For': source, ...(form ? {} : { 'Content-Type': 'application/json' }), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      ...(method === 'GET' ? {} : { body: form ? body : JSON.stringify(body || {}) }), signal: AbortSignal.timeout(15000),
    });
    const data = await response.json();
    return { status: response.status, data, retryAfter: Number(response.headers.get('retry-after')) };
  }
  async function fixture(overrides = {}) {
    const password = crypto.randomBytes(20).toString('base64url');
    const user = await User.create({ role: 'client', firstName: 'Test', lastName: 'Fixture', email: `auth-${crypto.randomBytes(10).toString('hex')}@example.test`,
      mobile: '0900' + String(crypto.randomInt(0, 10000000)).padStart(7, '0'), mobileVerified: true,
      passwordHash: await bcrypt.hash(password, 10), ...overrides });
    fixtures.push(user.id);
    return { user, password, token: signToken(user) };
  }
  const login = (f, options = {}) => request('auth/client-login', { email: f.user.email, password: f.password }, options);
  try {
    await t.test('schema migration is idempotent', async () => {
      await migration.up({ context: sequelize.getQueryInterface() });
      assert.ok((await sequelize.getQueryInterface().describeTable('users')).session_version);
    });
    await t.test('shared stores reserve counters atomically across instances', async () => {
      const prefix = 'test-' + crypto.randomBytes(12).toString('hex');
      const a = new AuthRateLimitStore(prefix), b = new AuthRateLimitStore(prefix);
      a.init({ windowMs: 60000 }); b.init({ windowMs: 60000 });
      const counts = await Promise.all(Array.from({ length: 20 }, (_, i) => (i % 2 ? a : b).increment('same-account')));
      assert.deepEqual(counts.map(row => row.totalHits).sort((x,y) => x-y), Array.from({ length: 20 }, (_, i) => i+1));
      await a.resetKey('same-account');
    });
    await t.test('registration normalizes Persian phone and OTP digits', async () => {
      const mobile = '0900' + String(crypto.randomInt(0,10000000)).padStart(7,'0');
      const persian = value => value.replace(/\d/g, d => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
      const r = await request('auth/register', { firstName: 'Test', lastName: 'Fixture', mobile: persian(mobile) });
      assert.equal(r.status, 200); fixtures.push(r.data.userId);
      const verified = await request('auth/verify-otp', { mobile: persian(mobile), code: persian(r.data.devCode) });
      assert.equal(verified.status, 200);
      assert.equal((await request('auth/verify-otp', { mobile, code: r.data.devCode })).status, 400);
    });
    await t.test('malformed input does not consume another device login allowance', async () => {
      const f = await fixture(), sharedIp = ip();
      for (let i=0; i<6; i++) assert.equal((await request('auth/client-login', { email: f.user.email, password: {} }, { source: sharedIp })).status, 400);
      assert.equal((await login(f, { source: sharedIp })).status, 200);
      assert.equal((await request('auth/register', { firstName: 1, lastName: 'Fixture', mobile: f.user.mobile })).status, 400);
      assert.equal((await request('auth/register', { firstName: 'x', lastName: 'y', mobile: f.user.mobile })).status, 400);
    });
    await t.test('successful logins do not exhaust the password failure budget', async () => {
      const f = await fixture(), source = ip();
      for (let i=0; i<12; i++) assert.equal((await login(f, { source })).status, 200);
    });
    await t.test('account failures follow the account across IPs without blocking another account', async () => {
      const a = await fixture(), b = await fixture(), source = ip();
      for (let i=0; i<10; i++) assert.equal((await request('auth/client-login', { email: a.user.email, password: 'wrong-password' }, { source: i % 2 ? source : ip() })).status, 401);
      const blocked = await login(a, { source: ip() });
      assert.equal(blocked.status, 429); assert.ok(blocked.retryAfter > 0); assert.equal(blocked.data.retryAfterSeconds, blocked.retryAfter);
      assert.equal((await login(b, { source })).status, 200);
    });
    await t.test('password recovery budget is independent of login', async () => {
      const f = await fixture(), source = ip();
      for (let i=0; i<3; i++) assert.equal((await request('auth/forgot-password', { email: f.user.email }, { source })).status, 200);
      assert.equal((await request('auth/forgot-password', { email: f.user.email }, { source })).status, 429);
      assert.equal((await login(f, { source })).status, 200);
    });
    await t.test('literal email lookup is case insensitive and does not interpret wildcards', async () => {
      const f = await fixture();
      assert.equal((await request('auth/client-login', { email: f.user.email.toUpperCase(), password: f.password })).status, 200);
      assert.equal((await request('auth/client-login', { email: 'auth-%@example.test', password: f.password })).status, 401);
      assert.ok((await request('auth/forgot-password', { email: f.user.email.toUpperCase() })).data.devToken);
      const staff = await fixture({ role: 'support' });
      assert.equal((await request('auth/login', { email: staff.user.email.toUpperCase(), password: staff.password })).status, 200);
      assert.equal((await request('auth/send-login-otp', { mobile: staff.user.mobile })).status, 404);
    });
    await t.test('normal OTP locks after five incorrect guesses across networks', async () => {
      const f = await fixture();
      const sent = await request('auth/send-login-otp', { mobile: f.user.mobile });
      const code = sent.data.devCode;
      for (let i=0; i<5; i++) assert.equal((await request('auth/verify-otp', { mobile: f.user.mobile, code: code === '111111' ? '222222' : '111111' })).status, 400);
      assert.equal((await request('auth/verify-otp', { mobile: f.user.mobile, code })).status, 400);
      const row = await OtpCode.findOne({ where: { userId: f.user.id } });
      assert.equal(row.attemptCount, 5); assert.equal(row.consumed, true);
    });
    await t.test('concurrent OTP verification grants exactly one token', async () => {
      const f = await fixture(), sent = await request('auth/send-login-otp', { mobile: f.user.mobile });
      const results = await Promise.all(Array.from({ length: 4 }, () => request('auth/verify-otp', { mobile: f.user.mobile, code: sent.data.devCode })));
      assert.equal(results.filter(r => r.status === 200).length, 1);
    });
    await t.test('implicit onboarding SMS issuance cannot bypass the send budget', async () => {
      const f = await fixture({ mustVerifyLoginOtp: true, mustChangePassword: true });
      for (let i=0; i<3; i++) assert.equal((await login(f)).status, 200);
      assert.equal((await login(f)).status, 429);
    });
    await t.test('implicit onboarding codes also respect the aggregate IP send budget', async () => {
      const f = await fixture({ mustVerifyLoginOtp: true, mustChangePassword: true });
      const source = ip();
      const store = new AuthRateLimitStore('otp-issuance-ip'); store.init({ windowMs: 3600000 });
      await Promise.all(Array.from({ length: 300 }, () => store.increment(source)));
      assert.equal((await login(f, { source })).status, 429);
      assert.equal(await OtpCode.count({ where: { userId: f.user.id } }), 0);
    });
    await t.test('onboarding enforces its stages and invalidates temporary credentials', async () => {
      const f = await fixture({ mustVerifyLoginOtp: true, mustChangePassword: true });
      const start = await login(f);
      assert.equal((await request('auth/me', null, { method: 'GET', token: start.data.onboardingToken })).status, 401);
      assert.equal((await request('auth/emergency-onboarding/password', { lastName: 'Fixture', password: 'new-password-123', passwordConfirm: 'new-password-123' }, { token: start.data.onboardingToken })).status, 401);
      const step = await request('auth/emergency-onboarding/otp/verify', { code: start.data.devCode }, { token: start.data.onboardingToken });
      assert.equal(step.status, 200);
      assert.equal((await request('auth/emergency-onboarding/password', { lastName: 'Fixture', password: 'short', passwordConfirm: 'short' }, { token: step.data.onboardingToken })).status, 400);
      const complete = await request('auth/emergency-onboarding/password', { lastName: 'Fixture', password: 'new-password-123', passwordConfirm: 'new-password-123' }, { token: step.data.onboardingToken });
      assert.equal(complete.status, 200);
      assert.equal((await login(f)).status, 401);
      assert.equal((await request('auth/me', null, { token: complete.data.token, method: 'GET' })).status, 200);
      assert.equal((await request('auth/emergency-onboarding/password', { lastName: 'Fixture', password: 'another-password', passwordConfirm: 'another-password' }, { token: step.data.onboardingToken })).status, 401);
    });
    await t.test('concurrent password resets succeed once and revoke HTTP/socket sessions', async () => {
      const f = await fixture();
      const socket = connectSocket(base, { auth: { token: f.token }, transports: ['websocket'], reconnection: false });
      await new Promise((resolve, reject) => { socket.once('connect', resolve); socket.once('connect_error', reject); });
      const disconnected = new Promise(resolve => socket.once('disconnect', resolve));
      const reset = await request('auth/forgot-password', { email: f.user.email });
      assert.equal((await request('auth/reset-password', { token: reset.data.devToken, password: {}, passwordConfirm: {} })).status, 400);
      const results = await Promise.all(Array.from({ length: 4 }, (_, i) => request('auth/reset-password', { token: reset.data.devToken, password: `different-new-password-${i}`, passwordConfirm: `different-new-password-${i}` })));
      assert.equal(results.filter(r => r.status === 200).length, 1);
      await Promise.race([disconnected, new Promise((_, reject) => setTimeout(() => reject(new Error('Old socket not disconnected')), 3000).unref())]);
      socket.close();
      assert.equal((await request('auth/me', null, { token: f.token, method: 'GET' })).status, 401);
      const stale = connectSocket(base, { auth: { token: f.token }, transports: ['websocket'], reconnection: false });
      await new Promise((resolve, reject) => { stale.once('connect', () => reject(new Error('Stale token reconnected'))); stale.once('connect_error', () => { stale.close(); resolve(); }); });
      const winner = results.findIndex(r => r.status === 200);
      assert.equal((await request('auth/client-login', { email: f.user.email, password: `different-new-password-${winner}` })).status, 200);
    });
    await t.test('self-service credential changes revoke old tokens and return a usable token', async () => {
      const f = await fixture();
      const changed = await request('users/me/credentials', { currentPassword: f.password, password: 'changed-password-123' }, { token: f.token, method: 'PATCH' });
      assert.equal(changed.status, 200);
      assert.equal((await request('auth/me', null, { token: f.token, method: 'GET' })).status, 401);
      assert.equal((await request('auth/me', null, { token: changed.data.token, method: 'GET' })).status, 200);
    });
    await t.test('mobile-change OTP is atomic and old credential sessions are revoked', async () => {
      const f = await fixture();
      const newMobile = '0900' + String(crypto.randomInt(0,10000000)).padStart(7,'0');
      const issued = await request('users/me/credentials/mobile-otp', { currentPassword: f.password, newMobile }, { token: f.token });
      assert.equal(issued.status, 200);
      const results = await Promise.all(Array.from({ length: 4 }, () => request('users/me/credentials', { currentPassword: f.password, mobile: newMobile, otp: issued.data.devCode }, { token: f.token, method: 'PATCH' })));
      assert.equal(results.filter(r => r.status === 200).length, 1);
      assert.equal((await request('auth/me', null, { token: f.token, method: 'GET' })).status, 401);
      const winner = results.find(r => r.status === 200);
      assert.equal((await request('auth/me', null, { token: winner.data.token, method: 'GET' })).status, 200);
    });
    await t.test('admin credential changes revoke legacy JWTs and normalize identifiers', async () => {
      const f = await fixture(), admin = await fixture({ role: 'admin' });
      const legacy = jwt.sign({ sub: f.user.id, role: 'client' }, process.env.JWT_SECRET);
      assert.equal((await request('auth/me', null, { token: legacy, method: 'GET' })).status, 200);
      const nextEmail = 'updated-' + f.user.email;
      const changed = await request(`users/${f.user.id}/credentials`, { email: nextEmail.toUpperCase() }, { token: admin.token, method: 'PATCH' });
      assert.equal(changed.status, 200);
      assert.equal((await request('auth/me', null, { token: legacy, method: 'GET' })).status, 401);
      assert.equal((await request('auth/client-login', { email: nextEmail, password: f.password })).status, 200);
      assert.equal((await request(`users/${f.user.id}/credentials`, { email: {} }, { token: admin.token, method: 'PATCH' })).status, 400);
    });
    await t.test('expired OTPs and reset links cannot authenticate', async () => {
      const f = await fixture();
      await OtpCode.create({ userId: f.user.id, mobile: f.user.mobile, code: '123456', purpose: 'login', expiresAt: new Date(Date.now()-1000) });
      assert.equal((await request('auth/verify-otp', { mobile: f.user.mobile, code: '123456' })).status, 400);
      const token = crypto.randomBytes(32).toString('hex');
      await PasswordReset.create({ userId: f.user.id, token, expiresAt: new Date(Date.now()-1000) });
      assert.equal((await request('auth/reset-password', { token, password: 'valid-password-123', passwordConfirm: 'valid-password-123' })).status, 400);
    });
    await t.test('KYC rejects malformed data and missing required images', async () => {
      const f = await fixture();
      assert.equal((await request('kyc/submit', { flow: 'new', firstName: 'x', lastName: 'y', nationalId: 'invalid', email: 'bad', password: 'valid-password', passwordConfirm: 'valid-password' }, { token: f.token })).status, 400);
      const valid = { flow: 'new', firstName: 'Test', lastName: 'Fixture', nationalId: '1234567891', email: f.user.email, password: 'valid-password', passwordConfirm: 'valid-password', country: 'Iran', address: 'Synthetic test address', birthDate: '1990-01-01' };
      assert.equal((await request('kyc/submit', valid, { token: f.token })).status, 400);
      const form = new FormData(); Object.entries(valid).forEach(([k,value]) => form.set(k,value));
      const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aH1sAAAAASUVORK5CYII=', 'base64');
      for (const field of ['idCardFront', 'idCardBack', 'selfieWithId']) form.set(field, new Blob([png], { type: 'image/png' }), field + '.png');
      notificationFailure = true;
      const saved = await request('kyc/submit', form, { token: f.token });
      notificationFailure = false;
      assert.equal(saved.status, 200);
      assert.ok(saved.data.token);
      assert.equal(saved.data.kyc.data.password, undefined);
      assert.equal((await request('auth/me', null, { token: saved.data.token, method: 'GET' })).status, 200);
      assert.equal((await request('auth/me', null, { token: f.token, method: 'GET' })).status, 401);
      assert.equal(fs.readdirSync(uploadDir).length, 3, 'Notification failure must not delete committed images');
      await f.user.update({ kycStatus: 'rejected' });
      form.set('firstName', 'Updated');
      const resubmitted = await request('kyc/resubmit', form, { token: saved.data.token });
      assert.equal(resubmitted.status, 200);
      await f.user.reload(); assert.equal(f.user.firstName, 'Updated');
      const forged = new FormData(); Object.entries(valid).forEach(([k,value]) => forged.set(k,value));
      for (const field of ['idCardFront', 'idCardBack', 'selfieWithId']) forged.set(field, new Blob([Buffer.from('%PDF-1.4\ninvalid image')], { type: 'image/png' }), field + '.png');
      const beforeFiles = fs.readdirSync(uploadDir).length;
      assert.equal((await request('kyc/submit', forged, { token: resubmitted.data.token })).status, 400);
      assert.equal(fs.readdirSync(uploadDir).length, beforeFiles, 'Rejected spoofed files must be cleaned');
      const unsupported = new FormData(); Object.entries(valid).forEach(([k,value]) => unsupported.set(k,value));
      unsupported.set('idCardFront', new Blob(['unsupported'], { type: 'text/plain' }), 'invalid.txt');
      assert.equal((await request('kyc/submit', unsupported, { token: resubmitted.data.token })).status, 400);
    });
  } finally {
    io.close(); server.closeAllConnections(); await new Promise(resolve => server.close(resolve));
    // Finish callbacks decrement successful request reservations asynchronously.
    await sequelize.query('SELECT 1');
    for (const id of fixtures) {
      await Kyc.destroy({ where: { userId: id } }); await OtpCode.destroy({ where: { userId: id } });
      await PasswordReset.destroy({ where: { userId: id } }); await User.destroy({ where: { id } });
    }
    await sequelize.close(); fs.rmSync(uploadDir, { recursive: true, force: true });
  }
});
