import OrganizationMembership from '../models/OrganizationMembership.js';
import {
  createRazorpayOrder,
  processRazorpayWebhook,
  processRefundRequest,
  recordOfflinePayment,
  verifyAndCaptureRazorpayPayment,
} from '../services/payment.service.js';
import { listResidentPaymentsAndInvoices } from '../services/resident.service.js';
import { generateReceiptPdfBuffer } from '../services/report.service.js';
import { asyncHandler, sendResponse } from '../utils/http.js';

export const createPaymentOrderCtrl = asyncHandler(async (req, res) => {
  let organizationId = req.tenant?.organizationId || null;
  if (!organizationId && req.body.purpose === 'SUBSCRIPTION') {
    const requestedOrgId = req.headers['x-organization-id'];
    const filter = { user: req.user._id, status: 'ACTIVE' };
    if (requestedOrgId) filter.organization = requestedOrgId;
    const membership = await OrganizationMembership.findOne(filter).select('organization').lean();
    organizationId = membership?.organization || null;
  }

  const data = await createRazorpayOrder({
    userId: req.user._id,
    organizationId,
    purpose: req.body.purpose,
    targetId: req.body.targetId,
    idempotencyKey: req.headers['x-idempotency-key'] || req.body.idempotencyKey,
  });
  return sendResponse(res, { statusCode: 201, message: 'Payment order initialized', data });
});

export const verifyPaymentCtrl = asyncHandler(async (req, res) => {
  const data = await verifyAndCaptureRazorpayPayment({
    ...req.body,
    userId: req.user._id,
  });
  return sendResponse(res, { message: 'Payment verified and recorded', data });
});

export const razorpayWebhookCtrl = asyncHandler(async (req, res) => {
  const signature = req.headers['x-razorpay-signature'];
  const headerEventId = req.headers['x-razorpay-event-id'];
  const data = await processRazorpayWebhook({
    rawBody: req.rawBody || JSON.stringify(req.body),
    signature,
    parsedBody: req.body,
    headerEventId,
  });
  return sendResponse(res, { message: 'Webhook processed', data });
});

export const myRentAndPaymentsCtrl = asyncHandler(async (req, res) => {
  const data = await listResidentPaymentsAndInvoices(req.user._id);
  return sendResponse(res, { data });
});

export const downloadReceiptPdfCtrl = asyncHandler(async (req, res) => {
  const safeReceiptId = String(req.params.receiptId || 'receipt').replace(/[^a-zA-Z0-9_-]/g, '');
  const buffer = await generateReceiptPdfBuffer(req.params.receiptId, req.user);
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="hostelzzz-receipt-${safeReceiptId || 'receipt'}.pdf"`);
  return res.send(buffer);
});

export const recordOfflinePaymentCtrl = asyncHandler(async (req, res) => {
  const data = await recordOfflinePayment({
    organizationId: req.tenant.organizationId,
    actorId: req.user._id,
    ...req.body,
  });
  return sendResponse(res, { statusCode: 201, message: 'Offline payment recorded', data });
});

export const decideRefundCtrl = asyncHandler(async (req, res) => {
  const refund = await processRefundRequest({
    refundId: req.params.refundId,
    decision: req.body.decision,
    actorId: req.user._id,
  });
  return sendResponse(res, { message: `Refund ${refund.status.toLowerCase()}`, data: { refund } });
});
