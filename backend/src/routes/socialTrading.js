const express = require('express');
const c = require('../controllers/socialTradingController');
const { auth, requireRole } = require('../middleware/auth');

const router = express.Router();
router.get('/me', auth, c.getMine);
router.post('/me/enroll', auth, c.enrollMine);
router.get('/', auth, requireRole('support', 'admin'), c.listAll);
router.get('/user/:userId', auth, requireRole('support', 'admin'), c.getByUserId);
router.patch('/user/:userId', auth, requireRole('support', 'admin'), c.updateByUserId);
router.delete('/user/:userId/:providerId', auth, requireRole('support', 'admin'), c.removeEnrollment);
module.exports = router;
