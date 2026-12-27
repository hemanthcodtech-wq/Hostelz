import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import env from '../../src/config/env.js';
import {
  buildGoogleAuthorizeUrl,
  createOAuthState,
  exchangeGoogleAuthCode,
  verifyOAuthState,
} from '../../src/config/googleAuth.js';

describe('Google OAuth Helpers', () => {
  const prevClientId = env.GOOGLE_CLIENT_ID;
  const prevClientSecret = env.GOOGLE_CLIENT_SECRET;

  beforeEach(() => {
    env.GOOGLE_CLIENT_ID = 'test-client-id.apps.googleusercontent.com';
    env.GOOGLE_CLIENT_SECRET = 'test-client-secret';
  });

  afterEach(() => {
    env.GOOGLE_CLIENT_ID = prevClientId;
    env.GOOGLE_CLIENT_SECRET = prevClientSecret;
    vi.restoreAllMocks();
  });

  it('creates and verifies signed OAuth state with portal roundtrip', () => {
    const state = createOAuthState({ portal: 'OWNER' });
    const parsed = verifyOAuthState(state);
    expect(parsed).toBeTruthy();
    expect(parsed.portal).toBe('OWNER');
    expect(parsed.nonce).toHaveLength(32);

    const [encoded, sig] = state.split('.');
    expect(verifyOAuthState(`${encoded}.${sig.slice(0, -1)}x`)).toBeNull();
    expect(verifyOAuthState('malformed')).toBeNull();
  });

  it('rejects expired OAuth state tokens', () => {
    vi.spyOn(Date, 'now').mockReturnValue(1_000_000);
    const state = createOAuthState({ portal: 'CUSTOMER' });
    vi.spyOn(Date, 'now').mockReturnValue(1_000_000 + 11 * 60 * 1000);
    expect(verifyOAuthState(state)).toBeNull();
  });

  it('builds a valid Google OAuth authorize URL', () => {
    const redirectUri = 'https://hostelzzz.in/api/v1/auth/google/callback';
    const url = new URL(buildGoogleAuthorizeUrl({ state: 'abc.def', redirectUri }));
    expect(url.origin + url.pathname).toBe('https://accounts.google.com/o/oauth2/v2/auth');
    expect(url.searchParams.get('client_id')).toBe('test-client-id.apps.googleusercontent.com');
    expect(url.searchParams.get('redirect_uri')).toBe(redirectUri);
    expect(url.searchParams.get('response_type')).toBe('code');
    expect(url.searchParams.get('scope')).toBe('openid email profile');
    expect(url.searchParams.get('state')).toBe('abc.def');
  });

  it('exchanges auth code for verified profile and rejects unverified emails', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ access_token: 'mock-access-token' }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          sub: '1234567890',
          email: 'User@Example.com',
          email_verified: true,
          name: 'Hostelzzz User',
          picture: 'https://lh3.googleusercontent.com/photo.jpg',
        }),
      });

    const profile = await exchangeGoogleAuthCode({
      code: 'auth-code-123',
      redirectUri: 'https://hostelzzz.in/api/v1/auth/google/callback',
    });
    expect(fetchSpy).toHaveBeenCalledTimes(2);
    expect(profile).toEqual({
      googleId: '1234567890',
      email: 'user@example.com',
      fullName: 'Hostelzzz User',
      avatarUrl: 'https://lh3.googleusercontent.com/photo.jpg',
    });

    fetchSpy
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ access_token: 'mock-access-token' }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          sub: '999',
          email: 'unverified@example.com',
          email_verified: false,
        }),
      });

    await expect(
      exchangeGoogleAuthCode({
        code: 'auth-code-456',
        redirectUri: 'https://hostelzzz.in/api/v1/auth/google/callback',
      })
    ).rejects.toThrow(/must be verified/);
  });
});
