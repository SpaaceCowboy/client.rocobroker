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

// Never persist credentials inside Kyc.data — they only belong on User.passwordHash.
function stripSecrets(body) {
  const { password, passwordConfirm, ...safe } = body || {};
  return safe;
}

exports.submit = async (req, res) => {
  try {
    const { flow, firstName, lastName, nationalId, email, password, passwordConfirm,
            rocoAccountNumber, gender, birthDate, country, address } = req.body;

    if (!flow || !['existing', 'new'].includes(flow))
      return res.status(400).json({ error: 'نوع حساب مشخص نشده' });
    if (!firstName || !lastName || !nationalId)
      return res.status(400).json({ error: 'نام، نام خانوادگی و کد ملی الزامی', });
    if (!email) return res.status(400).json({ error: 'ایمیل الزامی' });
    if (!password || password.length < 8)
      return res.status(400).json({ error: 'رمز عبور حداقل ۸ کاراکتر' });
    if (password !== passwordConfirm)
      return res.status(400).json({ error: 'رمز عبور و تکرار یکسان نیست' });

    // Check email uniqueness (skip if same user already has this email)
    const existingEmail = await User.findOne({ where: { email } });
    if (existingEmail && existingEmail.id !== req.user.id)
      return res.status(409).json({ error: 'این ایمیل قبلاً ثبت شده' });

    // Update user profile + set email + password 

    
    const profileFields = {
      flow, firstName, lastName, nationalId, email,
      passwordHash: await bcrypt.hash(password, 10),
    };
    if (flow === 'existing') profileFields.rocoAccountNumber = rocoAccountNumber;
    else Object.assign(profileFields, { gender, birthDate: birthDate || null, country, address });
    await req.user.update(profileFields);

    const kyc = await Kyc.create({
      userId: req.user.id, flow, data: stripSecrets(req.body),
      idCardFront: req.files?.idCardFront ? await uploadFile(req.files.idCardFront[0]) : null,
      idCardBack: req.files?.idCardBack ? await uploadFile(req.files.idCardBack[0]) : null,
      selfieWithId: req.files?.selfieWithId ? await uploadFile(req.files.selfieWithId[0]): null,
      status: 'pending',
    });
    await req.user.update({ kycStatus: 'pending' });
    logger.info({ userId: req.user.id }, 'KYC submitted with email+password');
    await audit({
      actorId: req.user.id, action: 'kyc.submitted',
      entity: 'kyc', entityId: kyc.id,
      details: { flow },
      ip: req.ip,
    });
  const io = req.app.locals.io; if (io) io.to('staff').emit('dashboard:update', { type: 'kyc' });
    const userName = [firstName, lastName].filter(Boolean).join(' ') || 'کاربر';
    await notify({
      userIds: await staffUserIds(),
      type: 'kyc',
      title: 'درخواست احراز هویت جدید',
      body: userName,
      entityType: 'kyc',
      entityId: kyc.id,
      link: '/dashboard?tab=kyc',
    });
    res.json({ ok: true, kyc: attachId(kyc) });
  } catch (e) { logger.error(e); serverError(res, e); }
};

exports.resubmit = async (req, res) => {
  try {
    if (req.user.kycStatus !== 'rejected')
      return res.status(400).json({ error: 'فقط در صورت رد شدن' });
    const kyc = await Kyc.create({
      userId: req.user.id, flow: req.user.flow || 'new', data: stripSecrets(req.body),
      idCardFront: req.files?.idCardFront ? await uploadFile(req.files.idCardFront[0]) : null,
      idCardBack: req.files?.idCardBack ? await uploadFile(req.files.idCardBack[0]) : null,
      selfieWithId: req.files?.selfieWithId ? await uploadFile(req.files.selfieWithId[0]): null,
      status: 'pending',
    });
    await User.update({ kycStatus: 'pending' }, { where: { id: req.user.id } });
    await audit({
      actorId: req.user.id, action: 'kyc.resubmitted',
      entity: 'kyc', entityId: kyc.id,
      details: { flow: kyc.flow },
      ip: req.ip,
    });
    const userName = [req.user.firstName, req.user.lastName].filter(Boolean).join(' ') || 'کاربر';
    await notify({
      userIds: await staffUserIds(),
      type: 'kyc',
      title: 'ارسال مجدد احراز هویت',
      body: userName,
      entityType: 'kyc',
      entityId: kyc.id,
      link: '/dashboard?tab=kyc',
    });
    res.json({ ok: true, kyc: attachId(kyc) });
  } catch (e) { logger.error(e); serverError(res, e); }
};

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
  const { status = 'pending', page = 1, limit = 50 } = req.query;
  const offset = (Math.max(1, +page) - 1) * +limit;
  const { count, rows } = await Kyc.findAndCountAll({
    where: { status }, include: [{ model: User, as: 'user' }],
    order: [['createdAt', 'DESC']], limit: +limit, offset,
  });
  res.json({ items: rows.map(attachId), total: count, page: +page, limit: +limit });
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
