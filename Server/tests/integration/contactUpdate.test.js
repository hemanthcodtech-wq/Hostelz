import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';

process.env.NODE_ENV = 'test';
process.env.USE_IN_MEMORY_DB = 'false';
process.env.OTP_PROVIDER = 'console';
process.env.JWT_ACCESS_SECRET = 'test_hostelzzz_contact_access_secret_key_for_vitest_2026';
process.env.JWT_REFRESH_SECRET = 'test_hostelzzz_contact_refresh_secret_key_for_vitest_2026';

import app from '../../src/app.js';
import { runDevelopmentSeed } from '../../src/seeds/seedData.js';
import User from '../../src/models/User.js';
import OtpVerification from '../../src/models/OtpVerification.js';
import { hashToken } from '../../src/utils/security.js';

let replSet;

async function setKnownOtp(identifier, purpose, code = '654321') {
  const otpDoc = await OtpVerification.findOne({
    identifier,
    purpose,
    verifiedAt: null,
  }).sort({ createdAt: -1 });
  expect(otpDoc).toBeTruthy();
  otpDoc.otpHash = hashToken(`${identifier}:${code}`);
  await otpDoc.save();
  return code;
}

describe('Contact editing (mobile number & email OTP updates)', () => {
  let token;
  let userId;
  let existingOtherEmail;
  let existingOtherPhone;

  beforeAll(async () => {
    replSet = await MongoMemoryReplSet.create({
      replSet: { count: 1, name: 'rs0', storageEngine: 'wiredTiger' },
    });
    await mongoose.connect(replSet.getUri('hostelzzz_contact_update_test'));
    await runDevelopmentSeed({ reset: true });

    const reg = await request(app)
      .post('/api/v1/auth/register')
      .send({
        fullName: 'Contact Edit Tester',
        email: 'contact.primary@example.com',
        password: 'Password@123',
        phone: '9876543210',
      })
      .expect(201);

    token = reg.body.data.accessToken;
    userId = reg.body.data.user._id;

    const other = await User.create({
      fullName: 'Other Registered User',
      email: 'contact.taken@example.com',
      phone: '+919876500001',
      roles: ['CUSTOMER'],
      status: 'ACTIVE',
      isEmailVerified: true,
      isPhoneVerified: true,
    });
    existingOtherEmail = other.email;
    existingOtherPhone = other.phone;
  });

  afterAll(async () => {
    await mongoose.disconnect();
    if (replSet) await replSet.stop();
  });

  it('validates, protects uniqueness, verifies OTP, and persists updated mobile number', async () => {
    const badPhone = await request(app)
      .post('/api/v1/auth/phone/request-otp')
      .set('Authorization', `Bearer ${token}`)
      .send({ phone: '12345' })
      .expect(400);
    expect(badPhone.body.code).toBe('INVALID_PHONE');

    const dupPhone = await request(app)
      .post('/api/v1/auth/phone/request-otp')
      .set('Authorization', `Bearer ${token}`)
      .send({ phone: existingOtherPhone })
      .expect(409);
    expect(dupPhone.body.code).toBe('PHONE_ALREADY_IN_USE');

    const newPhoneRaw = '9876543299';
    const newPhoneNormalized = '+919876543299';
    await request(app)
      .post('/api/v1/auth/phone/request-otp')
      .set('Authorization', `Bearer ${token}`)
      .send({ phone: newPhoneRaw })
      .expect(200);

    const code = await setKnownOtp(newPhoneNormalized, 'VERIFY_PHONE', '445566');

    const wrongOtp = await request(app)
      .post('/api/v1/auth/phone/verify-otp')
      .set('Authorization', `Bearer ${token}`)
      .send({ phone: newPhoneRaw, code: '000000' })
      .expect(400);
    expect(wrongOtp.body.code).toBe('INVALID_OTP');

    const okVerify = await request(app)
      .post('/api/v1/auth/phone/verify-otp')
      .set('Authorization', `Bearer ${token}`)
      .send({ phone: newPhoneRaw, code })
      .expect(200);
    expect(okVerify.body.data.user.phone).toBe(newPhoneNormalized);
    expect(okVerify.body.data.user.isPhoneVerified).toBe(true);

    const meRes = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(meRes.body.data.user.phone).toBe(newPhoneNormalized);
    expect(meRes.body.data.user.isPhoneVerified).toBe(true);

    const unchangedRes = await request(app)
      .post('/api/v1/auth/phone/request-otp')
      .set('Authorization', `Bearer ${token}`)
      .send({ phone: newPhoneRaw })
      .expect(400);
    expect(unchangedRes.body.code).toBe('PHONE_UNCHANGED');
  });

  it('validates, protects uniqueness, verifies OTP, and persists updated email address', async () => {
    await User.findByIdAndUpdate(userId, { $set: { isEmailVerified: true } });

    const badEmail = await request(app)
      .post('/api/v1/auth/email/request-otp')
      .set('Authorization', `Bearer ${token}`)
      .send({ email: 'not-an-email' })
      .expect(400);
    expect(badEmail.body.code).toBe('INVALID_EMAIL');

    const sameEmail = await request(app)
      .post('/api/v1/auth/email/request-otp')
      .set('Authorization', `Bearer ${token}`)
      .send({ email: 'contact.primary@example.com' })
      .expect(400);
    expect(sameEmail.body.code).toBe('EMAIL_UNCHANGED');

    const dupEmail = await request(app)
      .post('/api/v1/auth/email/request-otp')
      .set('Authorization', `Bearer ${token}`)
      .send({ email: existingOtherEmail })
      .expect(409);
    expect(dupEmail.body.code).toBe('EMAIL_ALREADY_IN_USE');

    const newEmail = 'contact.updated@example.com';
    await request(app)
      .post('/api/v1/auth/email/request-otp')
      .set('Authorization', `Bearer ${token}`)
      .send({ email: '  CONTACT.UPDATED@example.com  ' })
      .expect(200);

    const code = await setKnownOtp(newEmail, 'VERIFY_EMAIL', '778899');

    const wrongOtp = await request(app)
      .post('/api/v1/auth/email/verify-otp')
      .set('Authorization', `Bearer ${token}`)
      .send({ email: newEmail, code: '111111' })
      .expect(400);
    expect(wrongOtp.body.code).toBe('INVALID_OTP');

    const okVerify = await request(app)
      .post('/api/v1/auth/email/verify-otp')
      .set('Authorization', `Bearer ${token}`)
      .send({ email: newEmail, code })
      .expect(200);
    expect(okVerify.body.data.user.email).toBe(newEmail);
    expect(okVerify.body.data.user.isEmailVerified).toBe(true);

    const meRes = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(meRes.body.data.user.email).toBe(newEmail);
    expect(meRes.body.data.user.isEmailVerified).toBe(true);
  });

  it('strictly validates and normalizes phone updates via PATCH /api/v1/users/profile', async () => {
    const invalidRes = await request(app)
      .patch('/api/v1/users/profile')
      .set('Authorization', `Bearer ${token}`)
      .send({ phone: '999abc' })
      .expect(400);
    expect(invalidRes.body.code).toBe('INVALID_PHONE');

    const validRes = await request(app)
      .patch('/api/v1/users/profile')
      .set('Authorization', `Bearer ${token}`)
      .send({ phone: '9876543288' })
      .expect(200);
    expect(validRes.body.data.user.phone).toBe('+919876543288');
    expect(validRes.body.data.user.isPhoneVerified).toBe(false);
    expect(validRes.body.data.user.phoneVerificationMethod).toBe('NONE');
  });

  it('supports simulated customer mobile verification with dummy-number blocking and future-ready flag', async () => {
    // Rejects invalid starting digit
    const badPrefix = await request(app)
      .post('/api/v1/auth/phone/confirm-simulated')
      .set('Authorization', `Bearer ${token}`)
      .send({ phone: '5123456789' })
      .expect(400);
    expect(badPrefix.body.code).toBe('INVALID_PHONE');

    // Rejects obvious dummy numbers
    for (const dummy of ['0000000000', '1234567890', '9999999999', '9876543210']) {
      const res = await request(app)
        .post('/api/v1/auth/phone/confirm-simulated')
        .set('Authorization', `Bearer ${token}`)
        .send({ phone: dummy })
        .expect(400);
      expect(['INVALID_PHONE', 'DUMMY_PHONE']).toContain(res.body.code);
    }

    // Rejects duplicate phone already belonging to another user
    const dupRes = await request(app)
      .post('/api/v1/auth/phone/confirm-simulated')
      .set('Authorization', `Bearer ${token}`)
      .send({ phone: existingOtherPhone })
      .expect(409);
    expect(dupRes.body.code).toBe('PHONE_ALREADY_IN_USE');

    // Rejects non-customer account (SUPER_ADMIN only)
    const adminUser = await User.create({
      fullName: 'Simulated Guard Admin',
      email: 'sim.admin.guard@example.com',
      roles: ['SUPER_ADMIN'],
      status: 'ACTIVE',
      isEmailVerified: true,
    });
    const adminLogin = await request(app)
      .post('/api/v1/auth/otp/request')
      .send({ identifier: adminUser.email, channel: 'EMAIL', purpose: 'LOGIN' });
    expect([200, 403]).toContain(adminLogin.status);

    const { signAccessToken } = await import('../../src/utils/security.js');
    const adminToken = signAccessToken(adminUser);
    const adminBlocked = await request(app)
      .post('/api/v1/auth/phone/confirm-simulated')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ phone: '9502155091' })
      .expect(403);
    expect(adminBlocked.body.code).toBe('CUSTOMER_ONLY');

    // Accepts genuine customer mobile and persists future-ready flags
    const okRes = await request(app)
      .post('/api/v1/auth/phone/confirm-simulated')
      .set('Authorization', `Bearer ${token}`)
      .send({ phone: '9502155091' })
      .expect(200);
    expect(okRes.body.data.user.phone).toBe('+919502155091');
    expect(okRes.body.data.user.isPhoneVerified).toBe(true);
    expect(okRes.body.data.user.phoneVerificationMethod).toBe('SIMULATED');

    const meRes = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(meRes.body.data.user.phone).toBe('+919502155091');
    expect(meRes.body.data.user.isPhoneVerified).toBe(true);
    expect(meRes.body.data.user.phoneVerificationMethod).toBe('SIMULATED');
  });
});
