const express = require('express');
const c = require('../controllers/postController');
const { auth, requireRole } = require('../middleware/auth');

const router = express.Router();

// Public reads
router.get('/public',         c.publicList);
router.get('/public/:slug',   c.publicGetBySlug);

// Admin (support/admin)
router.use(auth, requireRole('support', 'admin'));
router.get('/',       c.list);
router.post('/',      c.create);
router.get('/:id',    c.getOne);
router.patch('/:id',  c.update);
router.delete('/:id', c.remove);

module.exports = router;
