import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';

process.env.NODE_ENV = 'test';
process.env.USE_IN_MEMORY_DB = 'false';
process.env.OTP_PROVIDER = 'console';
process.env.JWT_ACCESS_SECRET = 'test_hostelzzz_push_access_secret_key_for_vitest_2026';
process.env.JWT_REFRESH_SECRET = 'test_hostelzzz_push_refresh_secret_key_for_vitest_2026';

import app from '../../src/app.js';
import { runDevelopmentSeed } from '../../src/seeds/seedData.js';
import PushSubscription from '../../src/models/PushSubscription.js';

let replSet;

describe('PWA Web Push API endpoints', () => {
  let token;
  let userId;

  beforeAll(async () => {
    replSet = await MongoMemoryReplSet.create({
      instanceOpts: [{ launchTimeout: 45000 }],
      replSet: { count: 1, name: 'rs0', storageEngine: 'wiredTiger' },
    });
    await mongoose.connect(replSet.getUri('hostelzzz_webpush_test'));
    await runDevelopmentSeed({ reset: true });

    const reg = await request(app)
      .post('/api/v1/auth/register')
      .send({
        fullName: 'PWA Push Tester',
        email: 'pwa.tester@example.com',
        password: 'Password@123',
        phone: '9502155099',
      })
      .expect(201);

    token = reg.body.data.accessToken;
    userId = reg.body.data.user._id;
  }, 60000);

  afterAll(async () => {
    await mongoose.disconnect();
    if (replSet) await replSet.stop();
  });

  it('returns push config cleanly when VAPID keys are not set', async () => {
    const res = await request(app).get('/api/v1/push/config').expect(200);
    expect(res.body.data).toEqual({ enabled: false, publicKey: '' });
  });

  it('validates, subscribes, persists, and unsubscribes browser push endpoints', async () => {
    await request(app).post('/api/v1/push/subscribe').send({}).expect(401);

    const badEndpoint = await request(app)
      .post('/api/v1/push/subscribe')
      .set('Authorization', `Bearer ${token}`)
      .send({ endpoint: 'http://insecure.example/push', keys: { p256dh: 'abc', auth: 'xyz' } })
      .expect(400);
    expect(badEndpoint.body.code).toBe('INVALID_PUSH_ENDPOINT');

    const badKeys = await request(app)
      .post('/api/v1/push/subscribe')
      .set('Authorization', `Bearer ${token}`)
      .send({ endpoint: 'https://fcm.googleapis.com/fcm/send/demo-123', keys: {} })
      .expect(400);
    expect(badKeys.body.code).toBe('INVALID_PUSH_KEYS');

    const endpoint = 'https://fcm.googleapis.com/fcm/send/hostelzzz-test-sub-1';
    const subRes = await request(app)
      .post('/api/v1/push/subscribe')
      .set('Authorization', `Bearer ${token}`)
      .send({ endpoint, keys: { p256dh: 'demo-p256dh-key', auth: 'demo-auth-key' } })
      .expect(201);
    expect(subRes.body.data.subscribed).toBe(true);

    const saved = await PushSubscription.findOne({ endpoint }).lean();
    expect(saved).toBeTruthy();
    expect(String(saved.user)).toBe(String(userId));
    expect(saved.isActive).toBe(true);

    const unsubRes = await request(app)
      .post('/api/v1/push/unsubscribe')
      .set('Authorization', `Bearer ${token}`)
      .send({ endpoint })
      .expect(200);
    expect(unsubRes.body.data.subscribed).toBe(false);

    const after = await PushSubscription.findOne({ endpoint }).lean();
    expect(after.isActive).toBe(false);
  });

  it('returns 503 cleanly on /push/test when VAPID keys are missing', async () => {
    const res = await request(app)
      .post('/api/v1/push/test')
      .set('Authorization', `Bearer ${token}`)
      .expect(503);
    expect(res.body.code).toBe('WEB_PUSH_NOT_CONFIGURED');
  });
});
