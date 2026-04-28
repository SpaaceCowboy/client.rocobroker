const { SocialTradingAccount, User } = require('../models');
const logger = require('../logger');
const { audit } = require('../lib/audit');

const PROVIDERS = ['hayati'];
const DEFAULT_PROVIDER = 'hayati';

function attachId(obj) {
  if (!obj) return obj;
  const o = obj.toJSON ? obj.toJSON() : obj;
  o._id = o.id;
  if (o.user) o.user._id = o.user.id;
  return o;
}

function requireKycApproved(req, res) {
  if (req.user.kycStatus !== 'approved') {
    res.status(403).json({ error: 'برای دسترسی به سوشال تریدینگ باید احراز هویت شما تایید شده باشد' });
    return false;
  }
  return true;
}

exports.getMine = async (req, res) => {
  if (!requireKycApproved(req, res)) return;
  let account = await SocialTradingAccount.findOne({
    where: { userId: req.user.id, provider: DEFAULT_PROVIDER },
  });
  if (!account) {
    account = await SocialTradingAccount.create({
      userId: req.user.id, provider: DEFAULT_PROVIDER, status: 'inactive',
    });
  }
  res.json({ ok: true, account: attachId(account) });
};

exports.enrollMine = async (req, res) => {
  try {
    if (!requireKycApproved(req, res)) return;
    const provider = req.body.provider || DEFAULT_PROVIDER;
    if (!PROVIDERS.includes(provider)) return res.status(400).json({ error: 'ارائه‌دهنده نامعتبر' });

    let account = await SocialTradingAccount.findOne({ where: { userId: req.user.id, provider } });
    if (!account) {
      account = await SocialTradingAccount.create({ userId: req.user.id, provider, status: 'inactive' });
    }
    await audit({
      actorId: req.user.id, action: 'social_trading.enroll',
      entity: 'social_trading_account', entityId: account.id,
      details: { provider }, ip: req.ip,
    });
    const io = req.app.locals.io; if (io) io.emit('dashboard:update', { type: 'social_trading' });
    res.json({ ok: true, account: attachId(account) });
  } catch (e) { logger.error(e); res.status(500).json({ error: e.message }); }
};

exports.getByUserId = async (req, res) => {
  const accounts = await SocialTradingAccount.findAll({
    where: { userId: req.params.userId },
    include: [{ model: User, as: 'user' }],
    order: [['createdAt', 'ASC']],
  });
  res.json({ ok: true, accounts: accounts.map(attachId) });
};

exports.updateByUserId = async (req, res) => {
  try {
    const { provider = DEFAULT_PROVIDER, status, balance, pnl, notes } = req.body;
    if (!PROVIDERS.includes(provider)) return res.status(400).json({ error: 'ارائه‌دهنده نامعتبر' });

    let account = await SocialTradingAccount.findOne({
      where: { userId: req.params.userId, provider },
    });
    if (!account) {
      account = await SocialTradingAccount.create({
        userId: req.params.userId, provider,
        status: status || 'inactive',
        balance: balance != null ? balance : 0,
        pnl: pnl != null ? pnl : 0,
        notes: notes || null,
      });
    } else {
      const patch = {};
      if (status !== undefined) {
        if (!['inactive', 'active', 'suspended'].includes(status))
          return res.status(400).json({ error: 'وضعیت نامعتبر' });
        patch.status = status;
      }
      if (balance !== undefined) patch.balance = balance;
      if (pnl !== undefined) patch.pnl = pnl;
      if (notes !== undefined) patch.notes = notes || null;
      await account.update(patch);
    }

    await audit({
      actorId: req.user.id, action: 'social_trading.update',
      entity: 'social_trading_account', entityId: account.id,
      details: { userId: req.params.userId, ...req.body }, ip: req.ip,
    });
    const io = req.app.locals.io; if (io) io.emit('dashboard:update', { type: 'social_trading' });

    res.json({ ok: true, account: attachId(account) });
  } catch (e) { logger.error(e); res.status(500).json({ error: e.message }); }
};
