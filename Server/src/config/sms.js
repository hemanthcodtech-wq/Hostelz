import env from './env.js';
import logger from '../utils/logger.js';

/**
 * Pluggable SMS OTP dispatcher.
 * Supports MSG91, Fast2SMS, Twilio, or safe test/console fallback until live SMS keys are configured.
 */
export async function sendSmsOtp({ phone, code, expiryMinutes = 10, appName = env.APP_NAME }) {
  const provider = String(env.OTP_PROVIDER || '').trim().toLowerCase();
  const message = `Your ${appName} verification code is ${code}. Valid for ${expiryMinutes} minutes. Do not share this code.`;

  if (provider === 'msg91' && env.OTP_API_KEY && env.MSG91_TEMPLATE_ID) {
    try {
      const mobile = phone.replace(/\D/g, '');
      const res = await fetch('https://control.msg91.com/api/v5/otp', {
        method: 'POST',
        headers: {
          authkey: env.OTP_API_KEY,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          template_id: env.MSG91_TEMPLATE_ID,
          mobile,
          otp: code,
          otp_expiry: expiryMinutes,
        }),
      });
      if (!res.ok) {
        const body = await res.text();
        throw new Error(`MSG91 HTTP ${res.status}: ${body.slice(0, 200)}`);
      }
      return { delivered: true, deliveryMode: 'msg91' };
    } catch (err) {
      logger.error('MSG91 SMS dispatch failed', { error: err.message, phone });
      throw err;
    }
  }

  if (provider === 'fast2sms' && env.OTP_API_KEY) {
    try {
      const numbers = phone.replace(/^\+?91/, '').replace(/\D/g, '');
      const res = await fetch('https://www.fast2sms.com/dev/bulkV2', {
        method: 'POST',
        headers: {
          authorization: env.OTP_API_KEY,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          route: 'otp',
          variables_values: code,
          numbers,
        }),
      });
      if (!res.ok) {
        const body = await res.text();
        throw new Error(`Fast2SMS HTTP ${res.status}: ${body.slice(0, 200)}`);
      }
      return { delivered: true, deliveryMode: 'fast2sms' };
    } catch (err) {
      logger.error('Fast2SMS dispatch failed', { error: err.message, phone });
      throw err;
    }
  }

  if (provider === 'twilio' && env.TWILIO_ACCOUNT_SID && env.OTP_API_KEY && env.TWILIO_FROM_NUMBER) {
    try {
      const creds = Buffer.from(`${env.TWILIO_ACCOUNT_SID}:${env.OTP_API_KEY}`).toString('base64');
      const form = new URLSearchParams({
        To: phone,
        From: env.TWILIO_FROM_NUMBER,
        Body: message,
      });
      const res = await fetch(
        `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(env.TWILIO_ACCOUNT_SID)}/Messages.json`,
        {
          method: 'POST',
          headers: {
            Authorization: `Basic ${creds}`,
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: form.toString(),
        }
      );
      if (!res.ok) {
        const body = await res.text();
        throw new Error(`Twilio HTTP ${res.status}: ${body.slice(0, 200)}`);
      }
      return { delivered: true, deliveryMode: 'twilio' };
    } catch (err) {
      logger.error('Twilio SMS dispatch failed', { error: err.message, phone });
      throw err;
    }
  }

  logger.info('SMS OTP generated (test/console mode — configure OTP_PROVIDER for live SMS)', {
    phone,
    provider: provider || 'console',
    otp: env.NODE_ENV !== 'production' || provider === 'test' ? code : '[REDACTED]',
  });

  return {
    delivered: false,
    deliveryMode: 'console',
  };
}
