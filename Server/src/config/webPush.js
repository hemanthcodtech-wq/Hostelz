import { sendNotification, setVapidDetails } from 'web-push';
import env from './env.js';
import PushSubscription from '../models/PushSubscription.js';
import logger from '../utils/logger.js';

let configured = false;

export function isWebPushConfigured() {
  return Boolean(env.VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_KEY);
}

function ensureConfigured() {
  if (!isWebPushConfigured()) return false;
  if (!configured) {
    setVapidDetails(
      env.VAPID_SUBJECT || 'mailto:no-reply@hostelzzz.in',
      env.VAPID_PUBLIC_KEY,
      env.VAPID_PRIVATE_KEY
    );
    configured = true;
  }
  return true;
}

export function getVapidPublicKey() {
  return isWebPushConfigured() ? env.VAPID_PUBLIC_KEY : '';
}

function sanitizeActionUrl(url) {
  const raw = String(url || '').trim();
  if (raw.startsWith('/') && !raw.startsWith('//')) return raw;
  return '/notifications';
}

/**
 * Send a Web Push notification to all active browser subscriptions of a user.
 * Automatically disables expired (404/410) subscriptions. Never throws.
 */
export async function sendWebPushToUser(userId, payload = {}) {
  if (!userId || !ensureConfigured()) return { sent: 0, skipped: true };

  try {
    const subs = await PushSubscription.find({ user: userId, isActive: true }).lean();
    if (!subs.length) return { sent: 0, skipped: false };

    const message = JSON.stringify({
      title: String(payload.title || 'Hostelzzz').slice(0, 100),
      body: String(payload.message || payload.body || '').slice(0, 240),
      url: sanitizeActionUrl(payload.actionUrl || payload.url),
      tag: String(payload.tag || payload.type || 'hostelzzz-alert').slice(0, 60),
      icon: '/images/hostelzzz-icon-192.png',
      badge: '/favicon.png',
    });

    let sent = 0;
    const staleIds = [];
    const deliveredIds = [];

    await Promise.all(
      subs.map(async (sub) => {
        try {
          await sendNotification(
            {
              endpoint: sub.endpoint,
              keys: {
                p256dh: sub.keys.p256dh,
                auth: sub.keys.auth,
              },
            },
            message,
            { TTL: 86400 }
          );
          sent += 1;
          deliveredIds.push(sub._id);
        } catch (err) {
          const status = err?.statusCode;
          if (status === 404 || status === 410) {
            staleIds.push(sub._id);
          } else {
            logger.warn('Web Push delivery failed', {
              userId: String(userId),
              statusCode: status,
              error: err?.message,
            });
          }
        }
      })
    );

    if (staleIds.length > 0) {
      await PushSubscription.updateMany(
        { _id: { $in: staleIds } },
        { $set: { isActive: false } }
      );
    }
    if (deliveredIds.length > 0) {
      await PushSubscription.updateMany(
        { _id: { $in: deliveredIds } },
        { $set: { lastDeliveredAt: new Date() } }
      );
    }

    return { sent, deactivated: staleIds.length, skipped: false };
  } catch (err) {
    logger.warn('Web Push batch error', { userId: String(userId), error: err?.message });
    return { sent: 0, skipped: false, error: err?.message };
  }
}
