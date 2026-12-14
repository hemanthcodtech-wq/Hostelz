import nodemailer from 'nodemailer';
import env from './env.js';
import logger from '../utils/logger.js';

let transporter = null;

export function getMailTransporter() {
  if (!env.integrations.smtp) return null;
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_SECURE,
      auth: {
        user: env.SMTP_USER,
        pass: env.SMTP_PASS,
      },
    });
  }
  return transporter;
}

export async function sendMail({ to, subject, html, text }) {
  const client = getMailTransporter();
  if (!client) {
    logger.info('SMTP not configured; email delivery skipped', { to, subject });
    return { delivered: false, reason: 'SMTP_NOT_CONFIGURED' };
  }
  const info = await client.sendMail({
    from: env.MAIL_FROM,
    to,
    subject,
    html,
    text,
  });
  return { delivered: true, messageId: info.messageId };
}
