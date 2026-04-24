
const logger = require('../logger');

async function sendOtp(mobile, code) {
  if (!process.env.HAMKARAN_API_KEY) {
    // Dev mode — log instead of sending
    logger.info({ mobile, code }, '📱 OTP (dev — not sent)');
    return { ok: true, dev: true };
  }

  try {
    const form = new FormData();
    form.append('dest', mobile);
    form.append('src', process.env.HAMKARAN_LINE_NUMBER);
    form.append('otp', String(code));

    const res = await fetch(
      process.env.HAMKARAN_API_URL || 'https://api.hamkaran.cloud/api/hamkaran/v1/send-otp',
      {
        method: 'POST',
        headers: { 'key': process.env.HAMKARAN_API_KEY },
        body: form,
      }
    );

    const data = await res.json().catch(() => ({}));

    if (data.code === '1') {
      logger.info({ mobile, actionId: data.actionIDUuid }, 'OTP sent via Hamkaran');
      return { ok: true };
    }

    logger.error({ status: res.status, data }, 'Hamkaran OTP failed');
    throw new Error(data.msg || 'ارسال کد تایید ناموفق');
  } catch (e) {
    logger.error(e, 'Hamkaran OTP error');
    throw e;
  }
}

module.exports = { sendOtp };