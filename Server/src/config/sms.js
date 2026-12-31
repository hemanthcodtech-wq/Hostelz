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
      const useDlt = Boolean(env.SMS_SENDER_ID && env.FAST2SMS_MESSAGE_ID);
      const payload = useDlt
        ? {
            route: 'dlt',
            sender_id: env.SMS_SENDER_ID,
            message: env.FAST2SMS_MESSAGE_ID,
            variables_values: code,
            numbers,
          }
        : {
            route: 'otp',
            variables_values: code,
            numbers,
          };
      const res = await fetch('https://www.fast2sms.com/dev/bulkV2', {
        method: 'POST',
        headers: {
          authorization: env.OTP_API_KEY,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const body = await res.text();
        throw new Error(`Fast2SMS HTTP ${res.status}: ${body.slice(0, 200)}`);
      }
      return { delivered: true, deliveryMode: useDlt ? 'fast2sms-dlt' : 'fast2sms' };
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

/**
 * Inspect SMS OTP provider configuration without sending any SMS.
 */
export function checkSmsConfig(config = env) {
  const provider = String(config.OTP_PROVIDER || '').trim().toLowerCase();

  if (!provider || provider === 'console') {
    return {
      ok: false,
      mode: 'console',
      reason: 'OTP_PROVIDER not set (real SMS OTP disabled; configure fast2sms, msg91, or twilio)',
    };
  }

  if (provider === 'test') {
    return {
      ok: false,
      mode: 'test',
      reason: 'OTP_PROVIDER=test (on-screen test OTP active — switch to fast2sms, msg91, or twilio before public launch)',
    };
  }

  if (provider === 'msg91') {
    const missing = [];
    if (!String(config.OTP_API_KEY || '').trim()) missing.push('OTP_API_KEY');
    if (!String(config.MSG91_TEMPLATE_ID || '').trim()) missing.push('MSG91_TEMPLATE_ID');
    if (missing.length > 0) {
      return {
        ok: false,
        mode: 'msg91',
        missingConfig: true,
        reason: `MSG91 selected but missing ${missing.join(', ')}`,
      };
    }
    return {
      ok: true,
      mode: 'msg91',
      detail: `MSG91 configured (template=${String(config.MSG91_TEMPLATE_ID).trim()})`,
    };
  }

  if (provider === 'fast2sms') {
    if (!String(config.OTP_API_KEY || '').trim()) {
      return {
        ok: false,
        mode: 'fast2sms',
        missingConfig: true,
        reason: 'Fast2SMS selected but missing OTP_API_KEY',
      };
    }
    const route = String(config.SMS_SENDER_ID || '').trim() && String(config.FAST2SMS_MESSAGE_ID || '').trim() ? 'dlt' : 'otp';
    return {
      ok: true,
      mode: 'fast2sms',
      detail: `Fast2SMS configured (route=${route})`,
    };
  }

  if (provider === 'twilio') {
    const missing = [];
    if (!String(config.TWILIO_ACCOUNT_SID || '').trim()) missing.push('TWILIO_ACCOUNT_SID');
    if (!String(config.OTP_API_KEY || '').trim()) missing.push('OTP_API_KEY');
    if (!String(config.TWILIO_FROM_NUMBER || '').trim()) missing.push('TWILIO_FROM_NUMBER');
    if (missing.length > 0) {
      return {
        ok: false,
        mode: 'twilio',
        missingConfig: true,
        reason: `Twilio selected but missing ${missing.join(', ')}`,
      };
    }
    return {
      ok: true,
      mode: 'twilio',
      detail: `Twilio configured (from=${String(config.TWILIO_FROM_NUMBER).trim()})`,
    };
  }

  return {
    ok: false,
    mode: provider,
    missingConfig: true,
    reason: `Unsupported OTP_PROVIDER "${provider}" (expected fast2sms, msg91, twilio, or test)`,
  };
}
