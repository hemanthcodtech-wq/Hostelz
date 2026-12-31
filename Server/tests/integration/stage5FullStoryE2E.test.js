import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';

vi.hoisted(() => {
  process.env.NODE_ENV = 'test';
  process.env.USE_IN_MEMORY_DB = 'false';
  process.env.OTP_PROVIDER = 'test';
  process.env.RAZORPAY_KEY_ID = '';
  process.env.RAZORPAY_KEY_SECRET = '';
  process.env.RAZORPAY_WEBHOOK_SECRET = 'whsec_test_stage5_secret';
  process.env.JWT_ACCESS_SECRET = 'test_hostelzzz_stage5_access_secret_key_for_vitest_2026';
  process.env.JWT_REFRESH_SECRET = 'test_hostelzzz_stage5_refresh_secret_key_for_vitest_2026';
});

import app from '../../src/app.js';
import { runDevelopmentSeed } from '../../src/seeds/seedData.js';
import SubscriptionPlan from '../../src/models/SubscriptionPlan.js';
import Room from '../../src/models/Room.js';
import Bed from '../../src/models/Bed.js';
import BookingHold from '../../src/models/BookingHold.js';
import InventoryLock from '../../src/models/InventoryLock.js';
import OtpVerification from '../../src/models/OtpVerification.js';
import ConnectProfile from '../../src/models/ConnectProfile.js';
import ConnectMessage from '../../src/models/ConnectMessage.js';
import User from '../../src/models/User.js';
import { hashToken } from '../../src/utils/security.js';
import { releaseExpiredBookingHolds } from '../../src/services/booking.service.js';
import { BED_STATUS, REQUIRED_VERIFICATION_CHECKLIST } from '../../src/constants/index.js';
import {
  decryptDirectMessage,
  encryptDirectMessage,
  generateIdentityKeyPair,
} from '../../../client/src/utils/connectE2ee.js';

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

async function loginWithPassword(identifier, password, portal = 'CUSTOMER') {
  const res = await request(app).post('/api/v1/auth/login').send({ identifier, password, portal });
  if (res.body.data?.mfaRequired) {
    const code = await setKnownOtp(identifier, 'ADMIN_MFA', '654321');
    const res2 = await request(app)
      .post('/api/v1/auth/login')
      .send({ identifier, password, portal, mfaCode: code });
    expect(res2.status).toBe(200);
    return { token: res2.body.data.accessToken, user: res2.body.data.user };
  }
  expect(res.status).toBe(200);
  return { token: res.body.data.accessToken, user: res.body.data.user };
}

async function loginWithEmailOtp(email, fullName, phone) {
  const reqRes = await request(app).post('/api/v1/auth/otp/request').send({
    identifier: email,
    channel: 'EMAIL',
    purpose: 'LOGIN',
  });
  expect(reqRes.status).toBe(200);
  const code = await setKnownOtp(email, 'LOGIN', '654321');
  const verRes = await request(app).post('/api/v1/auth/otp/verify').send({
    identifier: email,
    purpose: 'LOGIN',
    code,
    portal: 'CUSTOMER',
  });
  expect(verRes.status).toBe(200);
  const token = verRes.body.data.accessToken;
  const userId = verRes.body.data.user._id;
  if (fullName || phone) {
    await User.updateOne(
      { _id: userId },
      { $set: { ...(fullName ? { fullName } : {}), ...(phone ? { phone, isPhoneVerified: true } : {}) } }
    );
  }
  const user = await User.findById(userId).lean();
  return { token, user };
}

describe('Stage 5 (Prompt 13): Full 8-Step Story, IDOR Security & Wrong-Input Checks', () => {
  let adminAuth;
  let otherOwnerAuth;
  let ownerAuth;
  let ownerOrgId;
  let propertyId;
  let propertySlug;
  let verificationId;
  let proPlan;
  let elitePlan;
  let cust1Auth;
  let cust2Auth;
  let cust3Auth;
  let cust1HoldId;
  let chosenBedId;
  let connectConvId;
  let connectMsgId;
  let cust1Keys;
  let cust2Keys;

  beforeAll(async () => {
    replSet = await MongoMemoryReplSet.create({
      replSet: { count: 1, name: 'rs0', storageEngine: 'wiredTiger' },
    });
    await mongoose.connect(replSet.getUri('hostelzzz_stage5_e2e'));
    await runDevelopmentSeed({ reset: true });
    await ConnectProfile.syncIndexes();

    proPlan = await SubscriptionPlan.findOne({ code: 'PRO' }).lean();
    elitePlan = await SubscriptionPlan.findOne({ code: 'ELITE' }).lean();
    expect(proPlan).toBeTruthy();
    expect(elitePlan).toBeTruthy();

    adminAuth = await loginWithPassword('superadmin@hostelzzz.in', 'Hostelzzz@Admin2026', 'ADMIN');
    otherOwnerAuth = await loginWithPassword('owner@deccanstays.in', 'Owner@2026', 'OWNER');
    cust3Auth = await loginWithEmailOtp('stage5.outsider@hostelzzz.in', 'Outsider Three', '+919848300303');
  });

  afterAll(async () => {
    await mongoose.disconnect();
    if (replSet) await replSet.stop();
  });

  describe('A. Full 8-Step User Journey', () => {
    it('Story 1: new owner registers, picks Pro, sets up test AutoPay, adds hostel draft and submits for verification', async () => {
      const regRes = await request(app).post('/api/v1/auth/owner/register').send({
        fullName: 'Stage Five Owner',
        email: 'stage5.owner@hostelzzz.in',
        phone: '9848100101',
        organizationName: 'Vizag Harbour Stays',
        city: 'Visakhapatnam',
        state: 'Andhra Pradesh',
      });
      expect(regRes.status).toBe(201);
      ownerAuth = {
        token: regRes.body.data.accessToken,
        user: regRes.body.data.user,
      };
      ownerOrgId = regRes.body.data.memberships[0].organization?._id || regRes.body.data.memberships[0].organization;
      expect(ownerOrgId).toBeTruthy();

      const createRes = await request(app)
        .post('/api/v1/owner/properties')
        .set('Authorization', `Bearer ${ownerAuth.token}`)
        .send({
          name: 'Harbour View Hostel',
          propertyType: 'HOSTEL',
          genderEligibility: 'BOYS',
          city: 'Visakhapatnam',
          locality: 'MVP Colony',
          addressLine: '12 Beach Road, MVP Colony',
          startingRentPaise: 650000,
          totalBedsCount: 0,
          availableBedsCount: 0,
          images: [],
          contactPhone: '9848100101',
          saveAsDraft: true,
        });
      expect(createRes.status).toBe(201);
      propertyId = createRes.body.data.property._id;
      propertySlug = createRes.body.data.property.slug;
      expect(createRes.body.data.property.isPublished).toBe(false);

      const subRes = await request(app)
        .post('/api/v1/subscriptions/change')
        .set('Authorization', `Bearer ${ownerAuth.token}`)
        .send({
          propertyId: String(propertyId),
          planId: String(proPlan._id),
          billingCycle: 'MONTHLY',
        });
      expect(subRes.status).toBe(201);
      expect(subRes.body.data.requiresAutoPay).toBe(true);
      expect(subRes.body.data.subscription.freePeriodMonths).toBe(3);

      const subId = subRes.body.data.subscription._id;
      const verifyPayRes = await request(app)
        .post(`/api/v1/subscriptions/${subId}/verify-autopay`)
        .set('Authorization', `Bearer ${ownerAuth.token}`)
        .send({
          razorpaySubscriptionId: subRes.body.data.subscription.razorpaySubscriptionId,
          razorpayPaymentId: 'pay_test_stage5_pro',
          razorpaySignature: 'sig_test_stage5_pro',
        });
      expect(verifyPayRes.status).toBe(200);
      expect(verifyPayRes.body.data.subscription.autoPayStatus).toBe('ACTIVE');
      expect(verifyPayRes.body.data.subscription.status).toBe('TRIAL');

      const submitRes = await request(app)
        .post(`/api/v1/owner/properties/${propertyId}/verify`)
        .set('Authorization', `Bearer ${ownerAuth.token}`)
        .send({ documents: [], notes: 'Initial submission for Stage 5 test' });
      expect(submitRes.status).toBe(201);
      verificationId = submitRes.body.data._id || submitRes.body.data.verification?._id;
      expect(verificationId).toBeTruthy();
    });

    it('Story 2: admin cannot approve until KYC, 4 photos, mobile OTP, and 10 rooms/beds are complete; then approves', async () => {
      // Blocked initially (missing KYC, photos, mobile OTP, beds)
      const blocked1 = await request(app)
        .post(`/api/v1/admin/verifications/${verificationId}/decide`)
        .set('Authorization', `Bearer ${adminAuth.token}`)
        .send({
          decision: 'APPROVE',
          checklist: [...REQUIRED_VERIFICATION_CHECKLIST],
        });
      expect(blocked1.status).toBe(400);
      expect(blocked1.body.code).toBe('APPROVAL_PREREQUISITES_FAILED');
      expect(blocked1.body.message).toMatch(/KYC/i);
      expect(blocked1.body.message).toMatch(/4 real photos/i);
      expect(blocked1.body.message).toMatch(/mobile OTP/i);
      expect(blocked1.body.message).toMatch(/bed/i);

      // Owner bulk-creates 10 rooms (20 beds)
      const bulkRes = await request(app)
        .post(`/api/v1/rooms/${propertyId}/bulk`)
        .set('Authorization', `Bearer ${ownerAuth.token}`)
        .send({
          buildingName: 'Main Block',
          buildingCode: 'MB',
          floorNumber: 1,
          floorLabel: '1st Floor',
          startNumber: 101,
          endNumber: 110,
          sharingType: 'DOUBLE',
          capacity: 2,
          baseRentPaise: 650000,
        });
      expect(bulkRes.status).toBe(201);
      expect(await Room.countDocuments({ property: propertyId })).toBe(10);
      expect(await Bed.countDocuments({ property: propertyId })).toBe(20);

      // Still blocked because KYC, photos, and mobile OTP are incomplete
      const blocked2 = await request(app)
        .post(`/api/v1/admin/verifications/${verificationId}/decide`)
        .set('Authorization', `Bearer ${adminAuth.token}`)
        .send({
          decision: 'APPROVE',
          checklist: [...REQUIRED_VERIFICATION_CHECKLIST],
        });
      expect(blocked2.status).toBe(400);
      expect(blocked2.body.code).toBe('APPROVAL_PREREQUISITES_FAILED');

      // Complete mobile OTP
      const otpReq = await request(app)
        .post(`/api/v1/owner/properties/${propertyId}/verify-mobile/request`)
        .set('Authorization', `Bearer ${ownerAuth.token}`)
        .send({ phone: '9848100101' });
      expect(otpReq.status).toBe(200);
      expect(otpReq.body.data.devOtp).toMatch(/^\d{6}$/);

      const otpConfirm = await request(app)
        .post(`/api/v1/owner/properties/${propertyId}/verify-mobile/confirm`)
        .set('Authorization', `Bearer ${ownerAuth.token}`)
        .send({ phone: '9848100101', code: otpReq.body.data.devOtp });
      expect(otpConfirm.status).toBe(200);
      expect(otpConfirm.body.data.property.mobileVerified).toBe(true);

      // Add 4 real non-stock photos
      const patchPhotos = await request(app)
        .patch(`/api/v1/owner/properties/${propertyId}`)
        .set('Authorization', `Bearer ${ownerAuth.token}`)
        .send({
          images: [
            { url: 'https://hostelzzz-media-prod-unique.s3.ap-south-1.amazonaws.com/properties/harbour-1.jpg', caption: 'Front view', isCover: true },
            { url: 'https://hostelzzz-media-prod-unique.s3.ap-south-1.amazonaws.com/properties/harbour-2.jpg', caption: 'Room 101' },
            { url: 'https://hostelzzz-media-prod-unique.s3.ap-south-1.amazonaws.com/properties/harbour-3.jpg', caption: 'Dining hall' },
            { url: 'https://hostelzzz-media-prod-unique.s3.ap-south-1.amazonaws.com/properties/harbour-4.jpg', caption: 'Common area' },
          ],
        });
      expect(patchPhotos.status).toBe(200);

      // Still blocked because Owner KYC is NOT yet verified
      const blocked3 = await request(app)
        .post(`/api/v1/admin/verifications/${verificationId}/decide`)
        .set('Authorization', `Bearer ${adminAuth.token}`)
        .send({
          decision: 'APPROVE',
          checklist: [...REQUIRED_VERIFICATION_CHECKLIST],
        });
      expect(blocked3.status).toBe(400);
      expect(blocked3.body.code).toBe('APPROVAL_PREREQUISITES_FAILED');
      expect(blocked3.body.message).toMatch(/KYC/i);

      // Verify Owner KYC, then Admin approves & publishes
      const kycRes = await request(app)
        .patch(`/api/v1/admin/organizations/${ownerOrgId}`)
        .set('Authorization', `Bearer ${adminAuth.token}`)
        .send({ verificationStatus: 'VERIFIED' });
      expect(kycRes.status).toBe(200);

      const approveRes = await request(app)
        .post(`/api/v1/admin/verifications/${verificationId}/decide`)
        .set('Authorization', `Bearer ${adminAuth.token}`)
        .send({
          decision: 'APPROVE',
          checklist: [...REQUIRED_VERIFICATION_CHECKLIST],
          visitInspectorName: 'Inspector Prasad',
          visitDate: '2026-12-30',
        });
      expect(approveRes.status).toBe(200);
      expect(approveRes.body.data.property.isVerified).toBe(true);
      expect(approveRes.body.data.property.isPublished).toBe(true);
    });

    it('Story 3: guest sees masked contact, Call requires login, after login owner gets lead & alert', async () => {
      const guestView = await request(app).get(`/api/v1/properties/${propertySlug}`);
      expect(guestView.status).toBe(200);
      expect(guestView.body.data.property.contactGated).toBe(true);
      expect(guestView.body.data.property.contactPhoneMasked).toBe('');
      expect(guestView.body.data.property.addressLine).toBe('');
      expect(guestView.body.data.property.location).toBeNull();
      expect(guestView.body.data.property.planCapabilities.holdEnabled).toBe(true);

      const unauthCall = await request(app)
        .post(`/api/v1/properties/${propertyId}/contact-reveal`)
        .send({ action: 'CALL' });
      expect(unauthCall.status).toBe(401);

      cust1Auth = await loginWithEmailOtp('stage5.cust1@hostelzzz.in', 'Story Customer One', '+919848200201');

      const revealRes = await request(app)
        .post(`/api/v1/properties/${propertyId}/contact-reveal`)
        .set('Authorization', `Bearer ${cust1Auth.token}`)
        .send({ action: 'CALL' });
      expect(revealRes.status).toBe(200);
      const revealedText = JSON.stringify(revealRes.body.data);
      expect(revealedText).toContain('9848100101');

      const leadsRes = await request(app)
        .get(`/api/v1/owner/leads?propertyId=${propertyId}`)
        .set('Authorization', `Bearer ${ownerAuth.token}`);
      expect(leadsRes.status).toBe(200);
      expect(
        leadsRes.body.data.leads.some((l) => String(l.customer?._id || l.customer) === String(cust1Auth.user._id))
      ).toBe(true);

      const notifsRes = await request(app)
        .get('/api/v1/owner/notifications')
        .set('Authorization', `Bearer ${ownerAuth.token}`);
      expect(notifsRes.status).toBe(200);
      expect(notifsRes.body.data.notifications.some((n) => n.type === 'LEAD')).toBe(true);
    });

    it('Story 4: customer holds a bed and all three portals show "On hold" (onHold === 1)', async () => {
      const firstBed = await Bed.findOne({ property: propertyId, status: BED_STATUS.AVAILABLE }).lean();
      expect(firstBed).toBeTruthy();
      chosenBedId = firstBed._id;

      const holdRes = await request(app)
        .post('/api/v1/holds')
        .set('Authorization', `Bearer ${cust1Auth.token}`)
        .send({ propertyId: String(propertyId), bedId: String(chosenBedId) });
      expect(holdRes.status).toBe(201);
      expect(holdRes.body.data.hold.status).toBe('ACTIVE');
      cust1HoldId = holdRes.body.data.hold._id;

      const [pubRes, ownerDashRes, ownerHoldsRes, adminInvRes] = await Promise.all([
        request(app).get(`/api/v1/properties/${propertySlug}`),
        request(app)
          .get(`/api/v1/owner/dashboard?propertyId=${propertyId}`)
          .set('Authorization', `Bearer ${ownerAuth.token}`),
        request(app)
          .get(`/api/v1/owner/holds?propertyId=${propertyId}`)
          .set('Authorization', `Bearer ${ownerAuth.token}`),
        request(app)
          .get(`/api/v1/admin/inventory?propertyId=${propertyId}`)
          .set('Authorization', `Bearer ${adminAuth.token}`),
      ]);

      expect(pubRes.body.data.property.bedCounts.onHold).toBe(1);
      expect(pubRes.body.data.property.bedCounts.vacant).toBe(19);
      expect(pubRes.body.data.property.bedCounts.total).toBe(20);

      expect(ownerDashRes.body.data.summary.bedCounts.onHold).toBe(1);
      expect(ownerDashRes.body.data.summary.bedCounts.vacant).toBe(19);
      expect(ownerHoldsRes.body.data.counts.ACTIVE).toBe(1);

      const adminProp = adminInvRes.body.data.properties.find(
        (p) => String(p._id) === String(propertyId)
      );
      expect(adminProp.bedCounts.onHold).toBe(1);
      expect(adminProp.bedCounts.vacant).toBe(19);
    });

    it('Story 5: owner extends the hold, then customer cancels; bed is vacant on all three portals', async () => {
      const beforeHold = await BookingHold.findById(cust1HoldId).lean();
      const origExpiry = new Date(beforeHold.expiresAt).getTime();

      const extRes = await request(app)
        .post(`/api/v1/owner/holds/${cust1HoldId}/extend`)
        .set('Authorization', `Bearer ${ownerAuth.token}`)
        .send({ extendHours: 2 });
      expect(extRes.status).toBe(200);
      expect(new Date(extRes.body.data.hold.expiresAt).getTime()).toBeGreaterThan(origExpiry);
      expect(extRes.body.data.hold.extensionCount).toBe(1);

      const cancelRes = await request(app)
        .post(`/api/v1/holds/${cust1HoldId}/cancel`)
        .set('Authorization', `Bearer ${cust1Auth.token}`)
        .send({ reason: 'Found closer location' });
      expect(cancelRes.status).toBe(200);
      expect(cancelRes.body.data.hold.status).toBe('CANCELLED');

      const bedAfter = await Bed.findById(chosenBedId).lean();
      expect(bedAfter.status).toBe(BED_STATUS.AVAILABLE);

      const [pubRes, ownerDashRes, adminInvRes] = await Promise.all([
        request(app).get(`/api/v1/properties/${propertySlug}`),
        request(app)
          .get(`/api/v1/owner/dashboard?propertyId=${propertyId}`)
          .set('Authorization', `Bearer ${ownerAuth.token}`),
        request(app)
          .get(`/api/v1/admin/inventory?propertyId=${propertyId}`)
          .set('Authorization', `Bearer ${adminAuth.token}`),
      ]);
      expect(pubRes.body.data.property.bedCounts.onHold).toBe(0);
      expect(pubRes.body.data.property.bedCounts.vacant).toBe(20);
      expect(ownerDashRes.body.data.summary.bedCounts.onHold).toBe(0);
      expect(ownerDashRes.body.data.summary.bedCounts.vacant).toBe(20);
      const adminProp = adminInvRes.body.data.properties.find(
        (p) => String(p._id) === String(propertyId)
      );
      expect(adminProp.bedCounts.onHold).toBe(0);
      expect(adminProp.bedCounts.vacant).toBe(20);
    });

    it('Story 6: a second hold expires by itself and frees the bed everywhere', async () => {
      cust2Auth = await loginWithEmailOtp('stage5.cust2@hostelzzz.in', 'Story Customer Two', '+919848200202');

      const hold2Res = await request(app)
        .post('/api/v1/holds')
        .set('Authorization', `Bearer ${cust2Auth.token}`)
        .send({ propertyId: String(propertyId), bedId: String(chosenBedId) });
      expect(hold2Res.status).toBe(201);
      const hold2Id = hold2Res.body.data.hold._id;

      const past = new Date(Date.now() - 60_000);
      await Promise.all([
        BookingHold.updateOne({ _id: hold2Id }, { $set: { expiresAt: past } }),
        Bed.updateOne({ _id: chosenBedId }, { $set: { holdExpiresAt: past } }),
        InventoryLock.updateMany({ bed: chosenBedId, active: true }, { $set: { expiresAt: past } }),
      ]);

      const jobRes = await releaseExpiredBookingHolds();
      expect(jobRes.releasedCount).toBeGreaterThanOrEqual(1);

      const dbHold2 = await BookingHold.findById(hold2Id).lean();
      const dbBed = await Bed.findById(chosenBedId).lean();
      expect(dbHold2.status).toBe('EXPIRED');
      expect(dbBed.status).toBe(BED_STATUS.AVAILABLE);

      const [pubRes, ownerDashRes, adminInvRes] = await Promise.all([
        request(app).get(`/api/v1/properties/${propertySlug}`),
        request(app)
          .get(`/api/v1/owner/dashboard?propertyId=${propertyId}`)
          .set('Authorization', `Bearer ${ownerAuth.token}`),
        request(app)
          .get(`/api/v1/admin/inventory?propertyId=${propertyId}`)
          .set('Authorization', `Bearer ${adminAuth.token}`),
      ]);
      expect(pubRes.body.data.property.bedCounts.onHold).toBe(0);
      expect(pubRes.body.data.property.bedCounts.vacant).toBe(20);
      expect(ownerDashRes.body.data.summary.bedCounts.onHold).toBe(0);
      const adminProp = adminInvRes.body.data.properties.find(
        (p) => String(p._id) === String(propertyId)
      );
      expect(adminProp.bedCounts.onHold).toBe(0);
      expect(adminProp.bedCounts.vacant).toBe(20);
    });

    it('Story 7: owner upgrades to Elite, checks in resident, and My Stay + Food + Channel open', async () => {
      const upgRes = await request(app)
        .post('/api/v1/subscriptions/change')
        .set('Authorization', `Bearer ${ownerAuth.token}`)
        .send({
          propertyId: String(propertyId),
          planId: String(elitePlan._id),
          billingCycle: 'MONTHLY',
        });
      expect(upgRes.status).toBe(201);
      const eliteSubId = upgRes.body.data.subscription._id;

      const verElite = await request(app)
        .post(`/api/v1/subscriptions/${eliteSubId}/verify-autopay`)
        .set('Authorization', `Bearer ${ownerAuth.token}`)
        .send({
          razorpaySubscriptionId: upgRes.body.data.subscription.razorpaySubscriptionId,
          razorpayPaymentId: 'pay_test_stage5_elite',
          razorpaySignature: 'sig_test_stage5_elite',
        });
      expect(verElite.status).toBe(200);

      const walkInRes = await request(app)
        .post('/api/v1/residents/walk-in')
        .set('Authorization', `Bearer ${ownerAuth.token}`)
        .send({
          propertyId: String(propertyId),
          bedId: String(chosenBedId),
          fullName: 'Story Customer One',
          email: 'stage5.cust1@hostelzzz.in',
          phone: '+919848200201',
          monthlyRentPaise: 650000,
          securityDepositPaise: 650000,
          checkInDate: new Date().toISOString(),
        });
      expect(walkInRes.status).toBe(201);
      expect(walkInRes.body.data.stay.status).toBe('ACTIVE');
      expect((await Bed.findById(chosenBedId).lean()).status).toBe(BED_STATUS.OCCUPIED);

      const myStayRes = await request(app)
        .get('/api/v1/stays/my-stay')
        .set('Authorization', `Bearer ${cust1Auth.token}`);
      expect(myStayRes.status).toBe(200);
      expect(myStayRes.body.data.activeStayDetails?.eliteEnabled).toBe(true);

      const foodRes = await request(app)
        .get('/api/v1/food/menu')
        .set('Authorization', `Bearer ${cust1Auth.token}`);
      expect(foodRes.status).toBe(200);

      const channelRes = await request(app)
        .get('/api/v1/stays/channel')
        .set('Authorization', `Bearer ${cust1Auth.token}`);
      expect(channelRes.status).toBe(200);
    });

    it('Story 8: two customers connect, exchange E2EE chat, report to admin moderation, and block', async () => {
      cust1Keys = await generateIdentityKeyPair();
      cust2Keys = await generateIdentityKeyPair();

      for (const { token, keys } of [
        { token: cust1Auth.token, keys: cust1Keys },
        { token: cust2Auth.token, keys: cust2Keys },
      ]) {
        await request(app).post('/api/v1/connect/confirm-age').set('Authorization', `Bearer ${token}`).expect(200);
        await request(app)
          .patch('/api/v1/connect/profile')
          .set('Authorization', `Bearer ${token}`)
          .send({ discoveryEnabled: true })
          .expect(200);
        await request(app)
          .put('/api/v1/connect/location')
          .set('Authorization', `Bearer ${token}`)
          .send({ lat: 17.7386, lng: 83.3013, areaLabel: 'MVP Colony, Visakhapatnam' })
          .expect(200);
        await request(app)
          .put('/api/v1/connect/keys')
          .set('Authorization', `Bearer ${token}`)
          .send({ publicKey: keys.publicKeyJwk })
          .expect(200);
      }

      const nearbyRes = await request(app)
        .get('/api/v1/connect/nearby')
        .set('Authorization', `Bearer ${cust1Auth.token}`);
      expect(nearbyRes.status).toBe(200);
      const foundCust2 = nearbyRes.body.data.people.find(
        (p) => String(p.userId) === String(cust2Auth.user._id)
      );
      expect(foundCust2).toBeTruthy();
      expect(foundCust2.distanceLabel).toMatch(/within 1 km/i);
      expect(foundCust2.phone).toBeUndefined();
      expect(foundCust2.email).toBeUndefined();
      expect(foundCust2.roughLocation).toBeUndefined();

      const reqRes = await request(app)
        .post('/api/v1/connect/requests')
        .set('Authorization', `Bearer ${cust1Auth.token}`)
        .send({ toUserId: String(cust2Auth.user._id), note: 'Hello neighbor!' });
      expect(reqRes.status).toBe(201);

      const accRes = await request(app)
        .post(`/api/v1/connect/requests/${reqRes.body.data.request._id}/accept`)
        .set('Authorization', `Bearer ${cust2Auth.token}`);
      expect(accRes.status).toBe(200);
      connectConvId = accRes.body.data.conversation._id;

      const secret = 'Hello from Visakhapatnam!';
      const envPayload = await encryptDirectMessage(
        secret,
        cust1Keys.privateKeyJwk,
        cust1Keys.publicKeyJwk,
        cust2Keys.publicKeyJwk,
        connectConvId
      );
      const sendRes = await request(app)
        .post(`/api/v1/connect/chats/${connectConvId}/messages`)
        .set('Authorization', `Bearer ${cust1Auth.token}`)
        .send(envPayload);
      expect(sendRes.status).toBe(201);
      connectMsgId = sendRes.body.data.message._id;

      const dbMsg = await ConnectMessage.findById(connectMsgId).lean();
      expect(dbMsg.ciphertext).not.toContain('Visakhapatnam');

      const fetchRes = await request(app)
        .get(`/api/v1/connect/chats/${connectConvId}/messages`)
        .set('Authorization', `Bearer ${cust2Auth.token}`);
      expect(fetchRes.status).toBe(200);
      const decrypted = await decryptDirectMessage(
        fetchRes.body.data.messages[0],
        String(cust2Auth.user._id),
        cust2Keys.privateKeyJwk,
        connectConvId
      );
      expect(decrypted).toEqual({ ok: true, text: secret });

      // Report appears in Super Admin moderation
      const repRes = await request(app)
        .post('/api/v1/connect/reports')
        .set('Authorization', `Bearer ${cust1Auth.token}`)
        .send({
          targetType: 'MESSAGE',
          reportedUserId: String(cust2Auth.user._id),
          conversationId: String(connectConvId),
          messageId: String(connectMsgId),
          reason: 'Harassment check',
          reportedExcerpt: secret,
        });
      expect(repRes.status).toBe(201);
      const modRes = await request(app)
        .get('/api/v1/admin/community-moderation')
        .set('Authorization', `Bearer ${adminAuth.token}`);
      expect(modRes.status).toBe(200);
      expect(
        modRes.body.data.reports.some((r) => String(r._id) === String(repRes.body.data.report._id))
      ).toBe(true);

      // Block hides user mutually and stops chat
      await request(app)
        .post('/api/v1/connect/blocks')
        .set('Authorization', `Bearer ${cust1Auth.token}`)
        .send({ targetUserId: String(cust2Auth.user._id), reason: 'Block check' })
        .expect(200);

      const nearAfterBlock = await request(app)
        .get('/api/v1/connect/nearby')
        .set('Authorization', `Bearer ${cust1Auth.token}`);
      expect(
        nearAfterBlock.body.data.people.some((p) => String(p.userId) === String(cust2Auth.user._id))
      ).toBe(false);

      const msgAfterBlock = await request(app)
        .post(`/api/v1/connect/chats/${connectConvId}/messages`)
        .set('Authorization', `Bearer ${cust2Auth.token}`)
        .send(envPayload);
      expect(msgAfterBlock.status).toBe(403);
      expect(msgAfterBlock.body.code).toBe('USER_BLOCKED');
    });
  });

  describe('B. Cross-User & Cross-Tenant IDOR Isolation', () => {
    it('prevents Customer 2 from reading or cancelling Customer 1 hold', async () => {
      const readRes = await request(app)
        .get(`/api/v1/holds/${cust1HoldId}`)
        .set('Authorization', `Bearer ${cust2Auth.token}`);
      expect(readRes.status).toBe(404);

      const cancelRes = await request(app)
        .post(`/api/v1/holds/${cust1HoldId}/cancel`)
        .set('Authorization', `Bearer ${cust2Auth.token}`)
        .send({ reason: 'IDOR attempt' });
      expect(cancelRes.status).toBe(404);
    });

    it('prevents non-resident Customer 2 from accessing Customer 1 hostel channel', async () => {
      const res = await request(app)
        .get(`/api/v1/stays/channel?propertyId=${propertyId}`)
        .set('Authorization', `Bearer ${cust2Auth.token}`);
      expect([403, 404]).toContain(res.status);
    });

    it('prevents outsider Customer 3 from reading or posting to Connect E2EE conversation', async () => {
      const readRes = await request(app)
        .get(`/api/v1/connect/chats/${connectConvId}/messages`)
        .set('Authorization', `Bearer ${cust3Auth.token}`);
      expect([403, 404]).toContain(readRes.status);

      const postRes = await request(app)
        .post(`/api/v1/connect/chats/${connectConvId}/messages`)
        .set('Authorization', `Bearer ${cust3Auth.token}`)
        .send({ ciphertext: 'ZmFrZQ==', iv: 'ZmFrZQ==', senderPublicKey: cust1Keys.publicKeyJwk });
      expect([403, 404]).toContain(postRes.status);
    });

    it('prevents Owner 2 from viewing, modifying, or deleting Owner 1 property or holds', async () => {
      const invRes = await request(app)
        .get(`/api/v1/owner/properties/${propertyId}/inventory`)
        .set('Authorization', `Bearer ${otherOwnerAuth.token}`);
      expect([403, 404]).toContain(invRes.status);

      const patchRes = await request(app)
        .patch(`/api/v1/owner/properties/${propertyId}`)
        .set('Authorization', `Bearer ${otherOwnerAuth.token}`)
        .send({ name: 'Hijacked Hostel' });
      expect([403, 404]).toContain(patchRes.status);

      const delRes = await request(app)
        .delete(`/api/v1/owner/properties/${propertyId}`)
        .set('Authorization', `Bearer ${otherOwnerAuth.token}`);
      expect([403, 404]).toContain(delRes.status);

      const holdsRes = await request(app)
        .get(`/api/v1/owner/holds?propertyId=${propertyId}`)
        .set('Authorization', `Bearer ${otherOwnerAuth.token}`);
      if (holdsRes.status === 200) {
        const leaked = (holdsRes.body.data?.holds || []).some(
          (h) => String(h.property?._id || h.property) === String(propertyId)
        );
        expect(leaked).toBe(false);
      } else {
        expect([403, 404]).toContain(holdsRes.status);
      }
    });

    it('prevents Customer and Owner from accessing Admin or Owner-only routes', async () => {
      for (const tok of [cust1Auth.token, ownerAuth.token]) {
        expect(
          (await request(app).get('/api/v1/admin/overview').set('Authorization', `Bearer ${tok}`)).status
        ).toBe(403);
        expect(
          (await request(app).get('/api/v1/admin/finance').set('Authorization', `Bearer ${tok}`)).status
        ).toBe(403);
        expect(
          (
            await request(app)
              .get(`/api/v1/admin/customers/${cust2Auth.user._id}/details`)
              .set('Authorization', `Bearer ${tok}`)
          ).status
        ).toBe(403);
      }

      expect(
        (await request(app).get('/api/v1/owner/dashboard').set('Authorization', `Bearer ${cust1Auth.token}`)).status
      ).toBe(403);
    });
  });

  describe('C. Wrong Input & Malformed Request Handling (must return 4xx, never 500)', () => {
    it('GET /api/v1/holds/not-an-objectid returns 4xx', async () => {
      const res = await request(app)
        .get('/api/v1/holds/not-an-objectid')
        .set('Authorization', `Bearer ${cust1Auth.token}`);
      expect(res.status).toBeGreaterThanOrEqual(400);
      expect(res.status).toBeLessThan(500);
    });

    it('POST /api/v1/properties/not-an-objectid/contact-reveal returns 4xx', async () => {
      const res = await request(app)
        .post('/api/v1/properties/not-an-objectid/contact-reveal')
        .set('Authorization', `Bearer ${cust1Auth.token}`)
        .send({ action: 'CALL' });
      expect(res.status).toBeGreaterThanOrEqual(400);
      expect(res.status).toBeLessThan(500);
    });

    it('GET /api/v1/connect/chats/not-an-objectid/messages returns 4xx', async () => {
      const res = await request(app)
        .get('/api/v1/connect/chats/not-an-objectid/messages')
        .set('Authorization', `Bearer ${cust1Auth.token}`);
      expect(res.status).toBeGreaterThanOrEqual(400);
      expect(res.status).toBeLessThan(500);
    });

    it('PATCH /api/v1/owner/properties/not-an-objectid returns 4xx', async () => {
      const res = await request(app)
        .patch('/api/v1/owner/properties/not-an-objectid')
        .set('Authorization', `Bearer ${ownerAuth.token}`)
        .send({ name: 'Bad ID' });
      expect(res.status).toBeGreaterThanOrEqual(400);
      expect(res.status).toBeLessThan(500);
    });

    it('GET /api/v1/properties/non-existent-hostel-slug-9999 returns 404', async () => {
      const res = await request(app).get('/api/v1/properties/non-existent-hostel-slug-9999');
      expect(res.status).toBe(404);
    });

    it('rejects malformed email on OTP request with 4xx', async () => {
      const res = await request(app).post('/api/v1/auth/otp/request').send({
        identifier: 'not-an-email',
        channel: 'EMAIL',
        purpose: 'LOGIN',
      });
      expect(res.status).toBeGreaterThanOrEqual(400);
      expect(res.status).toBeLessThan(500);
    });

    it('rejects invalid phone on property mobile OTP request with 4xx', async () => {
      const res = await request(app)
        .post(`/api/v1/owner/properties/${propertyId}/verify-mobile/request`)
        .set('Authorization', `Bearer ${ownerAuth.token}`)
        .send({ phone: '123' });
      expect(res.status).toBeGreaterThanOrEqual(400);
      expect(res.status).toBeLessThan(500);
    });

    it('rejects out-of-range GPS coordinates on Connect location with 4xx', async () => {
      const res = await request(app)
        .put('/api/v1/connect/location')
        .set('Authorization', `Bearer ${cust1Auth.token}`)
        .send({ lat: 999, lng: 999 });
      expect(res.status).toBeGreaterThanOrEqual(400);
      expect(res.status).toBeLessThan(500);
    });

    it('rejects negative rent on property creation with 4xx', async () => {
      const res = await request(app)
        .post('/api/v1/owner/properties')
        .set('Authorization', `Bearer ${ownerAuth.token}`)
        .send({
          name: 'Negative Rent Test',
          propertyType: 'HOSTEL',
          city: 'Visakhapatnam',
          locality: 'MVP Colony',
          addressLine: '1 Road',
          startingRentPaise: -50000,
        });
      expect(res.status).toBeGreaterThanOrEqual(400);
      expect(res.status).toBeLessThan(500);
    });

    it('rejects private key `d`, plaintext DM, and QUARTERLY cycle with 4xx', async () => {
      const keyRes = await request(app)
        .put('/api/v1/connect/keys')
        .set('Authorization', `Bearer ${cust1Auth.token}`)
        .send({ publicKey: cust1Keys.privateKeyJwk });
      expect(keyRes.status).toBeGreaterThanOrEqual(400);
      expect(keyRes.status).toBeLessThan(500);

      const plainRes = await request(app)
        .post(`/api/v1/connect/chats/${connectConvId}/messages`)
        .set('Authorization', `Bearer ${cust1Auth.token}`)
        .send({ text: 'plaintext leak test' });
      expect(plainRes.status).toBeGreaterThanOrEqual(400);
      expect(plainRes.status).toBeLessThan(500);

      const cycleRes = await request(app)
        .post('/api/v1/subscriptions/change')
        .set('Authorization', `Bearer ${ownerAuth.token}`)
        .send({
          propertyId: String(propertyId),
          planId: String(proPlan._id),
          billingCycle: 'QUARTERLY',
        });
      expect(cycleRes.status).toBeGreaterThanOrEqual(400);
      expect(cycleRes.status).toBeLessThan(500);
    });
  });
});
