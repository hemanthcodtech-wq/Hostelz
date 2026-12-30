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
  getHostelChannelCtrl,
  getMessagesCtrl,
  listComplaintsCtrl,
  listFoodMenuCtrl,
  listServiceRequestsCtrl,
  myStayOverviewCtrl,
  postHostelChannelCtrl,
  reportHostelChannelPostCtrl,
  reportMessageCtrl,
  sendMessageCtrl,
  startDirectChatCtrl,
  submitMealRsvpCtrl,
  toggleCommunityOptInCtrl,
} from '../controllers/resident.controller.js';
import { requireActiveStay, requireAuth, requireStayFeature } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validation.middleware.js';
import {
  createComplaintSchema,
  createServiceRequestSchema,
  mealRsvpSchema,
} from '../validators/schemas.js';

const router = Router();

// Overview does not fail for customers with upcoming/past stays only
router.get('/stays/my-stay', requireAuth, myStayOverviewCtrl);

// Private property modules strictly enforce active stay in DB and Elite feature entitlements
router.patch('/stays/community-opt-in', requireAuth, requireActiveStay, requireStayFeature('communityChannel'), toggleCommunityOptInCtrl);
router.post('/stays/extend', requireAuth, requireActiveStay, extendStayCtrl);
router.post('/stays/checkout-notice', requireAuth, requireActiveStay, checkoutNoticeCtrl);

router.get('/stays/channel', requireAuth, requireActiveStay, requireStayFeature('communityChannel'), getHostelChannelCtrl);
router.post('/stays/channel/posts', requireAuth, requireActiveStay, requireStayFeature('communityChannel'), postHostelChannelCtrl);
router.post('/stays/channel/posts/:messageId/report', requireAuth, requireActiveStay, requireStayFeature('communityChannel'), reportHostelChannelPostCtrl);

router.get('/food/menu', requireAuth, requireActiveStay, requireStayFeature('food'), listFoodMenuCtrl);
router.post('/meal-rsvp', requireAuth, requireActiveStay, requireStayFeature('food'), validate({ body: mealRsvpSchema }), submitMealRsvpCtrl);

router.get('/complaints', requireAuth, requireActiveStay, requireStayFeature('complaints'), listComplaintsCtrl);
router.post('/complaints', requireAuth, requireActiveStay, requireStayFeature('complaints'), validate({ body: createComplaintSchema }), createComplaintCtrl);
router.get('/complaints/:id', requireAuth, requireActiveStay, requireStayFeature('complaints'), getComplaintDetailCtrl);
router.post('/complaints/:id/comments', requireAuth, requireActiveStay, requireStayFeature('complaints'), addComplaintCommentCtrl);

router.get('/service-requests', requireAuth, requireActiveStay, requireStayFeature('complaints'), listServiceRequestsCtrl);
router.post(
  '/service-requests',
  requireAuth,
  requireActiveStay,
  requireStayFeature('complaints'),
  validate({ body: createServiceRequestSchema }),
  createServiceRequestCtrl
);

router.get('/messages/community', requireAuth, requireActiveStay, requireStayFeature('communityChannel'), communityDashboardCtrl);
router.post('/messages/direct', requireAuth, requireActiveStay, requireStayFeature('communityChannel'), startDirectChatCtrl);
router.get('/messages/:conversationId', requireAuth, requireActiveStay, requireStayFeature('communityChannel'), getMessagesCtrl);
router.post('/messages/:conversationId', requireAuth, requireActiveStay, requireStayFeature('communityChannel'), sendMessageCtrl);
router.post('/messages/:messageId/report', requireAuth, requireActiveStay, requireStayFeature('communityChannel'), reportMessageCtrl);
router.post('/messages/:conversationId/block', requireAuth, requireActiveStay, requireStayFeature('communityChannel'), blockPeerCtrl);

export default router;
