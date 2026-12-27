import crypto from 'crypto';
import env from './env.js';

const VALID_PORTALS = new Set(['CUSTOMER', 'OWNER', 'ADMIN']);
const STATE_TTL_MS = 10 * 60 * 1000;

export function isGoogleOAuthConfigured() {
  return Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);
}

export function resolveGoogleCallbackUrl(req) {
  if (env.GOOGLE_CALLBACK_URL) {
    return env.GOOGLE_CALLBACK_URL;
  }
  const proto = req?.get?.('x-forwarded-proto')?.split(',')[0]?.trim() || req?.protocol || 'http';
  const host = req?.get?.('x-forwarded-host')?.split(',')[0]?.trim() || req?.get?.('host') || `localhost:${env.PORT}`;
  return `${proto}://${host}/api/${env.API_VERSION}/auth/google/callback`;
}

function signState(encodedPayload) {
  return crypto
    .createHmac('sha256', env.JWT_ACCESS_SECRET)
    .update(encodedPayload)
    .digest('base64url');
}

export function createOAuthState({ portal = 'CUSTOMER' } = {}) {
  const safePortal = VALID_PORTALS.has(String(portal || '').toUpperCase())
    ? String(portal).toUpperCase()
    : 'CUSTOMER';
  const payload = {
    p: safePortal,
    n: crypto.randomBytes(16).toString('hex'),
    exp: Date.now() + STATE_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = signState(encoded);
  return `${encoded}.${signature}`;
}

export function verifyOAuthState(state) {
  if (!state || typeof state !== 'string') return null;
  const parts = state.split('.');
  if (parts.length !== 2) return null;
  const [encoded, providedSig] = parts;
  if (!encoded || !providedSig) return null;

  try {
    const expectedSig = signState(encoded);
    const a = Buffer.from(expectedSig, 'utf8');
    const b = Buffer.from(providedSig, 'utf8');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return null;
    }
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (!parsed || typeof parsed.exp !== 'number' || parsed.exp <= Date.now()) {
      return null;
    }
    const portal = VALID_PORTALS.has(parsed.p) ? parsed.p : 'CUSTOMER';
    return { portal, nonce: String(parsed.n || '') };
  } catch {
    return null;
  }
}

export function buildGoogleAuthorizeUrl({ state, redirectUri }) {
  const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  url.searchParams.set('client_id', env.GOOGLE_CLIENT_ID);
  url.searchParams.set('redirect_uri', redirectUri);
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('scope', 'openid email profile');
  url.searchParams.set('state', state);
  url.searchParams.set('prompt', 'select_account');
  return url.toString();
}

export async function exchangeGoogleAuthCode({ code, redirectUri }) {
  if (!code) {
    throw new Error('Authorization code missing from Google callback');
  }

  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code: String(code),
      client_id: env.GOOGLE_CLIENT_ID,
      client_secret: env.GOOGLE_CLIENT_SECRET,
      redirect_uri: redirectUri,
      grant_type: 'authorization_code',
    }),
    signal: AbortSignal.timeout(8000),
  });

  const tokenData = await tokenRes.json().catch(() => ({}));
  if (!tokenRes.ok || !tokenData?.access_token) {
    throw new Error(tokenData?.error_description || 'Failed to exchange Google authorization code');
  }

  const profileRes = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
    headers: { Authorization: `Bearer ${tokenData.access_token}` },
    signal: AbortSignal.timeout(8000),
  });

  const profile = await profileRes.json().catch(() => ({}));
  if (!profileRes.ok || !profile?.sub || !profile?.email) {
    throw new Error('Could not fetch verified Google profile information');
  }
  if (profile.email_verified !== true) {
    throw new Error('Google account email must be verified');
  }

  return {
    googleId: String(profile.sub),
    email: String(profile.email).toLowerCase().trim(),
    fullName: String(profile.name || '').trim(),
    avatarUrl: String(profile.picture || '').trim(),
  };
}
