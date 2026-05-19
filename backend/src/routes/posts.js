const express = require('express');
const c = require('../controllers/postController');
const { auth, requireRole } = require('../middleware/auth');
const { imageUpload } = require('../middleware/imageUpload');
const { validateFileTypes } = require('../middleware/fileValidator');

const router = express.Router();

// Reject non-UUID :id early so a stray request like `GET /uploads/image` (or
// any URL that lands on the `:id` routes with a non-UUID) returns a clean 404
// instead of a 500 from Sequelize choking on an invalid UUID cast.
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function requireUuidParam(req, res, next) {
  if (!UUID_RE.test(req.params.id)) return res.status(404).json({ error: 'یافت نشد' });
  next();
}

// Public reads
router.get('/public',         c.publicList);
router.get('/public/:slug',   c.publicGetBySlug);

// Admin (support/admin)
router.use(auth, requireRole('support', 'admin'));
router.get('/',       c.list);
router.post('/',      c.create);
router.post('/uploads/image', imageUpload.single('image'), validateFileTypes, c.uploadImage);
router.get('/:id',    requireUuidParam, c.getOne);
router.patch('/:id',  requireUuidParam, c.update);
router.delete('/:id', requireUuidParam, c.remove);

module.exports = router;
