const { Wallet, User } = require('../models');
const logger = require('../logger');
const { audit } = require('../lib/audit');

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
  } catch (e) { logger.error(e); res.status(500).json({ error: e.message }); }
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
    const { network, address, platformBalance, notes } = req.body;
    let wallet = await Wallet.findOne({ where: { userId: req.params.userId } });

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
      if (network !== undefined) {
        if (network && !NETWORKS.includes(network)) return res.status(400).json({ error: 'شبکه نامعتبر' });
        patch.network = network || null;
      }
      if (address !== undefined) patch.address = address ? String(address).trim() : null;
      if (platformBalance !== undefined) patch.platformBalance = platformBalance;
      if (notes !== undefined) patch.notes = notes || null;
      await wallet.update(patch);
    }

    await audit({
      actorId: req.user.id, action: 'wallet.update',
      entity: 'wallet', entityId: wallet.id,
      details: { userId: req.params.userId, ...req.body }, ip: req.ip,
    });
    const io = req.app.locals.io; if (io) io.emit('dashboard:update', { type: 'wallet' });

    res.json({ ok: true, wallet: attachId(wallet) });
  } catch (e) { logger.error(e); res.status(500).json({ error: e.message }); }
};
