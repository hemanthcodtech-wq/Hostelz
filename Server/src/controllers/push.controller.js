import PushSubscription from '../models/PushSubscription.js';
import DevicePushToken from '../models/DevicePushToken.js';
import { getVapidPublicKey, isWebPushConfigured, sendWebPushToUser } from '../config/webPush.js';
import { isFcmConfigured, sendFcmPushToUser } from '../config/fcmPush.js';
import { asyncHandler, sendResponse } from '../utils/http.js';
import { badRequest, serviceUnavailable } from '../utils/ApiError.js';

export const getPushConfigCtrl = asyncHandler(async (_req, res) => {
  return sendResponse(res, {
    data: {
      enabled: isWebPushConfigured(),
      publicKey: getVapidPublicKey(),
    },
  });
});

export const subscribePushCtrl = asyncHandler(async (req, res) => {
  const endpoint = String(req.body?.endpoint || '').trim();
  const p256dh = String(req.body?.keys?.p256dh || '').trim();
  const auth = String(req.body?.keys?.auth || '').trim();

  if (!endpoint || !/^https:\/\//i.test(endpoint)) {
    throw badRequest('Valid HTTPS push subscription endpoint is required', 'INVALID_PUSH_ENDPOINT');
  }
  if (!p256dh || !auth) {
    throw badRequest('Push encryption keys (p256dh and auth) are required', 'INVALID_PUSH_KEYS');
  }

  const sub = await PushSubscription.findOneAndUpdate(
    { endpoint },
    {
      $set: {
        user: req.user._id,
        keys: { p256dh, auth },
        userAgent: String(req.get('user-agent') || '').slice(0, 300),
        isActive: true,
      },
    },
    { upsert: true, new: true }
  ).lean();

  return sendResponse(res, {
    statusCode: 201,
    message: 'Push notifications enabled on this device',
    data: { subscribed: true, id: sub._id },
  });
});

export const unsubscribePushCtrl = asyncHandler(async (req, res) => {
  const endpoint = String(req.body?.endpoint || '').trim();
  if (endpoint) {
    await PushSubscription.updateMany(
      { user: req.user._id, endpoint },
      { $set: { isActive: false } }
    );
  } else {
    await PushSubscription.updateMany(
      { user: req.user._id },
      { $set: { isActive: false } }
    );
  }

  return sendResponse(res, {
    message: 'Push notifications disabled on this device',
    data: { subscribed: false },
  });
});

export const testPushCtrl = asyncHandler(async (req, res) => {
  const webReady = isWebPushConfigured();
  const fcmReady = isFcmConfigured();
  if (!webReady && !fcmReady) {
    throw serviceUnavailable(
      'Push notifications are not configured yet (VAPID or Firebase Admin keys missing on server).',
      'PUSH_NOT_CONFIGURED'
    );
  }
  const payload = {
    title: 'Hostelzzz Push Active',
    message: 'You will now receive instant alerts for bed holds, leads, and updates.',
    actionUrl: req.user?.roles?.includes('OWNER') ? '/owner/notifications' : '/notifications',
    tag: 'hostelzzz-test',
  };
  const [webPush, fcm] = await Promise.all([
    webReady ? sendWebPushToUser(req.user._id, payload) : Promise.resolve({ sent: 0, skipped: true }),
    fcmReady ? sendFcmPushToUser(req.user._id, payload) : Promise.resolve({ sent: 0, skipped: true }),
  ]);
  const totalSent = (webPush.sent || 0) + (fcm.sent || 0);
  return sendResponse(res, {
    message: totalSent > 0 ? 'Test notification sent!' : 'No active device subscription found.',
    data: { sent: totalSent, webPush, fcm },
  });
});

export const registerDevicePushTokenCtrl = asyncHandler(async (req, res) => {
  const token = String(req.body?.token || '').trim();
  const platform = String(req.body?.platform || '').trim().toLowerCase();
  if (token.length < 16) {
    throw badRequest('Valid native device push token is required', 'INVALID_DEVICE_TOKEN');
  }
  if (!['android', 'ios'].includes(platform)) {
    throw badRequest('Platform must be android or ios', 'INVALID_PLATFORM');
  }

  const record = await DevicePushToken.findOneAndUpdate(
    { token },
    {
      $set: {
        user: req.user._id,
        platform,
        deviceName: String(req.body?.deviceName || req.get('user-agent') || '').slice(0, 160),
        appVersion: String(req.body?.appVersion || '').slice(0, 40),
        isActive: true,
      },
    },
    { upsert: true, new: true }
  ).lean();

  return sendResponse(res, {
    statusCode: 201,
    message: 'Device registered for mobile push alerts',
    data: { registered: true, id: record._id, platform: record.platform },
  });
});

export const removeDevicePushTokenCtrl = asyncHandler(async (req, res) => {
  const token = String(req.body?.token || req.query?.token || '').trim();
  if (token) {
    await DevicePushToken.updateMany(
      { user: req.user._id, token },
      { $set: { isActive: false } }
    );
  } else {
    await DevicePushToken.updateMany(
      { user: req.user._id },
      { $set: { isActive: false } }
    );
  }

  return sendResponse(res, {
    message: 'Device unregistered from mobile push alerts',
    data: { registered: false },
  });
});
