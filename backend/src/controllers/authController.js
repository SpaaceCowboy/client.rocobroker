const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const { Op } = require('sequelize');
const { User } = require('../models');
const { issueOtp, consumeOtp, lockedUser } = require('../lib/otp');
const { signToken, currentSession, changeCredentials, disconnectSessions } = require('../lib/sessions');
const { emailWhere } = require('../lib/validation');
const { audit } = require('../lib/audit');
const logger = require('../logger');
const { serverError } = require('../lib/errors');

function signOnboardingToken(user, stage) {
  return jwt.sign(
    { sub: user.id, role: user.role, ver: user.sessionVersion, scope: 'emergency_onboarding', stage },
    process.env.JWT_SECRET,
    { expiresIn: process.env.ONBOARDING_TOKEN_EXPIRES || '10m' },
  );
}
function sanitize(u) {
  const o = u.toJSON(); delete o.passwordHash; delete o.sessionVersion; o._id = o.id; return o;
}

const generateAndSendOtp = issueOtp;
const dummyHash = bcrypt.hashSync('unusable-login-fallback', 10);
async function findLoginUser(email, roles) {
  const users = await User.findAll({ where: { [Op.and]: [emailWhere(email)], role: { [Op.in]: roles } }, limit: 2 });
  if (users.length > 1) logger.error({ matches: users.length }, 'Ambiguous legacy email identities; support review required');
  return users.length === 1 ? users[0] : null;
}

// Step 1: Register — name + phone, sends OTP
exports.register = async (req, res) => {
  try {
    const { firstName, lastName, mobile } = req.body;
    if (!firstName?.trim() || !lastName?.trim()) return res.status(400).json({ error: 'نام و نام خانوادگی الزامی' });
    if (!mobile || !/^09\d{9}$/.test(mobile.replace(/[\s\-]/g, '')))
      return res.status(400).json({ error: 'شماره موبایل نامعتبر (۰۹xxxxxxxxx)' });

    const cleanMobile = mobile.replace(/[\s\-]/g, '');
    let user = await User.findOne({ where: { mobile: cleanMobile } });
    if (user && user.role !== 'client') return res.status(409).json({ error: 'این شماره قبلاً ثبت شده است' });
    if (user && (user.mustVerifyLoginOtp || user.mustChangePassword)) {
      return res.status(409).json({
        error: 'این حساب از قبل ایجاد شده است؛ برای ورود اولیه از ایمیل استفاده کنید',
        code: 'EMERGENCY_ONBOARDING_REQUIRED',
      });
    }
    if (user && user.mobileVerified) return res.status(409).json({ error: 'این شماره قبلاً ثبت شده. از بخش ورود استفاده کنید.' });

    if (!user) {
      [user] = await User.findOrCreate({ where: { mobile: cleanMobile }, defaults: { firstName, lastName, role: 'client' } });
      if (user.mobileVerified || user.role !== 'client') return res.status(409).json({ error: 'این حساب قبلاً ثبت شده است' });
    } else {
      await user.update({ firstName: firstName.trim(), lastName: lastName.trim() });
    }

    const dev = await generateAndSendOtp(cleanMobile, { userId: user.id, purpose: 'registration', sourceIp: req.ip });
    res.json({ ok: true, userId: user.id, ...dev });
  } catch (e) { logger.error({ errorCode: e.name }, 'Authentication operation failed'); serverError(res, e); }
};

// Step 2: Verify OTP — works for both registration and login
exports.verifyOtp = async (req, res) => {
  try {
    const { mobile, code } = req.body;
    const found = await User.findOne({ where: { mobile, role: 'client' } });
    if (!found) return res.status(400).json({ error: 'کد تایید نامعتبر است' });
    const result = await lockedUser(found.id, async (user, transaction) => {
      if (!user || user.role !== 'client' || user.mobile !== mobile) return { error: 'کد تایید نامعتبر است' };
      if (user.mustVerifyLoginOtp || user.mustChangePassword) return { error: 'برای ورود اولیه از ایمیل استفاده کنید' };
      const error = await consumeOtp(user, code, ['registration', 'login'], transaction);
      if (error) return { error };
      if (!user.mobileVerified) await user.update({ mobileVerified: true }, { transaction });
      return { user };
    });
    if (result.error) return res.status(400).json({ error: result.error });
    logger.info({ userId: found.id }, 'OTP verified');
    res.json({ ok: true, token: signToken(result.user), user: sanitize(result.user) });
  } catch (e) { logger.error({ errorCode: e.name }, 'OTP verification failed'); serverError(res, e); }
};

// Send OTP for login (existing verified user)
exports.sendLoginOtp = async (req, res) => {
  try {
    const { mobile } = req.body;
    if (!mobile) return res.status(400).json({ error: 'شماره موبایل الزامی' });
    const cleanMobile = mobile.replace(/[\s\-]/g, '');
    const user = await User.findOne({ where: { mobile: cleanMobile, mobileVerified: true, role: 'client' } });
    if (!user) return res.status(404).json({ error: 'حسابی با این شماره یافت نشد' });
    if (user.mustVerifyLoginOtp || user.mustChangePassword) {
      return res.status(403).json({
        error: 'برای ورود اولیه از ایمیل و رمز عبور موقت استفاده کنید',
        code: 'EMERGENCY_ONBOARDING_REQUIRED',
      });
    }

    const dev = await generateAndSendOtp(cleanMobile, { userId: user.id, purpose: 'login', sourceIp: req.ip });
    res.json({ ok: true, ...dev });
  } catch (e) {
    if (e.name === 'OtpLimitError') logger.warn({ status: 429 }, 'OTP issuance throttled');
    else logger.error({ errorCode: e.name }, 'Authentication operation failed');
    serverError(res, e);
  }
};

// Email + password login (only after KYC — when email and password exist)
exports.clientLogin = async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ error: 'ایمیل و رمز عبور الزامی' });
    const normalizedEmail = String(email).trim();
    const user = await findLoginUser(normalizedEmail, ['client']);
    const hash = user?.passwordHash || dummyHash;
    const ok = await bcrypt.compare(password, hash);
    if (!user || !ok) return res.status(401).json({ error: 'ایمیل یا رمز عبور اشتباه' });

    if (user.mustVerifyLoginOtp || user.mustChangePassword) {
      const dev = user.mustVerifyLoginOtp
        ? await generateAndSendOtp(user.mobile, { userId: user.id, purpose: 'emergency_login', sourceIp: req.ip })
        : {};
      const stage = user.mustVerifyLoginOtp ? 'otp' : 'password';
      return res.json({
        ok: true,
        requiresOnboarding: true,
        stage,
        onboardingToken: signOnboardingToken(user, stage),
        mobileHint: user.mobile ? `${user.mobile.slice(0, 4)}***${user.mobile.slice(-2)}` : null,
        ...dev,
      });
    }
    res.json({ ok: true, token: signToken(user), user: sanitize(user) });
  } catch (e) {
    if (e.name === 'OtpLimitError') logger.warn({ status: 429 }, 'OTP issuance throttled');
    else logger.error({ errorCode: e.name }, 'Authentication operation failed');
    serverError(res, e);
  }
};

exports.resendEmergencyOtp = async (req, res) => {
  try {
    if (!req.user.mustVerifyLoginOtp) {
      return res.status(409).json({ error: 'تایید پیامکی این حساب قبلاً انجام شده است' });
    }
    const dev = await generateAndSendOtp(req.user.mobile, {
      userId: req.user.id,
      purpose: 'emergency_login',
      sourceIp: req.ip,
    });
    res.json({ ok: true, ...dev });
  } catch (e) { logger.error({ errorCode: e.name }, 'Authentication operation failed'); serverError(res, e); }
};

exports.verifyEmergencyOtp = async (req, res) => {
  try {
    const result = await lockedUser(req.user.id, async (user, transaction) => {
      if (!currentSession(req.onboardingToken, user) || !user.mustVerifyLoginOtp) return { error: 'تایید پیامکی قبلاً انجام شده یا جلسه نامعتبر است' };
      const error = await consumeOtp(user, req.body.code, 'emergency_login', transaction);
      if (error) return { error };
      await user.update({ mustVerifyLoginOtp: false, mobileVerified: true }, { transaction });
      return { user };
    });
    if (result.error) return res.status(400).json({ error: result.error });
    await audit({ actorId: req.user.id, action: 'user.emergency_onboarding.otp_verified', entity: 'user', entityId: req.user.id, ip: req.ip });
    res.json({ ok: true, stage: 'password', onboardingToken: signOnboardingToken(result.user, 'password') });
  } catch (e) { logger.error({ errorCode: e.name }, 'Onboarding OTP verification failed'); serverError(res, e); }
};

exports.completeEmergencyPassword = async (req, res) => {
  try {
    const { password, lastName } = req.body;
    const result = await lockedUser(req.user.id, async (user, transaction) => {
      if (!currentSession(req.onboardingToken, user) || user.mustVerifyLoginOtp || !user.mustChangePassword) return { error: 'جلسه راه‌اندازی حساب نامعتبر است' };
      if (await bcrypt.compare(password, user.passwordHash)) return { error: 'رمز جدید نباید با رمز موقت یکسان باشد' };
      await changeCredentials(user, { lastName, passwordHash: await bcrypt.hash(password, 10), mustChangePassword: false }, transaction);
      return { user };
    });
    if (result.error) return res.status(400).json({ error: result.error });
    await audit({ actorId: req.user.id, action: 'user.emergency_onboarding.completed', entity: 'user', entityId: req.user.id, ip: req.ip });
    disconnectSessions(req.app.locals.io, req.user.id, 'onboarding_completed');
    res.json({ ok: true, token: signToken(result.user), user: sanitize(result.user) });
  } catch (e) { logger.error({ errorCode: e.name }, 'Onboarding completion failed'); serverError(res, e); }
};

// Support/admin login
exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await findLoginUser(email, ['support', 'admin']);
    const ok = await bcrypt.compare(password, user?.passwordHash || dummyHash);
    if (!user || !ok) return res.status(401).json({ error: 'اطلاعات ورود اشتباه' });
    res.json({ ok: true, token: signToken(user), user: sanitize(user) });
  } catch (e) {
    if (e.name === 'OtpLimitError') logger.warn({ status: 429 }, 'OTP issuance throttled');
    else logger.error({ errorCode: e.name }, 'Authentication operation failed');
    serverError(res, e);
  }
};

exports.me = (req, res) => res.json({ user: sanitize(req.user) });
