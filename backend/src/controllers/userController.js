const { Op } = require('sequelize');
const bcrypt = require('bcryptjs');
const v = require('../lib/validation');
const { lockedUser, issueOtp, consumeOtp } = require('../lib/otp');
const { signToken, currentSession, changeCredentials, disconnectSessions } = require('../lib/sessions');
const { User, AuditLog, ClientAccount, Ticket, sequelize } = require('../models');
const logger = require('../logger');
const { audit } = require('../lib/audit');
const { notify, staffUserIds } = require('../lib/notify');
const { canonicalAccountType, CLIENT_ACCOUNT_TYPES } = require('../lib/clientAccountTypes');
const { sendEmail } = require('../lib/email');
const { serverError } = require('../lib/errors');

function attachId(u) {
  if (!u) return u;
  const o = u.toJSON ? u.toJSON() : u;
  o._id = o.id;
  delete o.passwordHash;
  delete o.sessionVersion;
  return o;
}

const PROFILE_FIELDS = [
  'firstName', 'lastName', 'nationalId', 'gender',
  'birthDate', 'country', 'address', 'rocoAccountNumber',
];
// Fields that the client can no longer edit themselves once their KYC has
// been approved — anything we verified during KYC must go through support
// (which uses the support-only :id/profile endpoint).
const KYC_LOCKED_FIELDS = ['firstName', 'lastName', 'nationalId', 'birthDate'];
const GENDERS = ['male', 'female', 'other'];

exports.getById = async (req, res) => {
  const u = await User.findByPk(req.params.id, {
    include: [{
      model: ClientAccount,
      as: 'clientAccounts',
      attributes: ['id', 'accountType', 'status', 'source', 'requestTicketId', 'createdAt'],
      separate: true,
      order: [['accountType', 'ASC']],
    }],
  });
  if (!u) return res.status(404).json({ error: 'یافت نشد' });
  res.json({ ok: true, user: attachId(u) });
};

exports.getMyAccounts = async (req, res) => {
  const accounts = await ClientAccount.findAll({
    where: { userId: req.user.id },
    attributes: ['id', 'accountType', 'status', 'source', 'requestTicketId', 'createdAt'],
    order: [['accountType', 'ASC']],
  });
  res.json({ ok: true, accounts });
};

exports.requestAccount = async (req, res) => {
  if (req.user.kycStatus !== 'approved') {
    return res.status(403).json({ error: 'برای افتتاح حساب، احراز هویت تاییدشده الزامی است' });
  }
  const accountType = canonicalAccountType(req.body.accountType);
  if (!accountType) {
    return res.status(400).json({
      error: 'نوع حساب نامعتبر است',
      allowedAccountTypes: CLIENT_ACCOUNT_TYPES,
    });
  }

  try {
    const result = await sequelize.transaction(async (transaction) => {
      const existing = await ClientAccount.findOne({
        where: { userId: req.user.id, accountType },
        transaction,
      });
      if (existing) return { existing };

      const ticket = await Ticket.create({
        clientId: req.user.id,
        subject: `درخواست افتتاح حساب ${accountType}`,
        body: `مشتری درخواست افتتاح حساب از نوع ${accountType} را ثبت کرده است. لطفاً پس از بررسی، وضعیت درخواست حساب را تایید یا رد کنید.`,
        category: 'general',
        source: 'platform',
        status: 'open',
      }, { transaction });

      const account = await ClientAccount.create({
        userId: req.user.id,
        accountType,
        status: 'pending',
        source: 'portal_request',
        sourceAccountType: accountType,
        requestTicketId: ticket.id,
      }, { transaction });
      return { account, ticket };
    });

    if (result.existing) {
      return res.status(409).json({
        error: result.existing.status === 'pending'
          ? 'درخواست این نوع حساب قبلاً ثبت شده و در انتظار بررسی است'
          : 'این نوع حساب قبلاً برای شما ثبت شده است',
      });
    }

    await audit({
      actorId: req.user.id,
      action: 'client_account.requested',
      entity: 'client_account',
      entityId: result.account.id,
      details: { accountType, ticketId: result.ticket.id },
      ip: req.ip,
    });
    await notify({
      userIds: await staffUserIds(),
      type: 'ticket',
      title: 'درخواست افتتاح حساب جدید',
      body: accountType,
      entityType: 'ticket',
      entityId: result.ticket.id,
      link: '/dashboard?tab=tickets',
    });
    const io = req.app.locals.io;
    if (io) io.to('staff').emit('dashboard:update', { type: 'ticket' });
    res.status(201).json({ ok: true, account: result.account, ticket: result.ticket });
  } catch (error) {
    if (error.name === 'SequelizeUniqueConstraintError') {
      return res.status(409).json({ error: 'این نوع حساب قبلاً برای شما ثبت شده است' });
    }
    logger.error(error, 'Client account request failed');
    return res.status(500).json({ error: 'خطا در ثبت درخواست افتتاح حساب' });
  }
};

exports.setAccountStatus = async (req, res) => {
  const status = String(req.body.status || '').trim().toLowerCase();
  const account = await ClientAccount.findOne({
    where: { id: req.params.accountId, userId: req.params.id },
  });
  if (!account) return res.status(404).json({ error: 'حساب یافت نشد' });

  const allowedStatuses = account.source === 'portal_request'
    ? ['pending', 'active', 'rejected']
    : ['active', 'disabled'];
  if (!allowedStatuses.includes(status)) {
    return res.status(400).json({ error: 'وضعیت انتخاب‌شده برای این نوع حساب مجاز نیست' });
  }

  const previousStatus = account.status;
  await sequelize.transaction(async (transaction) => {
    await account.update({ status }, { transaction });
    if (account.source === 'portal_request' && account.requestTicketId) {
      await Ticket.update(
        { status: status === 'pending' ? 'open' : 'resolved' },
        { where: { id: account.requestTicketId }, transaction },
      );
    }
  });

  await audit({
    actorId: req.user.id,
    action: `client_account.status.${status}`,
    entity: 'client_account',
    entityId: account.id,
    details: { previousStatus, status, accountType: account.accountType },
    ip: req.ip,
  });
  await notify({
    userIds: [account.userId],
    type: 'account',
    title: status === 'active'
      ? account.source === 'portal_request' ? 'درخواست حساب تایید شد' : 'حساب معاملاتی فعال شد'
      : status === 'disabled' ? 'حساب معاملاتی غیرفعال شد'
        : status === 'rejected' ? 'درخواست حساب رد شد' : 'وضعیت درخواست حساب تغییر کرد',
    body: account.accountType,
    entityType: 'client_account',
    entityId: account.id,
    link: '/account/profile#client-accounts',
  });
  res.json({ ok: true, account });
};

exports.updateProfile = async (req, res) => {
  try {
    const user = await User.findByPk(req.params.id);
    if (!user) return res.status(404).json({ error: 'یافت نشد' });

    const patch = {};
    for (const k of PROFILE_FIELDS) {
      if (req.body[k] === undefined) continue;
      const v = req.body[k];
      patch[k] = v === '' || v === null ? null : v;
    }

    if (patch.gender && !GENDERS.includes(patch.gender)) {
      return res.status(400).json({ error: 'جنسیت نامعتبر' });
    }
    if (patch.firstName !== undefined && !patch.firstName) {
      return res.status(400).json({ error: 'نام نمی‌تواند خالی باشد' });
    }
    if (patch.lastName !== undefined && !patch.lastName) {
      return res.status(400).json({ error: 'نام خانوادگی نمی‌تواند خالی باشد' });
    }
    if (patch.nationalId) {
      const dupe = await User.findOne({
        where: { nationalId: patch.nationalId, id: { [Op.ne]: user.id } },
        attributes: ['id'],
      });
      if (dupe) return res.status(409).json({ error: 'کد ملی قبلاً ثبت شده است' });
    }

    const before = {};
    const after = {};
    for (const k of PROFILE_FIELDS) {
      before[k] = user[k] ?? null;
      after[k] = patch[k] !== undefined ? patch[k] : before[k];
    }

    await user.update(patch);

    await notify({
      userIds: [user.id],
      type: 'profile',
      title: 'اطلاعات حساب شما به‌روز شد',
      body: 'اطلاعات شخصی شما توسط پشتیبانی ویرایش شد.',
      entityType: 'user',
      entityId: user.id,
      link: '/dashboard',
    });

    await audit({
      actorId: req.user.id, action: 'user.profile.update',
      entity: 'user', entityId: user.id,
      details: { before, after }, ip: req.ip,
    });
    const io = req.app.locals.io; if (io) io.to('staff').emit('dashboard:update', { type: 'user' });

    res.json({ ok: true, user: attachId(user) });
  } catch (e) { logger.error(e); serverError(res, e); }
};

// Self-serve sibling of updateProfile. Same field whitelist, same validation,
// but limited to the calling user, and refuses KYC-locked fields when the
// user has already been approved.
exports.updateMyProfile = async (req, res) => {
  try {
    const user = await User.findByPk(req.user.id);
    if (!user) return res.status(404).json({ error: 'یافت نشد' });

    const isKycApproved = user.kycStatus === 'approved';

    const patch = {};
    for (const k of PROFILE_FIELDS) {
      if (req.body[k] === undefined) continue;
      if (isKycApproved && KYC_LOCKED_FIELDS.includes(k) && req.body[k] !== user[k]) {
        return res.status(403).json({
          error: 'این فیلد پس از تایید احراز هویت قابل تغییر نیست',
        });
      }
      const v = req.body[k];
      patch[k] = v === '' || v === null ? null : v;
    }

    if (patch.gender && !GENDERS.includes(patch.gender)) {
      return res.status(400).json({ error: 'جنسیت نامعتبر' });
    }
    if (patch.firstName !== undefined && !patch.firstName) {
      return res.status(400).json({ error: 'نام نمی‌تواند خالی باشد' });
    }
    if (patch.lastName !== undefined && !patch.lastName) {
      return res.status(400).json({ error: 'نام خانوادگی نمی‌تواند خالی باشد' });
    }
    if (patch.birthDate) {
      const d = new Date(patch.birthDate);
      if (Number.isNaN(d.getTime())) return res.status(400).json({ error: 'تاریخ تولد نامعتبر' });
      const now = new Date();
      if (d > now) return res.status(400).json({ error: 'تاریخ تولد نمی‌تواند در آینده باشد' });
      const ageYears = (now - d) / (365.25 * 24 * 3600 * 1000);
      if (ageYears > 120) return res.status(400).json({ error: 'تاریخ تولد نامعتبر' });
    }
    if (patch.nationalId) {
      const dupe = await User.findOne({
        where: { nationalId: patch.nationalId, id: { [Op.ne]: user.id } },
        attributes: ['id'],
      });
      if (dupe) return res.status(409).json({ error: 'کد ملی قبلاً ثبت شده است' });
    }

    const before = {};
    const after = {};
    for (const k of PROFILE_FIELDS) {
      before[k] = user[k] ?? null;
      after[k] = patch[k] !== undefined ? patch[k] : before[k];
    }

    await user.update(patch);

    await audit({
      actorId: req.user.id, action: 'user.profile.self_update',
      entity: 'user', entityId: user.id,
      details: { before, after, userId: user.id }, ip: req.ip,
    });
    const io = req.app.locals.io; if (io) io.to('staff').emit('dashboard:update', { type: 'user' });

    res.json({ ok: true, user: attachId(user) });
  } catch (e) { logger.error(e); serverError(res, e); }
};

// Staff-only display handle. Used everywhere staff identity is shown
// (ticket/chat assignee, transfer dropdown, task author, audit log).
// Clients keep being identified by their real first+last name.
const USERNAME_RE = /^[؀-ۿ‌‏a-zA-Z0-9._-]{3,30}$/;
exports.updateMyUsername = async (req, res) => {
  try {
    if (!['support', 'admin'].includes(req.user.role)) {
      return res.status(403).json({ error: 'دسترسی غیرمجاز' });
    }
    const raw = (req.body.username || '').trim();
    if (!raw) return res.status(400).json({ error: 'نام کاربری الزامی است' });
    if (!USERNAME_RE.test(raw)) {
      return res.status(400).json({ error: '۳ تا ۳۰ کاراکتر، فقط حروف فارسی یا انگلیسی، عدد، نقطه، خط تیره و زیرخط' });
    }
    const dupe = await User.findOne({
      where: { username: { [Op.iLike]: raw }, id: { [Op.ne]: req.user.id } },
      attributes: ['id'],
    });
    if (dupe) return res.status(409).json({ error: 'این نام کاربری قبلاً ثبت شده است' });

    const before = { username: req.user.username || null };
    await req.user.update({ username: raw });
    const after = { username: raw };

    await audit({
      actorId: req.user.id, action: 'user.username.self_update',
      entity: 'user', entityId: req.user.id,
      details: { before, after }, ip: req.ip,
    });

    // Reload from DB so the response definitely reflects the persisted value.
    const fresh = await User.findByPk(req.user.id);
    res.json({ ok: true, user: attachId(fresh) });
  } catch (e) { logger.error(e); serverError(res, e); }
};

// Audit timeline for one customer. Picks rows where the customer is the
// entity (entity='user', entityId=:id) OR is referenced inside the JSONB
// `details` payload (`details.userId` is the convention used by the AM
// mutations on wallet/social/kyc/profile/credentials).
exports.auditHistory = async (req, res) => {
  try {
    const { id } = req.params;
    const { page = 1, limit = 50 } = req.query;
    const offset = (Math.max(1, +page) - 1) * +limit;
    const { count, rows } = await AuditLog.findAndCountAll({
      where: {
        [Op.or]: [
          { entity: 'user', entityId: id },
          { details: { userId: id } },
        ],
      },
      include: [
        { model: User, as: 'actor', attributes: ['id', 'firstName', 'lastName', 'email', 'username', 'role'] },
      ],
      order: [['createdAt', 'DESC']],
      limit: +limit,
      offset,
    });
    res.json({
      ok: true,
      total: count,
      page: +page,
      limit: +limit,
      entries: rows.map((r) => {
        const o = r.toJSON();
        o._id = o.id;
        if (o.actor) o.actor._id = o.actor.id;
        return o;
      }),
    });
  } catch (e) { logger.error(e); serverError(res, e); }
};

// Step 1 of a self-serve mobile change. The client posts the desired new
// number; we generate an OTP, send it to that number via SMS, and let them
// come back with the code in step 2 (`updateMyCredentials`). Requires the
// current password so a stolen session can't kick off the flow silently.
exports.requestMobileChangeOtp = async (req, res) => {
  try {
    const newMobile = v.normalizeMobile(req.body.newMobile);
    if (!v.isLoginPassword(req.body.currentPassword) || !v.isValidMobile(newMobile)) return res.status(400).json({ error: 'شماره موبایل یا رمز عبور نامعتبر است' });
    const user = await User.findByPk(req.user.id);
    if (!user.passwordHash || !await bcrypt.compare(req.body.currentPassword, user.passwordHash)) return res.status(401).json({ error: 'رمز عبور فعلی اشتباه است' });
    if (newMobile === user.mobile) return res.status(400).json({ error: 'شماره جدید با شماره فعلی یکسان است' });
    const duplicate = await User.findOne({ where: { mobile: newMobile, id: { [Op.ne]: user.id } } });
    if (duplicate) return res.status(409).json({ error: 'شماره موبایل قبلاً ثبت شده است' });
    res.json({ ok: true, ...await issueOtp(newMobile, { userId: user.id, purpose: 'mobile_change', sourceIp: req.ip }) });
  } catch (error) { logger.error({ errorCode: error.name }, 'Mobile change OTP failed'); serverError(res, error); }
};

// Self-serve credentials update. Always requires `currentPassword`. Each
// field has its own gate beyond that:
//   - password : current password (already required)
//   - email    : current password + notification to the OLD email
//   - mobile   : current password + SMS OTP to the NEW number (step 2 of
//                requestMobileChangeOtp)
// Token is reissued on email/mobile change so the response carries a fresh
// one (the existing JWT has only `sub`/`role`, but we reissue defensively
// in case the payload grows).
exports.updateMyCredentials = async (req, res) => {
  try {
    const body = req.body;
    if (!v.isLoginPassword(body.currentPassword)) return res.status(400).json({ error: 'رمز عبور فعلی الزامی است' });
    if (body.password !== undefined && body.password !== '' && !v.isValidPassword(body.password)) return res.status(400).json({ error: 'رمز عبور باید حداقل ۸ کاراکتر و حداکثر ۷۲ بایت باشد' });
    if (body.email !== undefined && body.email !== null && typeof body.email !== 'string') return res.status(400).json({ error: 'ایمیل نامعتبر است' });
    const email = body.email === undefined ? undefined : v.normalizeEmail(body.email);
    const mobile = body.mobile === undefined ? undefined : v.normalizeMobile(body.mobile);
    if (email && !v.isValidEmail(email)) return res.status(400).json({ error: 'ایمیل نامعتبر است' });
    if (mobile !== undefined && !v.isValidMobile(mobile)) return res.status(400).json({ error: 'شماره موبایل نامعتبر است' });
    const result = await lockedUser(req.user.id, async (user, transaction) => {
      if (!currentSession(req.authPayload, user)) return { status: 401, error: 'جلسه نامعتبر است' };
      if (!user.passwordHash || !await bcrypt.compare(body.currentPassword, user.passwordHash)) return { status: 401, error: 'رمز عبور فعلی اشتباه است' };
      const patch = {};
      if (body.password) patch.passwordHash = await bcrypt.hash(body.password, 10);
      if (email !== undefined && email !== v.normalizeEmail(user.email)) {
        if (email && await User.findOne({ where: { [Op.and]: [v.emailWhere(email)], id: { [Op.ne]: user.id } }, transaction })) return { status: 409, error: 'ایمیل قبلاً ثبت شده است' };
        patch.email = email || null;
      }
      if (mobile !== undefined && mobile !== user.mobile) {
        if (await User.findOne({ where: { mobile, id: { [Op.ne]: user.id } }, transaction })) return { status: 409, error: 'شماره موبایل قبلاً ثبت شده است' };
        const code = v.normalizeCode(body.otp);
        if (!v.isValidCode(code)) return { status: 400, error: 'کد تایید نامعتبر است' };
        const error = await consumeOtp(user, code, 'mobile_change', transaction, mobile);
        if (error) return { status: 400, error };
        patch.mobile = mobile;
      }
      if (!Object.keys(patch).length) return { status: 400, error: 'تغییری ارسال نشده است' };
      const before = { email: user.email, mobile: user.mobile, passwordChanged: false };
      const oldEmail = patch.email !== undefined ? user.email : null;
      await changeCredentials(user, patch, transaction);
      return { user, before, oldEmail, passwordChanged: !!patch.passwordHash };
    });
    if (result.error) return res.status(result.status).json({ error: result.error });
    const { user, before } = result;
    if (result.oldEmail) {
      try { await sendEmail({ to: result.oldEmail, subject: 'تغییر ایمیل حساب روکو', html: '<p dir="rtl">ایمیل حساب شما تغییر یافت. اگر این تغییر توسط شما انجام نشده است، با پشتیبانی تماس بگیرید.</p>' }); }
      catch (error) { logger.warn({ errorCode: error.name }, 'Credential change notice failed'); }
    }
    disconnectSessions(req.app.locals.io, user.id, 'self_credentials_changed');
    await notify({ userIds: [user.id], type: 'security', title: 'اطلاعات ورود شما تغییر کرد', body: 'اطلاعات ورود حساب شما به‌روزرسانی شد.', entityType: 'user', entityId: user.id, link: '/account/settings' })
      .catch(error => logger.warn({ errorCode: error.name }, 'Credential change saved; notification failed'));
    await audit({ actorId: user.id, action: 'user.credentials.self_update', entity: 'user', entityId: user.id,
      details: { userId: user.id, before, after: { email: user.email, mobile: user.mobile, passwordChanged: result.passwordChanged } }, ip: req.ip });
    res.json({ ok: true, user: attachId(user), token: signToken(user) });
  } catch (error) {
    if (error.name === 'SequelizeUniqueConstraintError') return res.status(409).json({ error: 'اطلاعات ورود تکراری است' });
    logger.error({ errorCode: error.name }, 'Self credential change failed'); serverError(res, error);
  }
};

// Admin-only: change a user's email and/or mobile. Forces them to log out.
exports.updateCredentials = async (req, res) => {
  try {
    const user = await User.findByPk(req.params.id);
    if (!user) return res.status(404).json({ error: 'یافت نشد' });

    const patch = {};
    if (req.body.email !== undefined) {
      if (req.body.email !== null && typeof req.body.email !== 'string') return res.status(400).json({ error: 'ایمیل نامعتبر' });
      const v = req.body.email === null ? '' : req.body.email.trim().toLowerCase();
      if (v && !require('../lib/validation').isValidEmail(v)) return res.status(400).json({ error: 'ایمیل نامعتبر' });
      patch.email = v || null;
    }
    if (req.body.mobile !== undefined) {
      const v = require('../lib/validation').normalizeMobile(req.body.mobile);
      if (!v) return res.status(400).json({ error: 'شماره موبایل الزامی است' });
      if (!/^09\d{9}$/.test(v)) return res.status(400).json({ error: 'شماره موبایل نامعتبر' });
      patch.mobile = v;
    }
    if (Object.keys(patch).length === 0) {
      return res.status(400).json({ error: 'تغییری ارسال نشده' });
    }

    if (patch.email) {
      const dupe = await User.findOne({
        where: { [Op.and]: [v.emailWhere(patch.email)], id: { [Op.ne]: user.id } },
        attributes: ['id'],
      });
      if (dupe) return res.status(409).json({ error: 'ایمیل قبلاً ثبت شده است' });
    }
    if (patch.mobile) {
      const dupe = await User.findOne({
        where: { mobile: patch.mobile, id: { [Op.ne]: user.id } },
        attributes: ['id'],
      });
      if (dupe) return res.status(409).json({ error: 'شماره موبایل قبلاً ثبت شده است' });
    }

    const before = { email: user.email, mobile: user.mobile };
    await changeCredentials(user, patch);
    const after = { email: user.email, mobile: user.mobile };
    disconnectSessions(req.app.locals.io, user.id, 'credentials_changed');

    await notify({
      userIds: [user.id],
      type: 'security',
      title: 'اطلاعات ورود شما تغییر کرد',
      body: 'ایمیل یا شماره موبایل حساب شما توسط مدیر تغییر یافت. لطفاً مجدد وارد شوید.',
      entityType: 'user',
      entityId: user.id,
      link: '/client-login',
    }).catch(error => logger.warn({ errorCode: error.name }, 'Admin credential change saved; notification failed'));

    await audit({
      actorId: req.user.id, action: 'user.credentials.update',
      entity: 'user', entityId: user.id,
      details: { before, after }, ip: req.ip,
    });

    const io = req.app.locals.io;
    if (io) {
      io.to('staff').emit('dashboard:update', { type: 'user' });
    }

    res.json({ ok: true, user: attachId(user) });
  } catch (e) {
    if (e.name === 'SequelizeUniqueConstraintError') return res.status(409).json({ error: 'اطلاعات ورود تکراری است' });
    logger.error({ errorCode: e.name }, 'Admin credential change failed'); serverError(res, e);
  }
};
