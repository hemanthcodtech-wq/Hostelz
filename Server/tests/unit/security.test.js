import { describe, expect, it } from 'vitest';
import crypto from 'crypto';
import env, { validateEnv } from '../../src/config/env.js';
import { paiseToRupees, rupeesToPaise, slugify } from '../../src/utils/format.js';
import { buildOtpAuthUri, generateBase32Secret, generateTotpCode, verifyTotpCode } from '../../src/utils/totp.js';
import { verifyRazorpaySignature, verifyRazorpayWebhookSignature } from '../../src/config/razorpay.js';
import { isOriginAllowed } from '../../src/config/cors.js';

describe('Environment & Money & Security Utilities', () => {
  it('validates environment config and blocks in-memory DB in production', () => {
    expect(() =>
      validateEnv({
        NODE_ENV: 'production',
        USE_IN_MEMORY_DB: 'true',
        JWT_ACCESS_SECRET: 'a'.repeat(40),
        JWT_REFRESH_SECRET: 'b'.repeat(40),
      })
    ).toThrow(/USE_IN_MEMORY_DB cannot be enabled in production/);
  });

  it('converts rupees and integer paise without floating-point drift', () => {
    expect(rupeesToPaise(7500)).toBe(750000);
    expect(rupeesToPaise(199.99)).toBe(19999);
    expect(paiseToRupees(750000)).toBe(7500);
    expect(slugify('Lakeview Hostel — Kondapur!')).toBe('lakeview-hostel-kondapur');
  });

  it('generates and verifies RFC 6238 TOTP codes for Admin MFA', () => {
    const secret = generateBase32Secret();
    const code = generateTotpCode(secret);
    expect(code).toMatch(/^\d{6}$/);
    expect(verifyTotpCode(secret, code)).toBe(true);
    expect(verifyTotpCode(secret, '000000')).toBe(false);
    expect(buildOtpAuthUri({ secret, accountName: 'admin@hostelzzz.in' })).toContain('otpauth://totp/');
  });

  it('allows exact, trailing-slash, FRONTEND_URL, and Vercel preview CORS origins while blocking untrusted domains', () => {
    const parsed = validateEnv({
      NODE_ENV: 'production',
      USE_IN_MEMORY_DB: 'false',
      MONGO_URI: 'mongodb+srv://example.mongodb.net/hostelzzz',
      FRONTEND_URL: 'https://hostelz.vercel.app/',
      CORS_ORIGINS: 'https://custom-hostel.example.com/',
      JWT_ACCESS_SECRET: 'a'.repeat(40),
      JWT_REFRESH_SECRET: 'b'.repeat(40),
    });
    expect(parsed.corsOrigins).toContain('https://hostelz.vercel.app');
    expect(parsed.corsOrigins).toContain('https://custom-hostel.example.com');

    const prevCors = [...env.corsOrigins];
    try {
      env.corsOrigins.push('https://hostelz.vercel.app');
      expect(isOriginAllowed('https://hostelz.vercel.app')).toBe(true);
      expect(isOriginAllowed('https://hostelz.vercel.app/')).toBe(true);
      expect(isOriginAllowed('https://hostelz-7sg2ugb6f-codetech2.vercel.app')).toBe(true);
      expect(isOriginAllowed('https://evil-site.example.org')).toBe(false);
    } finally {
      env.corsOrigins.length = 0;
      env.corsOrigins.push(...prevCors);
    }
  });

  it('verifies Razorpay payment & webhook HMAC signatures accurately', () => {
    const prevKeySecret = env.RAZORPAY_KEY_SECRET;
    const prevWebhookSecret = env.RAZORPAY_WEBHOOK_SECRET;
    env.RAZORPAY_KEY_SECRET = 'test_rzp_secret';
    env.RAZORPAY_WEBHOOK_SECRET = 'test_wh_secret';

    try {
      const orderId = 'order_123';
      const paymentId = 'pay_456';
      const validSig = crypto
        .createHmac('sha256', 'test_rzp_secret')
        .update(`${orderId}|${paymentId}`)
        .digest('hex');
      const wrongSameLenSig = 'a'.repeat(validSig.length);

      expect(verifyRazorpaySignature({ orderId, paymentId, signature: validSig })).toBe(true);
      expect(verifyRazorpaySignature({ orderId, paymentId, signature: wrongSameLenSig })).toBe(false);
      expect(verifyRazorpaySignature({ orderId, paymentId, signature: '' })).toBe(false);
      expect(verifyRazorpaySignature({ orderId, paymentId, signature: 'short' })).toBe(false);

      const rawBody = JSON.stringify({ event: 'payment.captured' });
      const validWhSig = crypto
        .createHmac('sha256', 'test_wh_secret')
        .update(rawBody)
        .digest('hex');
      expect(verifyRazorpayWebhookSignature(rawBody, validWhSig)).toBe(true);
      expect(verifyRazorpayWebhookSignature(rawBody, 'b'.repeat(validWhSig.length))).toBe(false);
      expect(verifyRazorpayWebhookSignature(rawBody, '')).toBe(false);
      expect(verifyRazorpayWebhookSignature(rawBody, 'short')).toBe(false);
    } finally {
      env.RAZORPAY_KEY_SECRET = prevKeySecret;
      env.RAZORPAY_WEBHOOK_SECRET = prevWebhookSecret;
    }
  });

  it('enables AWS S3 & SES SMTP integrations and resolves MAIL_FROM fallback cleanly', () => {
    const parsed = validateEnv({
      NODE_ENV: 'production',
      USE_IN_MEMORY_DB: 'false',
      MONGO_URI: 'mongodb+srv://user:pass@cluster.mongodb.net/hostelzzz?retryWrites=true&w=majority',
      JWT_ACCESS_SECRET: 'a'.repeat(40),
      JWT_REFRESH_SECRET: 'b'.repeat(40),
      AWS_REGION: 'ap-south-1',
      AWS_S3_BUCKET: 'hostelzzz-media-prod',
      SMTP_HOST: '  email-smtp.ap-south-1.amazonaws.com  ',
      SMTP_PORT: '587',
      SMTP_SECURE: 'false',
      SMTP_USER: '  ses-smtp-user@example.com  ',
      SMTP_PASS: '  ses-smtp-pass  ',
      MAIL_FROM: '   ',
    });

    expect(parsed.integrations.s3).toBe(true);
    expect(parsed.integrations.smtp).toBe(true);
    expect(parsed.SMTP_HOST).toBe('email-smtp.ap-south-1.amazonaws.com');
    expect(parsed.SMTP_USER).toBe('ses-smtp-user@example.com');
    expect(parsed.SMTP_PASS).toBe('ses-smtp-pass');
    expect(parsed.MAIL_FROM).toBe('ses-smtp-user@example.com');
  });
});
