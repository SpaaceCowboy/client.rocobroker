const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const { Op } = require('sequelize');
const { User, OtpCode } = require('../models');
const { sendOtp } = require('../lib/hamkaran');
const { audit } = require('../lib/audit');
const logger = require('../logger');
const { serverError } = require('../lib/errors');

function signToken(user) {
  return jwt.sign({ sub: user.id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES || '7d',
  });
}
function signOnboardingToken(user, stage) {
  return jwt.sign(
    { sub: user.id, role: user.role, scope: 'emergency_onboarding', stage },
    process.env.JWT_SECRET,
    { expiresIn: process.env.ONBOARDING_TOKEN_EXPIRES || '10m' },
  );
}
function sanitize(u) {
  const o = u.toJSON(); delete o.passwordHash; o._id = o.id; return o;
}

async function generateAndSendOtp(mobile, { userId = null, purpose = null } = {}) {
  const code = String(Math.floor(100000 + Math.random() * 900000));
  const ttl = parseInt(process.env.OTP_TTL_SECONDS || '300', 10);
  if (userId && purpose) {
    await OtpCode.update(
      { consumed: true },
      { where: { userId, purpose, consumed: false } },
    );
  }
  await OtpCode.create({
    mobile,
    code,
    userId,
    purpose,
    expiresAt: new Date(Date.now() + ttl * 1000),
  });
  await sendOtp(mobile, code);
  const devReveal = process.env.NODE_ENV !== 'production' ? { devCode: code } : {};
  return devReveal;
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
    if (user && (user.mustVerifyLoginOtp || user.mustChangePassword)) {
      return res.status(409).json({
        error: 'این حساب از قبل ایجاد شده است؛ برای ورود اولیه از ایمیل استفاده کنید',
        code: 'EMERGENCY_ONBOARDING_REQUIRED',
      });
    }
    if (user && user.mobileVerified) return res.status(409).json({ error: 'این شماره قبلاً ثبت شده. از بخش ورود استفاده کنید.' });

    if (!user) {
      user = await User.create({ firstName: firstName.trim(), lastName: lastName.trim(), mobile: cleanMobile, role: 'client' });
    } else {
      await user.update({ firstName: firstName.trim(), lastName: lastName.trim() });
    }

    const dev = await generateAndSendOtp(cleanMobile, { userId: user.id, purpose: 'registration' });
    res.json({ ok: true, userId: user.id, ...dev });
  } catch (e) { logger.error(e); serverError(res, e); }
};

// Step 2: Verify OTP — works for both registration and login
exports.verifyOtp = async (req, res) => {
  try {
    const { mobile, code } = req.body;
    if (!mobile || !code) return res.status(400).json({ error: 'شماره و کد الزامی' });
    const cleanMobile = mobile.replace(/[\s\-]/g, '');

    const user = await User.findOne({ where: { mobile: cleanMobile } });
    if (!user) return res.status(404).json({ error: 'کاربر یافت نشد' });
    if (user.mustVerifyLoginOtp || user.mustChangePassword) {
      return res.status(403).json({
        error: 'برای ورود اولیه از ایمیل و رمز عبور موقت استفاده کنید',
        code: 'EMERGENCY_ONBOARDING_REQUIRED',
      });
    }

    const otp = await OtpCode.findOne({
      where: {
        mobile: cleanMobile,
        code,
        consumed: false,
        purpose: { [Op.in]: ['registration', 'login'] },
      },
      order: [['createdAt', 'DESC']],
    });
    if (!otp) return res.status(400).json({ error: 'کد نامعتبر' });
    if (otp.expiresAt < new Date()) return res.status(400).json({ error: 'کد منقضی شده' });
    await otp.update({ consumed: true });

    if (!user.mobileVerified) await user.update({ mobileVerified: true });

    logger.info({ userId: user.id }, 'OTP verified');
    res.json({ ok: true, token: signToken(user), user: sanitize(user) });
  } catch (e) { serverError(res, e); }
};

// Send OTP for login (existing verified user)
exports.sendLoginOtp = async (req, res) => {
  try {
    const { mobile } = req.body;
    if (!mobile) return res.status(400).json({ error: 'شماره موبایل الزامی' });
    const cleanMobile = mobile.replace(/[\s\-]/g, '');
    const user = await User.findOne({ where: { mobile: cleanMobile, mobileVerified: true } });
    if (!user) return res.status(404).json({ error: 'حسابی با این شماره یافت نشد' });
    if (user.mustVerifyLoginOtp || user.mustChangePassword) {
      return res.status(403).json({
        error: 'برای ورود اولیه از ایمیل و رمز عبور موقت استفاده کنید',
        code: 'EMERGENCY_ONBOARDING_REQUIRED',
      });
    }

    const dev = await generateAndSendOtp(cleanMobile, { userId: user.id, purpose: 'login' });
    res.json({ ok: true, ...dev });
  } catch (e) { serverError(res, e); }
};

// Email + password login (only after KYC — when email and password exist)
exports.clientLogin = async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ error: 'ایمیل و رمز عبور الزامی' });
    const normalizedEmail = String(email).trim();
    const user = await User.findOne({ where: { email: { [Op.iLike]: normalizedEmail }, role: 'client' } });
    const hash = user?.passwordHash || '$2a$10$invalidinvalidinvalidinvalidinvalidinvalidinvalidinvalid';
    const ok = await bcrypt.compare(password, hash);
    if (!user || !ok) return res.status(401).json({ error: 'ایمیل یا رمز عبور اشتباه' });

    if (user.mustVerifyLoginOtp || user.mustChangePassword) {
      const dev = user.mustVerifyLoginOtp
        ? await generateAndSendOtp(user.mobile, { userId: user.id, purpose: 'emergency_login' })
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
  } catch (e) { serverError(res, e); }
};

exports.resendEmergencyOtp = async (req, res) => {
  try {
    if (!req.user.mustVerifyLoginOtp) {
      return res.status(409).json({ error: 'تایید پیامکی این حساب قبلاً انجام شده است' });
    }
    const dev = await generateAndSendOtp(req.user.mobile, {
      userId: req.user.id,
      purpose: 'emergency_login',
    });
    res.json({ ok: true, ...dev });
  } catch (e) { logger.error(e); serverError(res, e); }
};

exports.verifyEmergencyOtp = async (req, res) => {
  try {
    const code = String(req.body.code || '').trim();
    if (!/^\d{6}$/.test(code)) return res.status(400).json({ error: 'کد تایید نامعتبر است' });
    if (!req.user.mustVerifyLoginOtp) {
      return res.status(409).json({ error: 'تایید پیامکی این حساب قبلاً انجام شده است' });
    }

    const otp = await OtpCode.findOne({
      where: { userId: req.user.id, purpose: 'emergency_login', consumed: false },
      order: [['createdAt', 'DESC']],
    });
    if (!otp) return res.status(400).json({ error: 'کد تایید یافت نشد یا قبلاً استفاده شده است' });
    if (otp.expiresAt < new Date()) {
      await otp.update({ consumed: true });
      return res.status(400).json({ error: 'کد منقضی شده است' });
    }
    if (otp.attemptCount >= 5) {
      await otp.update({ consumed: true });
      return res.status(429).json({ error: 'تعداد تلاش‌ها بیش از حد مجاز است؛ کد جدید دریافت کنید' });
    }
    if (otp.code !== code) {
      const attempts = otp.attemptCount + 1;
      await otp.update({ attemptCount: attempts, consumed: attempts >= 5 });
      return res.status(400).json({ error: 'کد تایید اشتباه است' });
    }

    await otp.update({ consumed: true });
    await req.user.update({ mustVerifyLoginOtp: false, mobileVerified: true });
    await audit({
      actorId: req.user.id,
      action: 'user.emergency_onboarding.otp_verified',
      entity: 'user',
      entityId: req.user.id,
      details: { userId: req.user.id, importBatchId: req.user.emergencyImportBatchId },
      ip: req.ip,
    });

    res.json({
      ok: true,
      stage: 'password',
      onboardingToken: signOnboardingToken(req.user, 'password'),
    });
  } catch (e) { logger.error(e); serverError(res, e); }
};

exports.completeEmergencyPassword = async (req, res) => {
  try {
    const { password, passwordConfirm } = req.body;
    const lastName = String(req.body.lastName || '').trim();
    if (lastName.length < 2) {
      return res.status(400).json({ error: 'نام خانوادگی باید حداقل ۲ کاراکتر باشد' });
    }
    if (typeof password !== 'string' || password.length < 8) {
      return res.status(400).json({ error: 'رمز عبور جدید باید حداقل ۸ کاراکتر باشد' });
    }
    if (password !== passwordConfirm) return res.status(400).json({ error: 'تکرار رمز عبور مطابقت ندارد' });
    if (req.user.mustVerifyLoginOtp) {
      return res.status(403).json({ error: 'ابتدا تایید پیامکی را تکمیل کنید' });
    }
    if (!req.user.mustChangePassword) {
      return res.status(409).json({ error: 'تغییر اجباری رمز عبور قبلاً تکمیل شده است' });
    }
    if (req.user.passwordHash && await bcrypt.compare(password, req.user.passwordHash)) {
      return res.status(400).json({ error: 'رمز عبور جدید نباید با رمز عبور موقت یکسان باشد' });
    }

    await req.user.update({
      lastName,
      passwordHash: await bcrypt.hash(password, 10),
      mustChangePassword: false,
    });
    await audit({
      actorId: req.user.id,
      action: 'user.emergency_onboarding.completed',
      entity: 'user',
      entityId: req.user.id,
      details: {
        userId: req.user.id,
        importBatchId: req.user.emergencyImportBatchId,
        lastNameProvided: true,
      },
      ip: req.ip,
    });

    res.json({ ok: true, token: signToken(req.user), user: sanitize(req.user) });
  } catch (e) { logger.error(e); serverError(res, e); }
};

// Support/admin login
exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ where: { email, role: { [Op.in]: ['support', 'admin'] } } });
    if (!user || !user.passwordHash) return res.status(401).json({ error: 'اطلاعات ورود اشتباه' });
    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) return res.status(401).json({ error: 'اطلاعات ورود اشتباه' });
    res.json({ ok: true, token: signToken(user), user: sanitize(user) });
  } catch (e) { serverError(res, e); }
};

exports.me = (req, res) => res.json({ user: sanitize(req.user) });
