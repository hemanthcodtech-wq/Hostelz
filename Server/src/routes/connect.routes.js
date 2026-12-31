import { Router } from 'express';
import {
  acceptConnectRequestCtrl,
  blockConnectUserCtrl,
  cancelConnectRequestCtrl,
  clearConnectLocationCtrl,
  confirmConnectAgeCtrl,
  declineConnectRequestCtrl,
  getConnectMessagesCtrl,
  getConnectProfileCtrl,
  listConnectBlocksCtrl,
  listConnectChatsCtrl,
  listConnectNearbyCtrl,
  listConnectRequestsCtrl,
  openDirectConnectChatCtrl,
  registerConnectKeyCtrl,
  reportConnectSafetyCtrl,
  sendConnectMessageCtrl,
  sendConnectRequestCtrl,
  unblockConnectUserCtrl,
  updateConnectLocationCtrl,
  updateConnectProfileCtrl,
} from '../controllers/connect.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';

const router = Router();

router.get('/profile', requireAuth, getConnectProfileCtrl);
router.post('/confirm-age', requireAuth, confirmConnectAgeCtrl);
router.patch('/profile', requireAuth, updateConnectProfileCtrl);
router.put('/location', requireAuth, updateConnectLocationCtrl);
router.delete('/location', requireAuth, clearConnectLocationCtrl);
router.get('/nearby', requireAuth, listConnectNearbyCtrl);

router.put('/keys', requireAuth, registerConnectKeyCtrl);
router.get('/requests', requireAuth, listConnectRequestsCtrl);
router.post('/requests', requireAuth, sendConnectRequestCtrl);
router.post('/requests/:requestId/accept', requireAuth, acceptConnectRequestCtrl);
router.post('/requests/:requestId/decline', requireAuth, declineConnectRequestCtrl);
router.post('/requests/:requestId/cancel', requireAuth, cancelConnectRequestCtrl);

router.get('/chats', requireAuth, listConnectChatsCtrl);
router.post('/chats/direct', requireAuth, openDirectConnectChatCtrl);
router.get('/chats/:conversationId/messages', requireAuth, getConnectMessagesCtrl);
router.post('/chats/:conversationId/messages', requireAuth, sendConnectMessageCtrl);

router.get('/blocks', requireAuth, listConnectBlocksCtrl);
router.post('/blocks', requireAuth, blockConnectUserCtrl);
router.delete('/blocks/:targetUserId', requireAuth, unblockConnectUserCtrl);
router.post('/reports', requireAuth, reportConnectSafetyCtrl);

export default router;
