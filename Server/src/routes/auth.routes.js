import { Router } from 'express';
import {
  confirmMfaCtrl,
  forgotPasswordCtrl,
  googleAuthCallbackCtrl,
  integrationCapabilitiesCtrl,
  loginCtrl,
  logoutCtrl,
  meCtrl,
  refreshCtrl,
  registerCustomerCtrl,
  registerOwnerCtrl,
  requestOtpCtrl,
  resetPasswordCtrl,
  sessionCtrl,
  setupMfaCtrl,
  startGoogleAuthCtrl,
  verifyOtpCtrl,
} from '../controllers/auth.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { authLimiter, otpLimiter } from '../middleware/rateLimit.middleware.js';
import { validate } from '../middleware/validation.middleware.js';
import {
  loginSchema,
  otpRequestSchema,
  otpVerifySchema,
  registerCustomerSchema,
  registerOwnerSchema,
} from '../validators/schemas.js';

const router = Router();

router.get('/capabilities', integrationCapabilitiesCtrl);
router.post('/register', authLimiter, validate({ body: registerCustomerSchema }), registerCustomerCtrl);
router.post('/owner/register', authLimiter, validate({ body: registerOwnerSchema }), registerOwnerCtrl);
router.post('/login', authLimiter, validate({ body: loginSchema }), loginCtrl);
router.get('/session', sessionCtrl);
router.post('/refresh', refreshCtrl);
router.post('/logout', logoutCtrl);
router.post('/logout-all', requireAuth, (req, res, next) => {
  req.body = { allDevices: true };
  return logoutCtrl(req, res, next);
});
router.get('/me', requireAuth, meCtrl);
router.post('/otp/request', otpLimiter, validate({ body: otpRequestSchema }), requestOtpCtrl);
router.post('/otp/verify', otpLimiter, validate({ body: otpVerifySchema }), verifyOtpCtrl);
router.post('/forgot-password', authLimiter, forgotPasswordCtrl);
router.post('/reset-password', authLimiter, resetPasswordCtrl);
router.get('/google', authLimiter, startGoogleAuthCtrl);
router.get('/google/callback', authLimiter, googleAuthCallbackCtrl);
router.post('/mfa/setup', requireAuth, setupMfaCtrl);
router.post('/mfa/confirm', requireAuth, confirmMfaCtrl);

export default router;
