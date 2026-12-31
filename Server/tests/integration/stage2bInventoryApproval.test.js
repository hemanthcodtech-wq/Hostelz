import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';

vi.hoisted(() => {
  process.env.NODE_ENV = 'test';
  process.env.USE_IN_MEMORY_DB = 'false';
  process.env.OTP_PROVIDER = 'test';
  process.env.JWT_ACCESS_SECRET = 'test_hostelzzz_stage2b_access_secret_key_for_vitest_2026';
  process.env.JWT_REFRESH_SECRET = 'test_hostelzzz_stage2b_refresh_secret_key_for_vitest_2026';
});

import app from '../../src/app.js';
import { runDevelopmentSeed } from '../../src/seeds/seedData.js';
import Property from '../../src/models/Property.js';
import PropertyVerification from '../../src/models/PropertyVerification.js';
import Organization from '../../src/models/Organization.js';
import Payment from '../../src/models/Payment.js';
import Booking from '../../src/models/Booking.js';
import Stay from '../../src/models/Stay.js';
import SubscriptionPlan from '../../src/models/SubscriptionPlan.js';
import Subscription from '../../src/models/Subscription.js';
import OtpVerification from '../../src/models/OtpVerification.js';
import Bed from '../../src/models/Bed.js';
import { hashToken } from '../../src/utils/security.js';
import { REQUIRED_VERIFICATION_CHECKLIST } from '../../src/constants/index.js';

let replSet;

async function login(identifier, password, portal = 'CUSTOMER') {
  const res = await request(app).post('/api/v1/auth/login').send({ identifier, password, portal });
  if (res.body.data?.mfaRequired) {
    const otpDoc = await OtpVerification.findOne({
      identifier,
      purpose: 'ADMIN_MFA',
      verifiedAt: null,
    }).sort({ createdAt: -1 });
    otpDoc.otpHash = hashToken(`${identifier}:654321`);
    await otpDoc.save();
    const res2 = await request(app)
      .post('/api/v1/auth/login')
      .send({ identifier, password, portal, mfaCode: '654321' });
    return { token: res2.body.data.accessToken, user: res2.body.data.user };
  }
  return { token: res.body.data.accessToken, user: res.body.data.user };
}

describe('Stage 2B: Unified Counts, Money Separation, Wizard, Bulk Rooms, Private Docs & Strict Approval Lock', () => {
  let ownerAuth;
  let adminAuth;
  let custAuth;
  let lakeview;
  let pendingProp;

  beforeAll(async () => {
    replSet = await MongoMemoryReplSet.create({
      replSet: { count: 1, name: 'rs0', storageEngine: 'wiredTiger' },
    });
    await mongoose.connect(replSet.getUri('hostelzzz_stage2b_test'));
    await runDevelopmentSeed({ reset: true });

    ownerAuth = await login('owner@deccanstays.in', 'Owner@2026', 'OWNER');
    adminAuth = await login('superadmin@hostelzzz.in', 'Hostelzzz@Admin2026', 'ADMIN');
    custAuth = await login('customer@hostelzzz.in', 'Customer@2026', 'CUSTOMER');

    lakeview = await Property.findOne({ slug: 'lakeview-hostel-kondapur' });
    pendingProp = await Property.findOne({ slug: 'banjara-executive-colive' });
  });

  afterAll(async () => {
    await mongoose.disconnect();
    if (replSet) await replSet.stop();
  });

  it('returns identical unified 5-status bed counts summing to total across public, owner, and admin APIs', async () => {
    const [pubRes, ownerPropsRes, ownerDashRes, adminInvRes] = await Promise.all([
      request(app).get(`/api/v1/properties/${lakeview.slug}`),
      request(app).get('/api/v1/owner/properties').set('Authorization', `Bearer ${ownerAuth.token}`),
      request(app)
        .get(`/api/v1/owner/dashboard?propertyId=${lakeview._id}`)
        .set('Authorization', `Bearer ${ownerAuth.token}`),
      request(app)
        .get(`/api/v1/admin/inventory?propertyId=${lakeview._id}`)
        .set('Authorization', `Bearer ${adminAuth.token}`),
    ]);

    expect(pubRes.status).toBe(200);
    expect(ownerPropsRes.status).toBe(200);
    expect(ownerDashRes.status).toBe(200);
    expect(adminInvRes.status).toBe(200);

    const pubBC = pubRes.body.data.property.bedCounts;
    const ownerProp = ownerPropsRes.body.data.properties.find(
      (p) => String(p._id) === String(lakeview._id)
    );
    const ownerBC = ownerProp.bedCounts;
    const dashBC = ownerDashRes.body.data.summary.bedCounts;
    const adminProp = adminInvRes.body.data.properties.find(
      (p) => String(p._id) === String(lakeview._id)
    );
    const adminBC = adminProp.bedCounts;

    for (const bc of [pubBC, ownerBC, dashBC, adminBC]) {
      expect(bc.occupied + bc.booked + bc.onHold + bc.vacant + bc.blocked).toBe(bc.total);
    }
    expect(ownerBC).toEqual(pubBC);
    expect(dashBC).toEqual(pubBC);
    expect(adminBC).toEqual(pubBC);

    const csvRes = await request(app)
      .get('/api/v1/reports/owner/occupancy?format=csv')
      .set('Authorization', `Bearer ${ownerAuth.token}`);
    expect(csvRes.status).toBe(200);
    expect(csvRes.text).toContain('UnifiedStatus');
  });

  it('keeps Booking Advance separate from Rent Collected and shows check-in deposit breakdown', async () => {
    const dashBefore = await request(app)
      .get('/api/v1/owner/dashboard')
      .set('Authorization', `Bearer ${ownerAuth.token}`);
    const rentBefore = dashBefore.body.data.summary.rentCollectedPaise;
    const advBefore = dashBefore.body.data.summary.advanceCollectedPaise;

    const advPayment = await Payment.create({
      paymentReference: `PAY-ADV-2B-${Date.now()}`,
      organization: lakeview.organization,
      property: lakeview._id,
      user: custAuth.user._id,
      purpose: 'BOOKING_ADVANCE',
      channel: 'OFFLINE',
      amountPaise: 250000,
      currency: 'INR',
      method: 'UPI',
      status: 'PAID',
      paidAt: new Date(),
    });

    const dashAfter = await request(app)
      .get('/api/v1/owner/dashboard')
      .set('Authorization', `Bearer ${ownerAuth.token}`);
    expect(dashAfter.body.data.summary.rentCollectedPaise).toBe(rentBefore);
    expect(dashAfter.body.data.summary.advanceCollectedPaise).toBe(advBefore + 250000);
    expect(dashAfter.body.data.summary.moneyBreakdown.ownerRecordedOnly).toBe(true);

    const bookingsRes = await request(app)
      .get('/api/v1/owner/bookings')
      .set('Authorization', `Bearer ${ownerAuth.token}`);
    expect(bookingsRes.status).toBe(200);
    const sample = bookingsRes.body.data.bookings[0];
    if (sample) {
      expect(sample.paymentBreakdown).toBeTruthy();
      expect(sample.paymentBreakdown.ownerRecordedOnly).toBe(true);
      expect(typeof sample.myStayEligible).toBe('boolean');
    }

    await Payment.deleteOne({ _id: advPayment._id });
  });

  it('rejects LONG_STAY, supports property mobile OTP, bulk room creation, and delete protection', async () => {
    const amenitiesRes = await request(app).get('/api/v1/amenities');
    expect(amenitiesRes.status).toBe(200);
    expect(Array.isArray(amenitiesRes.body.data.amenities)).toBe(true);

    const longStayRes = await request(app)
      .post('/api/v1/owner/properties')
      .set('Authorization', `Bearer ${ownerAuth.token}`)
      .send({
        name: 'Bad Long Stay',
        propertyType: 'LONG_STAY',
        city: 'Visakhapatnam',
        locality: 'Rushikonda',
        addressLine: '12 Beach Road',
        startingRentPaise: 650000,
      });
    expect(longStayRes.status).toBe(422);

    const createRes = await request(app)
      .post('/api/v1/owner/properties')
      .set('Authorization', `Bearer ${ownerAuth.token}`)
      .send({
        name: 'Vizag Breeze Residency',
        propertyType: 'HOSTEL',
        genderEligibility: 'BOYS',
        city: 'Visakhapatnam',
        locality: 'Rushikonda',
        addressLine: '44 Hill View Road, Rushikonda',
        totalBedsCount: 20,
        availableBedsCount: 20,
        startingRentPaise: 600000,
        sharingPricing: [
          { sharingType: 'DOUBLE', monthlyRentPaise: 600000, totalBeds: 20, vacantBeds: 20 },
          { sharingType: 'FIVE', monthlyRentPaise: 450000, totalBeds: 0, vacantBeds: 0 },
        ],
        contactPhone: '9876501234',
        saveAsDraft: true,
      });
    expect(createRes.status).toBe(201);
    const createdProp = createRes.body.data.property;
    expect(createdProp.mobileVerified).toBe(false);

    // Property mobile OTP request + confirm
    const otpReq = await request(app)
      .post(`/api/v1/owner/properties/${createdProp._id}/verify-mobile/request`)
      .set('Authorization', `Bearer ${ownerAuth.token}`)
      .send({ phone: '9876501234' });
    expect(otpReq.status).toBe(200);
    expect(otpReq.body.data.devOtp).toMatch(/^\d{6}$/);

    const otpConfirm = await request(app)
      .post(`/api/v1/owner/properties/${createdProp._id}/verify-mobile/confirm`)
      .set('Authorization', `Bearer ${ownerAuth.token}`)
      .send({ phone: '9876501234', code: otpReq.body.data.devOtp });
    expect(otpConfirm.status).toBe(200);
    expect(otpConfirm.body.data.property.mobileVerified).toBe(true);

    // Ensure PLUS+ entitlement for bulk room creation on new property
    const plusPlan = await SubscriptionPlan.findOne({ code: 'PLUS' });
    await Subscription.create({
      organization: createdProp.organization,
      property: createdProp._id,
      plan: plusPlan._id,
      billingCycle: 'MONTHLY',
      pricePaise: plusPlan.billingCycles?.monthlyPaise ?? 9900,
      status: 'ACTIVE',
      currentPeriodStart: new Date(),
      currentPeriodEnd: new Date(Date.now() + 30 * 86400000),
    });

    const bulkRes = await request(app)
      .post(`/api/v1/rooms/${createdProp._id}/bulk`)
      .set('Authorization', `Bearer ${ownerAuth.token}`)
      .send({
        buildingName: 'Block A',
        buildingCode: 'BLKA',
        floorNumber: 1,
        floorLabel: '1st Floor',
        startNumber: 101,
        endNumber: 110,
        sharingType: 'DOUBLE',
        capacity: 2,
        baseRentPaise: 600000,
      });
    expect(bulkRes.status).toBe(201);
    const createdBedsCount = await Bed.countDocuments({ property: createdProp._id });
    expect(createdBedsCount).toBe(20);

    // Block deletion when an active Stay exists
    const activeStay = await Stay.findOne({ property: lakeview._id, status: 'ACTIVE' });
    if (activeStay) {
      const blockedDel = await request(app)
        .delete(`/api/v1/owner/properties/${lakeview._id}`)
        .set('Authorization', `Bearer ${ownerAuth.token}`);
      expect(blockedDel.status).toBe(409);
    }

    // Soft-delete clean draft property
    const delRes = await request(app)
      .delete(`/api/v1/owner/properties/${createdProp._id}`)
      .set('Authorization', `Bearer ${ownerAuth.token}`);
    expect(delRes.status).toBe(200);
    const reloaded = await Property.findById(createdProp._id).lean();
    expect(reloaded.status).toBe('DELETED');
    expect(reloaded.isPublished).toBe(false);
  });

  it('protects private verification uploads with expiring HMAC-signed URLs', async () => {
    const uploadRes = await request(app)
      .post('/api/v1/uploads/file')
      .set('Authorization', `Bearer ${ownerAuth.token}`)
      .field('folder', 'verification')
      .attach('file', Buffer.from('%PDF-1.4\n%test'), {
        filename: 'owner-id.pdf',
        contentType: 'application/pdf',
      });
    expect(uploadRes.status).toBe(201);
    const asset = uploadRes.body.data.asset;
    expect(asset.isPublic).toBe(false);
    expect(asset.publicUrl || '').toBe('');

    const urlRes = await request(app)
      .get(`/api/v1/uploads/${asset._id}/url`)
      .set('Authorization', `Bearer ${adminAuth.token}`);
    expect(urlRes.status).toBe(200);
    const signedUrl = urlRes.body.data.url;
    expect(signedUrl).toContain('/uploads/private/');

    const okDownload = await request(app).get(signedUrl);
    expect(okDownload.status).toBe(200);

    const badSig = await request(app).get(`${signedUrl}tampered`);
    expect(badSig.status).toBe(403);
  });

  it('enforces strict Super Admin approval lock, required reason, already-live 409, and read-only audit', async () => {
    const verif = await PropertyVerification.findOne({ property: pendingProp._id });
    expect(verif).toBeTruthy();

    // Missing checklist -> 400 APPROVAL_PREREQUISITES_FAILED
    const failVerif = await request(app)
      .post(`/api/v1/admin/verifications/${verif._id}/decide`)
      .set('Authorization', `Bearer ${adminAuth.token}`)
      .send({ decision: 'APPROVE', checklist: ['Property photos match listing'] });
    expect(failVerif.status).toBe(400);
    expect(failVerif.body.code).toBe('APPROVAL_PREREQUISITES_FAILED');

    // Direct PATCH /admin/properties/:id bypass attempt -> 400 APPROVAL_PREREQUISITES_FAILED
    const bypassRes = await request(app)
      .patch(`/api/v1/admin/properties/${pendingProp._id}`)
      .set('Authorization', `Bearer ${adminAuth.token}`)
      .send({ isVerified: true, isPublished: true });
    expect(bypassRes.status).toBe(400);
    expect(bypassRes.body.code).toBe('APPROVAL_PREREQUISITES_FAILED');

    // Reject without reason -> 400 REASON_REQUIRED
    const noReasonRes = await request(app)
      .post(`/api/v1/admin/verifications/${verif._id}/decide`)
      .set('Authorization', `Bearer ${adminAuth.token}`)
      .send({ decision: 'REJECT', rejectionReason: '   ' });
    expect(noReasonRes.status).toBe(400);
    expect(noReasonRes.body.code).toBe('REASON_REQUIRED');

    // Ensure Owner KYC verified + approve with full checklist & site visit metadata
    await Organization.updateOne(
      { _id: pendingProp.organization },
      { $set: { verificationStatus: 'VERIFIED' } }
    );
    const passRes = await request(app)
      .post(`/api/v1/admin/verifications/${verif._id}/decide`)
      .set('Authorization', `Bearer ${adminAuth.token}`)
      .send({
        decision: 'APPROVE',
        checklist: [...REQUIRED_VERIFICATION_CHECKLIST],
        visitInspectorName: 'Inspector Rao',
        visitDate: '2026-12-30',
      });
    expect(passRes.status).toBe(200);
    expect(passRes.body.data.property.isVerified).toBe(true);
    expect(passRes.body.data.property.isPublished).toBe(true);
    expect(passRes.body.data.verification.visitInspectorName).toBe('Inspector Rao');

    // Re-approving an already-live hostel -> 409 ALREADY_LIVE
    const doubleRes = await request(app)
      .post(`/api/v1/admin/verifications/${verif._id}/decide`)
      .set('Authorization', `Bearer ${adminAuth.token}`)
      .send({
        decision: 'APPROVE',
        checklist: [...REQUIRED_VERIFICATION_CHECKLIST],
      });
    expect(doubleRes.status).toBe(409);
    expect(doubleRes.body.code).toBe('ALREADY_LIVE');

    // Read-only compliance audit does NOT unpublish live hostels
    const liveBefore = await Property.countDocuments({ isPublished: true, status: 'ACTIVE' });
    const auditRes = await request(app)
      .get('/api/v1/admin/properties/compliance-audit')
      .set('Authorization', `Bearer ${adminAuth.token}`);
    expect(auditRes.status).toBe(200);
    expect(auditRes.body.data.totalLive).toBe(liveBefore);
    const liveAfter = await Property.countDocuments({ isPublished: true, status: 'ACTIVE' });
    expect(liveAfter).toBe(liveBefore);
  });
});
