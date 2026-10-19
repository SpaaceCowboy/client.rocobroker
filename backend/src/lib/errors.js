// Generic 500 helper. In production we never echo the underlying error
// message to the client — it can leak SQL fragments, file paths, library
// internals. Logging happens at the call site (controllers `logger.error`
// before calling this), so we only shape the response here.
const PROD_FALLBACK = 'خطای داخلی سرور. لطفاً دوباره تلاش کنید.';

class OtpLimitError extends Error {
  constructor(retryAfterSeconds) {
    super('تعداد درخواست‌های کد تایید بیش از حد مجاز است؛ لطفاً کمی صبر کنید');
    this.name = 'OtpLimitError';
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

function serverError(res, e, fallback = PROD_FALLBACK) {
  if (e instanceof OtpLimitError) {
    res.setHeader('Retry-After', String(e.retryAfterSeconds));
    return res.status(429).json({ error: e.message, code: 'RATE_LIMITED', retryAfterSeconds: e.retryAfterSeconds });
  }
  const isProd = process.env.NODE_ENV === 'production';
  res.status(500).json({ error: isProd ? fallback : (e?.message || fallback) });
}

module.exports = { serverError, OtpLimitError };
