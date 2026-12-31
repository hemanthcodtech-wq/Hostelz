import { Router } from 'express';
import {
  confirmMfaCtrl,
  confirmSimulatedPhoneCtrl,
  forgotPasswordCtrl,
  googleAuthCallbackCtrl,
  integrationCapabilitiesCtrl,
  listSessionsCtrl,
  loginCtrl,
  logoutCtrl,
  logoutOtherSessionsCtrl,
  meCtrl,
  refreshCtrl,
  registerCustomerCtrl,
  registerOwnerCtrl,
  requestOtpCtrl,
  requestEmailOtpCtrl,
  requestPhoneOtpCtrl,
  resetPasswordCtrl,
  revokeSessionCtrl,
  sessionCtrl,
  setupMfaCtrl,
  startGoogleAuthCtrl,
  verifyEmailOtpCtrl,
  verifyOtpCtrl,
  verifyPhoneOtpCtrl,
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
router.get('/sessions', requireAuth, listSessionsCtrl);
router.delete('/sessions/:sessionId', requireAuth, revokeSessionCtrl);
router.post('/logout-others', requireAuth, logoutOtherSessionsCtrl);
router.get('/me', requireAuth, meCtrl);
router.post('/otp/request', otpLimiter, validate({ body: otpRequestSchema }), requestOtpCtrl);
router.post('/otp/verify', otpLimiter, validate({ body: otpVerifySchema }), verifyOtpCtrl);
router.post('/phone/request-otp', requireAuth, otpLimiter, requestPhoneOtpCtrl);
router.post('/phone/verify-otp', requireAuth, otpLimiter, verifyPhoneOtpCtrl);
router.post('/phone/confirm-simulated', requireAuth, otpLimiter, confirmSimulatedPhoneCtrl);
router.post('/email/request-otp', requireAuth, otpLimiter, requestEmailOtpCtrl);
router.post('/email/verify-otp', requireAuth, otpLimiter, verifyEmailOtpCtrl);
router.post('/forgot-password', authLimiter, forgotPasswordCtrl);
router.post('/reset-password', authLimiter, resetPasswordCtrl);
router.get('/google', authLimiter, startGoogleAuthCtrl);
router.get('/google/callback', authLimiter, googleAuthCallbackCtrl);
router.post('/mfa/setup', requireAuth, setupMfaCtrl);
router.post('/mfa/confirm', requireAuth, confirmMfaCtrl);

export default router;
