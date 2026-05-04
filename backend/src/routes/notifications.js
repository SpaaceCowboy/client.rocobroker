const express = require('express');
const c = require('../controllers/notificationController');
const { auth } = require('../middleware/auth');

const router = express.Router();
router.get('/', auth, c.list);
router.post('/read-all', auth, c.markAllRead);
router.post('/:id/read', auth, c.markRead);

module.exports = router;
