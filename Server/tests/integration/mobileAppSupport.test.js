import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';

process.env.NODE_ENV = 'test';
process.env.USE_IN_MEMORY_DB = 'false';
process.env.OTP_PROVIDER = 'console';
process.env.JWT_ACCESS_SECRET = 'test_hostelzzz_mobile_access_secret_key_for_vitest_2026';
process.env.JWT_REFRESH_SECRET = 'test_hostelzzz_mobile_refresh_secret_key_for_vitest_2026';
process.env.APP_STORE_REVIEW_EMAIL = 'reviewer@hostelzzz.in';
process.env.APP_STORE_REVIEW_OTP = '246810';

import app from '../../src/app.js';
import env from '../../src/config/env.js';
import { runDevelopmentSeed } from '../../src/seeds/seedData.js';
import DevicePushToken from '../../src/models/DevicePushToken.js';

let replSet;

describe('Mobile App (Capacitor) backend support', () => {
  let token;
  let userId;
  let nativeRefreshToken;

  beforeAll(async () => {
    replSet = await MongoMemoryReplSet.create({
      instanceOpts: [{ launchTimeout: 45000 }],
      replSet: { count: 1, name: 'rs0', storageEngine: 'wiredTiger' },
    });
    await mongoose.connect(replSet.getUri('hostelzzz_mobile_support_test'));
    await runDevelopmentSeed({ reset: true });
  }, 60000);

  afterAll(async () => {
    await mongoose.disconnect();
    if (replSet) await replSet.stop();
  });

  it('allows Capacitor WebView CORS origins and custom native headers', async () => {
    for (const origin of ['capacitor://localhost', 'https://localhost']) {
      const res = await request(app)
        .options('/api/v1/health')
        .set('Origin', origin)
        .set('Access-Control-Request-Method', 'GET')
        .set('Access-Control-Request-Headers', 'X-Native-Client, X-Refresh-Token');
      expect(res.headers['access-control-allow-origin']).toBe(origin);
      expect(res.headers['access-control-allow-credentials']).toBe('true');
    }
  });

  it('returns refreshToken only when X-Native-Client: 1 is sent and supports header refresh', async () => {
    const webReg = await request(app)
      .post('/api/v1/auth/register')
      .send({
        fullName: 'Web Browser User',
        email: 'web.only@example.com',
        password: 'Password@123',
        phone: '9502155011',
      })
      .expect(201);
    expect(webReg.body.data.refreshToken).toBeUndefined();

    const nativeReg = await request(app)
      .post('/api/v1/auth/register')
      .set('X-Native-Client', '1')
      .send({
        fullName: 'Native App User',
        email: 'native.app@example.com',
        password: 'Password@123',
        phone: '9502155012',
      })
      .expect(201);
    expect(typeof nativeReg.body.data.refreshToken).toBe('string');
    expect(nativeReg.body.data.refreshToken.length).toBeGreaterThan(20);

    token = nativeReg.body.data.accessToken;
    userId = nativeReg.body.data.user._id;
    nativeRefreshToken = nativeReg.body.data.refreshToken;

    const refreshRes = await request(app)
      .post('/api/v1/auth/refresh')
      .set('X-Native-Client', '1')
      .set('X-Refresh-Token', nativeRefreshToken)
      .send({})
      .expect(200);
    expect(refreshRes.body.data.accessToken).toBeTruthy();
    expect(refreshRes.body.data.refreshToken).toBeTruthy();
    expect(refreshRes.body.data.refreshToken).not.toBe(nativeRefreshToken);
    nativeRefreshToken = refreshRes.body.data.refreshToken;

    const sessionRes = await request(app)
      .get('/api/v1/auth/session')
      .set('X-Native-Client', '1')
      .set('X-Refresh-Token', nativeRefreshToken)
      .expect(200);
    expect(sessionRes.body.data.authenticated).toBe(true);
    expect(sessionRes.body.data.user._id).toBe(userId);
  });

  it('supports env-gated Play Store / App Store reviewer OTP login without exposing the OTP', async () => {
    const prevEmail = env.APP_STORE_REVIEW_EMAIL;
    const prevOtp = env.APP_STORE_REVIEW_OTP;
    env.APP_STORE_REVIEW_EMAIL = 'reviewer@hostelzzz.in';
    env.APP_STORE_REVIEW_OTP = '246810';
    try {
      const reqRes = await request(app)
        .post('/api/v1/auth/otp/request')
        .send({ identifier: 'reviewer@hostelzzz.in', channel: 'EMAIL', purpose: 'LOGIN' })
        .expect(200);
      expect(reqRes.body.data.deliveryMode).toBe('review');
      expect(reqRes.body.data.devOtp).toBeUndefined();

      const wrongRes = await request(app)
        .post('/api/v1/auth/otp/verify')
        .set('X-Native-Client', '1')
        .send({ identifier: 'reviewer@hostelzzz.in', purpose: 'LOGIN', code: '000000', portal: 'CUSTOMER' })
        .expect(400);
      expect(wrongRes.body.code).toBe('INVALID_OTP');

      const okRes = await request(app)
        .post('/api/v1/auth/otp/verify')
        .set('X-Native-Client', '1')
        .send({ identifier: 'reviewer@hostelzzz.in', purpose: 'LOGIN', code: '246810', portal: 'CUSTOMER' })
        .expect(200);
      expect(okRes.body.data.verified).toBe(true);
      expect(okRes.body.data.refreshToken).toBeTruthy();
    } finally {
      env.APP_STORE_REVIEW_EMAIL = prevEmail;
      env.APP_STORE_REVIEW_OTP = prevOtp;
    }
  });

  it('validates, registers, persists, and removes native device push tokens', async () => {
    await request(app).post('/api/v1/push/device-token').send({}).expect(401);

    const badToken = await request(app)
      .post('/api/v1/push/device-token')
      .set('Authorization', `Bearer ${token}`)
      .send({ token: 'short', platform: 'android' })
      .expect(400);
    expect(badToken.body.code).toBe('INVALID_DEVICE_TOKEN');

    const badPlatform = await request(app)
      .post('/api/v1/push/device-token')
      .set('Authorization', `Bearer ${token}`)
      .send({ token: 'fcm_token_placeholder_long_enough_123456', platform: 'desktop' })
      .expect(400);
    expect(badPlatform.body.code).toBe('INVALID_PLATFORM');

    const fcmToken = 'fcm_token_hostelzzz_android_device_0123456789';
    const regRes = await request(app)
      .post('/api/v1/push/device-token')
      .set('Authorization', `Bearer ${token}`)
      .send({ token: fcmToken, platform: 'android', deviceName: 'Pixel Test' })
      .expect(201);
    expect(regRes.body.data.registered).toBe(true);

    const doc = await DevicePushToken.findOne({ token: fcmToken }).lean();
    expect(doc).toBeTruthy();
    expect(String(doc.user)).toBe(String(userId));
    expect(doc.platform).toBe('android');
    expect(doc.isActive).toBe(true);

    await request(app)
      .delete('/api/v1/push/device-token')
      .set('Authorization', `Bearer ${token}`)
      .send({ token: fcmToken })
      .expect(200);

    const updated = await DevicePushToken.findOne({ token: fcmToken }).lean();
    expect(updated.isActive).toBe(false);
  });
});
