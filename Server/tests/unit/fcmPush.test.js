import { describe, expect, it } from 'vitest';
import { checkFcmConfig, isFcmConfigured } from '../../src/config/fcmPush.js';

describe('Firebase Admin FCM configuration helper', () => {
  it('reports not configured cleanly when no env vars are set', () => {
    expect(isFcmConfigured({})).toBe(false);
    expect(checkFcmConfig({})).toMatchObject({ ok: false, configured: false });
  });

  it('flags missing file path and malformed JSON as invalidConfig', () => {
    const missing = checkFcmConfig({
      FIREBASE_SERVICE_ACCOUNT_PATH: '/nonexistent/hostelzzz-firebase-key.json',
    });
    expect(missing).toMatchObject({ ok: false, configured: true, invalidConfig: true });

    const badJson = checkFcmConfig({
      FIREBASE_SERVICE_ACCOUNT_JSON: '{not-valid-json',
    });
    expect(badJson).toMatchObject({ ok: false, configured: true, invalidConfig: true });

    const missingFields = checkFcmConfig({
      FIREBASE_SERVICE_ACCOUNT_JSON: JSON.stringify({ project_id: 'hostelzzz' }),
    });
    expect(missingFields).toMatchObject({ ok: false, configured: true, invalidConfig: true });
  });

  it('accepts valid inline JSON and base64-encoded service account JSON', () => {
    const sample = JSON.stringify({
      project_id: 'hostelzzz',
      client_email: 'firebase-adminsdk@hostelzzz.iam.gserviceaccount.com',
      private_key: '-----BEGIN PRIVATE KEY-----\nTEST\n-----END PRIVATE KEY-----\n',
    });
    expect(checkFcmConfig({ FIREBASE_SERVICE_ACCOUNT_JSON: sample })).toMatchObject({
      ok: true,
      configured: true,
      projectId: 'hostelzzz',
    });
    const b64 = Buffer.from(sample, 'utf8').toString('base64');
    expect(checkFcmConfig({ FIREBASE_SERVICE_ACCOUNT_JSON: b64 })).toMatchObject({
      ok: true,
      configured: true,
      projectId: 'hostelzzz',
    });
  });
});
