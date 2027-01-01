import fs from 'fs';
import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getMessaging } from 'firebase-admin/messaging';
import env from './env.js';
import DevicePushToken from '../models/DevicePushToken.js';
import logger from '../utils/logger.js';

const APP_NAME = 'hostelzzz-fcm';
const STALE_ERROR_CODES = new Set([
  'messaging/registration-token-not-registered',
  'messaging/invalid-registration-token',
]);

let cachedApp = null;
let initError = null;
let loaded = false;

function parseServiceAccountFromString(raw) {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('{')) {
    return JSON.parse(trimmed);
  }
  // Allow base64-encoded JSON string to avoid multi-line escaping issues in .env
  const decoded = Buffer.from(trimmed, 'base64').toString('utf8');
  return JSON.parse(decoded);
}

function loadServiceAccount(config = env) {
  if (config.FIREBASE_SERVICE_ACCOUNT_JSON) {
    return parseServiceAccountFromString(config.FIREBASE_SERVICE_ACCOUNT_JSON);
  }
  if (config.FIREBASE_SERVICE_ACCOUNT_PATH) {
    if (!fs.existsSync(config.FIREBASE_SERVICE_ACCOUNT_PATH)) {
      throw new Error(`Service account file not found at "${config.FIREBASE_SERVICE_ACCOUNT_PATH}"`);
    }
    const raw = fs.readFileSync(config.FIREBASE_SERVICE_ACCOUNT_PATH, 'utf8');
    return JSON.parse(raw);
  }
  return null;
}

export function isFcmConfigured(config = env) {
  return Boolean(config.FIREBASE_SERVICE_ACCOUNT_PATH || config.FIREBASE_SERVICE_ACCOUNT_JSON);
}

export function checkFcmConfig(config = env) {
  if (!isFcmConfigured(config)) {
    return {
      ok: false,
      configured: false,
      reason:
        'FIREBASE_SERVICE_ACCOUNT_PATH / FIREBASE_SERVICE_ACCOUNT_JSON not set (optional; add Firebase Admin JSON to enable background Android/iOS FCM alerts)',
    };
  }
  try {
    const account = loadServiceAccount(config);
    if (!account?.project_id || !account?.client_email || !account?.private_key) {
      return {
        ok: false,
        configured: true,
        invalidConfig: true,
        reason: 'Firebase service account JSON is missing project_id, client_email, or private_key',
      };
    }
    return {
      ok: true,
      configured: true,
      projectId: account.project_id,
      detail: `Connected (project=${account.project_id}, client=${account.client_email})`,
    };
  } catch (err) {
    return {
      ok: false,
      configured: true,
      invalidConfig: true,
      reason: `Firebase service account load failed: ${err.message}`,
    };
  }
}

function getFcmApp() {
  if (!isFcmConfigured()) return null;
  if (cachedApp) return cachedApp;
  if (loaded && initError) return null;

  loaded = true;
  try {
    const existing = getApps().find((a) => a.name === APP_NAME);
    if (existing) {
      cachedApp = existing;
      return cachedApp;
    }
    const serviceAccount = loadServiceAccount();
    if (!serviceAccount?.project_id || !serviceAccount?.client_email || !serviceAccount?.private_key) {
      throw new Error('Firebase service account JSON is missing required fields');
    }
    cachedApp = initializeApp(
      {
        credential: cert(serviceAccount),
      },
      APP_NAME
    );
    initError = null;
    return cachedApp;
  } catch (err) {
    initError = err;
    logger.error('Firebase Admin FCM initialization failed', { error: err.message });
    return null;
  }
}

function sanitizeActionUrl(url) {
  const raw = String(url || '').trim();
  if (raw.startsWith('/') && !raw.startsWith('//')) return raw;
  return '/notifications';
}

/**
 * Send a native FCM push notification to all active Android/iOS device tokens of a user.
 * Automatically disables unregistered/invalid tokens. Never throws.
 */
export async function sendFcmPushToUser(userId, payload = {}) {
  if (!userId || !isFcmConfigured()) return { sent: 0, skipped: true };

  const app = getFcmApp();
  if (!app) return { sent: 0, skipped: true, error: initError?.message || 'FCM init failed' };

  try {
    const tokenDocs = await DevicePushToken.find({ user: userId, isActive: true }).lean();
    if (!tokenDocs.length) return { sent: 0, skipped: false };

    const tokens = tokenDocs.map((d) => d.token);
    const title = String(payload.title || 'Hostelzzz').slice(0, 100);
    const body = String(payload.message || payload.body || '').slice(0, 240);
    const actionUrl = sanitizeActionUrl(payload.actionUrl || payload.url);
    const tag = String(payload.tag || payload.type || 'hostelzzz-alert').slice(0, 60);

    const response = await getMessaging(app).sendEachForMulticast({
      tokens,
      notification: { title, body },
      data: {
        url: actionUrl,
        type: String(payload.type || 'SYSTEM'),
        tag,
      },
      android: {
        priority: 'high',
        notification: {
          color: '#02D8B4',
          sound: 'default',
          tag,
        },
      },
      apns: {
        payload: {
          aps: {
            sound: 'default',
            badge: 1,
          },
        },
      },
    });

    const staleTokens = [];
    const deliveredTokens = [];

    response.responses.forEach((resp, idx) => {
      if (resp.success) {
        deliveredTokens.push(tokens[idx]);
      } else {
        const errCode = resp.error?.code || '';
        if (STALE_ERROR_CODES.has(errCode)) {
          staleTokens.push(tokens[idx]);
        } else {
          logger.warn('FCM send failed for device token', {
            userId: String(userId),
            code: errCode,
            error: resp.error?.message,
          });
        }
      }
    });

    if (staleTokens.length > 0) {
      await DevicePushToken.updateMany(
        { token: { $in: staleTokens } },
        { $set: { isActive: false } }
      );
    }
    if (deliveredTokens.length > 0) {
      await DevicePushToken.updateMany(
        { token: { $in: deliveredTokens } },
        { $set: { lastDeliveredAt: new Date() } }
      );
    }

    return {
      sent: response.successCount,
      failed: response.failureCount,
      deactivated: staleTokens.length,
      skipped: false,
    };
  } catch (err) {
    logger.warn('FCM multicast batch error', { userId: String(userId), error: err?.message });
    return { sent: 0, skipped: false, error: err?.message };
  }
}
