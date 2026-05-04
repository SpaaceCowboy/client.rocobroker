const express = require('express');
const c = require('../controllers/walletController');
const { auth, requireRole } = require('../middleware/auth');

const router = express.Router();
router.get('/deposit-addresses', auth, c.depositAddresses);
router.get('/me', auth, c.getMine);
router.post('/me', auth, c.createMine);
router.patch('/me', auth, c.updateMine);
router.get('/user/:userId', auth, requireRole('support', 'admin'), c.getByUserId);
router.patch('/user/:userId', auth, requireRole('support', 'admin'), c.updateByUserId);
module.exports = router;
