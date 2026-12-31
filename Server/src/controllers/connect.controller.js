import {
  clearMyConnectLocation,
  confirmConnectAge18Plus,
  getMyConnectProfile,
  listNearbyConnectUsers,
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
