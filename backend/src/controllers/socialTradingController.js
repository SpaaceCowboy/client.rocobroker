const { SocialTradingAccount, Provider, User } = require('../models');
const logger = require('../logger');
const { audit } = require('../lib/audit');
const { notify, staffUserIds } = require('../lib/notify');
const { serverError } = require('../lib/errors');
const { parseDecimal, parseCount, decimalEquals } = require('../lib/validation');

const MONEY_FIELDS = {
  balance: 'تراز', pnl: 'سود و زیان', profitThisMonth: 'سود این ماه', profitPrevMonth: 'سود ماه قبل',
  feeThisMonth: 'کارمزد این ماه', feePrevMonth: 'کارمزد ماه قبل',
};

function attachId(obj) {
  if (!obj) return obj;
  const o = obj.toJSON ? obj.toJSON() : obj;
  o._id = o.id;
  if (o.user) o.user._id = o.user.id;
  if (o.providerRef) o.providerRef._id = o.providerRef.id;
  return o;
}

function requireKycApproved(req, res) {
  if (req.user.kycStatus !== 'approved') {
    res.status(403).json({ error: 'برای دسترسی به سوشال تریدینگ باید احراز هویت شما تایید شده باشد' });
    return false;
  }
  return true;
}

const includeProvider = [{ model: Provider, as: 'providerRef' }];

// Returns the caller's enrollments. `?providerId=` filters to one.
// For back-compat with WalletWidget / useWalletData (which expect `account`
// singular), we also include `account = accounts[0] ?? null`. The `account`
// alias goes away after ST4 rewrites those callers.
exports.getMine = async (req, res) => {
  if (!requireKycApproved(req, res)) return;
  const where = { userId: req.user.id };
  if (req.query.providerId) where.providerId = req.query.providerId;
  const accounts = await SocialTradingAccount.findAll({
    where, include: includeProvider, order: [['createdAt', 'ASC']],
  });
  const list = accounts.map(attachId);
  res.json({ ok: true, accounts: list, account: list[0] || null });
};

// Enroll in a specific provider. Idempotent: returns the existing row if the
// user already has one for that provider. `providerId` is required.
exports.enrollMine = async (req, res) => {
  try {
    if (!requireKycApproved(req, res)) return;
    const { providerId } = req.body;
    if (!providerId) return res.status(400).json({ error: 'ارائه‌دهنده مشخص نشده' });
    const provider = await Provider.findByPk(providerId);
    if (!provider) return res.status(404).json({ error: 'ارائه‌دهنده یافت نشد' });

    const [account, wasCreated] = await SocialTradingAccount.findOrCreate({
      where: { userId: req.user.id, providerId: provider.id },
      defaults: { userId: req.user.id, providerId: provider.id, status: 'inactive' },
    });
    if (wasCreated) {
      const userName = [req.user.firstName, req.user.lastName].filter(Boolean).join(' ') || 'کاربر';
      await notify({
        userIds: await staffUserIds(),
        type: 'social_trading',
        title: 'درخواست سوشال تریدینگ جدید',
        body: `${userName} → ${provider.name}`,
        entityType: 'social_trading_account',
        entityId: account.id,
        link: '/dashboard?tab=customers',
      });
    }
    await audit({
      actorId: req.user.id, action: 'social_trading.enroll',
      entity: 'social_trading_account', entityId: account.id,
      details: { providerId: provider.id, providerName: provider.name }, ip: req.ip,
    });
    const io = req.app.locals.io; if (io) io.to('staff').emit('dashboard:update', { type: 'social_trading' });
    const fresh = await SocialTradingAccount.findByPk(account.id, { include: includeProvider });
    res.json({ ok: true, account: attachId(fresh) });
  } catch (e) { logger.error(e); serverError(res, e); }
};

// Support/admin: list all enrollments. `?status=` filters (inactive|active|suspended).
// Returns newest first so support sees fresh enrollment requests at the top.
exports.listAll = async (req, res) => {
  const where = {};
  if (req.query.status && ['inactive', 'active', 'suspended'].includes(req.query.status)) {
    where.status = req.query.status;
  }
  const accounts = await SocialTradingAccount.findAll({
    where,
    include: [{ model: User, as: 'user' }, ...includeProvider],
    order: [['createdAt', 'DESC']],
  });
  res.json({ ok: true, accounts: accounts.map(attachId) });
};

exports.getByUserId = async (req, res) => {
  const accounts = await SocialTradingAccount.findAll({
    where: { userId: req.params.userId },
    include: [{ model: User, as: 'user' }, ...includeProvider],
    order: [['createdAt', 'ASC']],
  });
  res.json({ ok: true, accounts: accounts.map(attachId) });
};

// Support edits a single enrollment. `providerId` is required in the body.
exports.updateByUserId = async (req, res) => {
  try {
    const { providerId, status, notes } = req.body;
    if (!providerId) return res.status(400).json({ error: 'ارائه‌دهنده مشخص نشده' });

    // Never coerce a bad amount to 0: reject it by name.
    const money = {};
    for (const [field, label] of Object.entries(MONEY_FIELDS)) {
      if (req.body[field] === undefined) continue;
      money[field] = parseDecimal(req.body[field]);
      if (money[field] === null) return res.status(400).json({ error: `مقدار «${label}» نامعتبر است` });
    }
    let copiedPositions;
    if (req.body.copiedPositions !== undefined) {
      copiedPositions = parseCount(req.body.copiedPositions);
      if (copiedPositions === null) return res.status(400).json({ error: 'تعداد پوزیشن‌های کپی‌شده نامعتبر است' });
    }
    const reason = typeof req.body.reason === 'string' ? req.body.reason.trim().slice(0, 300) : '';

    const provider = await Provider.findByPk(providerId);
    if (!provider) return res.status(404).json({ error: 'ارائه‌دهنده یافت نشد' });

    if (status !== undefined && !['inactive', 'active', 'suspended'].includes(status)) {
      return res.status(400).json({ error: 'وضعیت نامعتبر' });
    }

    let account = await SocialTradingAccount.findOne({
      where: { userId: req.params.userId, providerId },
    });
    const snapshot = (a) => ({
      status: a.status,
      balance: Number(a.balance),
      pnl: Number(a.pnl),
      profitThisMonth: Number(a.profitThisMonth),
      profitPrevMonth: Number(a.profitPrevMonth),
      feeThisMonth: Number(a.feeThisMonth),
      feePrevMonth: Number(a.feePrevMonth),
      copiedPositions: Number(a.copiedPositions),
      notes: a.notes,
    });
    const before = account ? snapshot(account) : null;

    const moneyChanged = Object.entries(money).some(([field, value]) => !decimalEquals(value, account ? account[field] : 0));
    const statusChanged = status !== undefined && status !== (account?.status || 'inactive');
    const countChanged = copiedPositions !== undefined && copiedPositions !== (account?.copiedPositions || 0);
    if ((moneyChanged || statusChanged || countChanged) && reason.length < 3) {
      return res.status(400).json({ error: 'برای تغییر مقادیر مالی یا وضعیت عضویت، ثبت دلیل الزامی است' });
    }

    if (!account) {
      account = await SocialTradingAccount.create({
        userId: req.params.userId, providerId,
        status: status || 'inactive',
        ...money,
        copiedPositions: copiedPositions != null ? copiedPositions : 0,
        notes: notes || null,
      });
    } else {
      const patch = { ...money };
      if (status !== undefined) patch.status = status;
      if (copiedPositions !== undefined) patch.copiedPositions = copiedPositions;
      if (notes !== undefined) patch.notes = notes || null;
      await account.update(patch);
    }

    const after = snapshot(account);

    if (statusChanged) {
      await notify({
        userIds: [req.params.userId],
        type: 'social_trading',
        title: status === 'active' ? 'حساب سوشال تریدینگ شما فعال شد' : status === 'suspended' ? 'حساب سوشال تریدینگ شما تعلیق شد' : 'وضعیت عضویت سوشال تریدینگ تغییر کرد',
        body: provider.name,
        entityType: 'social_trading_account',
        entityId: account.id,
        link: '/social-trading',
      });
    }

    await audit({
      actorId: req.user.id, action: 'social_trading.update',
      entity: 'social_trading_account', entityId: account.id,
      details: { userId: req.params.userId, providerId, before, after, ...(reason && { reason }) }, ip: req.ip,
    });
    const io = req.app.locals.io; if (io) io.to('staff').emit('dashboard:update', { type: 'social_trading' });

    const fresh = await SocialTradingAccount.findByPk(account.id, { include: includeProvider });
    res.json({ ok: true, account: attachId(fresh) });
  } catch (e) { logger.error(e); serverError(res, e); }
};

// Support/admin: completely remove a client's enrollment from a provider.
exports.removeEnrollment = async (req, res) => {
  try {
    const { userId, providerId } = req.params;
    const account = await SocialTradingAccount.findOne({
      where: { userId, providerId },
      include: includeProvider,
    });
    if (!account) return res.status(404).json({ error: 'حساب یافت نشد' });

    const snapshot = {
      status: account.status,
      balance: Number(account.balance),
      pnl: Number(account.pnl),
      profitThisMonth: Number(account.profitThisMonth),
      profitPrevMonth: Number(account.profitPrevMonth),
      feeThisMonth: Number(account.feeThisMonth),
      feePrevMonth: Number(account.feePrevMonth),
      copiedPositions: Number(account.copiedPositions),
      notes: account.notes,
    };
    const providerName = account.providerRef?.name || '';
    const accountId = account.id;

    await account.destroy();

    await audit({
      actorId: req.user.id, action: 'social_trading.remove',
      entity: 'social_trading_account', entityId: accountId,
      details: { userId, providerId, providerName, before: snapshot }, ip: req.ip,
    });
    const io = req.app.locals.io; if (io) io.to('staff').emit('dashboard:update', { type: 'social_trading' });
    res.json({ ok: true });
  } catch (e) { logger.error(e); serverError(res, e); }
};
