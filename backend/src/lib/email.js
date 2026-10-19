const nodemailer = require('nodemailer');
const { randomUUID } = require('node:crypto');
const logger = require('../logger');
let transporter;
async function sendEmail({ to, subject, html }) {
  const correlationId = randomUUID();
  const start = Date.now();
  if (!process.env.SMTP_HOST) {
    if (process.env.NODE_ENV === 'production') throw new Error('سرویس ایمیل پیکربندی نشده است');
    logger.info({ correlationId, status: 'development', ms: Date.now() - start }, 'Email not sent in development');
    return;
  }
  if (!transporter) transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST, port: Number(process.env.SMTP_PORT) || 587,
    secure: process.env.SMTP_SECURE === 'true',
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 15000,
  });
  try {
    // No automatic retries after ambiguous SMTP outcomes.
    const outcome = await transporter.sendMail({ from: process.env.SMTP_FROM || 'noreply@roco.broker', to, subject, html });
    if (!outcome.accepted?.length) throw new Error('Email was not accepted');
    logger.info({ correlationId, status: 'accepted', ms: Date.now() - start }, 'Email delivery outcome');
  } catch (error) {
    logger.error({ correlationId, errorCode: error.code || error.name, ms: Date.now() - start }, 'Email delivery failed');
    throw new Error('ارسال ایمیل ناموفق بود؛ لطفاً دوباره تلاش کنید');
  }
}
module.exports = { sendEmail };
