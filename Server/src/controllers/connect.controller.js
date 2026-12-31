import {
  acceptConnectRequest,
  blockConnectUser,
  cancelConnectRequest,
  clearMyConnectLocation,
  confirmConnectAge18Plus,
  declineConnectRequest,
  getConnectConversationMessages,
  getMyConnectProfile,
  listBlockedConnectUsers,
  listConnectDirectChats,
  listConnectRequestsAndConnections,
  listNearbyConnectUsers,
  openDirectConnectChat,
  registerConnectPublicKey,
  reportConnectSafetyIssue,
  sendConnectEncryptedMessage,
  sendConnectRequest,
  unblockConnectUser,
  updateMyConnectLocation,
  updateMyConnectProfile,
} from '../services/connect.service.js';
import { asyncHandler, sendResponse } from '../utils/http.js';

export const getConnectProfileCtrl = asyncHandler(async (req, res) => {
  const data = await getMyConnectProfile(req.user._id);
  return sendResponse(res, { data });
});

export const confirmConnectAgeCtrl = asyncHandler(async (req, res) => {
  const data = await confirmConnectAge18Plus(req.user._id);
  return sendResponse(res, { message: 'Age confirmed for Connect', data });
});

export const updateConnectProfileCtrl = asyncHandler(async (req, res) => {
  const data = await updateMyConnectProfile(req.user._id, req.body || {});
  return sendResponse(res, { message: 'Connect profile updated', data });
});

export const updateConnectLocationCtrl = asyncHandler(async (req, res) => {
  const data = await updateMyConnectLocation(req.user._id, req.body || {});
  return sendResponse(res, { message: 'Rough area updated', data });
});

export const clearConnectLocationCtrl = asyncHandler(async (req, res) => {
  const data = await clearMyConnectLocation(req.user._id);
  return sendResponse(res, { message: 'Location removed and discovery turned off', data });
});

export const listConnectNearbyCtrl = asyncHandler(async (req, res) => {
  const data = await listNearbyConnectUsers(req.user._id, {
    maxDistanceKm: req.query.maxDistanceKm,
    interest: req.query.interest,
    limit: req.query.limit,
  });
  return sendResponse(res, { data });
});

export const registerConnectKeyCtrl = asyncHandler(async (req, res) => {
  const data = await registerConnectPublicKey(req.user._id, req.body?.publicKey);
  return sendResponse(res, { message: 'Public encryption key saved', data });
});

export const listConnectRequestsCtrl = asyncHandler(async (req, res) => {
  const data = await listConnectRequestsAndConnections(req.user._id);
  return sendResponse(res, { data });
});

export const sendConnectRequestCtrl = asyncHandler(async (req, res) => {
  const data = await sendConnectRequest(req.user._id, req.body || {});
  return sendResponse(res, { statusCode: 201, message: 'Connect request sent', data });
});

export const acceptConnectRequestCtrl = asyncHandler(async (req, res) => {
  const data = await acceptConnectRequest(req.user._id, req.params.requestId);
  return sendResponse(res, { message: 'Connection accepted', data });
});

export const declineConnectRequestCtrl = asyncHandler(async (req, res) => {
  const data = await declineConnectRequest(req.user._id, req.params.requestId);
  return sendResponse(res, { message: 'Connection declined', data });
});

export const cancelConnectRequestCtrl = asyncHandler(async (req, res) => {
  const data = await cancelConnectRequest(req.user._id, req.params.requestId);
  return sendResponse(res, { message: 'Connection request cancelled', data });
});

export const listConnectChatsCtrl = asyncHandler(async (req, res) => {
  const data = await listConnectDirectChats(req.user._id);
  return sendResponse(res, { data });
});

export const openDirectConnectChatCtrl = asyncHandler(async (req, res) => {
  const data = await openDirectConnectChat(req.user._id, req.body?.peerUserId);
  return sendResponse(res, { data });
});

export const getConnectMessagesCtrl = asyncHandler(async (req, res) => {
  const data = await getConnectConversationMessages(req.user._id, req.params.conversationId);
  return sendResponse(res, { data });
});

export const sendConnectMessageCtrl = asyncHandler(async (req, res) => {
  const data = await sendConnectEncryptedMessage(
    req.user._id,
    req.params.conversationId,
    req.body || {}
  );
  return sendResponse(res, { statusCode: 201, data });
});

export const listConnectBlocksCtrl = asyncHandler(async (req, res) => {
  const data = await listBlockedConnectUsers(req.user._id);
  return sendResponse(res, { data });
});

export const blockConnectUserCtrl = asyncHandler(async (req, res) => {
  const data = await blockConnectUser(req.user._id, req.body || {});
  return sendResponse(res, { message: 'User blocked across Connect', data });
});

export const unblockConnectUserCtrl = asyncHandler(async (req, res) => {
  const data = await unblockConnectUser(req.user._id, req.params.targetUserId);
  return sendResponse(res, { message: 'User unblocked', data });
});

export const reportConnectSafetyCtrl = asyncHandler(async (req, res) => {
  const data = await reportConnectSafetyIssue(req.user._id, req.body || {});
  return sendResponse(res, {
    statusCode: 201,
    message: 'Report submitted to the Hostelzzz safety team',
    data,
  });
});
