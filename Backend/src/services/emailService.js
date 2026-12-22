const config = require('../config/env');
const { ServiceUnavailableError } = require('../utils/errors');

let transporter = null;

function getTransporter() {
  const { host, port, secure, user, password, from } = config.email.smtp;
  if (!host || !user || !password || !from) {
    throw new ServiceUnavailableError('Password reset email is not configured');
  }

  if (!transporter) {
    // Lazy loading keeps SMTP dependencies out of apps that do not use email.
    // eslint-disable-next-line global-require
    const nodemailer = require('nodemailer');
    transporter = nodemailer.createTransport({
      host,
      port,
      secure,
      auth: { user, pass: password },
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 20_000,
    });
  }

  return { transporter, from };
}

function assertConfigured() {
  getTransporter();
}

async function sendPasswordResetEmail({ to, name, resetUrl }) {
  const { transporter: smtp, from } = getTransporter();
  await smtp.sendMail({
    from,
    to,
    subject: 'Reset your Meetly password',
    text: [
      `Hi ${name || 'there'},`,
      '',
      'We received a request to reset your Meetly password.',
      `Use this link within 30 minutes: ${resetUrl}`,
      '',
      "If you didn't request this, you can ignore this email.",
    ].join('\n'),
  });
}

module.exports = { assertConfigured, sendPasswordResetEmail };
