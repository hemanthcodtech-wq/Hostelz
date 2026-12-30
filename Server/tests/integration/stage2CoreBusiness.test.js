import crypto from 'crypto';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';

vi.hoisted(() => {
  process.env.NODE_ENV = 'test';
  process.env.USE_IN_MEMORY_DB = 'false';
  process.env.OTP_PROVIDER = 'console';
  process.env.JWT_ACCESS_SECRET = 'test_hostelzzz_stage2a_access_secret_key_for_vitest_2026';
  process.env.JWT_REFRESH_SECRET = 'test_hostelzzz_stage2a_refresh_secret_key_for_vitest_2026';
  process.env.RAZORPAY_WEBHOOK_SECRET = 'whsec_test_stage2a_secret';
});

import app from '../../src/app.js';
import { runDevelopmentSeed } from '../../src/seeds/seedData.js';
import SubscriptionPlan from '../../src/models/SubscriptionPlan.js';
import Subscription from '../../src/models/Subscription.js';
import Property from '../../src/models/Property.js';
import Bed from '../../src/models/Bed.js';
import BookingHold from '../../src/models/BookingHold.js';
import PropertyLead from '../../src/models/PropertyLead.js';
import Notification from '../../src/models/Notification.js';
import Stay from '../../src/models/Stay.js';
import User from '../../src/models/User.js';
import OtpVerification from '../../src/models/OtpVerification.js';
import { hashToken } from '../../src/utils/security.js';
import { releaseExpiredBookingHolds } from '../../src/services/booking.service.js';
import { BED_STATUS } from '../../src/constants/index.js';

let replSet;

async function login(identifier, password, portal = 'CUSTOMER') {
  const res = await request(app).post('/api/v1/auth/login').send({ identifier, password, portal });
  if (res.body.data?.mfaRequired) {
    const otpDoc = await OtpVerification.findOne({ identifier, purpose: 'ADMIN_MFA', verifiedAt: null }).sort({ createdAt: -1 });
    otpDoc.otpHash = hashToken(`${identifier}:654321`);
    await otpDoc.save();
    const res2 = await request(app).post('/api/v1/auth/login').send({ identifier, password, portal, mfaCode: '654321' });
    return { token: res2.body.data.accessToken, user: res2.body.data.user };
  }
  return { token: res.body.data.accessToken, user: res.body.data.user };
}

describe('Stage 2A: Plans, AutoPay, Lead Gating & Instant 3-hr Holds', () => {
  let ownerAuth;
  let custAuth;
  let cust2Auth;
  let adminAuth;
  let lakeview;
  let secondProp;

  beforeAll(async () => {
    replSet = await MongoMemoryReplSet.create({
      replSet: { count: 1, name: 'rs0', storageEngine: 'wiredTiger' },
    });
    await mongoose.connect(replSet.getUri('hostelzzz_stage2a_test'));
    await runDevelopmentSeed({ reset: true });

    ownerAuth = await login('owner@deccanstays.in', 'Owner@2026', 'OWNER');
    custAuth = await login('customer@hostelzzz.in', 'Customer@2026', 'CUSTOMER');
    adminAuth = await login('superadmin@hostelzzz.in', 'Hostelzzz@Admin2026', 'ADMIN');

    // Create a second customer for concurrency & cooldown tests
    await request(app).post('/api/v1/auth/register').send({
      fullName: 'Second Customer',
      email: 'customer2@hostelzzz.in',
      phone: '+919900112233',
      password: 'Customer@2026',
    });
    await User.updateOne({ email: 'customer2@hostelzzz.in' }, { $set: { emailVerified: true, status: 'ACTIVE' } });
    cust2Auth = await login('customer2@hostelzzz.in', 'Customer@2026', 'CUSTOMER');

    lakeview = await Property.findOne({ slug: 'lakeview-hostel-kondapur' });
    secondProp = await Property.findOne({ organization: lakeview.organization, _id: { $ne: lakeview._id } });
  });

  afterAll(async () => {
    await mongoose.disconnect();
    if (replSet) await replSet.stop();
  });

  it('seeds exactly 4 plans with exact pricing, list prices, and extra-bed rates', async () => {
    const res = await request(app).get('/api/v1/plans');
    expect(res.status).toBe(200);
    const byCode = Object.fromEntries(res.body.data.plans.map((p) => [p.code, p]));
    expect(Object.keys(byCode).sort()).toEqual(['ELITE', 'PLUS', 'PRO', 'START']);

    expect(byCode.START.billingCycles.monthlyPaise).toBe(0);
    expect(byCode.PLUS.billingCycles.monthlyPaise).toBe(9900);
    expect(byCode.PLUS.billingCycles.annualPaise).toBe(94800);
    expect(byCode.PLUS.listMonthlyPaise).toBe(29900);

    expect(byCode.PRO.billingCycles.monthlyPaise).toBe(19900);
    expect(byCode.PRO.billingCycles.annualPaise).toBe(178800);
    expect(byCode.PRO.listMonthlyPaise).toBe(49900);
    expect(byCode.PRO.extraBedPaisePerDay).toBe(20);

    expect(byCode.ELITE.billingCycles.monthlyPaise).toBe(29900);
    expect(byCode.ELITE.billingCycles.annualPaise).toBe(298800);
    expect(byCode.ELITE.listMonthlyPaise).toBe(99900);
    expect(byCode.ELITE.extraBedPaisePerDay).toBe(10);
  });

  it('rejects QUARTERLY cycle, creates pending AutoPay with 3 free months, and processes webhook idempotently', async () => {
    const proPlan = await SubscriptionPlan.findOne({ code: 'PRO' });

    const qRes = await request(app)
      .post('/api/v1/subscriptions/change')
      .set('Authorization', `Bearer ${ownerAuth.token}`)
      .send({ propertyId: String(lakeview._id), planId: String(proPlan._id), billingCycle: 'QUARTERLY' });
    expect(qRes.status).toBe(400);
    expect(qRes.body.code).toBe('INVALID_BILLING_CYCLE');

    const mRes = await request(app)
      .post('/api/v1/subscriptions/change')
      .set('Authorization', `Bearer ${ownerAuth.token}`)
      .send({ propertyId: String(lakeview._id), planId: String(proPlan._id), billingCycle: 'MONTHLY' });
    expect(mRes.status).toBe(201);
    expect(mRes.body.data.requiresAutoPay).toBe(true);
    const sub = mRes.body.data.subscription;
    expect(sub.status).toBe('PENDING_PAYMENT');
    expect(sub.autoPayStatus).toBe('PENDING');
    expect(sub.freePeriodMonths).toBe(3);

    // Webhook activation
    const payload = {
      event: 'subscription.activated',
      payload: { subscription: { entity: { id: sub.razorpaySubscriptionId } } },
    };
    const rawBody = JSON.stringify(payload);
    const sig = crypto.createHmac('sha256', process.env.RAZORPAY_WEBHOOK_SECRET).update(rawBody).digest('hex');

    const wh1 = await request(app)
      .post('/api/v1/payments/webhook/razorpay')
      .set('x-razorpay-signature', sig)
      .set('x-razorpay-event-id', 'evt_stage2a_act_1')
      .set('Content-Type', 'application/json')
      .send(rawBody);
    expect(wh1.status).toBe(200);

    // Duplicate delivery is safely ignored
    const wh2 = await request(app)
      .post('/api/v1/payments/webhook/razorpay')
      .set('x-razorpay-signature', sig)
      .set('x-razorpay-event-id', 'evt_stage2a_act_1')
      .set('Content-Type', 'application/json')
      .send(rawBody);
    expect(wh2.status).toBe(200);
    expect(wh2.body.data.duplicate).toBe(true);

    const updated = await Subscription.findById(sub._id).lean();
    expect(updated.autoPayStatus).toBe('ACTIVE');
    expect(updated.autoRenew).toBe(true);

    // Webhook payment failure
    const failPayload = {
      event: 'payment.failed',
      payload: {
        payment: { entity: { id: 'pay_fail_stage2a_1', subscription_id: sub.razorpaySubscriptionId } },
        subscription: { entity: { id: sub.razorpaySubscriptionId } },
      },
    };
    const failRawBody = JSON.stringify(failPayload);
    const failSig = crypto.createHmac('sha256', process.env.RAZORPAY_WEBHOOK_SECRET).update(failRawBody).digest('hex');
    const whFail = await request(app)
      .post('/api/v1/payments/webhook/razorpay')
      .set('x-razorpay-signature', failSig)
      .set('x-razorpay-event-id', 'evt_stage2a_fail_1')
      .set('Content-Type', 'application/json')
      .send(failRawBody);
    expect(whFail.status).toBe(200);
    const afterFail = await Subscription.findById(sub._id).lean();
    expect(afterFail.autoPayStatus).toBe('FAILED');

    // Cancel AutoPay
    const cancelRes = await request(app)
      .post(`/api/v1/subscriptions/${sub._id}/cancel-autopay`)
      .set('Authorization', `Bearer ${ownerAuth.token}`);
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.data.subscription.autoPayStatus).toBe('CANCELLED');
    expect(cancelRes.body.data.subscription.autoRenew).toBe(false);
  });

  it('enforces per-hostel entitlements independently and strips private contact for guests', async () => {
    const startPlan = await SubscriptionPlan.findOne({ code: 'START' });
    const plusPlan = await SubscriptionPlan.findOne({ code: 'PLUS' });
    const elitePlan = await SubscriptionPlan.findOne({ code: 'ELITE' });

    await Subscription.updateMany({ organization: lakeview.organization }, { $set: { status: 'CANCELLED' } });
    await Subscription.create({
      organization: lakeview.organization,
      property: lakeview._id,
      plan: startPlan._id,
      billingCycle: 'MONTHLY',
      pricePaise: 0,
      status: 'ACTIVE',
      currentPeriodStart: new Date(),
    });
    if (secondProp) {
      await Subscription.create({
        organization: lakeview.organization,
        property: secondProp._id,
        plan: plusPlan._id,
        billingCycle: 'MONTHLY',
        pricePaise: 9900,
        status: 'ACTIVE',
        autoPayStatus: 'ACTIVE',
        autoRenew: true,
        currentPeriodStart: new Date(),
        currentPeriodEnd: new Date(Date.now() + 30 * 86400000),
      });
    }

    // START blocks leads, holds, residents, food on lakeview; offers allowed
    const rLeads = await request(app)
      .get(`/api/v1/owner/leads?propertyId=${lakeview._id}`)
      .set('Authorization', `Bearer ${ownerAuth.token}`);
    expect(rLeads.status).toBe(403);
    expect(rLeads.body.code).toBe('SUBSCRIPTION_ENTITLEMENT_REQUIRED');

    const rHolds = await request(app)
      .get(`/api/v1/owner/holds?propertyId=${lakeview._id}`)
      .set('Authorization', `Bearer ${ownerAuth.token}`);
    expect(rHolds.status).toBe(403);

    const rFood = await request(app)
      .get(`/api/v1/owner/food?propertyId=${lakeview._id}`)
      .set('Authorization', `Bearer ${ownerAuth.token}`);
    expect(rFood.status).toBe(403);

    const rOffers = await request(app)
      .post('/api/v1/owner/offers')
      .set('Authorization', `Bearer ${ownerAuth.token}`)
      .send({ title: 'Start Plan Offer', discountType: 'FLAT_PAISE', discountValue: 50000 });
    expect(rOffers.status).toBe(201);

    // Guest sees NO private address/phone/coords
    const guestView = await request(app).get(`/api/v1/properties/${lakeview.slug}`);
    expect(guestView.status).toBe(200);
    expect(guestView.body.data.property.addressLine).toBe('');
    expect(guestView.body.data.property.contactPhoneMasked).toBe('');
    expect(guestView.body.data.property.contactPhonePrivate).toBeUndefined();
    expect(guestView.body.data.property.whatsappPhone).toBeUndefined();
    expect(guestView.body.data.property.location).toBeNull();
    expect(guestView.body.data.property.contactGated).toBe(true);
    expect(guestView.body.data.property.planCapabilities.holdEnabled).toBe(false);

    // Contact reveal on START logs lead silently (NO owner notification)
    const beforeNotifs = await Notification.countDocuments({ type: 'LEAD' });
    const rev1 = await request(app)
      .post(`/api/v1/properties/${lakeview._id}/contact-reveal`)
      .set('Authorization', `Bearer ${custAuth.token}`)
      .send({ action: 'CALL' });
    expect(rev1.status).toBe(200);
    const rev2 = await request(app)
      .post(`/api/v1/properties/${lakeview._id}/contact-reveal`)
      .set('Authorization', `Bearer ${custAuth.token}`)
      .send({ action: 'WHATSAPP' });
    expect(rev2.status).toBe(200);

    const leadsForStart = await PropertyLead.find({ property: lakeview._id, customer: custAuth.user._id }).lean();
    expect(leadsForStart.length).toBe(1); // deduplicated within 24h!
    expect(leadsForStart[0].interactionCount).toBe(2);
    expect(await Notification.countDocuments({ type: 'LEAD' })).toBe(beforeNotifs);

    // Contact reveal on PLUS property alerts owner
    if (secondProp) {
      const revPlus = await request(app)
        .post(`/api/v1/properties/${secondProp._id}/contact-reveal`)
        .set('Authorization', `Bearer ${custAuth.token}`)
        .send({ action: 'DIRECTIONS' });
      expect(revPlus.status).toBe(200);
      expect(await Notification.countDocuments({ type: 'LEAD' })).toBeGreaterThan(beforeNotifs);
    }

    // Admin overview reports real PropertyLead count
    const adminOverview = await request(app)
      .get('/api/v1/admin/overview')
      .set('Authorization', `Bearer ${adminAuth.token}`);
    expect(adminOverview.status).toBe(200);
    expect(adminOverview.body.data.ownerValue.leadsCount).toBe(await PropertyLead.countDocuments());

    // Restore ELITE on lakeview for Hold lifecycle tests
    await Subscription.updateMany({ property: lakeview._id }, { $set: { status: 'CANCELLED' } });
    await Subscription.create({
      organization: lakeview.organization,
      property: lakeview._id,
      plan: elitePlan._id,
      billingCycle: 'MONTHLY',
      pricePaise: 29900,
      status: 'ACTIVE',
      autoPayStatus: 'ACTIVE',
      autoRenew: true,
      currentPeriodStart: new Date(),
      currentPeriodEnd: new Date(Date.now() + 30 * 86400000),
    });
  });

  it('handles concurrent instant holds, 1-hold cap, 24h cooldown, cancel reason, extension cap, expiry & mark-joined', async () => {
    const elitePlan = await SubscriptionPlan.findOne({ code: 'ELITE' });
    await Subscription.updateMany({ property: lakeview._id }, { $set: { status: 'CANCELLED' } });
    await Subscription.create({
      organization: lakeview.organization,
      property: lakeview._id,
      plan: elitePlan._id,
      billingCycle: 'MONTHLY',
      pricePaise: 29900,
      status: 'ACTIVE',
      autoPayStatus: 'ACTIVE',
      autoRenew: true,
      currentPeriodStart: new Date(),
      currentPeriodEnd: new Date(Date.now() + 30 * 86400000),
    });

    const freeBeds = await Bed.find({ property: lakeview._id, status: BED_STATUS.AVAILABLE }).limit(3).lean();
    expect(freeBeds.length).toBeGreaterThanOrEqual(2);
    const bedA = freeBeds[0];
    const bedB = freeBeds[1];

    // Concurrent race on bedA: exactly one 201 and one 409
    const [r1, r2] = await Promise.all([
      request(app).post('/api/v1/holds').set('Authorization', `Bearer ${custAuth.token}`).send({ propertyId: String(lakeview._id), bedId: String(bedA._id) }),
      request(app).post('/api/v1/holds').set('Authorization', `Bearer ${cust2Auth.token}`).send({ propertyId: String(lakeview._id), bedId: String(bedA._id) }),
    ]);
    const statuses = [r1.status, r2.status].sort();
    expect(statuses).toEqual([201, 409]);

    const winnerAuth = r1.status === 201 ? custAuth : cust2Auth;
    const loserAuth = r1.status === 201 ? cust2Auth : custAuth;
    const holdId = (r1.status === 201 ? r1 : r2).body.data.hold._id;

    // Winner cannot place a second active hold
    const secondHoldRes = await request(app)
      .post('/api/v1/holds')
      .set('Authorization', `Bearer ${winnerAuth.token}`)
      .send({ propertyId: String(lakeview._id), bedId: String(bedB._id) });
    expect(secondHoldRes.status).toBe(409);
    expect(secondHoldRes.body.code).toBe('ACTIVE_HOLD_LIMIT_REACHED');

    // Owner cancel without reason fails
    const badCancel = await request(app)
      .post(`/api/v1/owner/holds/${holdId}/cancel`)
      .set('Authorization', `Bearer ${ownerAuth.token}`)
      .send({ reasonCode: 'BAD' });
    expect(badCancel.status).toBe(400);

    // Owner extend >24h fails
    const badExt = await request(app)
      .post(`/api/v1/owner/holds/${holdId}/extend`)
      .set('Authorization', `Bearer ${ownerAuth.token}`)
      .send({ extendHours: 23 });
    expect(badExt.status).toBe(400);

    // Owner extend +2h succeeds
    const goodExt = await request(app)
      .post(`/api/v1/owner/holds/${holdId}/extend`)
      .set('Authorization', `Bearer ${ownerAuth.token}`)
      .send({ extendHours: 2 });
    expect(goodExt.status).toBe(200);

    // Owner cancel with valid reason frees bed and triggers 24h re-hold cooldown
    const okCancel = await request(app)
      .post(`/api/v1/owner/holds/${holdId}/cancel`)
      .set('Authorization', `Bearer ${ownerAuth.token}`)
      .send({ reasonCode: 'NO_ANSWER_2_CALLS' });
    expect(okCancel.status).toBe(200);

    const cooldownRes = await request(app)
      .post('/api/v1/holds')
      .set('Authorization', `Bearer ${winnerAuth.token}`)
      .send({ propertyId: String(lakeview._id), bedId: String(bedA._id) });
    expect(cooldownRes.status).toBe(429);
    expect(cooldownRes.body.code).toBe('BED_REHOLD_COOLDOWN');

    // Expiry releases bed and notifies both sides
    const expHoldRes = await request(app)
      .post('/api/v1/holds')
      .set('Authorization', `Bearer ${loserAuth.token}`)
      .send({ propertyId: String(lakeview._id), bedId: String(bedA._id) });
    expect(expHoldRes.status).toBe(201);
    const expHoldId = expHoldRes.body.data.hold._id;
    await BookingHold.findByIdAndUpdate(expHoldId, { $set: { expiresAt: new Date(Date.now() - 60000) } });
    await Bed.findByIdAndUpdate(bedA._id, { $set: { holdExpiresAt: new Date(Date.now() - 60000) } });
    const released = await releaseExpiredBookingHolds();
    expect(released.releasedCount).toBeGreaterThanOrEqual(1);
    expect((await Bed.findById(bedA._id).lean()).status).toBe(BED_STATUS.AVAILABLE);

    // Mark as joined converts hold to active Stay
    const joinHoldRes = await request(app)
      .post('/api/v1/holds')
      .set('Authorization', `Bearer ${loserAuth.token}`)
      .send({ propertyId: String(lakeview._id), bedId: String(bedB._id) });
    expect(joinHoldRes.status).toBe(201);
    const joinRes = await request(app)
      .post(`/api/v1/owner/holds/${joinHoldRes.body.data.hold._id}/mark-joined`)
      .set('Authorization', `Bearer ${ownerAuth.token}`);
    expect(joinRes.status).toBe(201);
    const stay = await Stay.findById(joinRes.body.data.stay._id).lean();
    expect(stay.status).toBe('ACTIVE');
    expect((await Bed.findById(bedB._id).lean()).status).toBe(BED_STATUS.OCCUPIED);
  });
});
