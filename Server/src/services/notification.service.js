import Notification from '../models/Notification.js';
import { emitToUser } from '../config/socket.js';
import { sendWebPushToUser } from '../config/webPush.js';
import { sendFcmPushToUser } from '../config/fcmPush.js';

export async function notifyUser({
  userId,
  organizationId = null,
  propertyId = null,
  type = 'SYSTEM',
  title,
  message,
  actionUrl = '',
  metadata = {},
}) {
  if (!userId) return null;
  const doc = await Notification.create({
    user: userId,
    organization: organizationId,
    property: propertyId,
    type,
    title,
    message,
    actionUrl,
    metadata,
  });
  emitToUser(userId, 'notification:new', doc);
  // Fire-and-forget Web Push + native FCM delivery (never fails caller)
  sendWebPushToUser(userId, { title, message, actionUrl, type }).catch(() => {});
  sendFcmPushToUser(userId, { title, message, actionUrl, type }).catch(() => {});
  return doc;
}

export async function notifyUsers(userIds = [], payload) {
  const unique = [...new Set(userIds.filter(Boolean).map((id) => id.toString()))];
  return Promise.all(unique.map((userId) => notifyUser({ ...payload, userId })));
}
