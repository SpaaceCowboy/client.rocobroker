const express = require('express');
const c = require('../controllers/staffChatController');
const { auth, requireRole } = require('../middleware/auth');

const router = express.Router();
router.use((req, res) => res.status(404).json({ error: 'Not found' }));
router.use(auth, requireRole('support', 'admin'));
router.get('/unread-count', c.unreadCount);
router.get('/rooms', c.rooms);
router.get('/rooms/:roomId/messages', c.messages);
router.get('/rooms/:roomId/search', c.search);
router.post('/rooms/:roomId/messages', c.send);
router.patch('/rooms/:roomId/messages/:messageId', c.edit);
router.post('/rooms/:roomId/read', c.markRead);

module.exports = router;
