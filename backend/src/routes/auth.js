const express = require('express');
const c = require('../controllers/authController');
const pr = require('../controllers/passwordResetController');
const { auth, onboardingAuth } = require('../middleware/auth');
const { loginLimiter, registerLimiter } = require('../middleware/rateLimiter');
const router = express.Router();
router.post('/register', registerLimiter, c.register);        // name + phone → send OTP
router.post('/verify-otp', loginLimiter, c.verifyOtp);        // verify OTP → JWT (limit to prevent brute-force)
router.post('/send-login-otp', loginLimiter, c.sendLoginOtp); // login via phone OTP
router.post('/client-login', loginLimiter, c.clientLogin);     // login via email+password
router.post('/emergency-onboarding/otp/resend', loginLimiter, onboardingAuth('otp'), c.resendEmergencyOtp);
router.post('/emergency-onboarding/otp/verify', loginLimiter, onboardingAuth('otp'), c.verifyEmergencyOtp);
router.post('/emergency-onboarding/password', loginLimiter, onboardingAuth('password'), c.completeEmergencyPassword);
router.post('/login', loginLimiter, c.login);                  // support login
router.get('/me', auth, c.me);
router.post('/forgot-password', loginLimiter, pr.requestReset);
router.post('/reset-password', pr.resetPassword);
module.exports = router;
