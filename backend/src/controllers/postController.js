const { Op } = require('sequelize');
const { Post, PostCategory, PostTag, User, sequelize } = require('../models');
const logger = require('../logger');
const { audit } = require('../lib/audit');
const { serverError } = require('../lib/errors');
const { slugify } = require('../lib/slugify');
const { sanitizeBody, sanitizePlain } = require('../lib/sanitizeHtml');
const { uploadFile } = require('../lib/storage');

// Plaintext fields run through sanitizePlain (strips all tags); rich
// fields run through sanitizeBody (allowlist). Anything not listed
// here is passed through unchanged (e.g. enums, IDs, timestamps).
function cleanPostInput(input) {
  const out = { ...input };
  if (out.title !== undefined)          out.title          = sanitizePlain(out.title);
  if (out.excerpt !== undefined)        out.excerpt        = sanitizePlain(out.excerpt);
  if (out.glossaryTerm !== undefined)   out.glossaryTerm   = sanitizePlain(out.glossaryTerm);
  if (out.seoTitle !== undefined)       out.seoTitle       = sanitizePlain(out.seoTitle);
  if (out.seoDescription !== undefined) out.seoDescription = sanitizePlain(out.seoDescription);
  if (out.body !== undefined)           out.body           = sanitizeBody(out.body);
  return out;
}

async function ensureUniqueSlug(base, excludeId = null) {
  if (!base) return base;
  let candidate = base;
  let n = 2;
  while (true) {
    const where = { slug: candidate };
    const existing = await Post.findOne({ where });
    if (!existing || existing.id === excludeId) return candidate;
    candidate = `${base}-${n++}`;
    if (n > 100) return `${base}-${Date.now()}`; // last-resort guard
  }
}

const TYPES    = ['article', 'guide', 'video', 'glossary'];
const STATUSES = ['draft', 'published'];
const AUTHOR_ATTRS = ['id', 'firstName', 'lastName', 'username', 'email', 'avatarUrl'];

function attachId(obj) {
  if (!obj) return obj;
  const o = obj.toJSON ? obj.toJSON() : obj;
  o._id = o.id;
  if (o.author)   o.author._id   = o.author.id;
  if (o.category) o.category._id = o.category.id;
  if (Array.isArray(o.tags)) o.tags = o.tags.map((t) => ({ ...(t.toJSON ? t.toJSON() : t), _id: t.id }));
  return o;
}

function fullInclude() {
  return [
    { model: User,         as: 'author',   attributes: AUTHOR_ATTRS },
    { model: PostCategory, as: 'category' },
    { model: PostTag,      as: 'tags', through: { attributes: [] } },
  ];
}

async function syncTags(post, tagIds) {
  if (!Array.isArray(tagIds)) return;
  const tags = tagIds.length
    ? await PostTag.findAll({ where: { id: { [Op.in]: tagIds } } })
    : [];
  await post.setTags(tags);
}

// ── PUBLIC ──────────────────────────────────────────────────────────────

exports.publicList = async (req, res) => {
  try {
    const { type, category, tag, q, limit = 20, offset = 0 } = req.query;
    const where = { status: 'published' };
    if (type && TYPES.includes(type)) where.type = type;
    if (q) {
      const like = `%${q}%`;
      where[Op.or] = [
        { title:   { [Op.iLike]: like } },
        { excerpt: { [Op.iLike]: like } },
      ];
    }

    const include = fullInclude();
    if (category) include[1].where = { slug: category };
    if (tag) {
      include[2].where = { slug: tag };
      include[2].required = true;
    }

    const lim = Math.max(1, Math.min(+limit || 20, 100));
    const off = Math.max(0, Math.min(+offset || 0, 10000));

    const { count, rows } = await Post.findAndCountAll({
      where,
      include,
      order: [['featured', 'DESC'], ['publishedAt', 'DESC'], ['createdAt', 'DESC']],
      limit: lim,
      offset: off,
      distinct: true,
    });
    res.json({ ok: true, posts: rows.map(attachId), total: count });
  } catch (e) { logger.error(e); serverError(res, e); }
};

exports.publicGetBySlug = async (req, res) => {
  try {
    const post = await Post.findOne({
      where: { slug: req.params.slug, status: 'published' },
      include: fullInclude(),
    });
    if (!post) return res.status(404).json({ error: 'یافت نشد' });
    res.json({ ok: true, post: attachId(post) });
  } catch (e) { logger.error(e); serverError(res, e); }
};

// ── ADMIN ───────────────────────────────────────────────────────────────

exports.list = async (req, res) => {
  try {
    const { status, type, categoryId, q, limit = 50, offset = 0 } = req.query;
    const where = {};
    if (status && STATUSES.includes(status)) where.status = status;
    if (type   && TYPES.includes(type))      where.type   = type;
    if (categoryId) where.categoryId = categoryId;
    if (q) where.title = { [Op.iLike]: `%${q}%` };

    const lim = Math.max(1, Math.min(+limit || 50, 200));
    const off = Math.max(0, Math.min(+offset || 0, 10000));

    const { count, rows } = await Post.findAndCountAll({
      where,
      include: fullInclude(),
      order: [['updatedAt', 'DESC']],
      limit: lim,
      offset: off,
      distinct: true,
    });
    res.json({ ok: true, posts: rows.map(attachId), total: count });
  } catch (e) { logger.error(e); serverError(res, e); }
};

exports.getOne = async (req, res) => {
  try {
    const post = await Post.findByPk(req.params.id, { include: fullInclude() });
    if (!post) return res.status(404).json({ error: 'یافت نشد' });
    res.json({ ok: true, post: attachId(post) });
  } catch (e) { logger.error(e); serverError(res, e); }
};

exports.create = async (req, res) => {
  try {
    const cleaned = cleanPostInput(req.body);
    const {
      title, slug, excerpt, body, type, status,
      featuredImage, videoUrl, glossaryTerm,
      seoTitle, seoDescription, ogImage,
      categoryId, tagIds, publishedAt, featured,
    } = cleaned;

    if (!title || !title.trim()) return res.status(400).json({ error: 'عنوان الزامی است' });
    if (type     && !TYPES.includes(type))       return res.status(400).json({ error: 'نوع نامعتبر' });
    if (status   && !STATUSES.includes(status))  return res.status(400).json({ error: 'وضعیت نامعتبر' });

    // Slug: explicit (manual) → re-slugify and reject on clash.
    // Missing → auto-derive from title and auto-suffix on clash.
    const slugProvided = !!(slug && String(slug).trim());
    let finalSlug = slugify(slugProvided ? slug : title);
    if (!finalSlug) return res.status(400).json({ error: 'نامک نامعتبر است' });
    if (slugProvided) {
      const clash = await Post.findOne({ where: { slug: finalSlug } });
      if (clash) return res.status(409).json({ error: 'این نامک قبلاً استفاده شده است' });
    } else {
      finalSlug = await ensureUniqueSlug(finalSlug);
    }

    const finalStatus = status || 'draft';
    const post = await Post.create({
      title: title.trim(),
      slug:  finalSlug,
      excerpt: excerpt || null,
      body:    body || null,
      type:   type   || 'article',
      status: finalStatus,
      featuredImage: featuredImage || null,
      videoUrl:      videoUrl || null,
      glossaryTerm:  glossaryTerm || null,
      seoTitle:        seoTitle || null,
      seoDescription:  seoDescription || null,
      ogImage:         ogImage || null,
      categoryId: categoryId || null,
      authorId:   req.user.id,
      featured:   !!featured,
      publishedAt: finalStatus === 'published' ? (publishedAt ? new Date(publishedAt) : new Date()) : null,
    });

    await syncTags(post, tagIds);

    await audit({
      actorId: req.user.id, action: 'post.created',
      entity: 'post', entityId: post.id,
      details: { title: post.title, slug: post.slug, status: post.status, type: post.type },
      ip: req.ip,
    });

    const full = await Post.findByPk(post.id, { include: fullInclude() });
    res.json({ ok: true, post: attachId(full) });
  } catch (e) { logger.error(e); serverError(res, e); }
};

exports.update = async (req, res) => {
  try {
    const post = await Post.findByPk(req.params.id);
    if (!post) return res.status(404).json({ error: 'یافت نشد' });

    const before = {
      title: post.title, slug: post.slug, status: post.status, type: post.type,
      categoryId: post.categoryId,
    };

    const cleaned = cleanPostInput(req.body);
    const fields = [
      'title', 'slug', 'excerpt', 'body', 'type', 'status',
      'featuredImage', 'videoUrl', 'glossaryTerm',
      'seoTitle', 'seoDescription', 'ogImage', 'categoryId',
      'featured',
    ];
    const patch = {};
    for (const f of fields) if (cleaned[f] !== undefined) patch[f] = cleaned[f];
    if (patch.featured !== undefined) patch.featured = !!patch.featured;

    if (patch.type     && !TYPES.includes(patch.type))       return res.status(400).json({ error: 'نوع نامعتبر' });
    if (patch.status   && !STATUSES.includes(patch.status))  return res.status(400).json({ error: 'وضعیت نامعتبر' });
    if (patch.title !== undefined && !String(patch.title).trim()) return res.status(400).json({ error: 'عنوان الزامی است' });
    if (patch.slug  !== undefined) {
      const normalized = slugify(patch.slug);
      if (!normalized) return res.status(400).json({ error: 'نامک نامعتبر است' });
      patch.slug = normalized;
      if (patch.slug !== post.slug) {
        const clash = await Post.findOne({ where: { slug: patch.slug } });
        if (clash) return res.status(409).json({ error: 'این نامک قبلاً استفاده شده است' });
      }
    }
    if (patch.title !== undefined) patch.title = String(patch.title).trim();

    // Stamp publishedAt the first time status flips to "published".
    if (patch.status === 'published' && post.status !== 'published' && !post.publishedAt) {
      patch.publishedAt = req.body.publishedAt ? new Date(req.body.publishedAt) : new Date();
    }
    if (req.body.publishedAt !== undefined && patch.status !== 'published') {
      patch.publishedAt = req.body.publishedAt ? new Date(req.body.publishedAt) : null;
    }

    await post.update(patch);
    if (req.body.tagIds !== undefined) await syncTags(post, req.body.tagIds);

    const after = {
      title: post.title, slug: post.slug, status: post.status, type: post.type,
      categoryId: post.categoryId,
    };
    await audit({
      actorId: req.user.id, action: 'post.updated',
      entity: 'post', entityId: post.id,
      details: { before, after }, ip: req.ip,
    });

    const full = await Post.findByPk(post.id, { include: fullInclude() });
    res.json({ ok: true, post: attachId(full) });
  } catch (e) { logger.error(e); serverError(res, e); }
};

// Image upload for featured image + in-body editor images. Returns the
// hosted URL (S3 if configured, otherwise local /uploads fallback).
// Multer + magic-byte sniff have already run on the request.
exports.uploadImage = async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'فایل دریافت نشد' });
    const url = await uploadFile(req.file);
    res.json({ ok: true, url });
  } catch (e) { logger.error(e); serverError(res, e); }
};

exports.remove = async (req, res) => {
  try {
    const post = await Post.findByPk(req.params.id);
    if (!post) return res.status(404).json({ error: 'یافت نشد' });
    const snapshot = { title: post.title, slug: post.slug, status: post.status, type: post.type };
    await post.destroy();
    await audit({
      actorId: req.user.id, action: 'post.deleted',
      entity: 'post', entityId: req.params.id,
      details: snapshot, ip: req.ip,
    });
    res.json({ ok: true });
  } catch (e) { logger.error(e); serverError(res, e); }
};
