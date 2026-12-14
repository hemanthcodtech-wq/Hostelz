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
  const data = await createRazorpayOrder({
    userId: req.user._id,
    organizationId: req.tenant?.organizationId || null,
    purpose: req.body.purpose,
    targetId: req.body.targetId,
    idempotencyKey: req.headers['x-idempotency-key'] || req.body.idempotencyKey,
  });
  return sendResponse(res, { statusCode: 201, message: 'Payment order initialized', data });
});

export const verifyPaymentCtrl = asyncHandler(async (req, res) => {
  const data = await verifyAndCaptureRazorpayPayment(req.body);
  return sendResponse(res, { message: 'Payment verified and recorded', data });
});

export const razorpayWebhookCtrl = asyncHandler(async (req, res) => {
  const signature = req.headers['x-razorpay-signature'];
  const data = await processRazorpayWebhook({
    rawBody: req.rawBody || JSON.stringify(req.body),
    signature,
    parsedBody: req.body,
  });
  return sendResponse(res, { message: 'Webhook processed', data });
});

export const myRentAndPaymentsCtrl = asyncHandler(async (req, res) => {
  const data = await listResidentPaymentsAndInvoices(req.user._id);
  return sendResponse(res, { data });
});

export const downloadReceiptPdfCtrl = asyncHandler(async (req, res) => {
  const buffer = await generateReceiptPdfBuffer(req.params.receiptId, req.user);
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="hostelzzz-receipt-${req.params.receiptId}.pdf"`);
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
