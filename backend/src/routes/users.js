const express = require('express');
const rateLimit = require('express-rate-limit');
const c = require('../controllers/userController');
const { auth, requireRole } = require('../middleware/auth');

// 3 mobile-OTP requests per hour per IP for the credential-change flow.
// Tight cap because each call costs an SMS to a number the user picked.
const mobileOtpLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 3,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'تعداد درخواست‌ها بیش از حد مجاز است. لطفاً ۱ ساعت بعد تلاش کنید.' },
});

const router = express.Router();

// Self-serve routes — declared before the `:id` ones so `/me/profile`
// doesn't get matched as `:id = 'me'`.
router.patch('/me/profile', auth, c.updateMyProfile);
router.patch('/me/username', auth, c.updateMyUsername);
router.get('/me/accounts', auth, c.getMyAccounts);
router.post('/me/accounts', auth, requireRole('client'), c.requestAccount);
router.post('/me/credentials/mobile-otp', mobileOtpLimiter, auth, c.requestMobileChangeOtp);
router.patch('/me/credentials', auth, c.updateMyCredentials);

router.get('/:id', auth, requireRole('support', 'admin'), c.getById);
router.patch('/:id/profile', auth, requireRole('support', 'admin'), c.updateProfile);
router.patch('/:id/accounts/:accountId/status', auth, requireRole('support', 'admin'), c.setAccountStatus);
router.patch('/:id/credentials', auth, requireRole('admin'), c.updateCredentials);
router.get('/:id/audit', auth, requireRole('support', 'admin'), c.auditHistory);

module.exports = router;
