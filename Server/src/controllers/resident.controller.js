import {
  addComplaintComment,
  createResidentComplaint,
  createResidentServiceRequest,
  getCommunityDashboard,
  getComplaintWithComments,
  getConversationMessages,
  getHostelChannelForResident,
  getResidentStaysOverview,
  listFoodMenusForStay,
  listResidentComplaints,
  listResidentServiceRequests,
  postToHostelChannelForResident,
  reportCommunityMessage,
  reportHostelChannelPost,
  requestStayExtension,
  sendCommunityMessage,
  startDirectCommunityChat,
  submitCheckoutNotice,
  submitMealRsvp,
  toggleBlockPeerInConversation,
} from '../services/resident.service.js';
import Stay from '../models/Stay.js';
import { asyncHandler, sendResponse } from '../utils/http.js';

export const myStayOverviewCtrl = asyncHandler(async (req, res) => {
  const data = await getResidentStaysOverview(req.user._id);
  return sendResponse(res, { data });
});

export const toggleCommunityOptInCtrl = asyncHandler(async (req, res) => {
  const stay = await Stay.findByIdAndUpdate(
    req.activeStay._id,
    { $set: { communityOptIn: Boolean(req.body.communityOptIn) } },
    { new: true }
  );
  return sendResponse(res, { message: 'Community preference updated', data: { stay } });
});

export const extendStayCtrl = asyncHandler(async (req, res) => {
  const extension = await requestStayExtension(req.activeStay, req.user._id, req.body);
  return sendResponse(res, { statusCode: 201, message: 'Stay extension request submitted', data: { extension } });
});

export const checkoutNoticeCtrl = asyncHandler(async (req, res) => {
  const notice = await submitCheckoutNotice(req.activeStay, req.user._id, req.body);
  return sendResponse(res, { statusCode: 201, message: 'Checkout notice submitted', data: { notice } });
});

export const listFoodMenuCtrl = asyncHandler(async (req, res) => {
  const menus = await listFoodMenusForStay(req.activeStay, req.user._id, req.query.date);
  return sendResponse(res, { data: { menus } });
});

export const submitMealRsvpCtrl = asyncHandler(async (req, res) => {
  const rsvp = await submitMealRsvp(req.activeStay, req.user._id, req.body);
  return sendResponse(res, { message: 'Meal RSVP updated', data: { rsvp } });
});

export const createComplaintCtrl = asyncHandler(async (req, res) => {
  const complaint = await createResidentComplaint(req.activeStay, req.user._id, req.body);
  return sendResponse(res, { statusCode: 201, message: 'Complaint raised', data: { complaint } });
});

export const listComplaintsCtrl = asyncHandler(async (req, res) => {
  const complaints = await listResidentComplaints(req.activeStay, req.user._id);
  return sendResponse(res, { data: { complaints } });
});

export const getComplaintDetailCtrl = asyncHandler(async (req, res) => {
  const data = await getComplaintWithComments(req.params.id, req.user._id, false);
  return sendResponse(res, { data });
});

export const addComplaintCommentCtrl = asyncHandler(async (req, res) => {
  const comment = await addComplaintComment({
    complaintId: req.params.id,
    userId: req.user._id,
    authorRole: 'RESIDENT',
    message: req.body.message,
  });
  return sendResponse(res, { statusCode: 201, message: 'Comment added', data: { comment } });
});

export const createServiceRequestCtrl = asyncHandler(async (req, res) => {
  const request = await createResidentServiceRequest(req.activeStay, req.user._id, req.body);
  return sendResponse(res, { statusCode: 201, message: 'Service request submitted', data: { request } });
});

export const listServiceRequestsCtrl = asyncHandler(async (req, res) => {
  const requests = await listResidentServiceRequests(req.activeStay, req.user._id);
  return sendResponse(res, { data: { requests } });
});

export const getHostelChannelCtrl = asyncHandler(async (req, res) => {
  const data = await getHostelChannelForResident(req.activeStay, req.user._id, req.query.propertyId);
  return sendResponse(res, { data });
});

export const postHostelChannelCtrl = asyncHandler(async (req, res) => {
  const post = await postToHostelChannelForResident(
    req.activeStay,
    req.user._id,
    req.body.body,
    req.body.propertyId
  );
  return sendResponse(res, { statusCode: 201, message: 'Post published to hostel channel', data: { post } });
});

export const reportHostelChannelPostCtrl = asyncHandler(async (req, res) => {
  const report = await reportHostelChannelPost(
    req.activeStay,
    req.user._id,
    req.params.messageId,
    req.body.reason
  );
  return sendResponse(res, { statusCode: 201, message: 'Post reported to hostel owner and moderation', data: { report } });
});

export const communityDashboardCtrl = asyncHandler(async (req, res) => {
  const data = await getCommunityDashboard(req.activeStay, req.user._id);
  return sendResponse(res, { data });
});

export const startDirectChatCtrl = asyncHandler(async (req, res) => {
  const conversation = await startDirectCommunityChat(req.activeStay, req.user._id, req.body.peerUserId);
  return sendResponse(res, { statusCode: 201, data: { conversation } });
});

export const getMessagesCtrl = asyncHandler(async (req, res) => {
  const data = await getConversationMessages(req.activeStay, req.user._id, req.params.conversationId);
  return sendResponse(res, { data });
});

export const sendMessageCtrl = asyncHandler(async (req, res) => {
  const message = await sendCommunityMessage(
    req.activeStay,
    req.user._id,
    req.params.conversationId,
    req.body.body
  );
  return sendResponse(res, { statusCode: 201, data: { message } });
});

export const reportMessageCtrl = asyncHandler(async (req, res) => {
  const report = await reportCommunityMessage(
    req.activeStay,
    req.user._id,
    req.params.messageId,
    req.body.reason
  );
  return sendResponse(res, { statusCode: 201, message: 'Message reported to property management', data: { report } });
});

export const blockPeerCtrl = asyncHandler(async (req, res) => {
  const result = await toggleBlockPeerInConversation(
    req.activeStay,
    req.user._id,
    req.params.conversationId,
    req.body.targetUserId
  );
  return sendResponse(res, { message: result.blocked ? 'User blocked' : 'User unblocked', data: result });
});
