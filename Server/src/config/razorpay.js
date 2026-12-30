import Razorpay from 'razorpay';
import crypto from 'crypto';
import env from './env.js';

let razorpayInstance = null;

export function getRazorpayClient() {
  if (!env.integrations.razorpay) {
    return null;
  }
  if (!razorpayInstance) {
    razorpayInstance = new Razorpay({
      key_id: env.RAZORPAY_KEY_ID,
      key_secret: env.RAZORPAY_KEY_SECRET,
    });
  }
  return razorpayInstance;
}

export function verifyRazorpaySignature({ orderId, paymentId, signature }) {
  if (!env.RAZORPAY_KEY_SECRET || !orderId || !paymentId || !signature) return false;
  const expected = crypto
    .createHmac('sha256', env.RAZORPAY_KEY_SECRET)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');
  try {
    const a = Buffer.from(expected, 'utf8');
    const b = Buffer.from(String(signature), 'utf8');
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

export function verifyRazorpaySubscriptionSignature({ subscriptionId, paymentId, signature }) {
  if (!env.RAZORPAY_KEY_SECRET || !subscriptionId || !paymentId || !signature) return false;
  const expected = crypto
    .createHmac('sha256', env.RAZORPAY_KEY_SECRET)
    .update(`${paymentId}|${subscriptionId}`)
    .digest('hex');
  try {
    const a = Buffer.from(expected, 'utf8');
    const b = Buffer.from(String(signature), 'utf8');
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

export function verifyRazorpayWebhookSignature(rawBody, signature) {
  if (!env.RAZORPAY_WEBHOOK_SECRET || !signature) return false;
  const payload = typeof rawBody === 'string' ? rawBody : rawBody.toString('utf8');
  const expected = crypto
    .createHmac('sha256', env.RAZORPAY_WEBHOOK_SECRET)
    .update(payload)
    .digest('hex');
  try {
    const a = Buffer.from(expected, 'utf8');
    const b = Buffer.from(String(signature), 'utf8');
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

export async function checkRazorpayAccess() {
  if (!env.integrations.razorpay) {
    return {
      ok: false,
      configured: false,
      reason: 'RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET not set',
    };
  }
  const client = getRazorpayClient();
  await client.orders.all({ count: 1 });
  const mode = env.RAZORPAY_KEY_ID.startsWith('rzp_live_')
    ? 'live'
    : env.RAZORPAY_KEY_ID.startsWith('rzp_test_')
      ? 'test'
      : 'custom';
  return {
    ok: true,
    configured: true,
    mode,
    webhookConfigured: env.integrations.razorpayWebhook,
  };
}
