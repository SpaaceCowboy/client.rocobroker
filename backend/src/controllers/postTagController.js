const { PostTag } = require('../models');
const logger = require('../logger');
const { audit } = require('../lib/audit');
const { serverError } = require('../lib/errors');
const { slugify } = require('../lib/slugify');

function attachId(t) {
  if (!t) return t;
  const o = t.toJSON ? t.toJSON() : t;
  o._id = o.id;
  return o;
}

exports.list = async (_req, res) => {
  try {
    const tags = await PostTag.findAll({ order: [['name', 'ASC']] });
    res.json({ ok: true, tags: tags.map(attachId) });
  } catch (e) { logger.error(e); serverError(res, e); }
};

exports.create = async (req, res) => {
  try {
    const { name, slug } = req.body;
    if (!name || !name.trim()) return res.status(400).json({ error: 'نام الزامی است' });
    const finalSlug = slugify(slug && String(slug).trim() ? slug : name);
    if (!finalSlug) return res.status(400).json({ error: 'نامک نامعتبر است' });
    const clash = await PostTag.findOne({ where: { slug: finalSlug } });
    if (clash) return res.status(409).json({ error: 'این نامک قبلاً استفاده شده است' });
    const tag = await PostTag.create({ name: name.trim(), slug: finalSlug });
    await audit({
      actorId: req.user.id, action: 'post_tag.created',
      entity: 'post_tag', entityId: tag.id,
      details: { name: tag.name, slug: tag.slug }, ip: req.ip,
    });
    res.json({ ok: true, tag: attachId(tag) });
  } catch (e) { logger.error(e); serverError(res, e); }
};

exports.remove = async (req, res) => {
  try {
    const tag = await PostTag.findByPk(req.params.id);
    if (!tag) return res.status(404).json({ error: 'یافت نشد' });
    const snapshot = { name: tag.name, slug: tag.slug };
    await tag.destroy();
    await audit({
      actorId: req.user.id, action: 'post_tag.deleted',
      entity: 'post_tag', entityId: req.params.id,
      details: snapshot, ip: req.ip,
    });
    res.json({ ok: true });
  } catch (e) { logger.error(e); serverError(res, e); }
};
