const rateLimit = require('express-rate-limit');

const { randomUUID } = require('node:crypto');
const { AuthRateLimitStore } = require('../lib/authRateLimitStore');
const logger = require('../logger');

function authLimiter(scope, limit, windowMs, { keyGenerator, failuresOnly = false } = {}) {
  const middleware = rateLimit({
    windowMs, limit, standardHeaders: true, legacyHeaders: false,
    store: new AuthRateLimitStore(scope),
    ...(keyGenerator ? { keyGenerator } : {}),
    skipSuccessfulRequests: failuresOnly,
    // Password validation errors, vendor failures, and other limiters' 429s
    // must not turn into password failures for an entire shared network.
    requestWasSuccessful: (_req, res) => res.statusCode !== 401,
    handler(req, res) {
      const retryAfterSeconds = Math.max(1, Math.ceil((req.rateLimit.resetTime.getTime() - Date.now()) / 1000));
      const correlationId = randomUUID();
      logger.warn({ limiter: scope, status: 429, correlationId }, 'Authentication request throttled');
      res.setHeader('Retry-After', String(retryAfterSeconds));
      res.status(429).json({
        error: 'تعداد درخواست‌ها بیش از حد مجاز است. لطفاً پس از پایان زمان انتظار دوباره تلاش کنید.',
        code: 'RATE_LIMITED', retryAfterSeconds, correlationId,
      });
    },
  });
  return (req, res, next) => middleware(req, res, error => {
    if (!error) return next();
    const correlationId = randomUUID();
    logger.error({ limiter: scope, errorCode: error.name, correlationId }, 'Authentication limiter unavailable');
    res.status(503).json({ error: 'سرویس ورود موقتاً در دسترس نیست. لطفاً دوباره تلاش کنید.', correlationId });
  });
}

const minute = 60_000;
const account = req => req.body.email;
const mobile = req => req.body.mobile;
const user = req => req.user.id;
const loginIpLimiter = authLimiter('password-ip', 60, 15 * minute, { failuresOnly: true });
const loginAccountLimiter = authLimiter('password-account', 10, 15 * minute, { keyGenerator: account, failuresOnly: true });
const registerLimiter = authLimiter('register-ip', 30, 60 * minute);
const registerMobileLimiter = authLimiter('register-mobile', 3, 5 * minute, { keyGenerator: mobile });
const otpSendIpLimiter = authLimiter('otp-send-ip', 60, 60 * minute);
const otpSendMobileLimiter = authLimiter('otp-send-mobile', 3, 5 * minute, { keyGenerator: mobile });
const otpVerifyLimiter = authLimiter('otp-verify-ip', 120, 15 * minute);
const onboardingSendLimiter = authLimiter('onboarding-send-account', 3, 5 * minute, { keyGenerator: user });
const onboardingPasswordLimiter = authLimiter('onboarding-password-account', 20, 15 * minute, { keyGenerator: user });
const recoveryIpLimiter = authLimiter('recovery-ip', 60, 60 * minute);
const recoveryAccountLimiter = authLimiter('recovery-account', 3, 15 * minute, { keyGenerator: account });
const resetLimiter = authLimiter('password-reset-ip', 60, 15 * minute);
const mobileChangeLimiter = authLimiter('mobile-change-account', 3, 5 * minute, { keyGenerator: user });

// General API limiter
const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'تعداد درخواست‌ها بیش از حد مجاز' },
});

const guestChatStartLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'تعداد درخواست‌های شروع گفتگو بیش از حد مجاز است. لطفاً بعداً تلاش کنید.' },
});

const guestChatReadLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'تعداد درخواست‌ها بیش از حد مجاز است.' },
});

module.exports = {
  loginIpLimiter, loginAccountLimiter, registerLimiter, registerMobileLimiter,
  otpSendIpLimiter, otpSendMobileLimiter, otpVerifyLimiter, onboardingSendLimiter,
  onboardingPasswordLimiter, recoveryIpLimiter, recoveryAccountLimiter, resetLimiter,
  mobileChangeLimiter, apiLimiter, guestChatStartLimiter, guestChatReadLimiter,
};
