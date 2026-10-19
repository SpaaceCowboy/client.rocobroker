const { randomUUID } = require('node:crypto');
const logger = require('../logger');

async function sendOtp(mobile, code) {
  const correlationId = randomUUID();
  const start = Date.now();
  if (!process.env.HAMKARAN_API_KEY) {
    if (process.env.NODE_ENV === 'production') throw new Error('سرویس پیامک پیکربندی نشده است');
    logger.info({ correlationId, status: 'development', ms: Date.now() - start }, 'SMS not sent in development');
    return { ok: true, dev: true };
  }
  try {
    const form = new FormData();
    form.append('dest', mobile); form.append('src', process.env.HAMKARAN_LINE_NUMBER); form.append('otp', String(code));
    // No automatic retries: an ambiguous delivery must not send duplicate SMS.
    const response = await fetch(process.env.HAMKARAN_API_URL || 'https://api.hamkaran.cloud/api/hamkaran/v1/send-otp', {
      method: 'POST', headers: { key: process.env.HAMKARAN_API_KEY }, body: form, signal: AbortSignal.timeout(10000),
    });
    const data = await response.json().catch(() => ({}));
    logger.info({ correlationId, status: response.status, accepted: response.ok && data.code === '1', ms: Date.now() - start }, 'SMS delivery outcome');
    if (!response.ok || data.code !== '1') throw new Error('ارسال کد تایید ناموفق بود');
    return { ok: true };
  } catch (error) {
    logger.error({ correlationId, errorCode: error.name, ms: Date.now() - start }, 'SMS delivery failed');
    throw new Error('ارسال کد تایید ناموفق بود؛ لطفاً دوباره تلاش کنید');
  }
}
module.exports = { sendOtp };
