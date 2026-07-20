const { Op } = require('sequelize');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { User, AuditLog, OtpCode, ClientAccount, Ticket, sequelize } = require('../models');
const logger = require('../logger');
const { audit } = require('../lib/audit');
const { notify, staffUserIds } = require('../lib/notify');
const { canonicalAccountType, CLIENT_ACCOUNT_TYPES } = require('../lib/clientAccountTypes');
const { sendEmail } = require('../lib/email');
const { sendOtp } = require('../lib/hamkaran');
const { serverError } = require('../lib/errors');

function attachId(u) {
  if (!u) return u;
  const o = u.toJSON ? u.toJSON() : u;
  o._id = o.id;
  delete o.passwordHash;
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
    const { newMobile, currentPassword } = req.body;
    if (!currentPassword) return res.status(400).json({ error: 'رمز عبور فعلی الزامی است' });
    if (!newMobile || !/^09\d{9}$/.test(newMobile)) {
      return res.status(400).json({ error: 'شماره موبایل نامعتبر' });
    }

    const user = await User.findByPk(req.user.id);
    if (!user || !user.passwordHash) return res.status(403).json({ error: 'رمز عبور تنظیم نشده' });
    const ok = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!ok) return res.status(401).json({ error: 'رمز عبور فعلی اشتباه است' });

    if (newMobile === user.mobile) return res.status(400).json({ error: 'شماره جدید با شماره فعلی یکسان است' });
    const dupe = await User.findOne({
      where: { mobile: newMobile, id: { [Op.ne]: user.id } },
      attributes: ['id'],
    });
    if (dupe) return res.status(409).json({ error: 'شماره موبایل قبلاً ثبت شده است' });

    const code = String(Math.floor(100000 + Math.random() * 900000));
    const ttl = parseInt(process.env.OTP_TTL_SECONDS || '300', 10);
    await OtpCode.update(
      { consumed: true },
      { where: { userId: user.id, purpose: 'mobile_change', consumed: false } },
    );
    await OtpCode.create({
      mobile: newMobile,
      code,
      userId: user.id,
      purpose: 'mobile_change',
      expiresAt: new Date(Date.now() + ttl * 1000),
    });
    await sendOtp(newMobile, code);

    const dev = process.env.NODE_ENV !== 'production' ? { devCode: code } : {};
    res.json({ ok: true, ...dev });
  } catch (e) { logger.error(e); serverError(res, e); }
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
    const { currentPassword, email, mobile, password, otp } = req.body;
    if (!currentPassword) return res.status(400).json({ error: 'رمز عبور فعلی الزامی است' });

    const user = await User.findByPk(req.user.id);
    if (!user || !user.passwordHash) return res.status(403).json({ error: 'رمز عبور تنظیم نشده' });
    const ok = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!ok) return res.status(401).json({ error: 'رمز عبور فعلی اشتباه است' });

    const patch = {};
    let newPasswordSet = false;
    let oldEmailForNotice = null;

    if (password !== undefined && password !== '') {
      if (typeof password !== 'string' || password.length < 6) {
        return res.status(400).json({ error: 'رمز عبور باید حداقل ۶ کاراکتر باشد' });
      }
      patch.passwordHash = await bcrypt.hash(password, 10);
      newPasswordSet = true;
    }

    if (email !== undefined) {
      const v = (email || '').trim().toLowerCase();
      if (v && !/^\S+@\S+\.\S+$/.test(v)) return res.status(400).json({ error: 'ایمیل نامعتبر' });
      if (v !== (user.email || '')) {
        if (v) {
          const dupe = await User.findOne({
            where: { email: v, id: { [Op.ne]: user.id } },
            attributes: ['id'],
          });
          if (dupe) return res.status(409).json({ error: 'ایمیل قبلاً ثبت شده است' });
        }
        oldEmailForNotice = user.email;
        patch.email = v || null;
      }
    }

    if (mobile !== undefined && mobile !== user.mobile) {
      if (!mobile || !/^09\d{9}$/.test(mobile)) {
        return res.status(400).json({ error: 'شماره موبایل نامعتبر' });
      }
      if (!otp) return res.status(400).json({ error: 'کد تایید الزامی است' });

      const otpRow = await OtpCode.findOne({
        where: {
          mobile,
          code: otp,
          userId: user.id,
          purpose: 'mobile_change',
          consumed: false,
        },
        order: [['createdAt', 'DESC']],
      });
      if (!otpRow) return res.status(400).json({ error: 'کد نامعتبر' });
      if (otpRow.expiresAt < new Date()) return res.status(400).json({ error: 'کد منقضی شده' });

      const dupe = await User.findOne({
        where: { mobile, id: { [Op.ne]: user.id } },
        attributes: ['id'],
      });
      if (dupe) return res.status(409).json({ error: 'شماره موبایل قبلاً ثبت شده است' });

      await otpRow.update({ consumed: true });
      patch.mobile = mobile;
    }

    if (Object.keys(patch).length === 0) {
      return res.status(400).json({ error: 'تغییری ارسال نشده' });
    }

    const before = { email: user.email, mobile: user.mobile, passwordChanged: false };
    await user.update(patch);
    const after = {
      email: user.email,
      mobile: user.mobile,
      passwordChanged: newPasswordSet,
    };

    // Notify the OLD email when email changes — primary anti-takeover signal.
    if (oldEmailForNotice) {
      try {
        await sendEmail({
          to: oldEmailForNotice,
          subject: 'تغییر ایمیل حساب روکو',
          html: `<p>ایمیل حساب شما در روکو تغییر یافت. اگر این تغییر توسط شما انجام نشده، فوراً با پشتیبانی تماس بگیرید.</p>`,
        });
      } catch (e) { logger.warn({ err: e.message }, 'old-email change notice failed'); }
    }

    await notify({
      userIds: [user.id],
      type: 'security',
      title: 'اطلاعات ورود شما تغییر کرد',
      body: newPasswordSet
        ? 'رمز عبور شما به‌روزرسانی شد.'
        : 'ایمیل یا شماره موبایل حساب شما تغییر کرد.',
      entityType: 'user',
      entityId: user.id,
      link: '/account/settings',
    });

    await audit({
      actorId: req.user.id, action: 'user.credentials.self_update',
      entity: 'user', entityId: user.id,
      details: { userId: user.id, before, after }, ip: req.ip,
    });

    const token = jwt.sign(
      { sub: user.id, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES || '7d' },
    );

    // Force-logout the user's OTHER sessions. The session that just made the
    // change suppresses this on the client side via a `auth_self_change`
    // sessionStorage flag set right before the request — see
    // frontend/src/lib/api.ts:handleAuthInvalidate.
    const io = req.app.locals.io;
    if (io) {
      io.to('user:' + user.id).emit('auth:invalidate', { reason: 'self_credentials_changed' });
    }

    res.json({ ok: true, user: attachId(user), token });
  } catch (e) { logger.error(e); serverError(res, e); }
};

// Admin-only: change a user's email and/or mobile. Forces them to log out.
exports.updateCredentials = async (req, res) => {
  try {
    const user = await User.findByPk(req.params.id);
    if (!user) return res.status(404).json({ error: 'یافت نشد' });

    const patch = {};
    if (req.body.email !== undefined) {
      const v = (req.body.email || '').trim().toLowerCase();
      if (v && !/^\S+@\S+\.\S+$/.test(v)) return res.status(400).json({ error: 'ایمیل نامعتبر' });
      patch.email = v || null;
    }
    if (req.body.mobile !== undefined) {
      const v = (req.body.mobile || '').trim();
      if (!v) return res.status(400).json({ error: 'شماره موبایل الزامی است' });
      if (!/^09\d{9}$/.test(v)) return res.status(400).json({ error: 'شماره موبایل نامعتبر' });
      patch.mobile = v;
    }
    if (Object.keys(patch).length === 0) {
      return res.status(400).json({ error: 'تغییری ارسال نشده' });
    }

    if (patch.email) {
      const dupe = await User.findOne({
        where: { email: patch.email, id: { [Op.ne]: user.id } },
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
    await user.update(patch);
    const after = { email: user.email, mobile: user.mobile };

    await notify({
      userIds: [user.id],
      type: 'security',
      title: 'اطلاعات ورود شما تغییر کرد',
      body: 'ایمیل یا شماره موبایل حساب شما توسط مدیر تغییر یافت. لطفاً مجدد وارد شوید.',
      entityType: 'user',
      entityId: user.id,
      link: '/client-login',
    });

    await audit({
      actorId: req.user.id, action: 'user.credentials.update',
      entity: 'user', entityId: user.id,
      details: { before, after }, ip: req.ip,
    });

    const io = req.app.locals.io;
    if (io) {
      io.to('user:' + user.id).emit('auth:invalidate', {
        reason: 'credentials_changed',
      });
      io.to('staff').emit('dashboard:update', { type: 'user' });
    }

    res.json({ ok: true, user: attachId(user) });
  } catch (e) { logger.error(e); serverError(res, e); }
};
