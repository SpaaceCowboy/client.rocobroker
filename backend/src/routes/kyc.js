const express = require('express');
const c = require('../controllers/kycController');
const { auth, requireRole } = require('../middleware/auth');
const { upload } = require('../middleware/upload');
const { validateFileTypes, cleanup } = require('../middleware/fileValidator');
const { validateKyc } = require('../middleware/validateKyc');
const logger = require('../logger');
const { serverError } = require('../lib/errors');
const kycUpload = upload.fields([
  { name: 'idCardFront', maxCount: 1 },
  { name: 'idCardBack', maxCount: 1 },
  { name: 'selfieWithId', maxCount: 1 },
]);
const router = express.Router();
function parseKycUpload(req, res, next) {
  kycUpload(req, res, async error => {
    if (!error) return next();
    await cleanup(req);
    if (error.code?.startsWith('LIMIT_') || error.message === 'فرمت فایل مجاز نیست. فقط تصاویر و PDF/DOCX') {
      return res.status(400).json({ error: 'تصاویر احراز هویت باید PNG، JPEG یا WebP و حداکثر ۱۰ مگابایت باشند' });
    }
    logger.error({ errorCode: error.code || error.name }, 'KYC upload failed');
    serverError(res, error);
  });
}
router.post('/submit', auth, requireRole('client'), parseKycUpload, validateFileTypes, validateKyc, c.submit);
router.post('/resubmit', auth, requireRole('client'), parseKycUpload, validateFileTypes, validateKyc, c.resubmit);
router.get('/mine', auth, c.mine);
router.get('/', auth, requireRole('support', 'admin'), c.list);
router.get('/user/:userId', auth, requireRole('support', 'admin'), c.byUser);
router.get('/:id', auth, requireRole('support', 'admin'), c.getOne);
router.post('/:id/review', auth, requireRole('support', 'admin'), c.review);
module.exports = router;
