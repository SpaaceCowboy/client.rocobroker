const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const { User, PasswordReset } = require('../models');
const { sendEmail } = require('../lib/email');
const { Op } = require('sequelize');
const logger = require('../logger');
const { serverError } = require('../lib/errors');

exports.requestReset = async (req, res) => {
  try {
    const { email } = req.body;
    const msg = { ok: true, message: 'اگر این ایمیل در سیستم ثبت شده باشد، لینک بازنشانی ارسال خواهد شد.' };
    if (!email) return res.json(msg);
    const user = await User.findOne({ where: { email, role: 'client' } });
    if (!user) return res.json(msg);
    const token = crypto.randomBytes(32).toString('hex');
    await PasswordReset.create({ userId: user.id, token, expiresAt: new Date(Date.now() + 3600000) });
    const resetUrl = (process.env.CLIENT_ORIGIN || 'http://localhost:3000') + '/reset-password?token=' + token;
    await sendEmail({
      to: email, subject: 'بازنشانی رمز عبور — روکو بروکر',
      html: '<div dir="rtl" style="font-family:Tahoma,sans-serif;padding:24px"><h2>بازنشانی رمز عبور</h2><p>برای تغییر رمز عبور روی لینک زیر کلیک کنید:</p><p><a href="' + resetUrl + '">' + resetUrl + '</a></p><p>این لینک تا ۱ ساعت معتبر است.</p></div>',
    });
    const dev = process.env.NODE_ENV !== 'production' ? { devToken: token, devUrl: resetUrl } : {};
    res.json({ ...msg, ...dev });
  } catch (e) { logger.error(e, 'Reset request failed'); serverError(res, e); }
};

exports.resetPassword = async (req, res) => {
  try {
    const { token, password, passwordConfirm } = req.body;
    if (!token) return res.status(400).json({ error: 'توکن الزامی' });
    if (!password || password.length < 8) return res.status(400).json({ error: 'رمز عبور حداقل ۸ کاراکتر' });
    if (password !== passwordConfirm) return res.status(400).json({ error: 'رمز عبور و تکرار یکسان نیست' });
    const reset = await PasswordReset.findOne({
      where: { token, used: false, expiresAt: { [Op.gt]: new Date() } },
      include: [{ model: User, as: 'user' }],
    });
    if (!reset) return res.status(400).json({ error: 'لینک نامعتبر یا منقضی شده' });
    await reset.user.update({ passwordHash: await bcrypt.hash(password, 10) });
    await PasswordReset.update({ used: true }, { where: { userId: reset.userId, used: false } });
    res.json({ ok: true, message: 'رمز عبور تغییر کرد. اکنون وارد شوید.' });
  } catch (e) { logger.error(e, 'Reset failed'); serverError(res, e); }
};
