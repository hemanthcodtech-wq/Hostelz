import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';

process.env.NODE_ENV = 'test';
process.env.USE_IN_MEMORY_DB = 'false';
process.env.OTP_PROVIDER = 'console';
process.env.JWT_ACCESS_SECRET = 'test_hostelzzz_access_secret_key_for_vitest_suite_2026';
process.env.JWT_REFRESH_SECRET = 'test_hostelzzz_refresh_secret_key_for_vitest_suite_2026';

import app from '../../src/app.js';
import { runDevelopmentSeed } from '../../src/seeds/seedData.js';
import { bootstrapProductionData } from '../../src/seeds/bootstrapProduction.js';
import Property from '../../src/models/Property.js';
import User from '../../src/models/User.js';
import Bed from '../../src/models/Bed.js';
import BookingHold from '../../src/models/BookingHold.js';
import FoodMenu from '../../src/models/FoodMenu.js';
import SubscriptionPlan from '../../src/models/SubscriptionPlan.js';
import Subscription from '../../src/models/Subscription.js';
import Organization from '../../src/models/Organization.js';
import OtpVerification from '../../src/models/OtpVerification.js';
import Payment from '../../src/models/Payment.js';
import Commission from '../../src/models/Commission.js';
import { finalizeCapturedPayment } from '../../src/services/payment.service.js';
import { releaseExpiredBookingHolds } from '../../src/services/booking.service.js';
import { hashToken } from '../../src/utils/security.js';
import { REQUIRED_VERIFICATION_CHECKLIST } from '../../src/constants/index.js';

let replSet;

async function loginAs(identifier, password, portal) {
  let res = await request(app)
    .post('/api/v1/auth/login')
    .send({ identifier, password, portal });
  expect(res.status).toBe(200);
  if (res.body.data?.mfaRequired) {
    const cleanId = identifier.toLowerCase();
    const otpDoc = await OtpVerification.findOne({
      identifier: cleanId,
      purpose: 'ADMIN_MFA',
      verifiedAt: null,
    }).sort({ createdAt: -1 });
    expect(otpDoc).toBeTruthy();
    otpDoc.otpHash = hashToken(`${cleanId}:654321`);
    await otpDoc.save();

    res = await request(app)
      .post('/api/v1/auth/login')
      .send({ identifier, password, portal, mfaCode: '654321' });
    expect(res.status).toBe(200);
  }
  return {
    token: res.body.data.accessToken,
    user: res.body.data.user,
    memberships: res.body.data.memberships,
    cookies: res.headers['set-cookie'],
  };
}

describe('Hostelzzz End-to-End API & Concurrency Integration Tests', () => {
  beforeAll(async () => {
    replSet = await MongoMemoryReplSet.create({
      replSet: { count: 1, name: 'rs0', storageEngine: 'wiredTiger' },
    });
    const uri = replSet.getUri('hostelzzz_test');
    await mongoose.connect(uri);
    await runDevelopmentSeed({ reset: true });
  });

  afterAll(async () => {
    await mongoose.disconnect();
    if (replSet) await replSet.stop();
  });

  it('handles unauthenticated session check gracefully without 401 and restores valid sessions', async () => {
    const anonRes = await request(app).get('/api/v1/auth/session');
    expect(anonRes.status).toBe(200);
    expect(anonRes.body.data.authenticated).toBe(false);

    const cust = await loginAs('customer@hostelzzz.in', 'Customer@2026');
    const authRes = await request(app).get('/api/v1/auth/session').set('Cookie', cust.cookies);
    expect(authRes.status).toBe(200);
    expect(authRes.body.data.authenticated).toBe(true);
    expect(authRes.body.data.user.email).toBe('customer@hostelzzz.in');

    const allowedCors = await request(app)
      .get('/api/v1/auth/capabilities')
      .set('Origin', 'http://localhost:5173');
    expect(allowedCors.status).toBe(200);
    expect(allowedCors.headers['access-control-allow-origin']).toBe('http://localhost:5173');

    const blockedCors = await request(app)
      .get('/api/v1/auth/capabilities')
      .set('Origin', 'https://untrusted.example.com');
    expect(blockedCors.status).toBe(200);
    expect(blockedCors.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('handles registration, login, refresh token rotation, and reuse revocation', async () => {
    const regRes = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Kiran Rao',
      email: 'kiran.rao@example.com',
      phone: '+91 98111 22334',
      password: 'Password@123',
    });
    expect(regRes.status).toBe(201);
    expect(regRes.body.data.accessToken).toBeTruthy();
    const cookies = regRes.headers['set-cookie'];
    expect(cookies).toBeTruthy();

    const refreshRes = await request(app).post('/api/v1/auth/refresh').set('Cookie', cookies);
    expect(refreshRes.status).toBe(200);
    expect(refreshRes.body.data.accessToken).toBeTruthy();

    // Reusing old cookie triggers refresh family revocation
    const replayRes = await request(app).post('/api/v1/auth/refresh').set('Cookie', cookies);
    expect(replayRes.status).toBe(401);
  });

  it('enforces OTP expiration and verification checks', async () => {
    await OtpVerification.create({
      identifier: 'otp.test@example.com',
      channel: 'EMAIL',
      purpose: 'VERIFY_EMAIL',
      otpHash: hashToken('otp.test@example.com:123456'),
      expiresAt: new Date(Date.now() - 60000),
    });

    const expiredRes = await request(app).post('/api/v1/auth/otp/verify').send({
      identifier: 'otp.test@example.com',
      purpose: 'VERIFY_EMAIL',
      code: '123456',
    });
    expect(expiredRes.status).toBe(400);
    expect(expiredRes.body.code).toBe('OTP_EXPIRED');
  });

  it('supports email OTP signup, profile completion, and existing-user login', async () => {
    const invalidEmailRes = await request(app).post('/api/v1/auth/otp/request').send({
      identifier: 'not-an-email',
      channel: 'EMAIL',
      purpose: 'LOGIN',
    });
    expect(invalidEmailRes.status).toBe(422);

    const newEmail = 'new.email.otp@example.com';
    const reqOtpRes = await request(app).post('/api/v1/auth/otp/request').send({
      identifier: newEmail,
      channel: 'EMAIL',
      purpose: 'LOGIN',
    });
    expect(reqOtpRes.status).toBe(200);
    expect(reqOtpRes.body.data.sent).toBe(true);
    expect(reqOtpRes.body.data.channel).toBe('EMAIL');
    expect(reqOtpRes.body.data.devOtp).toBeUndefined();

    const otpDoc = await OtpVerification.findOne({
      identifier: newEmail,
      purpose: 'LOGIN',
      verifiedAt: null,
    }).sort({ createdAt: -1 });
    expect(otpDoc).toBeTruthy();

    // Set a known OTP hash to test verification end-to-end without SMTP in test env
    otpDoc.otpHash = hashToken(`${newEmail}:654321`);
    await otpDoc.save();

    const verifyNewRes = await request(app).post('/api/v1/auth/otp/verify').send({
      identifier: newEmail,
      purpose: 'LOGIN',
      code: '654321',
      preferredLanguage: 'te',
    });
    expect(verifyNewRes.status).toBe(200);
    expect(verifyNewRes.body.data.verified).toBe(true);
    expect(verifyNewRes.body.data.isNewUser).toBe(true);
    expect(verifyNewRes.body.data.user.email).toBe(newEmail);
    expect(verifyNewRes.body.data.user.isEmailVerified).toBe(true);
    expect(verifyNewRes.body.data.user.preferredLanguage).toBe('te');
    expect(verifyNewRes.body.data.accessToken).toBeTruthy();
    const cookies = verifyNewRes.headers['set-cookie'] || [];
    expect(cookies.some((c) => c.startsWith('hz_refresh_token='))).toBe(true);

    const newToken = verifyNewRes.body.data.accessToken;
    const profileRes = await request(app)
      .patch('/api/v1/users/profile')
      .set('Authorization', `Bearer ${newToken}`)
      .send({
        fullName: 'Ananya Reddy',
        phone: '+919876501234',
        occupation: 'Student',
        preferredCity: 'Visakhapatnam',
      });
    expect(profileRes.status).toBe(200);
    expect(profileRes.body.data.user.fullName).toBe('Ananya Reddy');
    expect(profileRes.body.data.user.phone).toBe('+919876501234');
    expect(profileRes.body.data.user.occupation).toBe('Student');
    expect(profileRes.body.data.user.preferredCity).toBe('Visakhapatnam');

    const meRes = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${newToken}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.user.fullName).toBe('Ananya Reddy');
    expect(meRes.body.data.user.phone).toBe('+919876501234');

    // Existing customer login via email OTP should return isNewUser: false
    const existingEmail = 'customer@hostelzzz.in';
    await OtpVerification.create({
      identifier: existingEmail,
      channel: 'EMAIL',
      purpose: 'LOGIN',
      otpHash: hashToken(`${existingEmail}:112233`),
      expiresAt: new Date(Date.now() + 5 * 60 * 1000),
    });

    const verifyExistingRes = await request(app).post('/api/v1/auth/otp/verify').send({
      identifier: existingEmail,
      purpose: 'LOGIN',
      code: '112233',
    });
    expect(verifyExistingRes.status).toBe(200);
    expect(verifyExistingRes.body.data.isNewUser).toBe(false);
    expect(verifyExistingRes.body.data.user.email).toBe(existingEmail);
    expect(verifyExistingRes.body.data.accessToken).toBeTruthy();
  });

  it('enforces role permissions and multi-tenant isolation across organizations', async () => {
    const secondOwnerReg = await request(app).post('/api/v1/auth/owner/register').send({
      fullName: 'Second Owner',
      email: 'owner2@example.com',
      phone: '+91 98222 33445',
      password: 'Owner2@Password',
      organizationName: 'Second Hospitality',
      city: 'Hyderabad',
    });
    expect(secondOwnerReg.status).toBe(201);
    const secondOwnerToken = secondOwnerReg.body.data.accessToken;

    const firstOrg = await Organization.findOne({ slug: 'deccan-hospitality-group' });
    // Second owner tries to read First Org dashboard using X-Organization-Id header -> must be 403!
    const crossTenantRes = await request(app)
      .get('/api/v1/owner/dashboard')
      .set('Authorization', `Bearer ${secondOwnerToken}`)
      .set('X-Organization-Id', firstOrg._id.toString());

    expect(crossTenantRes.status).toBe(403);
    expect(crossTenantRes.body.code).toBe('TENANT_ACCESS_DENIED');

    // Customer trying to access Super Admin overview -> must be 403!
    const cust = await loginAs('ravi.kumar@gmail.com', 'Resident@2026');
    const adminAttempt = await request(app)
      .get('/api/v1/admin/overview')
      .set('Authorization', `Bearer ${cust.token}`);
    expect(adminAttempt.status).toBe(403);
  });

  it('prevents double booking under concurrent requests and handles hold expiration', async () => {
    const cust1 = await loginAs('ravi.kumar@gmail.com', 'Resident@2026');
    const cust2 = await loginAs('priya.sharma@gmail.com', 'Resident@2026');
    const lakeview = await Property.findOne({ slug: 'lakeview-hostel-kondapur' });
    const availableBed = await Bed.findOne({ property: lakeview._id, status: 'AVAILABLE' });
    expect(availableBed).toBeTruthy();

    const makeBody = (name, phone, idem) => ({
      propertyId: lakeview._id.toString(),
      bedId: availableBed._id.toString(),
      moveInDate: new Date(Date.now() + 7 * 86400000).toISOString(),
      intendedStayMonths: 2,
      termsAccepted: true,
      idempotencyKey: idem,
      residentDetails: { fullName: name, phone },
    });

    // Fire two concurrent booking requests for the EXACT same bed
    const [res1, res2] = await Promise.all([
      request(app)
        .post('/api/v1/bookings')
        .set('Authorization', `Bearer ${cust1.token}`)
        .send(makeBody('Ravi Kumar', '+91 98765 43210', 'CONCURRENT-1')),
      request(app)
        .post('/api/v1/bookings')
        .set('Authorization', `Bearer ${cust2.token}`)
        .send(makeBody('Priya Sharma', '+91 98765 98765', 'CONCURRENT-2')),
    ]);

    const statuses = [res1.status, res2.status].sort();
    expect(statuses).toEqual([201, 409]);

    const winningBookingId = res1.status === 201 ? res1.body.data.booking._id : res2.body.data.booking._id;

    // Test hold expiration release
    await BookingHold.updateOne({ booking: winningBookingId }, { $set: { expiresAt: new Date(Date.now() - 5000) } });
    const releaseResult = await releaseExpiredBookingHolds();
    expect(releaseResult.releasedCount).toBeGreaterThanOrEqual(1);

    const bedAfterExpiry = await Bed.findById(availableBed._id);
    expect(bedAfterExpiry.status).toBe('AVAILABLE');
  });

  it('completes booking -> owner approval -> idempotent payment -> check-in -> commission -> checkout release', async () => {
    const cust = await loginAs('ravi.kumar@gmail.com', 'Resident@2026');
    const owner = await loginAs('owner@deccanstays.in', 'Owner@2026');
    const stayBuddy = await Property.findOne({ slug: 'staybuddy-pg-hitech-city' });
    const availableBed = await Bed.findOne({ property: stayBuddy._id, status: 'AVAILABLE' });
    expect(availableBed).toBeTruthy();

    // 1. Customer books bed
    const bookRes = await request(app)
      .post('/api/v1/bookings')
      .set('Authorization', `Bearer ${cust.token}`)
      .send({
        propertyId: stayBuddy._id.toString(),
        bedId: availableBed._id.toString(),
        moveInDate: new Date(Date.now() + 3 * 86400000).toISOString(),
        intendedStayMonths: 2,
        termsAccepted: true,
        idempotencyKey: 'FLOW-TEST-001',
        residentDetails: { fullName: 'Ravi Kumar', phone: '+91 98765 43210' },
      });
    expect(bookRes.status).toBe(201);
    const bookingId = bookRes.body.data.booking._id;

    // 2. Owner approves booking
    const approveRes = await request(app)
      .post(`/api/v1/owner/bookings/${bookingId}/decide`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ decision: 'ACCEPT' });
    expect(approveRes.status).toBe(200);
    expect(approveRes.body.data.booking.status).toBe('APPROVED');

    // 3. Simulate online order + duplicate callback idempotency
    const pendingPayment = await Payment.create({
      paymentReference: 'PAY-SIM-101',
      organization: stayBuddy.organization,
      property: stayBuddy._id,
      user: cust.user._id,
      booking: bookingId,
      purpose: 'BOOKING_ADVANCE',
      channel: 'ONLINE',
      method: 'RAZORPAY',
      amountPaise: approveRes.body.data.booking.pricing.payableNowPaise,
      status: 'PENDING',
      razorpayOrderId: 'order_sim_101',
    });

    const cap1 = await finalizeCapturedPayment({
      razorpayOrderId: pendingPayment.razorpayOrderId,
      razorpayPaymentId: 'pay_sim_101',
    });
    const cap2 = await finalizeCapturedPayment({
      razorpayOrderId: pendingPayment.razorpayOrderId,
      razorpayPaymentId: 'pay_sim_101',
    });
    expect(cap1.payment.status).toBe('PAID');
    expect(cap2.payment._id.toString()).toBe(cap1.payment._id.toString());

    // 4. Owner checks in resident -> creates Stay + first-month marketplace commission
    const checkInRes = await request(app)
      .post(`/api/v1/owner/bookings/${bookingId}/check-in`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({});
    expect(checkInRes.status).toBe(201);
    const stayId = checkInRes.body.data.stay._id;

    const commission = await Commission.findOne({ booking: bookingId });
    expect(commission).toBeTruthy();
    expect(commission.isRecurringRentExempt).toBe(true);
    expect(commission.baseAmountPaise).toBe(availableBed.monthlyRentPaise);

    // 5. Resident submits checkout notice & owner settles/releases bed
    const noticeRes = await request(app)
      .post('/api/v1/stays/checkout-notice')
      .set('Authorization', `Bearer ${cust.token}`)
      .send({
        stayId,
        requestedCheckoutDate: new Date(Date.now() + 35 * 86400000).toISOString(),
        reason: 'Relocating to Bengaluru office',
      });
    expect(noticeRes.status).toBe(201);
    const noticeId = noticeRes.body.data.notice._id;

    const completeRes = await request(app)
      .post(`/api/v1/residents/checkouts/${noticeId}/complete`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ deductionsPaise: 50000, deductionNotes: 'Room deep clean' });
    expect(completeRes.status).toBe(200);
    expect(completeRes.body.data.notice.status).toBe('COMPLETED');

    const releasedBed = await Bed.findById(availableBed._id);
    expect(releasedBed.status).toBe('AVAILABLE');
  });

  it('enforces meal RSVP cutoff, complaint lifecycle, rent generation & subscription entitlements', async () => {
    const cust = await loginAs('ravi.kumar@gmail.com', 'Resident@2026');
    const owner = await loginAs('owner@deccanstays.in', 'Owner@2026');

    // Meal RSVP cutoff enforcement
    const lakeview = await Property.findOne({ slug: 'lakeview-hostel-kondapur' });
    const pastMenu = await FoodMenu.create({
      organization: lakeview.organization,
      property: lakeview._id,
      date: '2026-12-01',
      mealType: 'DINNER',
      items: ['Roti', 'Paneer'],
      rsvpCutoffAt: new Date(Date.now() - 3600000),
      createdBy: owner.user._id,
    });
    const lateRsvpRes = await request(app)
      .post('/api/v1/meal-rsvp')
      .set('Authorization', `Bearer ${cust.token}`)
      .send({ foodMenuId: pastMenu._id.toString(), response: 'NO' });
    expect(lateRsvpRes.status).toBe(400);
    expect(lateRsvpRes.body.code).toBe('RSVP_CUTOFF_PASSED');

    // Complaint lifecycle
    const cmpRes = await request(app)
      .post('/api/v1/complaints')
      .set('Authorization', `Bearer ${cust.token}`)
      .send({
        category: 'Plumbing',
        priority: 'HIGH',
        title: 'Shower mixer leaking',
        description: 'Constant drip in attached bathroom of R-102.',
      });
    expect(cmpRes.status).toBe(201);
    const cmpId = cmpRes.body.data.complaint._id;

    const resolveRes = await request(app)
      .patch(`/api/v1/owner/complaints/${cmpId}`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ status: 'RESOLVED', resolutionNotes: 'Replaced washer cartridge' });
    expect(resolveRes.status).toBe(200);
    expect(resolveRes.body.data.complaint.status).toBe('RESOLVED');

    // Rent generation & offline collection
    const genRentRes = await request(app)
      .post('/api/v1/owner/rent/generate')
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ billingMonth: '2027-01' });
    expect(genRentRes.status).toBe(201);
    expect(genRentRes.body.data.createdCount).toBeGreaterThanOrEqual(1);

    // Subscription entitlement enforcement: Start plan blocks Leads while hostel offers stay allowed
    const startPlan = await SubscriptionPlan.findOne({ code: 'START' });
    const org = await Organization.findOne({ slug: 'deccan-hospitality-group' });
    await Subscription.updateMany({ organization: org._id }, { $set: { plan: startPlan._id } });

    const blockedLeadsRes = await request(app)
      .get('/api/v1/owner/leads')
      .set('Authorization', `Bearer ${owner.token}`);
    expect(blockedLeadsRes.status).toBe(403);
    expect(blockedLeadsRes.body.code).toBe('SUBSCRIPTION_ENTITLEMENT_REQUIRED');

    const allowedOfferRes = await request(app)
      .post('/api/v1/owner/offers')
      .set('Authorization', `Bearer ${owner.token}`)
      .send({
        title: 'Festive Promo',
        discountType: 'FLAT_PAISE',
        discountValue: 50000,
        validFrom: new Date().toISOString(),
        validUntil: new Date(Date.now() + 86400000).toISOString(),
      });
    expect(allowedOfferRes.status).toBe(201);
  });

  it('supports Super Admin property verification approval and platform overview', async () => {
    const admin = await loginAs('superadmin@hostelzzz.in', 'Hostelzzz@Admin2026', 'ADMIN');
    const overviewRes = await request(app)
      .get('/api/v1/admin/overview')
      .set('Authorization', `Bearer ${admin.token}`);
    expect(overviewRes.status).toBe(200);
    expect(overviewRes.body.data.metrics.verifiedProperties).toBeGreaterThanOrEqual(4);

    const verifsRes = await request(app)
      .get('/api/v1/admin/resources/verifications')
      .set('Authorization', `Bearer ${admin.token}`);
    const pending = verifsRes.body.data.items.find((v) => v.status === 'PENDING');
    expect(pending).toBeTruthy();

    const approveVerif = await request(app)
      .post(`/api/v1/admin/verifications/${pending._id}/decide`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ decision: 'APPROVE', checklist: [...REQUIRED_VERIFICATION_CHECKLIST] });
    expect(approveVerif.status).toBe(200);
    expect(approveVerif.body.data.property.isVerified).toBe(true);
    expect(approveVerif.body.data.property.isPublished).toBe(true);
  });

  it('bootstraps production baseline data and initial Super Admin idempotently without demo listings', async () => {
    const demoCountBefore = await Property.countDocuments({ isDemoListing: true });

    // Existing Super Admin is preserved when already present
    const skipResult = await bootstrapProductionData({
      superAdminEmail: 'prod.skip@example.com',
      superAdminPassword: 'StrongProdPassword@2026',
    });
    expect(skipResult.createdAdmin).toBe(false);
    expect(await Property.countDocuments({ isDemoListing: true })).toBe(demoCountBefore);

    // Temporarily remove SUPER_ADMIN role from existing admin to verify initial creation path
    const existingAdmin = await User.findOne({ email: 'superadmin@hostelzzz.in' });
    const originalRoles = [...existingAdmin.roles];
    const prodEmail = 'prod.admin@example.com';

    try {
      existingAdmin.roles = ['CUSTOMER'];
      await existingAdmin.save();

      const createResult = await bootstrapProductionData({
        superAdminEmail: prodEmail,
        superAdminPassword: 'StrongProdPassword@2026',
      });
      expect(createResult.createdAdmin).toBe(true);
      expect(createResult.adminEmail).toBe(prodEmail);

      const createdAdmin = await User.findOne({ email: prodEmail }).lean();
      expect(createdAdmin).toBeTruthy();
      expect(createdAdmin.roles).toEqual(['SUPER_ADMIN']);
      expect(createdAdmin.isEmailVerified).toBe(true);
      expect(await Property.countDocuments({ isDemoListing: true })).toBe(demoCountBefore);

      // Re-running is strictly idempotent
      const secondRun = await bootstrapProductionData({
        superAdminEmail: prodEmail,
        superAdminPassword: 'StrongProdPassword@2026',
      });
      expect(secondRun.createdAdmin).toBe(false);
      expect(secondRun.adminEmail).toBe(prodEmail);
    } finally {
      await User.deleteOne({ email: prodEmail });
      existingAdmin.roles = originalRoles;
      await existingAdmin.save();
    }
  });

  it('serves Mapbox config safely and supports bounding-box & radius property searches', async () => {
    const cfgRes = await request(app).get('/api/v1/maps/config');
    expect(cfgRes.status).toBe(200);
    expect(cfgRes.body.data.provider).toBe('mapbox');
    expect(Array.isArray(cfgRes.body.data.defaultCenter)).toBe(true);
    expect(cfgRes.body.data.publicToken.startsWith('sk.')).toBe(false);

    const badSearchRes = await request(app).get('/api/v1/maps/search?q=a');
    expect(badSearchRes.status).toBe(400);
    expect(badSearchRes.body.code).toBe('INVALID_MAP_QUERY');

    const boxRes = await request(app).get(
      '/api/v1/properties?swLng=78.30&swLat=17.40&neLng=78.45&neLat=17.50'
    );
    expect(boxRes.status).toBe(200);
    expect(boxRes.body.data.properties.length).toBeGreaterThan(0);
    expect(typeof boxRes.body.meta.total).toBe('number');

    const radiusRes = await request(app).get(
      '/api/v1/properties?lat=17.4486&lng=78.3827&maxDistanceKm=10'
    );
    expect(radiusRes.status).toBe(200);
    expect(radiusRes.body.data.properties.length).toBeGreaterThan(0);
    expect(typeof radiusRes.body.meta.total).toBe('number');
  });
});
