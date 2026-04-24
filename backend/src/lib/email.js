const nodemailer = require('nodemailer');
const logger = require('../logger');
let transporter = null;
function getTransporter() {
  if (transporter) return transporter;
  if (process.env.SMTP_HOST) {
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST, port: parseInt(process.env.SMTP_PORT || '587'),
      secure: process.env.SMTP_SECURE === 'true',
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    });
  }
  return transporter;
}
async function sendEmail({ to, subject, html }) {
  const t = getTransporter();
  if (!t) {
    logger.info({ to, subject }, '📧 EMAIL (dev — not sent)');
    logger.info(html);
    return;
  }
  await t.sendMail({ from: process.env.SMTP_FROM || 'noreply@roco.broker', to, subject, html });
  logger.info({ to, subject }, 'Email sent');
}
module.exports = { sendEmail };
