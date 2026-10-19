const bcrypt = require('bcryptjs');
const { Wallet, User } = require('../models');
const logger = require('../logger');
const { audit } = require('../lib/audit');
const { notify } = require('../lib/notify');
const { serverError } = require('../lib/errors');
const { parseDecimal, decimalEquals } = require('../lib/validation');

function attachId(obj) {
  if (!obj) return obj;
  const o = obj.toJSON ? obj.toJSON() : obj;
  o._id = o.id;
  if (o.user) o.user._id = o.user.id;
  return o;
}

const NETWORKS = ['erc20', 'trc20', 'bep20'];

function depositAddressMap() {
  return {
    erc20: process.env.SOCIAL_TRADING_WALLET_ERC20 || '',
    trc20: process.env.SOCIAL_TRADING_WALLET_TRC20 || '',
    bep20: process.env.SOCIAL_TRADING_WALLET_BEP20 || '',
  };
}

function requireKycApproved(req, res) {
  if (req.user.kycStatus !== 'approved') {
    res.status(403).json({ error: 'برای دسترسی به این بخش باید احراز هویت شما تایید شده باشد' });
    return false;
  }
  return true;
}

exports.depositAddresses = async (_req, res) => {
  res.json({ ok: true, addresses: depositAddressMap() });
};

exports.getMine = async (req, res) => {
  if (!requireKycApproved(req, res)) return;
  const wallet = await Wallet.findOne({ where: { userId: req.user.id } });
  res.json({ ok: true, wallet: attachId(wallet), addresses: depositAddressMap() });
};

exports.createMine = async (req, res) => {
  try {
    if (!requireKycApproved(req, res)) return;
    const existing = await Wallet.findOne({ where: { userId: req.user.id } });
    if (existing) return res.status(409).json({ error: 'کیف‌پول شما قبلاً ثبت شده است. برای تغییر، تیکت ارسال کنید' });

    const { network, address } = req.body;
    if (!NETWORKS.includes(network)) return res.status(400).json({ error: 'شبکه نامعتبر' });
    if (!address || typeof address !== 'string' || address.trim().length < 8)
      return res.status(400).json({ error: 'آدرس کیف‌پول نامعتبر' });

    const wallet = await Wallet.create({
      userId: req.user.id,
      network,
      address: address.trim(),
      platformBalance: 0,
    });

    await audit({
      actorId: req.user.id, action: 'wallet.created',
      entity: 'wallet', entityId: wallet.id,
      details: { network, address: address.trim() }, ip: req.ip,
    });

    res.json({ ok: true, wallet: attachId(wallet) });
  } catch (e) { logger.error(e); serverError(res, e); }
};

// Self-serve sibling of updateByUserId. Narrower: only `network` and
// `address` are editable; `platformBalance` and `notes` stay support-only.
// An address change is treated as security-sensitive — we always notify the
// user so a compromised account can't quietly redirect withdrawals.
exports.updateMine = async (req, res) => {
  try {
    if (!requireKycApproved(req, res)) return;
    const wallet = await Wallet.findOne({ where: { userId: req.user.id } });
    if (!wallet) return res.status(404).json({ error: 'کیف‌پول ثبت نشده است' });

    const { network, address, currentPassword } = req.body;
    const patch = {};
    if (network !== undefined) {
      if (!NETWORKS.includes(network)) return res.status(400).json({ error: 'شبکه نامعتبر' });
      patch.network = network;
    }
    if (address !== undefined) {
      const trimmed = (address || '').trim();
      if (trimmed.length < 8) return res.status(400).json({ error: 'آدرس کیف‌پول نامعتبر' });
      patch.address = trimmed;
    }
    if (Object.keys(patch).length === 0) {
      return res.status(400).json({ error: 'تغییری ارسال نشده' });
    }

    // Address is the highest-value field on the platform — gate behind the
    // current password so a stolen session can't quietly redirect withdrawals.
    const addressChanging = patch.address !== undefined && patch.address !== wallet.address;
    if (addressChanging) {
      if (!currentPassword) return res.status(400).json({ error: 'رمز عبور فعلی الزامی است' });
      const user = await User.findByPk(req.user.id);
      if (!user || !user.passwordHash) return res.status(403).json({ error: 'رمز عبور تنظیم نشده' });
      const ok = await bcrypt.compare(currentPassword, user.passwordHash);
      if (!ok) return res.status(401).json({ error: 'رمز عبور فعلی اشتباه است' });
    }

    const before = { network: wallet.network, address: wallet.address };
    await wallet.update(patch);
    const after = { network: wallet.network, address: wallet.address };

    if (before.address !== after.address) {
      await notify({
        userIds: [req.user.id],
        type: 'security',
        title: 'آدرس کیف‌پول شما تغییر کرد',
        body: 'اگر این تغییر توسط شما انجام نشده، فوراً با پشتیبانی تماس بگیرید.',
        entityType: 'wallet',
        entityId: wallet.id,
        link: '/account/wallet',
      });
    }

    await audit({
      actorId: req.user.id, action: 'wallet.self_update',
      entity: 'wallet', entityId: wallet.id,
      details: { userId: req.user.id, before, after }, ip: req.ip,
    });
    const io = req.app.locals.io; if (io) io.to('staff').emit('dashboard:update', { type: 'wallet' });

    res.json({ ok: true, wallet: attachId(wallet) });
  } catch (e) { logger.error(e); serverError(res, e); }
};

exports.getByUserId = async (req, res) => {
  const wallet = await Wallet.findOne({
    where: { userId: req.params.userId },
    include: [{ model: User, as: 'user' }],
  });
  res.json({ ok: true, wallet: attachId(wallet) });
};

exports.updateByUserId = async (req, res) => {
  try {
    const { network, address, notes } = req.body;
    let wallet = await Wallet.findOne({ where: { userId: req.params.userId } });

    if (network !== undefined && network && !NETWORKS.includes(network)) {
      return res.status(400).json({ error: 'شبکه نامعتبر' });
    }

    // Never coerce a bad amount to 0: reject it, and demand a reason for any balance change.
    const platformBalance = req.body.platformBalance === undefined ? undefined : parseDecimal(req.body.platformBalance);
    if (platformBalance === null) return res.status(400).json({ error: 'مبلغ موجودی نامعتبر است' });
    const reason = typeof req.body.reason === 'string' ? req.body.reason.trim().slice(0, 300) : '';
    if (platformBalance !== undefined && !decimalEquals(platformBalance, wallet ? wallet.platformBalance : 0) && reason.length < 3) {
      return res.status(400).json({ error: 'برای تغییر موجودی، ثبت دلیل الزامی است' });
    }

    const before = wallet
      ? {
          network: wallet.network,
          address: wallet.address,
          platformBalance: Number(wallet.platformBalance),
          notes: wallet.notes,
        }
      : null;

    if (!wallet) {
      wallet = await Wallet.create({
        userId: req.params.userId,
        network: NETWORKS.includes(network) ? network : null,
        address: address || null,
        platformBalance: platformBalance != null ? platformBalance : 0,
        notes: notes || null,
      });
    } else {
      const patch = {};
      if (network !== undefined) patch.network = network || null;
      if (address !== undefined) patch.address = address ? String(address).trim() : null;
      if (platformBalance !== undefined) patch.platformBalance = platformBalance;
      if (notes !== undefined) patch.notes = notes || null;
      await wallet.update(patch);
    }

    const after = {
      network: wallet.network,
      address: wallet.address,
      platformBalance: Number(wallet.platformBalance),
      notes: wallet.notes,
    };

    if (before === null || before.platformBalance !== after.platformBalance) {
      await notify({
        userIds: [req.params.userId],
        type: 'wallet',
        title: 'موجودی پلتفرم به‌روز شد',
        body: `موجودی جدید: ${after.platformBalance.toFixed(2)} USDT`,
        entityType: 'wallet',
        entityId: wallet.id,
        link: '/social-trading',
      });
    }

    await audit({
      actorId: req.user.id, action: 'wallet.update',
      entity: 'wallet', entityId: wallet.id,
      details: { userId: req.params.userId, before, after, ...(reason && { reason }) }, ip: req.ip,
    });
    const io = req.app.locals.io; if (io) io.to('staff').emit('dashboard:update', { type: 'wallet' });

    res.json({ ok: true, wallet: attachId(wallet) });
  } catch (e) { logger.error(e); serverError(res, e); }
};
