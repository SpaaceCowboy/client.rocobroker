// Generic 500 helper. In production we never echo the underlying error
// message to the client — it can leak SQL fragments, file paths, library
// internals. Logging happens at the call site (controllers `logger.error`
// before calling this), so we only shape the response here.
const PROD_FALLBACK = 'خطای داخلی سرور. لطفاً دوباره تلاش کنید.';

function serverError(res, e, fallback = PROD_FALLBACK) {
  const isProd = process.env.NODE_ENV === 'production';
  res.status(500).json({ error: isProd ? fallback : (e?.message || fallback) });
}

module.exports = { serverError };
