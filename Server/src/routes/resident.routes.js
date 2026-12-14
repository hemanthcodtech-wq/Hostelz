import { Router } from 'express';
import {
  addComplaintCommentCtrl,
  blockPeerCtrl,
  checkoutNoticeCtrl,
  communityDashboardCtrl,
  createComplaintCtrl,
  createServiceRequestCtrl,
  extendStayCtrl,
  getComplaintDetailCtrl,
  getMessagesCtrl,
  listComplaintsCtrl,
  listFoodMenuCtrl,
  listServiceRequestsCtrl,
  myStayOverviewCtrl,
  reportMessageCtrl,
  sendMessageCtrl,
  startDirectChatCtrl,
  submitMealRsvpCtrl,
  toggleCommunityOptInCtrl,
} from '../controllers/resident.controller.js';
import { requireActiveStay, requireAuth } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validation.middleware.js';
import {
  createComplaintSchema,
  createServiceRequestSchema,
  mealRsvpSchema,
} from '../validators/schemas.js';

const router = Router();

// Overview does not fail for customers with upcoming/past stays only
router.get('/stays/my-stay', requireAuth, myStayOverviewCtrl);

// Private property modules strictly enforce active stay in DB
router.patch('/stays/community-opt-in', requireAuth, requireActiveStay, toggleCommunityOptInCtrl);
router.post('/stays/extend', requireAuth, requireActiveStay, extendStayCtrl);
router.post('/stays/checkout-notice', requireAuth, requireActiveStay, checkoutNoticeCtrl);

router.get('/food/menu', requireAuth, requireActiveStay, listFoodMenuCtrl);
router.post('/meal-rsvp', requireAuth, requireActiveStay, validate({ body: mealRsvpSchema }), submitMealRsvpCtrl);

router.get('/complaints', requireAuth, requireActiveStay, listComplaintsCtrl);
router.post('/complaints', requireAuth, requireActiveStay, validate({ body: createComplaintSchema }), createComplaintCtrl);
router.get('/complaints/:id', requireAuth, requireActiveStay, getComplaintDetailCtrl);
router.post('/complaints/:id/comments', requireAuth, requireActiveStay, addComplaintCommentCtrl);

router.get('/service-requests', requireAuth, requireActiveStay, listServiceRequestsCtrl);
router.post(
  '/service-requests',
  requireAuth,
  requireActiveStay,
  validate({ body: createServiceRequestSchema }),
  createServiceRequestCtrl
);

router.get('/messages/community', requireAuth, requireActiveStay, communityDashboardCtrl);
router.post('/messages/direct', requireAuth, requireActiveStay, startDirectChatCtrl);
router.get('/messages/:conversationId', requireAuth, requireActiveStay, getMessagesCtrl);
router.post('/messages/:conversationId', requireAuth, requireActiveStay, sendMessageCtrl);
router.post('/messages/:messageId/report', requireAuth, requireActiveStay, reportMessageCtrl);
router.post('/messages/:conversationId/block', requireAuth, requireActiveStay, blockPeerCtrl);

export default router;
