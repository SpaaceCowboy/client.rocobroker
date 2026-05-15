const express = require('express');
const c = require('../controllers/taskController');
const { auth, requireRole } = require('../middleware/auth');

const router = express.Router();
router.use(auth, requireRole('support', 'admin'));

router.get('/unread-count',    c.unreadCount);
router.get('/',                c.list);
router.post('/',               c.create);
router.get('/:id',             c.getOne);
router.patch('/:id',           c.update);
router.get('/:id/revisions',   c.listBodyRevisions);
router.post('/:id/comments',   c.addComment);
router.delete('/:id',          requireRole('admin'), c.remove);

module.exports = router;
