import { Router } from 'express';
import {
  createPaymentOrderCtrl,
  decideRefundCtrl,
  downloadReceiptPdfCtrl,
  myRentAndPaymentsCtrl,
  razorpayWebhookCtrl,
  recordOfflinePaymentCtrl,
  verifyPaymentCtrl,
} from '../controllers/payment.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { requireTenantContext } from '../middleware/tenant.middleware.js';
import { requirePermission } from '../middleware/permission.middleware.js';
import { requireRoles } from '../middleware/role.middleware.js';
import { PLATFORM_ROLES } from '../constants/index.js';

const router = Router();

router.post('/payments/webhook/razorpay', razorpayWebhookCtrl);

router.post('/payments/orders', requireAuth, createPaymentOrderCtrl);
router.post('/payments/verify', requireAuth, verifyPaymentCtrl);
router.post('/payments/offline', requireAuth, requireTenantContext, requirePermission('owner:rent'), recordOfflinePaymentCtrl);
router.get('/payments/receipts/:receiptId/pdf', requireAuth, downloadReceiptPdfCtrl);
router.get('/rent/my-account', requireAuth, myRentAndPaymentsCtrl);
router.get('/deposits/my-deposits', requireAuth, myRentAndPaymentsCtrl);
router.post('/refunds/:refundId/decide', requireAuth, requireRoles(...PLATFORM_ROLES), decideRefundCtrl);

export default router;
