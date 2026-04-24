const express = require('express');
const c = require('../controllers/statsController');
const { auth, requireRole } = require('../middleware/auth');
const router = express.Router();
router.get('/dashboard', auth, requireRole('support', 'admin'), c.dashboardStats);
router.get('/audit', auth, requireRole('admin'), c.auditLog);
module.exports = router;
