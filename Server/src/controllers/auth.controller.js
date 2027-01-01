import env from '../config/env.js';
import {
  buildGoogleAuthorizeUrl,
  createOAuthState,
  exchangeGoogleAuthCode,
  isGoogleOAuthConfigured,
  resolveGoogleCallbackUrl,
  verifyOAuthState,
} from '../config/googleAuth.js';
import {
  confirmAdminMfa,
  confirmSimulatedCustomerPhone,
  forgotPassword,
  getUserAuthContext,
  listUserSessions,
  loginOrRegisterWithGoogle,
  loginWithPassword,
  logoutOtherSessions,
  logoutSession,
  refreshSession,
  registerCustomer,
  registerOwner,
  requestOtp,
  requestUserEmailOtp,
  requestUserPhoneOtp,
  resetPassword,
  revokeUserSession,
  setupAdminMfa,
  verifyOtpCode,
  verifyUserEmailOtp,
  verifyUserPhoneOtp,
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

function isNativeClientRequest(req) {
  return String(req?.get?.('x-native-client') || '').trim() === '1';
}

function readPresentedRefreshToken(req) {
  return (
    req.cookies?.hz_refresh_token ||
    req.get?.('x-refresh-token') ||
    req.body?.refreshToken ||
    ''
  );
}

function buildRefreshField(req, refreshToken) {
  return isNativeClientRequest(req) && refreshToken ? { refreshToken } : {};
}

export const registerCustomerCtrl = asyncHandler(async (req, res) => {
  const result = await registerCustomer(req.body, req);
  setRefreshCookie(res, result.refreshToken, req);
  return sendResponse(res, {
    statusCode: 201,
    message: 'Account registered successfully',
    data: {
      user: result.user,
      memberships: result.memberships,
      accessToken: result.accessToken,
      ...buildRefreshField(req, result.refreshToken),
    },
  });
});

export const registerOwnerCtrl = asyncHandler(async (req, res) => {
  const result = await registerOwner(req.body, req);
  setRefreshCookie(res, result.refreshToken, req);
  return sendResponse(res, {
    statusCode: 201,
    message: 'Owner organization created successfully',
    data: {
      user: result.user,
      memberships: result.memberships,
      accessToken: result.accessToken,
      ...buildRefreshField(req, result.refreshToken),
    },
  });
});

export const loginCtrl = asyncHandler(async (req, res) => {
  const result = await loginWithPassword(req.body, req);
  if (result.mfaRequired) {
    return sendResponse(res, {
      statusCode: 200,
      message:
        result.mfaChannel === 'EMAIL'
          ? 'Verification code sent to your admin email'
          : 'MFA verification code required',
      data: {
        mfaRequired: true,
        mfaChannel: result.mfaChannel || 'TOTP',
        userId: result.userId,
        ...(result.maskedEmail ? { maskedEmail: result.maskedEmail } : {}),
        ...(result.expiresInMinutes ? { expiresInMinutes: result.expiresInMinutes } : {}),
        ...(result.devOtp ? { devOtp: result.devOtp } : {}),
      },
    });
  }
  setRefreshCookie(res, result.refreshToken, req);
  return sendResponse(res, {
    message: 'Logged in successfully',
    data: {
      user: result.user,
      memberships: result.memberships,
      accessToken: result.accessToken,
      ...buildRefreshField(req, result.refreshToken),
    },
  });
});

export const refreshCtrl = asyncHandler(async (req, res) => {
  const token = readPresentedRefreshToken(req);
  const result = await refreshSession(token, req);
  setRefreshCookie(res, result.refreshToken, req);
  return sendResponse(res, {
    message: 'Session refreshed',
    data: {
      user: result.user,
      memberships: result.memberships,
      accessToken: result.accessToken,
      ...buildRefreshField(req, result.refreshToken),
    },
  });
});

export const sessionCtrl = asyncHandler(async (req, res) => {
  const token = readPresentedRefreshToken(req);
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
        ...buildRefreshField(req, result.refreshToken),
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
  const token = readPresentedRefreshToken(req);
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
      ...buildRefreshField(req, result.refreshToken),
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

function getOAuthStateCookieOptions(req) {
  return {
    httpOnly: true,
    secure: getRefreshCookieOptions(req).secure,
    sameSite: 'lax',
    path: '/api/v1/auth',
  };
}

export const startGoogleAuthCtrl = asyncHandler(async (req, res) => {
  if (!isGoogleOAuthConfigured()) {
    throw serviceUnavailable(
      'Google OAuth is not configured (GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET missing)',
      'GOOGLE_OAUTH_DISABLED'
    );
  }
  const state = createOAuthState({ portal: req.query.portal });
  res.cookie('hz_oauth_state', state, {
    ...getOAuthStateCookieOptions(req),
    maxAge: 10 * 60 * 1000,
  });
  const authorizeUrl = buildGoogleAuthorizeUrl({
    state,
    redirectUri: resolveGoogleCallbackUrl(req),
  });
  return res.redirect(302, authorizeUrl);
});

export const googleAuthStatusCtrl = startGoogleAuthCtrl;

export const googleAuthCallbackCtrl = asyncHandler(async (req, res) => {
  const frontendBase = env.FRONTEND_URL.replace(/\/+$/, '');
  const redirectError = (message, portal = 'CUSTOMER') => {
    res.clearCookie('hz_oauth_state', getOAuthStateCookieOptions(req));
    const loginPath =
      portal === 'ADMIN' ? '/admin/login' : portal === 'OWNER' ? '/owner/login' : '/login';
    return res.redirect(302, `${frontendBase}${loginPath}?authError=${encodeURIComponent(message)}`);
  };

  if (!isGoogleOAuthConfigured()) {
    return redirectError('Google login is not configured on this server.');
  }
  if (req.query.error) {
    return redirectError(
      req.query.error === 'access_denied' ? 'Google sign-in was cancelled.' : 'Google sign-in failed.'
    );
  }

  const rawState = String(req.query.state || '');
  const cookieState = String(req.cookies?.hz_oauth_state || '');
  const stateData = verifyOAuthState(rawState);
  res.clearCookie('hz_oauth_state', getOAuthStateCookieOptions(req));

  if (!stateData || !cookieState || cookieState !== rawState) {
    return redirectError('Your Google sign-in session expired. Please try again.');
  }

  try {
    const googleProfile = await exchangeGoogleAuthCode({
      code: req.query.code,
      redirectUri: resolveGoogleCallbackUrl(req),
    });
    const result = await loginOrRegisterWithGoogle(
      { ...googleProfile, portal: stateData.portal },
      req
    );
    setRefreshCookie(res, result.refreshToken, req);
    return res.redirect(
      302,
      `${frontendBase}/auth/google/callback?portal=${encodeURIComponent(stateData.portal)}&new=${result.isNewUser ? '1' : '0'}`
    );
  } catch (err) {
    return redirectError(err?.message || 'Google sign-in failed.', stateData.portal);
  }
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
      defaultCity: 'Visakhapatnam',
      currency: env.DEFAULT_CURRENCY,
    },
  });
});

export const listSessionsCtrl = asyncHandler(async (req, res) => {
  const sessions = await listUserSessions(req.user._id, req.cookies?.hz_refresh_token);
  return sendResponse(res, { data: { sessions } });
});

export const revokeSessionCtrl = asyncHandler(async (req, res) => {
  const data = await revokeUserSession(req.user._id, req.params.sessionId);
  return sendResponse(res, { message: 'Session signed out', data });
});

export const logoutOtherSessionsCtrl = asyncHandler(async (req, res) => {
  const data = await logoutOtherSessions(req.user._id, req.cookies?.hz_refresh_token);
  return sendResponse(res, { message: 'Signed out of all other devices', data });
});

export const requestPhoneOtpCtrl = asyncHandler(async (req, res) => {
  const data = await requestUserPhoneOtp(req.user._id, req.body.phone);
  return sendResponse(res, {
    message: data.deliveryMode === 'console' ? 'Test OTP generated' : 'OTP sent to your mobile number',
    data,
  });
});

export const verifyPhoneOtpCtrl = asyncHandler(async (req, res) => {
  const data = await verifyUserPhoneOtp(req.user._id, req.body.phone, req.body.code, req);
  return sendResponse(res, { message: 'Mobile number verified successfully', data });
});

export const confirmSimulatedPhoneCtrl = asyncHandler(async (req, res) => {
  const data = await confirmSimulatedCustomerPhone(req.user._id, req.body.phone, req);
  return sendResponse(res, { message: 'Mobile number verified successfully', data });
});

export const requestEmailOtpCtrl = asyncHandler(async (req, res) => {
  const data = await requestUserEmailOtp(req.user._id, req.body.email);
  return sendResponse(res, {
    message:
      data.deliveryMode === 'smtp'
        ? 'Verification code sent to your new email address'
        : 'Test verification code generated',
    data,
  });
});

export const verifyEmailOtpCtrl = asyncHandler(async (req, res) => {
  const data = await verifyUserEmailOtp(req.user._id, req.body.email, req.body.code, req);
  return sendResponse(res, { message: 'Email address verified and updated', data });
});
