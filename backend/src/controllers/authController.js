const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const { Op } = require('sequelize');
const { User, OtpCode } = require('../models');
const { sendOtp } = require('../lib/hamkaran');
const logger = require('../logger');

function signToken(user) {
  return jwt.sign({ sub: user.id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES || '7d',
  });
}
function sanitize(u) {
  const o = u.toJSON(); delete o.passwordHash; o._id = o.id; return o;
}

async function generateAndSendOtp(mobile) {
  const code = String(Math.floor(100000 + Math.random() * 900000));
  const ttl = parseInt(process.env.OTP_TTL_SECONDS || '300', 10);
  await OtpCode.create({ mobile, code, expiresAt: new Date(Date.now() + ttl * 1000) });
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
    if (user && user.mobileVerified) return res.status(409).json({ error: 'این شماره قبلاً ثبت شده. از بخش ورود استفاده کنید.' });

    if (!user) {
      user = await User.create({ firstName: firstName.trim(), lastName: lastName.trim(), mobile: cleanMobile, role: 'client' });
    } else {
      await user.update({ firstName: firstName.trim(), lastName: lastName.trim() });
    }

    const dev = await generateAndSendOtp(cleanMobile);
    res.json({ ok: true, userId: user.id, ...dev });
  } catch (e) { logger.error(e); res.status(500).json({ error: e.message }); }
};

// Step 2: Verify OTP — works for both registration and login
exports.verifyOtp = async (req, res) => {
  try {
    const { mobile, code } = req.body;
    if (!mobile || !code) return res.status(400).json({ error: 'شماره و کد الزامی' });
    const cleanMobile = mobile.replace(/[\s\-]/g, '');

    const otp = await OtpCode.findOne({
      where: { mobile: cleanMobile, code, consumed: false },
      order: [['createdAt', 'DESC']],
    });
    if (!otp) return res.status(400).json({ error: 'کد نامعتبر' });
    if (otp.expiresAt < new Date()) return res.status(400).json({ error: 'کد منقضی شده' });
    await otp.update({ consumed: true });

    let user = await User.findOne({ where: { mobile: cleanMobile } });
    if (!user) return res.status(404).json({ error: 'کاربر یافت نشد' });
    if (!user.mobileVerified) await user.update({ mobileVerified: true });

    logger.info({ userId: user.id }, 'OTP verified');
    res.json({ ok: true, token: signToken(user), user: sanitize(user) });
  } catch (e) { res.status(500).json({ error: e.message }); }
};

// Send OTP for login (existing verified user)
exports.sendLoginOtp = async (req, res) => {
  try {
    const { mobile } = req.body;
    if (!mobile) return res.status(400).json({ error: 'شماره موبایل الزامی' });
    const cleanMobile = mobile.replace(/[\s\-]/g, '');
    const user = await User.findOne({ where: { mobile: cleanMobile, mobileVerified: true } });
    if (!user) return res.status(404).json({ error: 'حسابی با این شماره یافت نشد' });

    const dev = await generateAndSendOtp(cleanMobile);
    res.json({ ok: true, ...dev });
  } catch (e) { res.status(500).json({ error: e.message }); }
};

// Email + password login (only after KYC — when email and password exist)
exports.clientLogin = async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ error: 'ایمیل و رمز عبور الزامی' });
    const user = await User.findOne({ where: { email, role: 'client' } });
    const hash = user?.passwordHash || '$2a$10$invalidinvalidinvalidinvalidinvalidinvalidinvalidinvalid';
    const ok = await bcrypt.compare(password, hash);
    if (!user || !ok) return res.status(401).json({ error: 'ایمیل یا رمز عبور اشتباه' });
    res.json({ ok: true, token: signToken(user), user: sanitize(user) });
  } catch (e) { res.status(500).json({ error: e.message }); }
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
  } catch (e) { res.status(500).json({ error: e.message }); }
};

exports.me = (req, res) => res.json({ user: sanitize(req.user) });
