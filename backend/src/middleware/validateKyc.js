const { Op } = require('sequelize');
const v = require('../lib/validation');
const { User } = require('../models');
const { cleanup } = require('./fileValidator');
const { serverError } = require('../lib/errors');
const logger = require('../logger');

async function validateKyc(req, res, next) {
  const reject = async error => { await cleanup(req); return res.status(400).json({ error }); };
  try {
    const body = req.body || {};
    if (!['new', 'existing'].includes(body.flow)) return reject('نوع حساب نامعتبر است');
    if (!v.isValidName(body.firstName) || !v.isValidName(body.lastName)) return reject('نام و نام خانوادگی باید بین ۲ تا ۵۰ حرف باشند');
    body.firstName = body.firstName.trim(); body.lastName = body.lastName.trim();
    body.nationalId = v.toAscii(body.nationalId).replace(/[\s-]/g, '');
    if (!v.isValidNationalId(body.nationalId)) return reject('کد ملی نامعتبر است');
    body.email = v.normalizeEmail(body.email);
    if (!v.isValidEmail(body.email)) return reject('ایمیل نامعتبر است');
    if (!v.isValidPassword(body.password)) return reject('رمز عبور باید حداقل ۸ کاراکتر و حداکثر ۷۲ بایت باشد');
    if (body.password !== body.passwordConfirm) return reject('رمز عبور و تکرار آن یکسان نیست');
    if (body.country !== undefined && (typeof body.country !== 'string' || body.country.length > 100)) return reject('کشور نامعتبر است');
    if (body.address !== undefined && (typeof body.address !== 'string' || body.address.length > 2000)) return reject('نشانی نامعتبر است');
    if (body.birthDate && !v.validBirthDate(body.birthDate)) return reject('تاریخ تولد نامعتبر است');
    if (body.gender && !['male', 'female', 'other'].includes(body.gender)) return reject('جنسیت نامعتبر است');
    if (body.flow === 'new') {
      if (typeof body.country !== 'string' || !body.country.trim() || body.country.length > 100) return reject('کشور نامعتبر است');
      if (typeof body.address !== 'string' || !body.address.trim() || body.address.length > 2000) return reject('نشانی نامعتبر است');
      if (!v.validBirthDate(body.birthDate)) return reject('تاریخ تولد نامعتبر است');
    }
    if (body.rocoAccountNumber !== undefined) {
      if (typeof body.rocoAccountNumber !== 'string' || body.rocoAccountNumber.length > 100) return reject('شماره حساب نامعتبر است');
      body.rocoAccountNumber = v.toAscii(body.rocoAccountNumber).trim();
    }
    for (const field of ['idCardFront', 'idCardBack', 'selfieWithId']) {
      const file = req.files?.[field]?.[0];
      if (!file || !['image/png', 'image/jpeg', 'image/webp'].includes(file.mimetype)) return reject('هر سه تصویر احراز هویت با فرمت PNG، JPEG یا WebP الزامی است');
    }
    const duplicate = await User.findOne({ where: { [Op.and]: [v.emailWhere(body.email)], id: { [Op.ne]: req.user.id } }, attributes: ['id'] });
    if (duplicate) return reject('این ایمیل قبلاً ثبت شده است');
    if (req.path === '/submit' && req.user.kycStatus !== 'not_submitted') return reject('برای این حساب قبلاً درخواست احراز هویت ثبت شده است');
    if (req.path === '/resubmit' && req.user.kycStatus !== 'rejected') return reject('ارسال مجدد فقط پس از رد درخواست ممکن است');
    next();
  } catch (error) {
    await cleanup(req);
    logger.error({ errorCode: error.name }, 'KYC validation failed');
    serverError(res, error);
  }
}
module.exports = { validateKyc };
