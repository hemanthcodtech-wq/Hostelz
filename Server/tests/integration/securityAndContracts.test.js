import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';

import app from '../../src/app.js';
import { runDevelopmentSeed } from '../../src/seeds/seedData.js';
import Organization from '../../src/models/Organization.js';
import OrganizationMembership from '../../src/models/OrganizationMembership.js';
import Property from '../../src/models/Property.js';
import Room from '../../src/models/Room.js';
import Bed from '../../src/models/Bed.js';
import Booking from '../../src/models/Booking.js';
import BookingHold from '../../src/models/BookingHold.js';
import Receipt from '../../src/models/Receipt.js';
import Staff from '../../src/models/Staff.js';
import Stay from '../../src/models/Stay.js';
import Announcement from '../../src/models/Announcement.js';
import User from '../../src/models/User.js';
import { BED_STATUS, BOOKING_STATUS, ROLES } from '../../src/constants/index.js';
import { releaseExpiredBookingHolds } from '../../src/services/booking.service.js';

let replSet;

async function loginAs(identifier, password, portal) {
  const res = await request(app)
    .post('/api/v1/auth/login')
    .send({ identifier, password, portal });
  expect(res.status).toBe(200);
  return {
    token: res.body.data.accessToken,
    user: res.body.data.user,
    memberships: res.body.data.memberships,
  };
}

describe('Security & API Contract Regression Tests', () => {
  let orgA;
  let orgB;
  let ownerA;
  let ownerB;

  beforeAll(async () => {
    replSet = await MongoMemoryReplSet.create({
      replSet: { count: 1, name: 'rs0', storageEngine: 'wiredTiger' },
    });
    await mongoose.connect(replSet.getUri('hostelzzz_security_test'));
    await runDevelopmentSeed({ reset: true });

    ownerA = await loginAs('owner@deccanstays.in', 'Owner@2026', 'OWNER');
    orgA = await Organization.findOne({ ownerUser: ownerA.user._id }).lean();

    // Register a separate Org B owner
    const regRes = await request(app).post('/api/v1/auth/owner/register').send({
      fullName: 'Security Test Owner B',
      organizationName: 'Org B Hospitality',
      brandName: 'Org B Brand',
      email: 'ownerb.sec@example.com',
      phone: '+91 90000 55566',
      city: 'Bengaluru',
      password: 'OwnerBPassword@2026',
    });
    expect(regRes.status).toBe(201);
    ownerB = {
      token: regRes.body.data.accessToken,
      user: regRes.body.data.user,
      memberships: regRes.body.data.memberships,
    };
    orgB = await Organization.findOne({ ownerUser: ownerB.user._id }).lean();
  });

  afterAll(async () => {
    await mongoose.disconnect();
    if (replSet) await replSet.stop();
  });

  it('blocks cross-tenant RBAC escalation when an Owner of Org B is assigned KITCHEN_STAFF in Org A', async () => {
    await OrganizationMembership.findOneAndUpdate(
      { organization: orgA._id, user: ownerB.user._id },
      { $set: { role: ROLES.KITCHEN_STAFF, allProperties: true, status: 'ACTIVE' } },
      { upsert: true, new: true }
    );

    const rentRes = await request(app)
      .get('/api/v1/owner/rent')
      .set('Authorization', `Bearer ${ownerB.token}`)
      .set('X-Organization-Id', orgA._id.toString());
    expect(rentRes.status).toBe(403);

    const staffRes = await request(app)
      .get('/api/v1/staff')
      .set('Authorization', `Bearer ${ownerB.token}`)
      .set('X-Organization-Id', orgA._id.toString());
    expect(staffRes.status).toBe(403);

    const expRes = await request(app)
      .get('/api/v1/expenses')
      .set('Authorization', `Bearer ${ownerB.token}`)
      .set('X-Organization-Id', orgA._id.toString());
    expect(expRes.status).toBe(403);

    await OrganizationMembership.deleteOne({ organization: orgA._id, user: ownerB.user._id });
  });

  it('blocks cross-tenant Receipt PDF download IDOR by an unrelated owner', async () => {
    const receiptA = await Receipt.findOne({ organization: orgA._id }).lean();
    expect(receiptA).toBeTruthy();

    const forbiddenRes = await request(app)
      .get(`/api/v1/payments/receipts/${receiptA._id}/pdf`)
      .set('Authorization', `Bearer ${ownerB.token}`);
    expect(forbiddenRes.status).toBe(403);

    const allowedRes = await request(app)
      .get(`/api/v1/payments/receipts/${receiptA._id}/pdf`)
      .set('Authorization', `Bearer ${ownerA.token}`);
    expect(allowedRes.status).toBe(200);
    expect(allowedRes.headers['content-type']).toContain('application/pdf');
  });

  it('blocks cross-tenant Staff attendance and salary overwrites', async () => {
    const staffA = await Staff.findOne({ organization: orgA._id }).lean();
    expect(staffA).toBeTruthy();

    const attRes = await request(app)
      .post('/api/v1/staff/attendance')
      .set('Authorization', `Bearer ${ownerB.token}`)
      .set('X-Organization-Id', orgB._id.toString())
      .send({ staffId: staffA._id.toString(), date: '2026-12-27', status: 'ABSENT' });
    expect(attRes.status).toBe(404);

    const salRes = await request(app)
      .post('/api/v1/staff/salaries')
      .set('Authorization', `Bearer ${ownerB.token}`)
      .set('X-Organization-Id', orgB._id.toString())
      .send({ staffId: staffA._id.toString(), month: '2026-12', baseSalaryPaise: 100 });
    expect(salRes.status).toBe(404);
  });

  it('supports PATCH /rooms/:roomId (blocks/unblocks vacant room; rejects occupied) and PATCH /brands/:brandId with computed stats', async () => {
    const propA = await Property.findOne({ organization: orgA._id }).lean();
    expect(propA).toBeTruthy();

    // Find a room with an occupied/confirmed bed
    const occupiedBed = await Bed.findOne({
      organization: orgA._id,
      status: { $in: [BED_STATUS.OCCUPIED, BED_STATUS.CONFIRMED] },
    }).lean();
    if (occupiedBed) {
      const conflictRes = await request(app)
        .patch(`/api/v1/rooms/${occupiedBed.room}`)
        .set('Authorization', `Bearer ${ownerA.token}`)
        .set('X-Organization-Id', orgA._id.toString())
        .send({ status: 'MAINTENANCE' });
      expect(conflictRes.status).toBe(409);
    }

    // Create a brand-new vacant room to block & unblock cleanly
    const anyRoom = await Room.findOne({ organization: orgA._id, property: propA._id }).lean();
    const createRoomRes = await request(app)
      .post(`/api/v1/rooms/${propA._id}`)
      .set('Authorization', `Bearer ${ownerA.token}`)
      .set('X-Organization-Id', orgA._id.toString())
      .send({
        floorId: anyRoom.floor.toString(),
        roomNumber: 'SEC-999',
        sharingType: 'SINGLE',
        capacity: 1,
        baseRentPaise: 950000,
      });
    expect(createRoomRes.status).toBe(201);
    const vacantRoomId = createRoomRes.body.data.room._id;

    const blockRes = await request(app)
      .patch(`/api/v1/rooms/${vacantRoomId}`)
      .set('Authorization', `Bearer ${ownerA.token}`)
      .set('X-Organization-Id', orgA._id.toString())
      .send({ status: 'MAINTENANCE' });
    expect(blockRes.status).toBe(200);
    expect(blockRes.body.data.room.status).toBe('MAINTENANCE');

    const unblockRes = await request(app)
      .patch(`/api/v1/rooms/${vacantRoomId}`)
      .set('Authorization', `Bearer ${ownerA.token}`)
      .set('X-Organization-Id', orgA._id.toString())
      .send({ status: 'ACTIVE' });
    expect(unblockRes.status).toBe(200);
    expect(unblockRes.body.data.room.status).toBe('ACTIVE');

    // Brand stats + PATCH /brands/:brandId
    const brandsRes = await request(app)
      .get('/api/v1/brands')
      .set('Authorization', `Bearer ${ownerA.token}`)
      .set('X-Organization-Id', orgA._id.toString());
    expect(brandsRes.status).toBe(200);
    expect(brandsRes.body.data.brands.length).toBeGreaterThan(0);
    const brand = brandsRes.body.data.brands[0];
    expect(typeof brand.propertiesCount).toBe('number');
    expect(typeof brand.occupancyPercent).toBe('number');
    expect(typeof brand.monthlyRevenuePaise).toBe('number');

    const patchBrandRes = await request(app)
      .patch(`/api/v1/brands/${brand._id}`)
      .set('Authorization', `Bearer ${ownerA.token}`)
      .set('X-Organization-Id', orgA._id.toString())
      .send({ tagline: 'Updated via regression test' });
    expect(patchBrandRes.status).toBe(200);
    expect(patchBrandRes.body.data.brand.tagline).toBe('Updated via regression test');
  });

  it('accepts newBedId in POST /residents/stays/:stayId/transfer', async () => {
    const stay = await Stay.findOne({ organization: orgA._id, status: 'ACTIVE' }).lean();
    expect(stay).toBeTruthy();
    const targetBed = await Bed.findOne({
      organization: orgA._id,
      property: stay.property,
      status: BED_STATUS.AVAILABLE,
      _id: { $ne: stay.bed },
    }).lean();
    expect(targetBed).toBeTruthy();

    const transferRes = await request(app)
      .post(`/api/v1/residents/stays/${stay._id}/transfer`)
      .set('Authorization', `Bearer ${ownerA.token}`)
      .set('X-Organization-Id', orgA._id.toString())
      .send({ newBedId: targetBed._id.toString(), reason: 'Contract test transfer' });
    expect(transferRes.status).toBe(200);
    expect(String(transferRes.body.data.stay.bed)).toBe(String(targetBed._id));
  });

  it('handles malformed regex characters safely on public marketplace search', async () => {
    const res = await request(app).get('/api/v1/properties?city=[invalid(regex');
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.data.properties)).toBe(true);
  });

  it('prevents mass assignment on public POST /leads/partner', async () => {
    const res = await request(app).post('/api/v1/leads/partner').send({
      name: 'Lead Tester',
      propertyName: 'Test Stay Group',
      email: 'lead.massassign@example.com',
      phone: '+91 90000 12345',
      city: 'Pune',
      status: 'ONBOARDED',
      assignedTo: new mongoose.Types.ObjectId().toString(),
    });
    expect(res.status).toBe(201);
    expect(res.body.data.lead.status).toBe('NEW');
    expect(res.body.data.lead.assignedTo || null).toBeNull();
  });

  it('returns wifiDetails.password and excludes DRAFT/SCHEDULED announcements in GET /stays/my-stay', async () => {
    const activeStay = await Stay.findOne({ status: 'ACTIVE', user: { $ne: null } }).lean();
    expect(activeStay).toBeTruthy();
    await Property.findByIdAndUpdate(activeStay.property, {
      $set: { 'wifiDetails.password': 'TestWifiSecret#1', 'wifiDetails.networkName': 'HZ-Test-WiFi' },
    });
    const draftAnn = await Announcement.create({
      organization: activeStay.organization,
      property: activeStay.property,
      title: 'HIDDEN_DRAFT_ANNOUNCEMENT',
      body: 'Should never appear to residents',
      status: 'DRAFT',
      audience: 'RESIDENTS',
      createdBy: ownerA.user._id,
    });

    const residentUser = await User.findById(activeStay.user).lean();
    const resLogin = await loginAs(residentUser.email, 'Resident@2026');
    const stayRes = await request(app)
      .get('/api/v1/stays/my-stay')
      .set('Authorization', `Bearer ${resLogin.token}`);

    expect(stayRes.status).toBe(200);
    expect(stayRes.body.data.activeStayDetails.wifiCredentials?.password).toBe('TestWifiSecret#1');
    const titles = (stayRes.body.data.activeStayDetails.announcements || []).map((a) => a.title);
    expect(titles).not.toContain('HIDDEN_DRAFT_ANNOUNCEMENT');

    await Announcement.deleteOne({ _id: draftAnn._id });
  });

  it('expires PENDING_APPROVAL bookings when their BookingHold lapses and releases the bed', async () => {
    const propA = await Property.findOne({ organization: orgA._id }).lean();
    const vacantBed = await Bed.findOne({
      organization: orgA._id,
      property: propA._id,
      status: BED_STATUS.AVAILABLE,
    }).lean();
    expect(vacantBed).toBeTruthy();

    const cust = await loginAs('customer@hostelzzz.in', 'Customer@2026');
    const bookRes = await request(app)
      .post('/api/v1/bookings')
      .set('Authorization', `Bearer ${cust.token}`)
      .send({
        propertyId: propA._id.toString(),
        bedId: vacantBed._id.toString(),
        moveInDate: new Date(Date.now() + 7 * 86400000).toISOString(),
        intendedStayMonths: 1,
        termsAccepted: true,
        residentDetails: { fullName: 'Expiry Tester', phone: '+91 98888 77777' },
      });
    expect(bookRes.status).toBe(201);
    const bookingId = bookRes.body.data.booking._id;
    expect(bookRes.body.data.booking.status).toBe(BOOKING_STATUS.PENDING_APPROVAL);

    await BookingHold.updateOne({ booking: bookingId }, { $set: { expiresAt: new Date(Date.now() - 60000) } });
    await releaseExpiredBookingHolds();

    const refreshedBooking = await Booking.findById(bookingId).lean();
    const refreshedBed = await Bed.findById(vacantBed._id).lean();
    expect(refreshedBooking.status).toBe(BOOKING_STATUS.EXPIRED);
    expect(refreshedBed.status).toBe(BED_STATUS.AVAILABLE);
  });

  it('rejects customer-only accounts on portal=OWNER login and allows owners', async () => {
    const custOwnerRes = await request(app)
      .post('/api/v1/auth/login')
      .send({
        identifier: 'customer@hostelzzz.in',
        password: 'Customer@2026',
        portal: 'OWNER',
      });
    expect(custOwnerRes.status).toBe(403);
    expect(custOwnerRes.body.code).toBe('OWNER_ACCESS_REQUIRED');

    const validOwnerRes = await request(app)
      .post('/api/v1/auth/login')
      .send({
        identifier: 'owner@deccanstays.in',
        password: 'Owner@2026',
        portal: 'OWNER',
      });
    expect(validOwnerRes.status).toBe(200);
    expect(validOwnerRes.body.data.user).toBeTruthy();
    expect(validOwnerRes.body.data.accessToken).toBeTruthy();
    expect(Array.isArray(validOwnerRes.body.data.memberships)).toBe(true);
    expect(validOwnerRes.body.data.memberships.length).toBeGreaterThan(0);
  });
});
