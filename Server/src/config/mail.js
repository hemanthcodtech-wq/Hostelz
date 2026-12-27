import nodemailer from 'nodemailer';
import env from './env.js';
import logger from '../utils/logger.js';

let transporter = null;

export function resetMailTransporter() {
  transporter = null;
}

export function getMailTransporter() {
  if (!env.integrations.smtp) return null;
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_PORT === 465 ? true : env.SMTP_SECURE,
      auth: {
        user: env.SMTP_USER,
        pass: env.SMTP_PASS,
      },
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 15000,
    });
  }
  return transporter;
}

export function buildOtpEmail({ code, expiryMinutes = 5, appName = 'Hostelzzz' }) {
  const safeAppName = String(appName || 'Hostelzzz');
  const safeCode = String(code);
  const safeMinutes = Number(expiryMinutes) || 5;
  const subject = `Your ${safeAppName} verification code: ${safeCode}`;
  const text = `Your ${safeAppName} one-time verification code is ${safeCode}. It expires in ${safeMinutes} minutes. If you did not request this code, you can safely ignore this email.`;
  const html = `
    <div style="margin:0;padding:24px;background-color:#F3FFF9;font-family:Arial,Helvetica,sans-serif;color:#06281F;">
      <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="max-width:480px;margin:0 auto;background:#FFFFFF;border:1px solid #D2E7DF;border-radius:16px;overflow:hidden;">
        <tr>
          <td style="background:#06281F;padding:24px 28px;text-align:center;">
            <div style="font-size:22px;font-weight:700;letter-spacing:0.5px;color:#FFFFFF;">${safeAppName}</div>
            <div style="font-size:11px;letter-spacing:1.4px;text-transform:uppercase;color:#02D8B4;margin-top:6px;">Book &bull; Stay &bull; Manage</div>
          </td>
        </tr>
        <tr>
          <td style="padding:28px;">
            <p style="margin:0 0 12px;font-size:15px;font-weight:600;color:#06281F;">Verify your email address</p>
            <p style="margin:0 0 20px;font-size:13px;line-height:1.6;color:#52655F;">
              Use the one-time verification code below to continue signing in to your ${safeAppName} account.
            </p>
            <div style="margin:0 0 20px;padding:16px;border-radius:12px;background:#E6F7F2;border:1px solid #D2E7DF;text-align:center;">
              <span style="font-size:32px;font-weight:700;letter-spacing:8px;color:#006A62;">${safeCode}</span>
            </div>
            <p style="margin:0 0 8px;font-size:12px;color:#52655F;">
              This code expires in <strong>${safeMinutes} minutes</strong>.
            </p>
            <p style="margin:0;font-size:12px;color:#81958E;">
              For your security, do not share this code with anyone. If you did not request it, you can ignore this email.
            </p>
          </td>
        </tr>
      </table>
    </div>
  `.trim();

  return { subject, text, html };
}

export async function verifyMailConnection() {
  const client = getMailTransporter();
  if (!client) {
    return {
      ok: false,
      configured: false,
      reason: 'SMTP_HOST / SMTP_USER / SMTP_PASS not configured',
    };
  }
  await client.verify();
  return {
    ok: true,
    configured: true,
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_PORT === 465 ? true : env.SMTP_SECURE,
    from: env.MAIL_FROM,
  };
}

export async function sendMail({ to, subject, html, text }) {
  const client = getMailTransporter();
  if (!client) {
    logger.info('SMTP not configured; email delivery skipped', { to, subject });
    return { delivered: false, reason: 'SMTP_NOT_CONFIGURED' };
  }
  const from = env.MAIL_FROM || env.SMTP_USER || 'Hostelzzz <noreply@hostelzzz.in>';
  try {
    const info = await client.sendMail({
      from,
      to,
      subject,
      html,
      text,
    });
    logger.info('SMTP email sent', { to, subject, messageId: info.messageId });
    return { delivered: true, messageId: info.messageId };
  } catch (err) {
    logger.error('SMTP email delivery failed', {
      to,
      subject,
      error: err.message,
      code: err.code,
      responseCode: err.responseCode,
    });
    throw err;
  }
}
