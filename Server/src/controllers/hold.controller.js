import {
  cancelCustomerHold,
  createInstantHold,
  getCustomerHoldDetail,
  listCustomerHolds,
} from '../services/hold.service.js';
import { asyncHandler, sendResponse } from '../utils/http.js';

export const createHoldCtrl = asyncHandler(async (req, res) => {
  const data = await createInstantHold(req.user, req.body, req);
  return sendResponse(res, {
    statusCode: 201,
    message: 'Bed held instantly',
    data,
  });
});

export const listMyHoldsCtrl = asyncHandler(async (req, res) => {
  const data = await listCustomerHolds(req.user._id, req.query.tab);
  return sendResponse(res, { data });
});

export const getMyHoldCtrl = asyncHandler(async (req, res) => {
  const data = await getCustomerHoldDetail(req.user._id, req.params.holdId);
  return sendResponse(res, { data });
});

export const cancelMyHoldCtrl = asyncHandler(async (req, res) => {
  const data = await cancelCustomerHold(req.user._id, req.params.holdId, req.body?.reason, req);
  return sendResponse(res, { message: 'Hold cancelled and bed released', data });
});
