import { Router } from 'express';
import {
  addAddressCtrl,
  createPartnerLeadCtrl,
  createSupportTicketCtrl,
  deleteAddressCtrl,
  deleteMyAccountCtrl,
  listMySupportTicketsCtrl,
  listNotificationsCtrl,
  markNotificationsReadCtrl,
  replySupportTicketCtrl,
  updateProfileCtrl,
} from '../controllers/user.controller.js';
import {
  getSignedDownloadCtrl,
  requestPresignedUploadCtrl,
  servePrivateMediaCtrl,
  servePublicMediaCtrl,
  uploadFileCtrl,
} from '../controllers/upload.controller.js';
import {
  getPushConfigCtrl,
  registerDevicePushTokenCtrl,
  removeDevicePushTokenCtrl,
  subscribePushCtrl,
  testPushCtrl,
  unsubscribePushCtrl,
} from '../controllers/push.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { uploadSingleFile, validateUploadedFileSignature } from '../middleware/upload.middleware.js';

const router = Router();

router.post('/leads/partner', createPartnerLeadCtrl);

router.patch('/users/profile', requireAuth, updateProfileCtrl);
router.delete('/users/me', requireAuth, deleteMyAccountCtrl);
router.post('/users/addresses', requireAuth, addAddressCtrl);
router.delete('/users/addresses/:addressId', requireAuth, deleteAddressCtrl);

router.get('/notifications', requireAuth, listNotificationsCtrl);
router.patch('/notifications/:id/read', requireAuth, markNotificationsReadCtrl);

router.get('/push/config', getPushConfigCtrl);
router.post('/push/subscribe', requireAuth, subscribePushCtrl);
router.post('/push/unsubscribe', requireAuth, unsubscribePushCtrl);
router.post('/push/test', requireAuth, testPushCtrl);
router.post('/push/device-token', requireAuth, registerDevicePushTokenCtrl);
router.delete('/push/device-token', requireAuth, removeDevicePushTokenCtrl);

router.get('/support/tickets', requireAuth, listMySupportTicketsCtrl);
router.post('/support/tickets', requireAuth, createSupportTicketCtrl);
router.post('/support/tickets/:id/reply', requireAuth, replySupportTicketCtrl);

router.post('/uploads/presign', requireAuth, requestPresignedUploadCtrl);
router.post('/uploads/file', requireAuth, uploadSingleFile, validateUploadedFileSignature, uploadFileCtrl);
router.get('/uploads/public/:folder/:fileName', servePublicMediaCtrl);
router.get('/uploads/private/:assetId', servePrivateMediaCtrl);
router.get('/uploads/:assetId/url', requireAuth, getSignedDownloadCtrl);

export default router;
