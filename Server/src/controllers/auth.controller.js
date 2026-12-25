import env from '../config/env.js';
import {
  confirmAdminMfa,
  forgotPassword,
  getUserAuthContext,
  loginWithPassword,
  logoutSession,
  refreshSession,
  registerCustomer,
  registerOwner,
  requestOtp,
  resetPassword,
  setupAdminMfa,
  verifyOtpCode,
} from '../services/auth.service.js';
import { asyncHandler, sendResponse } from '../utils/http.js';
import { serviceUnavailable } from '../utils/ApiError.js';

function getRefreshCookieOptions(req) {
  const originHeader = req?.headers?.origin;
  const reqHost = (req?.get?.('x-forwarded-host') || req?.get?.('host') || '').split(':')[0].toLowerCase();
  let originHost = '';
  let originIsHttps = false;
  if (originHeader) {
    try {
      const parsed = new URL(originHeader);
      originHost = parsed.hostname.toLowerCase();
      originIsHttps = parsed.protocol === 'https:';
    } catch {
      // Ignore malformed Origin header
    }
  }
  const isHttps = Boolean(req?.secure || req?.get?.('x-forwarded-proto') === 'https' || originIsHttps);
  const isCrossSiteHttps = Boolean(isHttps && originHost && reqHost && originHost !== reqHost);

  return {
    httpOnly: true,
    secure: env.COOKIE_SECURE || isCrossSiteHttps,
    sameSite: isCrossSiteHttps ? 'none' : env.COOKIE_SAME_SITE,
    path: '/api/v1/auth',
  };
}

function setRefreshCookie(res, refreshToken, req) {
  res.cookie('hz_refresh_token', refreshToken, {
    ...getRefreshCookieOptions(req),
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
}

function clearRefreshCookie(res, req) {
  res.clearCookie('hz_refresh_token', getRefreshCookieOptions(req));
}

export const registerCustomerCtrl = asyncHandler(async (req, res) => {
  const result = await registerCustomer(req.body, req);
  setRefreshCookie(res, result.refreshToken, req);
  return sendResponse(res, {
    statusCode: 201,
    message: 'Account registered successfully',
    data: { user: result.user, memberships: result.memberships, accessToken: result.accessToken },
  });
});

export const registerOwnerCtrl = asyncHandler(async (req, res) => {
  const result = await registerOwner(req.body, req);
  setRefreshCookie(res, result.refreshToken, req);
  return sendResponse(res, {
    statusCode: 201,
    message: 'Owner organization created successfully',
    data: { user: result.user, memberships: result.memberships, accessToken: result.accessToken },
  });
});

export const loginCtrl = asyncHandler(async (req, res) => {
  const result = await loginWithPassword(req.body, req);
  if (result.mfaRequired) {
    return sendResponse(res, {
      statusCode: 200,
      message: 'MFA verification code required',
      data: { mfaRequired: true, userId: result.userId },
    });
  }
  setRefreshCookie(res, result.refreshToken, req);
  return sendResponse(res, {
    message: 'Logged in successfully',
    data: { user: result.user, memberships: result.memberships, accessToken: result.accessToken },
  });
});

export const refreshCtrl = asyncHandler(async (req, res) => {
  const token = req.cookies?.hz_refresh_token || req.body?.refreshToken;
  const result = await refreshSession(token, req);
  setRefreshCookie(res, result.refreshToken, req);
  return sendResponse(res, {
    message: 'Session refreshed',
    data: { user: result.user, memberships: result.memberships, accessToken: result.accessToken },
  });
});

export const sessionCtrl = asyncHandler(async (req, res) => {
  const token = req.cookies?.hz_refresh_token;
  if (!token) {
    return sendResponse(res, {
      message: 'No active session',
      data: { authenticated: false, user: null, memberships: [], accessToken: null },
    });
  }
  try {
    const result = await refreshSession(token, req);
    setRefreshCookie(res, result.refreshToken, req);
    return sendResponse(res, {
      message: 'Session active',
      data: {
        authenticated: true,
        user: result.user,
        memberships: result.memberships,
        accessToken: result.accessToken,
      },
    });
  } catch {
    clearRefreshCookie(res, req);
    return sendResponse(res, {
      message: 'Session expired or unavailable',
      data: { authenticated: false, user: null, memberships: [], accessToken: null },
    });
  }
});

export const logoutCtrl = asyncHandler(async (req, res) => {
  const token = req.cookies?.hz_refresh_token;
  await logoutSession(token, req.user?._id, Boolean(req.body?.allDevices));
  clearRefreshCookie(res, req);
  return sendResponse(res, { message: 'Logged out successfully' });
});

export const meCtrl = asyncHandler(async (req, res) => {
  const ctx = await getUserAuthContext(req.user._id);
  return sendResponse(res, { data: ctx });
});

export const requestOtpCtrl = asyncHandler(async (req, res) => {
  const result = await requestOtp(req.body);
  return sendResponse(res, {
    message: result.deliveryMode === 'smtp' ? 'Verification code sent to your email' : 'OTP sent successfully',
    data: result,
  });
});

export const verifyOtpCtrl = asyncHandler(async (req, res) => {
  const result = await verifyOtpCode(req.body, req);
  if (result.refreshToken) {
    setRefreshCookie(res, result.refreshToken, req);
  }
  return sendResponse(res, {
    message: 'OTP verified successfully',
    data: {
      verified: true,
      isNewUser: Boolean(result.isNewUser),
      user: result.user,
      memberships: result.memberships,
      accessToken: result.accessToken,
    },
  });
});

export const forgotPasswordCtrl = asyncHandler(async (req, res) => {
  const result = await forgotPassword(req.body.identifier);
  return sendResponse(res, {
    message: 'If an account matches that identifier, reset instructions have been sent.',
    data: result,
  });
});

export const resetPasswordCtrl = asyncHandler(async (req, res) => {
  const result = await resetPassword(req.body);
  return sendResponse(res, { message: 'Password updated successfully', data: result });
});

export const googleAuthStatusCtrl = asyncHandler(async (req, res) => {
  if (!env.integrations.googleOAuth) {
    throw serviceUnavailable(
      'Google OAuth is not configured (GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET missing)',
      'GOOGLE_OAUTH_DISABLED'
    );
  }
  return sendResponse(res, {
    data: {
      enabled: true,
      clientId: env.GOOGLE_CLIENT_ID,
      callbackUrl: env.GOOGLE_CALLBACK_URL,
    },
  });
});

export const setupMfaCtrl = asyncHandler(async (req, res) => {
  const data = await setupAdminMfa(req.user._id);
  return sendResponse(res, { message: 'MFA secret generated', data });
});

export const confirmMfaCtrl = asyncHandler(async (req, res) => {
  const data = await confirmAdminMfa(req.user._id, req.body.code);
  return sendResponse(res, { message: 'MFA enabled on your account', data });
});

export const integrationCapabilitiesCtrl = asyncHandler(async (req, res) => {
  return sendResponse(res, {
    data: {
      integrations: env.integrations,
      defaultCity: env.DEFAULT_CURRENCY === 'INR' ? 'Hyderabad' : 'Hyderabad',
      currency: env.DEFAULT_CURRENCY,
    },
  });
});
