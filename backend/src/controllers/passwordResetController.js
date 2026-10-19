const crypto = require('node:crypto');
const bcrypt = require('bcryptjs');
const { Op } = require('sequelize');
const { User, PasswordReset, OtpCode } = require('../models');
const { sendEmail } = require('../lib/email');
const { lockedUser } = require('../lib/otp');
const { changeCredentials, disconnectSessions } = require('../lib/sessions');
const { emailWhere } = require('../lib/validation');
const { audit } = require('../lib/audit');
const logger = require('../logger');
const { serverError } = require('../lib/errors');

exports.requestReset = async (req, res) => {
  try {
    const message = { ok: true, message: 'اگر این ایمیل در سیستم ثبت شده باشد، لینک بازنشانی ارسال خواهد شد.' };
    const users = await User.findAll({ where: { [Op.and]: [emailWhere(req.body.email)], role: 'client' }, limit: 2 });
    if (users.length !== 1) return res.json(message);
    const user = users[0];
    const token = crypto.randomBytes(32).toString('hex');
    const reset = await PasswordReset.create({ userId: user.id, token, expiresAt: new Date(Date.now() + 3600000) });
    const resetUrl = (process.env.CLIENT_ORIGIN || 'http://localhost:3000') + '/reset-password?token=' + token;
    try {
      await sendEmail({ to: user.email, subject: 'بازنشانی رمز عبور — روکو بروکر',
        html: '<div dir="rtl"><p>برای بازنشانی رمز عبور روی پیوند زیر کلیک کنید. این پیوند یک ساعت اعتبار دارد.</p><a href="' + resetUrl + '">بازنشانی رمز عبور</a></div>' });
    } catch (error) {
      await reset.update({ used: true });
      throw error;
    }
    res.json({ ...message, ...(process.env.NODE_ENV === 'production' ? {} : { devToken: token, devUrl: resetUrl }) });
  } catch (error) { logger.error({ errorCode: error.name }, 'Reset request failed'); serverError(res, error); }
};

exports.resetPassword = async (req, res) => {
  try {
    const { token, password } = req.body;
    const candidate = await PasswordReset.findOne({ where: { token } });
    if (!candidate) return res.status(400).json({ error: 'لینک نامعتبر یا منقضی شده است' });
    const success = await lockedUser(candidate.userId, async (user, transaction) => {
      if (!user) return false;
      const reset = await PasswordReset.findOne({ where: { token, userId: user.id, used: false, expiresAt: { [Op.gt]: new Date() } }, transaction, lock: transaction.LOCK.UPDATE });
      if (!reset) return false;
      await changeCredentials(user, { passwordHash: await bcrypt.hash(password, 10) }, transaction);
      await PasswordReset.update({ used: true }, { where: { userId: user.id, used: false }, transaction });
      await OtpCode.update({ consumed: true }, { where: { userId: user.id, consumed: false }, transaction });
      return true;
    });
    if (!success) return res.status(400).json({ error: 'لینک نامعتبر یا منقضی شده است' });
    disconnectSessions(req.app.locals.io, candidate.userId, 'password_reset');
    await audit({ actorId: candidate.userId, action: 'user.password_reset', entity: 'user', entityId: candidate.userId, ip: req.ip });
    res.json({ ok: true, message: 'رمز عبور تغییر کرد. اکنون وارد شوید.' });
  } catch (error) { logger.error({ errorCode: error.name }, 'Password reset failed'); serverError(res, error); }
};
