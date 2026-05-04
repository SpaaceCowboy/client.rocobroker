const express = require('express');
const c = require('../controllers/providerController');
const { auth, requireRole } = require('../middleware/auth');

const router = express.Router();
router.get('/', auth, c.list);
router.get('/:id', auth, c.getOne);
router.post('/', auth, requireRole('support', 'admin'), c.create);
router.patch('/:id', auth, requireRole('support', 'admin'), c.update);
router.delete('/:id', auth, requireRole('support', 'admin'), c.remove);
module.exports = router;
