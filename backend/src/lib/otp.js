const { randomInt } = require('node:crypto');
const { sequelize, User, OtpCode } = require('../models');
const { sendOtp } = require('./hamkaran');
const { AuthRateLimitStore } = require('./authRateLimitStore');
const { OtpLimitError } = require('./errors');
const sendBudget = new AuthRateLimitStore('otp-issuance-user');
sendBudget.init({ windowMs: 5 * 60_000 });
const ipSendBudget = new AuthRateLimitStore('otp-issuance-ip');
ipSendBudget.init({ windowMs: 60 * 60_000 });

async function lockedUser(userId, callback) {
  return sequelize.transaction(async transaction => {
    const user = await User.findByPk(userId, { transaction, lock: transaction.LOCK.UPDATE });
    return callback(user, transaction);
  });
}

async function issueOtp(mobile, { userId, purpose, sourceIp }) {
  // Covers codes issued implicitly by successful imported-client logins too.
  const budget = await sendBudget.increment(userId);
  if (budget.totalHits > 3) throw new OtpLimitError(Math.max(1, Math.ceil((budget.resetTime.getTime() - Date.now()) / 1000)));
  if (sourceIp) {
    const networkBudget = await ipSendBudget.increment(sourceIp);
    if (networkBudget.totalHits > 300) throw new OtpLimitError(Math.max(1, Math.ceil((networkBudget.resetTime.getTime() - Date.now()) / 1000)));
  }
  const ttl = Math.max(60, Math.min(Number(process.env.OTP_TTL_SECONDS) || 300, 600));
  const code = String(randomInt(100000, 1000000));
  const otp = await lockedUser(userId, async (user, transaction) => {
    if (!user) throw new Error('OTP user does not exist');
    const { Op } = require('sequelize');
    const purposes = ['registration', 'login'].includes(purpose) ? ['registration', 'login'] : [purpose];
    await OtpCode.update({ consumed: true }, { where: { userId, purpose: { [Op.in]: purposes }, consumed: false }, transaction });
    return OtpCode.create({ mobile, code, userId, purpose, expiresAt: new Date(Date.now() + ttl * 1000) }, { transaction });
  });
  try { await sendOtp(mobile, code); }
  catch (error) { await otp.update({ consumed: true }); throw error; }
  return process.env.NODE_ENV === 'production' ? {} : { devCode: code };
}

// Call while holding the user's row lock. Failed attempts commit too.
async function consumeOtp(user, code, purpose, transaction, mobile = user.mobile) {
  const purposes = Array.isArray(purpose) ? purpose : [purpose];
  const { Op } = require('sequelize');
  const otp = await OtpCode.findOne({
    where: { userId: user.id, mobile, purpose: { [Op.in]: purposes }, consumed: false },
    order: [['createdAt', 'DESC'], ['id', 'DESC']], transaction, lock: transaction.LOCK.UPDATE,
  });
  if (!otp) return 'کد تایید یافت نشد یا قبلاً استفاده شده است';
  if (otp.expiresAt <= new Date() || otp.attemptCount >= 5) {
    await otp.update({ consumed: true }, { transaction });
    return 'کد منقضی شده است؛ کد جدید دریافت کنید';
  }
  if (otp.code !== code) {
    const attempts = otp.attemptCount + 1;
    await otp.update({ attemptCount: attempts, consumed: attempts >= 5 }, { transaction });
    return attempts >= 5 ? 'تعداد تلاش‌های این کد بیش از حد مجاز است؛ کد جدید دریافت کنید' : 'کد تایید اشتباه است';
  }
  await otp.update({ consumed: true }, { transaction });
  return null;
}
module.exports = { lockedUser, issueOtp, consumeOtp };
