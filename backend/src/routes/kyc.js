const express = require('express');
const c = require('../controllers/kycController');
const { auth, requireRole } = require('../middleware/auth');
const { upload } = require('../middleware/upload');
const { validateFileTypes } = require('../middleware/fileValidator');
const kycUpload = upload.fields([
  { name: 'idCardFront', maxCount: 1 },
  { name: 'idCardBack', maxCount: 1 },
  { name: 'selfieWithId', maxCount: 1 },
]);
const router = express.Router();
router.post('/submit', auth, kycUpload, validateFileTypes, c.submit);
router.post('/resubmit', auth, kycUpload, validateFileTypes, c.resubmit);
router.get('/mine', auth, c.mine);
router.get('/', auth, requireRole('support', 'admin'), c.list);
router.get('/user/:userId', auth, requireRole('support', 'admin'), c.byUser);
router.post('/:id/review', auth, requireRole('support', 'admin'), c.review);
module.exports = router;
