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
import User from '../../src/models/User.js';
import Organization from '../../src/models/Organization.js';
import SubscriptionPlan from '../../src/models/SubscriptionPlan.js';
import Subscription from '../../src/models/Subscription.js';
import SubscriptionInvoice from '../../src/models/SubscriptionInvoice.js';
import Payment from '../../src/models/Payment.js';
import Offer from '../../src/models/Offer.js';
import Coupon from '../../src/models/Coupon.js';
import PlatformSetting from '../../src/models/PlatformSetting.js';
import AuditLog from '../../src/models/AuditLog.js';
import { ROLES } from '../../src/constants/index.js';
import { signAccessToken } from '../../src/utils/security.js';

let replSet;
let superAdmin;
let adminToken;
let supportToken;
let onboardingToken;
let customerToken;

function makeToken(user) {
  return signAccessToken(user);
}

describe('Stage 3: Prompt 9 Removals, Live CMS & Prompt 10b Super Admin Upgrade', () => {
  beforeAll(async () => {
    replSet = await MongoMemoryReplSet.create({
      replSet: { count: 1, name: 'rs0', storageEngine: 'wiredTiger' },
    });
    const uri = replSet.getUri('hostelzzz_stage3_test');
    await mongoose.connect(uri);

    superAdmin = await User.create({
      fullName: 'Stage3 Super Admin',
      email: 'superadmin.stage3@hostelzzz.in',
      phone: '+919999000101',
      roles: [ROLES.SUPER_ADMIN],
      status: 'ACTIVE',
      isEmailVerified: true,
    });
    const supportUser = await User.create({
      fullName: 'Stage3 Support',
      email: 'support.stage3@hostelzzz.in',
      phone: '+919999000102',
      roles: [ROLES.PLATFORM_SUPPORT],
      status: 'ACTIVE',
      isEmailVerified: true,
    });
    const onboardingUser = await User.create({
      fullName: 'Stage3 Onboarding',
      email: 'onboarding.stage3@hostelzzz.in',
      phone: '+919999000103',
      roles: [ROLES.PLATFORM_ONBOARDING],
      status: 'ACTIVE',
      isEmailVerified: true,
    });
    const customerUser = await User.create({
      fullName: 'Stage3 Customer',
      email: 'customer.stage3@example.com',
      phone: '+919999000104',
      roles: [ROLES.CUSTOMER],
      status: 'ACTIVE',
      isEmailVerified: true,
    });

    adminToken = makeToken(superAdmin);
    supportToken = makeToken(supportUser);
    onboardingToken = makeToken(onboardingUser);
    customerToken = makeToken(customerUser);
  });

  afterAll(async () => {
    await mongoose.disconnect();
    if (replSet) await replSet.stop();
  });

  it('returns 200 on all admin endpoints with an empty database and defaults Visakhapatnam + Start/Plus/Pro/Elite', async () => {
    const endpoints = [
      '/api/v1/admin/overview',
      '/api/v1/admin/finance',
      '/api/v1/admin/platform-expenses',
      '/api/v1/admin/inventory',
      '/api/v1/admin/team',
      '/api/v1/admin/roles',
      '/api/v1/admin/community-moderation',
      '/api/v1/admin/leads',
      '/api/v1/admin/notifications',
      '/api/v1/admin/content',
      '/api/v1/admin/properties/compliance-audit',
      '/api/v1/admin/resources/customers',
      '/api/v1/admin/resources/owners',
      '/api/v1/admin/resources/residents',
      '/api/v1/admin/resources/properties',
      '/api/v1/admin/resources/bookings',
      '/api/v1/admin/resources/subscriptions',
      '/api/v1/admin/resources/settings',
      '/api/v1/admin/resources/offers',
      '/api/v1/admin/resources/reviews',
      '/api/v1/admin/resources/support',
      '/api/v1/admin/resources/audit-logs',
      '/api/v1/admin/resources/plans',
      '/api/v1/admin/resources/verifications',
    ];

    for (const url of endpoints) {
      const res = await request(app)
        .get(url)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res.status, `Expected 200 for ${url}, got ${res.status}`).toBe(200);
    }

    const overviewRes = await request(app)
      .get('/api/v1/admin/overview')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(overviewRes.body.data.cities).toContain('Visakhapatnam');
    expect(overviewRes.body.data.planBreakdown.map((p) => p.tier)).toEqual([
      'Start',
      'Plus',
      'Pro',
      'Elite',
    ]);
  });

  it('disables in-app customer payments, hides platform promos/coupons, deprecates retired exports & filters settings', async () => {
    const advRes = await request(app)
      .post('/api/v1/payments/orders')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ purpose: 'BOOKING_ADVANCE', bookingId: new mongoose.Types.ObjectId().toString() });
    expect(advRes.status).toBe(400);
    expect(advRes.body.code).toBe('IN_APP_CUSTOMER_PAYMENTS_DISABLED');

    const rentRes = await request(app)
      .post('/api/v1/payments/orders')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ purpose: 'RENT_INVOICE', invoiceId: new mongoose.Types.ObjectId().toString() });
    expect(rentRes.status).toBe(400);
    expect(rentRes.body.code).toBe('IN_APP_CUSTOMER_PAYMENTS_DISABLED');

    await Offer.create([
      {
        scope: 'PLATFORM',
        title: 'Legacy Welcome',
        badgeText: 'WELCOME1000',
        discountType: 'FLAT_PAISE',
        discountValue: 100000,
        validFrom: new Date(Date.now() - 864e5),
        validUntil: new Date(Date.now() + 864e5),
        isActive: true,
        createdBy: superAdmin._id,
      },
      {
        scope: 'ORGANIZATION',
        title: 'Owner Early Move-In',
        badgeText: 'OWNER500',
        discountType: 'FLAT_PAISE',
        discountValue: 50000,
        validFrom: new Date(Date.now() - 864e5),
        validUntil: new Date(Date.now() + 864e5),
        isActive: true,
        createdBy: superAdmin._id,
      },
    ]);
    await Coupon.create({
      scope: 'PLATFORM',
      code: 'FIRST1000',
      discountType: 'FLAT_PAISE',
      discountValue: 100000,
      validFrom: new Date(Date.now() - 864e5),
      validUntil: new Date(Date.now() + 864e5),
      isActive: true,
    });

    const pubOffers = await request(app).get('/api/v1/offers');
    expect(pubOffers.status).toBe(200);
    expect(pubOffers.body.data.offers.map((o) => o.title)).toEqual(['Owner Early Move-In']);
    expect(pubOffers.body.data.coupons).toEqual([]);

    const adminOffers = await request(app)
      .get('/api/v1/admin/resources/offers')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminOffers.status).toBe(200);
    expect(adminOffers.body.data.items.offers.map((o) => o.title)).toEqual(['Owner Early Move-In']);

    for (const retired of ['commissions', 'refunds', 'settlements']) {
      const expRes = await request(app)
        .get(`/api/v1/admin/reports/${retired}?format=csv`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(expRes.status).toBe(400);
      expect(expRes.body.code).toBe('REPORT_DEPRECATED');
    }

    await PlatformSetting.create([
      { key: 'commission_rate_percent', value: 15, category: 'COMMISSION' },
      { key: 'new_user_offer_paise', value: 100000, category: 'GENERAL' },
      { key: 'booking_hold_minutes', value: 180, category: 'BOOKING' },
    ]);
    const settingsRes = await request(app)
      .get('/api/v1/admin/resources/settings')
      .set('Authorization', `Bearer ${adminToken}`);
    const keys = settingsRes.body.data.items.map((s) => s.key);
    expect(keys).toContain('booking_hold_minutes');
    expect(keys).not.toContain('commission_rate_percent');
    expect(keys).not.toContain('new_user_offer_paise');

    const custExport = await request(app)
      .get('/api/v1/admin/reports/customers?format=csv')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(custExport.status).toBe(200);
    const exportAudit = await AuditLog.findOne({ action: 'ADMIN_EXPORT_REPORT', resourceId: 'customers' });
    expect(exportAudit).toBeTruthy();
  });

  it('serves draft legal CMS pages publicly and reflects Super Admin edits live', async () => {
    const listRes = await request(app).get('/api/v1/content');
    expect(listRes.status).toBe(200);
    const slugs = listRes.body.data.pages.map((p) => p.slug);
    expect(slugs).toEqual(expect.arrayContaining(['terms', 'privacy', 'help', 'about']));
    expect(slugs).not.toContain('cancellation-policy');

    const removedRes = await request(app).get('/api/v1/content/cancellation-policy');
    expect(removedRes.status).toBe(404);

    const patchRes = await request(app)
      .patch('/api/v1/admin/content/terms')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'Terms of Service (Updated Draft)',
        summary: 'Updated direct-owner settlement and 3-hour IST bed hold terms.',
        isDraftForLegalReview: true,
        sections: [{ heading: 'Free 3-Hour Hold', body: 'Customers hold beds free for 3 hours IST.' }],
      });
    expect(patchRes.status).toBe(200);

    const liveRes = await request(app).get('/api/v1/content/terms');
    expect(liveRes.status).toBe(200);
    expect(liveRes.body.data.page.title).toBe('Terms of Service (Updated Draft)');
    expect(liveRes.body.data.page.sections[0].heading).toBe('Free 3-Hour Hold');
    expect(liveRes.body.data.page.isDraftForLegalReview).toBe(true);
  });

  it('calculates real plan revenue without double-counting or free-trial owners, supports expenses CRUD, RBAC & client error logging', async () => {
    const ownerUser = await User.create({
      fullName: 'Paid Owner',
      email: 'paid.owner@example.com',
      phone: '+919999000201',
      roles: [ROLES.OWNER],
      status: 'ACTIVE',
    });
    const trialOwnerUser = await User.create({
      fullName: 'Trial Owner',
      email: 'trial.owner@example.com',
      phone: '+919999000202',
      roles: [ROLES.OWNER],
      status: 'ACTIVE',
    });
    const paidOrg = await Organization.create({
      name: 'Paid Vizag Stays',
      slug: 'paid-vizag-stays',
      ownerUser: ownerUser._id,
      contactEmail: 'paid.owner@example.com',
      contactPhone: '+919999000201',
      address: { city: 'Visakhapatnam' },
    });
    const trialOrg = await Organization.create({
      name: 'Trial Vizag Stays',
      slug: 'trial-vizag-stays',
      ownerUser: trialOwnerUser._id,
      contactEmail: 'trial.owner@example.com',
      contactPhone: '+919999000202',
      address: { city: 'Visakhapatnam' },
    });

    const plusPlan = await SubscriptionPlan.create({
      name: 'Plus',
      code: 'PLUS',
      billingCycles: { monthlyPaise: 19900, quarterlyPaise: 54900, annualPaise: 199900 },
      limits: { maxProperties: 1, maxBeds: 100, maxStaff: 5 },
    });

    const paidSub = await Subscription.create({
      organization: paidOrg._id,
      plan: plusPlan._id,
      billingCycle: 'MONTHLY',
      status: 'ACTIVE',
      pricePaise: 19900,
      autoPayStatus: 'ACTIVE',
      currentPeriodStart: new Date(Date.now() - 10 * 864e5),
      freePeriodEndsAt: new Date(Date.now() - 864e5),
      currentPeriodEnd: new Date(Date.now() + 20 * 864e5),
    });
    await Subscription.create({
      organization: trialOrg._id,
      plan: plusPlan._id,
      billingCycle: 'MONTHLY',
      status: 'TRIAL',
      pricePaise: 19900,
      autoPayStatus: 'NOT_STARTED',
      currentPeriodStart: new Date(Date.now() - 10 * 864e5),
      freePeriodEndsAt: new Date(Date.now() + 5 * 864e5),
      currentPeriodEnd: new Date(Date.now() + 5 * 864e5),
    });

    const subInv = await SubscriptionInvoice.create({
      invoiceNumber: 'SUB-INV-STAGE3-1',
      organization: paidOrg._id,
      subscription: paidSub._id,
      plan: plusPlan._id,
      billingCycle: 'MONTHLY',
      amountPaise: 19900,
      totalAmountPaise: 19900,
      status: 'PAID',
      dueDate: new Date(),
      paidAt: new Date(),
    });
    // Linked payment for same invoice — MUST NOT be double counted
    await Payment.create({
      paymentReference: 'PAY-SUB-STAGE3-1',
      organization: paidOrg._id,
      user: ownerUser._id,
      purpose: 'SUBSCRIPTION',
      channel: 'ONLINE',
      method: 'RAZORPAY',
      amountPaise: 19900,
      status: 'PAID',
      subscriptionInvoice: subInv._id,
      paidAt: new Date(),
    });

    // Create, update & list platform expense
    const createExp = await request(app)
      .post('/api/v1/admin/platform-expenses')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'AWS EC2 Hosting',
        category: 'HOSTING_AWS',
        amountPaise: 5000,
        expenseDate: new Date().toISOString(),
        note: 'Monthly production server',
      });
    expect(createExp.status).toBe(201);
    const expenseId = createExp.body.data.expense._id;

    const patchExp = await request(app)
      .patch(`/api/v1/admin/platform-expenses/${expenseId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ amountPaise: 6000 });
    expect(patchExp.status).toBe(200);
    expect(patchExp.body.data.expense.amountPaise).toBe(6000);

    const expList = await request(app)
      .get('/api/v1/admin/platform-expenses')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(expList.status).toBe(200);
    expect(expList.body.data.summary.planRevenueTotalPaise).toBe(19900);
    expect(expList.body.data.summary.expensesTotalPaise).toBe(6000);
    expect(expList.body.data.summary.profitTotalPaise).toBe(13900);

    const overviewRes = await request(app)
      .get('/api/v1/admin/overview')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(overviewRes.body.data.payingOwnersCount).toBe(1);
    expect(overviewRes.body.data.freePeriodOwnersCount).toBe(1);
    expect(overviewRes.body.data.expectedMonthlyRevenuePaise).toBe(19900);
    expect(overviewRes.body.data.autopayActiveCount).toBe(1);
    expect(overviewRes.body.data.metrics.freePeriodEndingIn7d).toBe(1);
    expect(overviewRes.body.data.metrics.planRevenueTotalPaise).toBe(19900);

    // Audited reveal action contract
    const revealRes = await request(app)
      .post('/api/v1/admin/audit-action')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        action: 'ADMIN_REVEAL_REPORT_PII',
        resourceType: 'CUSTOMERS',
        resourceId: '123',
        description: 'Reveal test',
      });
    expect(revealRes.status).toBe(200);
    const revealAudit = await AuditLog.findOne({
      action: 'ADMIN_REVEAL_REPORT_PII',
      resourceType: 'CUSTOMERS',
      resourceId: '123',
    });
    expect(revealAudit).toBeTruthy();

    // RBAC checks
    for (const token of [supportToken, onboardingToken]) {
      const deniedExp = await request(app)
        .get('/api/v1/admin/platform-expenses')
        .set('Authorization', `Bearer ${token}`);
      expect(deniedExp.status).toBe(403);

      const deniedSettings = await request(app)
        .post('/api/v1/admin/settings')
        .set('Authorization', `Bearer ${token}`)
        .send({ key: 'unauthorized_key', value: 1 });
      expect(deniedSettings.status).toBe(403);
    }

    // Delete expense
    const delExp = await request(app)
      .delete(`/api/v1/admin/platform-expenses/${expenseId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(delExp.status).toBe(200);

    // Client error reporting
    const errRes = await request(app)
      .post('/api/v1/client-errors')
      .send({ message: 'Test client crash', stack: 'at App.jsx:1', path: '/explore' });
    expect(errRes.status).toBe(202);
    expect(errRes.body.data.logged).toBe(true);
  });
});
