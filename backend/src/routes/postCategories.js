const express = require('express');
const c = require('../controllers/postCategoryController');
const { auth, requireRole } = require('../middleware/auth');

const router = express.Router();

router.get('/public', c.list);

router.use(auth, requireRole('support', 'admin'));
router.get('/',       c.list);
router.post('/',      c.create);
router.patch('/:id',  c.update);
router.delete('/:id', c.remove);

module.exports = router;
