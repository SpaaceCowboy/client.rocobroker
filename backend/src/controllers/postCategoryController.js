const { PostCategory, Post } = require('../models');
const logger = require('../logger');
const { audit } = require('../lib/audit');
const { serverError } = require('../lib/errors');
const { slugify } = require('../lib/slugify');

function attachId(c) {
  if (!c) return c;
  const o = c.toJSON ? c.toJSON() : c;
  o._id = o.id;
  return o;
}

exports.list = async (_req, res) => {
  try {
    const cats = await PostCategory.findAll({ order: [['name', 'ASC']] });
    res.json({ ok: true, categories: cats.map(attachId) });
  } catch (e) { logger.error(e); serverError(res, e); }
};

exports.create = async (req, res) => {
  try {
    const { name, slug, description } = req.body;
    if (!name || !name.trim()) return res.status(400).json({ error: 'نام الزامی است' });
    const finalSlug = slugify(slug && String(slug).trim() ? slug : name);
    if (!finalSlug) return res.status(400).json({ error: 'نامک نامعتبر است' });
    const clash = await PostCategory.findOne({ where: { slug: finalSlug } });
    if (clash) return res.status(409).json({ error: 'این نامک قبلاً استفاده شده است' });
    const cat = await PostCategory.create({
      name: name.trim(), slug: finalSlug, description: description || null,
    });
    await audit({
      actorId: req.user.id, action: 'post_category.created',
      entity: 'post_category', entityId: cat.id,
      details: { name: cat.name, slug: cat.slug }, ip: req.ip,
    });
    res.json({ ok: true, category: attachId(cat) });
  } catch (e) { logger.error(e); serverError(res, e); }
};

exports.update = async (req, res) => {
  try {
    const cat = await PostCategory.findByPk(req.params.id);
    if (!cat) return res.status(404).json({ error: 'یافت نشد' });
    const before = { name: cat.name, slug: cat.slug, description: cat.description };
    const patch = {};
    if (req.body.name !== undefined) {
      if (!String(req.body.name).trim()) return res.status(400).json({ error: 'نام الزامی است' });
      patch.name = String(req.body.name).trim();
    }
    if (req.body.slug !== undefined) {
      const normalized = slugify(req.body.slug);
      if (!normalized) return res.status(400).json({ error: 'نامک نامعتبر است' });
      patch.slug = normalized;
      if (patch.slug !== cat.slug) {
        const clash = await PostCategory.findOne({ where: { slug: patch.slug } });
        if (clash) return res.status(409).json({ error: 'این نامک قبلاً استفاده شده است' });
      }
    }
    if (req.body.description !== undefined) patch.description = req.body.description || null;
    await cat.update(patch);
    await audit({
      actorId: req.user.id, action: 'post_category.updated',
      entity: 'post_category', entityId: cat.id,
      details: { before, after: { name: cat.name, slug: cat.slug, description: cat.description } },
      ip: req.ip,
    });
    res.json({ ok: true, category: attachId(cat) });
  } catch (e) { logger.error(e); serverError(res, e); }
};

exports.remove = async (req, res) => {
  try {
    const cat = await PostCategory.findByPk(req.params.id);
    if (!cat) return res.status(404).json({ error: 'یافت نشد' });
    const inUse = await Post.count({ where: { categoryId: cat.id } });
    if (inUse) return res.status(409).json({ error: 'این دسته در حال استفاده است' });
    const snapshot = { name: cat.name, slug: cat.slug };
    await cat.destroy();
    await audit({
      actorId: req.user.id, action: 'post_category.deleted',
      entity: 'post_category', entityId: req.params.id,
      details: snapshot, ip: req.ip,
    });
    res.json({ ok: true });
  } catch (e) { logger.error(e); serverError(res, e); }
};
