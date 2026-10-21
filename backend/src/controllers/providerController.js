const { Provider, SocialTradingAccount } = require('../models');
const logger = require('../logger');
const { audit } = require('../lib/audit');
const { serverError } = require('../lib/errors');

function attachId(p) {
  if (!p) return p;
  const o = p.toJSON ? p.toJSON() : p;
  o._id = o.id;
  return o;
}

const { validateProviderPatch } = require('../lib/providerValidation');

exports.list = async (_req, res) => {
  const providers = await Provider.findAll({ order: [['createdAt', 'ASC']] });
  res.json({ ok: true, providers: providers.map(attachId) });
};

exports.getOne = async (req, res) => {
  const p = await Provider.findByPk(req.params.id);
  if (!p) return res.status(404).json({ error: 'ارائه‌دهنده یافت نشد' });
  res.json({ ok: true, provider: attachId(p) });
};

exports.create = async (req, res) => {
  try {
    let patch;
    try { patch = validateProviderPatch(req.body); } catch (error) { return res.status(400).json({ error: error.message }); }
    const reason = typeof req.body.reason === 'string' ? req.body.reason.trim() : '';
    if (reason.length < 3 || reason.length > 300) return res.status(400).json({ error: 'دلیل تغییر (۳ تا ۳۰۰ نویسه) الزامی است' });
    if (!patch.name || !String(patch.name).trim()) {
      return res.status(400).json({ error: 'نام ارائه‌دهنده الزامی است' });
    }
    const p = await Provider.create(patch);
    await audit({
      actorId: req.user.id, action: 'provider.create',
      entity: 'provider', entityId: p.id, details: { after: patch, reason }, ip: req.ip,
    });
    const io = req.app.locals.io; if (io) io.to('staff').emit('dashboard:update', { type: 'provider' });
    res.json({ ok: true, provider: attachId(p) });
  } catch (e) { logger.error(e); serverError(res, e); }
};

exports.update = async (req, res) => {
  try {
    const p = await Provider.findByPk(req.params.id);
    if (!p) return res.status(404).json({ error: 'ارائه‌دهنده یافت نشد' });
    let patch;
    try { patch = validateProviderPatch(req.body); } catch (error) { return res.status(400).json({ error: error.message }); }
    const reason = typeof req.body.reason === 'string' ? req.body.reason.trim() : '';
    if (reason.length < 3 || reason.length > 300) return res.status(400).json({ error: 'دلیل تغییر (۳ تا ۳۰۰ نویسه) الزامی است' });
    if (patch.name !== undefined && !String(patch.name).trim()) {
      return res.status(400).json({ error: 'نام ارائه‌دهنده نمی‌تواند خالی باشد' });
    }
    const before = Object.fromEntries(Object.keys(patch).map(key => [key, p[key]]));
    await p.update(patch);
    await audit({
      actorId: req.user.id, action: 'provider.update',
      entity: 'provider', entityId: p.id, details: { before, after: patch, reason }, ip: req.ip,
    });
    const io = req.app.locals.io; if (io) io.to('staff').emit('dashboard:update', { type: 'provider' });
    res.json({ ok: true, provider: attachId(p) });
  } catch (e) { logger.error(e); serverError(res, e); }
};

exports.remove = async (req, res) => {
  try {
    const p = await Provider.findByPk(req.params.id);
    if (!p) return res.status(404).json({ error: 'ارائه‌دهنده یافت نشد' });
    const enrolled = await SocialTradingAccount.count({ where: { providerId: p.id } });
    if (enrolled > 0) {
      return res.status(409).json({ error: `حذف ممکن نیست — ${enrolled} کاربر در این ارائه‌دهنده ثبت‌نام کرده‌اند` });
    }
    await p.destroy();
    await audit({
      actorId: req.user.id, action: 'provider.delete',
      entity: 'provider', entityId: p.id, details: { name: p.name }, ip: req.ip,
    });
    const io = req.app.locals.io; if (io) io.to('staff').emit('dashboard:update', { type: 'provider' });
    res.json({ ok: true });
  } catch (e) { logger.error(e); serverError(res, e); }
};
