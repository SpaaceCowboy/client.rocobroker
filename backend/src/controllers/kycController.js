const bcrypt = require('bcryptjs');
const { Kyc, User } = require('../models');
const logger = require('../logger');
const { audit } = require('../lib/audit');
const { notify, staffUserIds } = require('../lib/notify');
const {uploadFile} = require('../lib/storage');
const { serverError } = require('../lib/errors');

function attachId(obj) {
  if (!obj) return obj;
  const o = obj.toJSON ? obj.toJSON() : obj;
  o._id = o.id; if (o.user) o.user._id = o.user.id; return o;
}

async function saveSubmission(req, res, expectedStatus) {
  let committed = false;
  try {
    const { lockedUser } = require('../lib/otp');
    const { currentSession, changeCredentials, signToken, disconnectSessions } = require('../lib/sessions');
    const { emailWhere } = require('../lib/validation');
    const { Op } = require('sequelize');
    const { cleanup } = require('../middleware/fileValidator');
    const data = {};
    for (const field of ['flow', 'firstName', 'lastName', 'nationalId', 'email', 'rocoAccountNumber', 'gender', 'birthDate', 'country', 'address']) {
      if (req.body[field] !== undefined) data[field] = req.body[field];
    }
    const files = {};
    for (const field of ['idCardFront', 'idCardBack', 'selfieWithId']) files[field] = await uploadFile(req.files[field][0]);
    const result = await lockedUser(req.user.id, async (user, transaction) => {
      if (user.kycStatus !== expectedStatus || !currentSession(req.authPayload, user)) return { error: 'وضعیت حساب تغییر کرده است؛ صفحه را تازه‌سازی کنید' };
      const duplicate = await User.findOne({ where: { [Op.and]: [emailWhere(data.email)], id: { [Op.ne]: user.id } }, transaction });
      if (duplicate) return { error: 'این ایمیل قبلاً ثبت شده است' };
      await changeCredentials(user, {
        ...data, birthDate: data.birthDate || null,
        passwordHash: await bcrypt.hash(req.body.password, 10), kycStatus: 'pending',
      }, transaction);
      const kyc = await Kyc.create({ userId: user.id, flow: data.flow, data, ...files, status: 'pending' }, { transaction });
      return { kyc, user };
    });
    if (result.error) { await cleanup(req); return res.status(409).json({ error: result.error }); }
    committed = true;
    const action = expectedStatus === 'rejected' ? 'kyc.resubmitted' : 'kyc.submitted';
    await audit({ actorId: req.user.id, action, entity: 'kyc', entityId: result.kyc.id, details: { flow: data.flow }, ip: req.ip });
    const io = req.app.locals.io;
    if (io) io.to('staff').emit('dashboard:update', { type: 'kyc' });
    disconnectSessions(io, req.user.id, 'kyc_credentials_updated');
    try {
      await notify({ userIds: await staffUserIds(), type: 'kyc', title: 'درخواست احراز هویت',
        body: [data.firstName, data.lastName].join(' '), entityType: 'kyc', entityId: result.kyc.id, link: '/dashboard?tab=kyc' });
    } catch (error) { logger.warn({ errorCode: error.name }, 'KYC saved; staff notification failed'); }
    res.json({ ok: true, kyc: attachId(result.kyc), token: signToken(result.user) });
  } catch (error) {
    const { cleanup } = require('../middleware/fileValidator');
    if (!committed) await cleanup(req);
    if (error.name === 'SequelizeUniqueConstraintError') return res.status(409).json({ error: 'اطلاعات هویتی تکراری است' });
    logger.error({ errorCode: error.name }, 'KYC submission failed'); serverError(res, error);
  }
}
exports.submit = (req, res) => saveSubmission(req, res, 'not_submitted');
exports.resubmit = (req, res) => saveSubmission(req, res, 'rejected');

exports.mine = async (req, res) => {
  const kyc = await Kyc.findOne({ where: { userId: req.user.id }, order: [['createdAt', 'DESC']] });
  res.json({ kyc: attachId(kyc) });
};

exports.byUser = async (req, res) => {
  const rows = await Kyc.findAll({
    where: { userId: req.params.userId },
    order: [['createdAt', 'DESC']],
  });
  res.json({ ok: true, submissions: rows.map(attachId) });
};

exports.list = async (req, res) => {
  const status = req.query.status || 'pending';
  const page = Math.max(1, Math.trunc(Number(req.query.page)) || 1);
  const limit = Math.min(100, Math.max(1, Math.trunc(Number(req.query.limit)) || 50));
  const offset = (page - 1) * limit;
  const { count, rows } = await Kyc.findAndCountAll({
    where: { status }, include: [{ model: User, as: 'user' }],
    order: [['createdAt', status === 'pending' ? 'ASC' : 'DESC'], ['id', 'ASC']], limit, offset,
  });
  res.json({ items: rows.map(attachId), total: count, page: +page, limit: +limit });
};

exports.getOne = async (req, res) => {
  try {
  const kyc = await Kyc.findByPk(req.params.id, { include: [{ model: User, as: 'user' }] });
  if (!kyc) return res.status(404).json({ error: 'درخواست یافت نشد' });
  res.json({ ok: true, kyc: attachId(kyc) });
  } catch (error) { serverError(res, error); }
};

exports.review = async (req, res) => {
  const { decision, reason } = req.body;
  if (!['approved', 'rejected'].includes(decision)) return res.status(400).json({ error: 'تصمیم نامعتبر' });

  // Conditional update on status='pending' is the race guard: only one of two
  // concurrent reviewers can win. The loser gets affected=0 and a 409. Without
  // this, both wrote audit + sent the client conflicting notifications.
  const [affected, rows] = await Kyc.update(
    {
      status: decision,
      reviewedById: req.user.id,
      reviewedAt: new Date(),
      rejectionReason: decision === 'rejected' ? (reason || 'مشخص نشده') : null,
    },
    { where: { id: req.params.id, status: 'pending' }, returning: true },
  );
  if (affected === 0) {
    const existing = await Kyc.findByPk(req.params.id);
    if (!existing) return res.status(404).json({ error: 'یافت نشد' });
    return res.status(409).json({ error: 'این درخواست قبلاً بررسی شده' });
  }
  const kyc = rows[0];
  await User.update({ kycStatus: decision }, { where: { id: kyc.userId } });
  const io = req.app.locals.io;
  if (io) io.to(kyc.userId).emit('kyc:result', { status: decision, reason: reason || null });
  await audit({
    actorId: req.user.id, action: 'kyc.' + decision,
    entity: 'kyc', entityId: kyc.id,
    details: { userId: kyc.userId, reason: reason || null },
    ip: req.ip,
  });
  // #8: notify dashboard via socket
  if (io) io.to('staff').emit('dashboard:update', { type: 'kyc' });

  await notify({
    userIds: [kyc.userId],
    type: 'kyc',
    title: decision === 'approved' ? 'احراز هویت تایید شد' : 'احراز هویت رد شد',
    body: decision === 'rejected' ? (reason || 'لطفاً مدارک را اصلاح و مجدداً ارسال کنید') : 'به سرویس‌های روکو دسترسی دارید',
    entityType: 'kyc',
    entityId: kyc.id,
    link: decision === 'rejected' ? '/kyc' : '/',
  });

  res.json({ ok: true, kyc: attachId(kyc) });
};
