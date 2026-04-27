const express = require('express');
const c = require('../controllers/statsController');
const clients = require('../controllers/clientController');
const { auth, requireRole } = require('../middleware/auth');
const router = express.Router();
router.get('/dashboard', auth, requireRole('support', 'admin'), c.dashboardStats);
router.get('/audit', auth, requireRole('admin'), c.auditLog);
router.get('/clients', auth, requireRole('support', 'admin'), clients.list);
module.exports = router;
