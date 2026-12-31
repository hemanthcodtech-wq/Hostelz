import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';

process.env.NODE_ENV = 'test';
process.env.USE_IN_MEMORY_DB = 'false';
process.env.OTP_PROVIDER = 'console';
process.env.JWT_ACCESS_SECRET = 'test_hostelzzz_stage1_access_secret_key_for_vitest_2026';
process.env.JWT_REFRESH_SECRET = 'test_hostelzzz_stage1_refresh_secret_key_for_vitest_2026';

import app from '../../src/app.js';
import { runDevelopmentSeed } from '../../src/seeds/seedData.js';
import User from '../../src/models/User.js';
import Property from '../../src/models/Property.js';
import Bed from '../../src/models/Bed.js';
import BookingHold from '../../src/models/BookingHold.js';
import Stay from '../../src/models/Stay.js';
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

describe('Stage 1 Foundation: Auth, OTP, Sessions, Account Deletion & Home Deduplication', () => {
  beforeAll(async () => {
    replSet = await MongoMemoryReplSet.create({
      replSet: { count: 1, name: 'rs0', storageEngine: 'wiredTiger' },
    });
    const uri = replSet.getUri('hostelzzz_stage1_test');
    await mongoose.connect(uri);
    await runDevelopmentSeed({ reset: true });
  });

  afterAll(async () => {
    await mongoose.disconnect();
    if (replSet) await replSet.stop();
  });

  it('requires 2-step Email OTP for Super Admin login and rejects wrong code', async () => {
    const step1 = await request(app).post('/api/v1/auth/login').send({
      identifier: 'superadmin@hostelzzz.in',
      password: 'Hostelzzz@Admin2026',
      portal: 'ADMIN',
    });
    expect(step1.status).toBe(200);
    expect(step1.body.data.mfaRequired).toBe(true);
    expect(step1.body.data.mfaChannel).toBe('EMAIL');
    expect(step1.body.data.maskedEmail).toBeTruthy();
    expect(step1.body.data.devOtp).toBeUndefined();

    const code = await setKnownOtp('superadmin@hostelzzz.in', 'ADMIN_MFA', '654321');

    const wrong = await request(app).post('/api/v1/auth/login').send({
      identifier: 'superadmin@hostelzzz.in',
      password: 'Hostelzzz@Admin2026',
      portal: 'ADMIN',
      mfaCode: '000000',
    });
    expect(wrong.status).toBe(401);

    const ok = await request(app).post('/api/v1/auth/login').send({
      identifier: 'superadmin@hostelzzz.in',
      password: 'Hostelzzz@Admin2026',
      portal: 'ADMIN',
      mfaCode: code,
    });
    expect(ok.status).toBe(200);
    expect(ok.body.data.accessToken).toBeTruthy();
    expect(ok.body.data.user.roles).toContain('SUPER_ADMIN');
  });

  it('supports Owner login with both Password and Email OTP, and blocks customers on OWNER portal', async () => {
    // Owner password login works
    const pwRes = await request(app).post('/api/v1/auth/login').send({
      identifier: 'owner@deccanstays.in',
      password: 'Owner@2026',
      portal: 'OWNER',
    });
    expect(pwRes.status).toBe(200);
    expect(pwRes.body.data.accessToken).toBeTruthy();

    // Owner Email OTP works
    const ownerOtpReq = await request(app).post('/api/v1/auth/otp/request').send({
      identifier: 'owner@deccanstays.in',
      channel: 'EMAIL',
      purpose: 'LOGIN',
    });
    expect(ownerOtpReq.status).toBe(200);
    expect(ownerOtpReq.body.data.devOtp).toBeUndefined();
    const ownerCode = await setKnownOtp('owner@deccanstays.in', 'LOGIN', '654321');

    const ownerOtpVerify = await request(app).post('/api/v1/auth/otp/verify').send({
      identifier: 'owner@deccanstays.in',
      purpose: 'LOGIN',
      code: ownerCode,
      portal: 'OWNER',
    });
    expect(ownerOtpVerify.status).toBe(200);
    expect(ownerOtpVerify.body.data.accessToken).toBeTruthy();

    // Customer blocked on OWNER portal OTP login
    const custOtpReq = await request(app).post('/api/v1/auth/otp/request').send({
      identifier: 'customer@hostelzzz.in',
      channel: 'EMAIL',
      purpose: 'LOGIN',
    });
    expect(custOtpReq.status).toBe(200);
    expect(custOtpReq.body.data.devOtp).toBeUndefined();
    const custCode = await setKnownOtp('customer@hostelzzz.in', 'LOGIN', '654321');
    const custBlocked = await request(app).post('/api/v1/auth/otp/verify').send({
      identifier: 'customer@hostelzzz.in',
      purpose: 'LOGIN',
      code: custCode,
      portal: 'OWNER',
    });
    expect(custBlocked.status).toBe(403);
    expect(custBlocked.body.code).toBe('OWNER_ACCESS_REQUIRED');

    // Unknown email blocked on OWNER portal OTP login (never auto-creates owner account)
    const unknownOtpReq = await request(app).post('/api/v1/auth/otp/request').send({
      identifier: 'notanowner@example.com',
      channel: 'EMAIL',
      purpose: 'LOGIN',
    });
    expect(unknownOtpReq.status).toBe(200);
    expect(unknownOtpReq.body.data.devOtp).toBeUndefined();
    const unknownCode = await setKnownOtp('notanowner@example.com', 'LOGIN', '654321');
    const unknownBlocked = await request(app).post('/api/v1/auth/otp/verify').send({
      identifier: 'notanowner@example.com',
      purpose: 'LOGIN',
      code: unknownCode,
      portal: 'OWNER',
    });
    expect(unknownBlocked.status).toBe(403);
    expect(unknownBlocked.body.code).toBe('OWNER_ACCESS_REQUIRED');
    const phantomUser = await User.findOne({ email: 'notanowner@example.com' });
    expect(phantomUser).toBeNull();

    // Owner blocked from /admin/* routes
    const adminBlocked = await request(app)
      .get('/api/v1/admin/overview')
      .set('Authorization', `Bearer ${pwRes.body.data.accessToken}`);
    expect(adminBlocked.status).toBe(403);
  });

  it('registers an owner without org/brand name, with optional password, normalized phone, and verified mobile OTP', async () => {
    const phoneOtpRes = await request(app).post('/api/v1/auth/otp/request').send({
      identifier: '9876501234',
      channel: 'PHONE',
      purpose: 'VERIFY_PHONE',
    });
    expect(phoneOtpRes.status).toBe(200);
    expect(phoneOtpRes.body.data.phone).toBe('+919876501234');
    expect(phoneOtpRes.body.data.devOtp).toBeUndefined();
    const phoneCode = await setKnownOtp('+919876501234', 'VERIFY_PHONE', '654321');

    const regRes = await request(app).post('/api/v1/auth/owner/register').send({
      fullName: 'Vizag Hostels Owner',
      email: 'vizag.owner.otp@example.com',
      phone: '9876501234',
      city: 'Visakhapatnam',
      otpCode: phoneCode,
    });
    expect(regRes.status).toBe(201);
    expect(regRes.body.data.user.phone).toBe('+919876501234');
    expect(regRes.body.data.user.isPhoneVerified).toBe(true);
    expect(regRes.body.data.memberships.length).toBeGreaterThan(0);

    // Password login gives clear PASSWORD_NOT_SET error for passwordless owner
    const pwAttempt = await request(app).post('/api/v1/auth/login').send({
      identifier: 'vizag.owner.otp@example.com',
      password: 'AnyPassword123',
      portal: 'OWNER',
    });
    expect(pwAttempt.status).toBe(401);
    expect(pwAttempt.body.code).toBe('PASSWORD_NOT_SET');

    // Passwordless owner can sign in with Email OTP
    const loginOtpReq = await request(app).post('/api/v1/auth/otp/request').send({
      identifier: 'vizag.owner.otp@example.com',
      channel: 'EMAIL',
      purpose: 'LOGIN',
    });
    expect(loginOtpReq.status).toBe(200);
    expect(loginOtpReq.body.data.devOtp).toBeUndefined();
    const loginOtpCode = await setKnownOtp('vizag.owner.otp@example.com', 'LOGIN', '654321');
    const loginOtpVerify = await request(app).post('/api/v1/auth/otp/verify').send({
      identifier: 'vizag.owner.otp@example.com',
      purpose: 'LOGIN',
      code: loginOtpCode,
      portal: 'OWNER',
    });
    expect(loginOtpVerify.status).toBe(200);
    expect(loginOtpVerify.body.data.user.email).toBe('vizag.owner.otp@example.com');
  });

  it('supports authenticated phone OTP verification, real session management, and safe account deletion', async () => {
    // New customer via Email OTP
    const emailOtpReq = await request(app).post('/api/v1/auth/otp/request').send({
      identifier: 'stage1.user@example.com',
      channel: 'EMAIL',
      purpose: 'LOGIN',
    });
    expect(emailOtpReq.status).toBe(200);
    expect(emailOtpReq.body.data.devOtp).toBeUndefined();
    const code1 = await setKnownOtp('stage1.user@example.com', 'LOGIN', '654321');
    const login1 = await request(app)
      .post('/api/v1/auth/otp/verify')
      .set('User-Agent', 'Chrome/120 Windows')
      .send({
        identifier: 'stage1.user@example.com',
        purpose: 'LOGIN',
        code: code1,
      });
    expect(login1.status).toBe(200);
    expect(login1.body.data.isNewUser).toBe(true);
    expect(login1.body.data.user.preferredCity).toBe('Visakhapatnam');
    const token1 = login1.body.data.accessToken;
    const cookies1 = login1.headers['set-cookie'];

    // Second login creates second session
    const emailOtpReq2 = await request(app).post('/api/v1/auth/otp/request').send({
      identifier: 'stage1.user@example.com',
      channel: 'EMAIL',
      purpose: 'LOGIN',
    });
    expect(emailOtpReq2.status).toBe(200);
    expect(emailOtpReq2.body.data.devOtp).toBeUndefined();
    const code2 = await setKnownOtp('stage1.user@example.com', 'LOGIN', '654321');
    const login2 = await request(app)
      .post('/api/v1/auth/otp/verify')
      .set('User-Agent', 'Safari/17 iPhone')
      .send({
        identifier: 'stage1.user@example.com',
        purpose: 'LOGIN',
        code: code2,
      });
    expect(login2.status).toBe(200);
    const cookies2 = login2.headers['set-cookie'];

    // Authenticated phone OTP request + verify
    const pReq = await request(app)
      .post('/api/v1/auth/phone/request-otp')
      .set('Authorization', `Bearer ${token1}`)
      .send({ phone: '9123456789' });
    expect(pReq.status).toBe(200);
    expect(pReq.body.data.devOtp).toBeUndefined();
    const pCode = await setKnownOtp('+919123456789', 'VERIFY_PHONE', '654321');

    const pVer = await request(app)
      .post('/api/v1/auth/phone/verify-otp')
      .set('Authorization', `Bearer ${token1}`)
      .send({ phone: '9123456789', code: pCode });
    expect(pVer.status).toBe(200);
    expect(pVer.body.data.user.phone).toBe('+919123456789');
    expect(pVer.body.data.user.isPhoneVerified).toBe(true);

    // List sessions from session 1
    const sessList1 = await request(app)
      .get('/api/v1/auth/sessions')
      .set('Authorization', `Bearer ${token1}`)
      .set('Cookie', cookies1);
    expect(sessList1.status).toBe(200);
    expect(sessList1.body.data.sessions.length).toBe(2);
    expect(sessList1.body.data.sessions.some((s) => s.isCurrent)).toBe(true);

    // Logout other sessions keeps current session alive
    const logoutOthers = await request(app)
      .post('/api/v1/auth/logout-others')
      .set('Authorization', `Bearer ${token1}`)
      .set('Cookie', cookies1);
    expect(logoutOthers.status).toBe(200);
    expect(logoutOthers.body.data.revokedCount).toBe(1);

    const refresh2 = await request(app).post('/api/v1/auth/refresh').set('Cookie', cookies2);
    expect(refresh2.status).toBe(401);

    const refresh1 = await request(app).post('/api/v1/auth/refresh').set('Cookie', cookies1);
    expect(refresh1.status).toBe(200);

    // Delete single remaining session works
    const sessListAfter = await request(app)
      .get('/api/v1/auth/sessions')
      .set('Authorization', `Bearer ${refresh1.body.data.accessToken}`)
      .set('Cookie', refresh1.headers['set-cookie']);
    expect(sessListAfter.body.data.sessions.length).toBe(1);
    const sid = sessListAfter.body.data.sessions[0]._id;
    const revSingle = await request(app)
      .delete(`/api/v1/auth/sessions/${sid}`)
      .set('Authorization', `Bearer ${refresh1.body.data.accessToken}`);
    expect(revSingle.status).toBe(200);

    // Block account deletion when user has an active BookingHold
    const userId = login1.body.data.user._id;
    const sampleProperty = await Property.findOne({}).lean();
    const sampleBed = await Bed.findOne({ property: sampleProperty._id }).lean();
    const hold = await BookingHold.create({
      booking: new mongoose.Types.ObjectId(),
      organization: sampleProperty.organization,
      property: sampleProperty._id,
      bed: sampleBed._id,
      user: userId,
      status: 'ACTIVE',
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    });

    const delBlocked = await request(app)
      .delete('/api/v1/users/me')
      .set('Authorization', `Bearer ${refresh1.body.data.accessToken}`);
    expect(delBlocked.status).toBe(409);
    expect(delBlocked.body.code).toBe('DELETE_ACCOUNT_BLOCKED');

    await BookingHold.deleteOne({ _id: hold._id });

    // Confirm no active Stay, then delete succeeds and anonymizes user
    await Stay.deleteMany({ user: userId });
    const delOk = await request(app)
      .delete('/api/v1/users/me')
      .set('Authorization', `Bearer ${refresh1.body.data.accessToken}`);
    expect(delOk.status).toBe(200);

    const anonymized = await User.findById(userId).lean();
    expect(anonymized.status).toBe('DELETED');
    expect(anonymized.phone).toBeUndefined();
    expect(anonymized.fullName).toBe('Deleted User');
  });

  it('deduplicates properties across home sections', async () => {
    const res = await request(app).get('/api/v1/properties/home?city=Hyderabad');
    expect(res.status).toBe(200);
    const data = res.body.data || {};
    const popularIds = (data.popularProperties || []).map((p) => String(p._id));
    const recIds = (data.recommendedProperties || []).map((p) => String(p._id));
    const budgetIds = (data.budgetProperties || []).map((p) => String(p._id));

    expect(recIds.some((id) => popularIds.includes(id))).toBe(false);
    expect(budgetIds.some((id) => popularIds.includes(id) || recIds.includes(id))).toBe(false);
  });
});
