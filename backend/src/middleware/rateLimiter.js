const rateLimit = require('express-rate-limit');

// #1: 5 login attempts per 15 min per IP
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'تعداد تلاش‌ها بیش از حد مجاز است. لطفاً ۱۵ دقیقه بعد تلاش کنید.' },
});

// #1: 3 registration attempts per hour per IP
const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 3,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'تعداد ثبت‌نام بیش از حد مجاز است. لطفاً بعداً تلاش کنید.' },
});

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

module.exports = { loginLimiter, registerLimiter, apiLimiter, guestChatStartLimiter, guestChatReadLimiter };
