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
import OrganizationMembership from '../../src/models/OrganizationMembership.js';
import Property from '../../src/models/Property.js';
import Building from '../../src/models/Building.js';
import Floor from '../../src/models/Floor.js';
import Room from '../../src/models/Room.js';
import Bed from '../../src/models/Bed.js';
import Resident from '../../src/models/Resident.js';
import Stay from '../../src/models/Stay.js';
import SubscriptionPlan from '../../src/models/SubscriptionPlan.js';
import Subscription from '../../src/models/Subscription.js';
import Announcement from '../../src/models/Announcement.js';
import FoodMenu from '../../src/models/FoodMenu.js';
import MealRSVP from '../../src/models/MealRSVP.js';
import Complaint from '../../src/models/Complaint.js';
import Message from '../../src/models/Message.js';
import Notification from '../../src/models/Notification.js';
import { BED_STATUS, ROLES } from '../../src/constants/index.js';
import { DEFAULT_PLAN_DEFINITIONS } from '../../src/constants/planFeatures.js';
import { signAccessToken } from '../../src/utils/security.js';

let replSet;
let proPlan;
let elitePlan;
let adminToken;
let ownerAToken;
let orgA;
let hostelEliteA;
let hostelProA;
let r1Token;
let r2Token;
let r3Token;
let rProToken;
let r1User;
let r2Stay;

async function createPropertyWithStay({ org, owner, slug, name, residentUser, bedCode }) {
  const prop = await Property.create({
    organization: org._id,
    name,
    slug,
    propertyType: 'HOSTEL',
    genderEligibility: 'BOYS',
    city: 'Visakhapatnam',
    locality: 'MVP Colony',
    addressLine: '12 Beach Road',
    startingRentPaise: 600000,
    isPublished: true,
    isVerified: true,
    status: 'ACTIVE',
    hasWifi: true,
    hasFood: true,
    communityEnabled: true,
    wifiDetails: { networkName: `${slug}-wifi`, password: `${slug}-secret` },
  });
  const building = await Building.create({
    organization: org._id,
    property: prop._id,
    name: 'Main Block',
    code: `${bedCode}B`,
    totalFloors: 1,
  });
  const floor = await Floor.create({
    organization: org._id,
    property: prop._id,
    building: building._id,
    floorNumber: 1,
    label: '1st Floor',
  });
  const room = await Room.create({
    organization: org._id,
    property: prop._id,
    building: building._id,
    floor: floor._id,
    roomNumber: '101',
    sharingType: 'DOUBLE',
    capacity: 2,
    baseRentPaise: 600000,
  });
  const bed = await Bed.create({
    organization: org._id,
    property: prop._id,
    building: building._id,
    floor: floor._id,
    room: room._id,
    bedNumber: `${bedCode}-1`,
    monthlyRentPaise: 600000,
    status: BED_STATUS.OCCUPIED,
  });
  const resident = await Resident.create({
    organization: org._id,
    property: prop._id,
    user: residentUser._id,
    residentCode: `RES-${bedCode}`,
    fullName: residentUser.fullName,
    email: residentUser.email,
    phone: residentUser.phone,
    status: 'ACTIVE',
  });
  const stay = await Stay.create({
    stayNumber: `STY-${bedCode}`,
    organization: org._id,
    property: prop._id,
    building: building._id,
    floor: floor._id,
    room: room._id,
    bed: bed._id,
    resident: resident._id,
    user: residentUser._id,
    checkInDate: new Date(Date.now() - 5 * 864e5),
    expectedCheckoutDate: new Date(Date.now() + 25 * 864e5),
    monthlyRentPaise: 600000,
    securityDepositPaise: 600000,
    status: 'ACTIVE',
    activatedBy: owner._id,
    communityOptIn: true,
  });
  return { prop, building, floor, room, bed, resident, stay };
}

describe('Stage 4A: Elite-Only My Stay & Hostel Community Channel', () => {
  beforeAll(async () => {
    replSet = await MongoMemoryReplSet.create({
      replSet: { count: 1, name: 'rs0', storageEngine: 'wiredTiger' },
    });
    const uri = replSet.getUri('hostelzzz_stage4a_test');
    await mongoose.connect(uri);

    const plans = await SubscriptionPlan.insertMany(DEFAULT_PLAN_DEFINITIONS);
    proPlan = plans.find((p) => p.code === 'PRO');
    elitePlan = plans.find((p) => p.code === 'ELITE');

    const adminUser = await User.create({
      fullName: 'Stage4A Admin',
      email: 'admin.4a@hostelzzz.in',
      phone: '+919900110001',
      roles: [ROLES.SUPER_ADMIN],
      status: 'ACTIVE',
      isEmailVerified: true,
    });
    const ownerA = await User.create({
      fullName: 'Owner Alpha',
      email: 'owner.a@example.com',
      phone: '+919900110002',
      roles: [ROLES.OWNER],
      status: 'ACTIVE',
      isEmailVerified: true,
    });
    const ownerB = await User.create({
      fullName: 'Owner Beta',
      email: 'owner.b@example.com',
      phone: '+919900110003',
      roles: [ROLES.OWNER],
      status: 'ACTIVE',
      isEmailVerified: true,
    });
    r1User = await User.create({
      fullName: 'Resident One',
      email: 'r1@example.com',
      phone: '+919900110011',
      roles: [ROLES.CUSTOMER, ROLES.RESIDENT],
      status: 'ACTIVE',
    });
    const r2User = await User.create({
      fullName: 'Resident Two',
      email: 'r2@example.com',
      phone: '+919900110012',
      roles: [ROLES.CUSTOMER, ROLES.RESIDENT],
      status: 'ACTIVE',
    });
    const r3User = await User.create({
      fullName: 'Resident Other Hostel',
      email: 'r3@example.com',
      phone: '+919900110013',
      roles: [ROLES.CUSTOMER, ROLES.RESIDENT],
      status: 'ACTIVE',
    });
    const rProUser = await User.create({
      fullName: 'Resident Pro Hostel',
      email: 'rpro@example.com',
      phone: '+919900110014',
      roles: [ROLES.CUSTOMER, ROLES.RESIDENT],
      status: 'ACTIVE',
    });

    orgA = await Organization.create({
      name: 'Alpha Stays',
      slug: 'alpha-stays-4a',
      ownerUser: ownerA._id,
      contactEmail: 'owner.a@example.com',
      contactPhone: '+919900110002',
      address: { city: 'Visakhapatnam' },
    });
    const orgB = await Organization.create({
      name: 'Beta Stays',
      slug: 'beta-stays-4a',
      ownerUser: ownerB._id,
      contactEmail: 'owner.b@example.com',
      contactPhone: '+919900110003',
      address: { city: 'Hyderabad' },
    });

    await OrganizationMembership.create([
      { organization: orgA._id, user: ownerA._id, role: ROLES.OWNER, allProperties: true, status: 'ACTIVE' },
      { organization: orgB._id, user: ownerB._id, role: ROLES.OWNER, allProperties: true, status: 'ACTIVE' },
    ]);

    const setupA = await createPropertyWithStay({
      org: orgA,
      owner: ownerA,
      slug: 'alpha-elite-hostel',
      name: 'Alpha Elite Hostel',
      residentUser: r1User,
      bedCode: 'AE1',
    });
    hostelEliteA = setupA.prop;

    // Add second resident (r2) to Alpha Elite Hostel
    const r2Bed = await Bed.create({
      organization: orgA._id,
      property: hostelEliteA._id,
      building: setupA.building._id,
      floor: setupA.floor._id,
      room: setupA.room._id,
      bedNumber: 'AE1-2',
      monthlyRentPaise: 600000,
      status: BED_STATUS.OCCUPIED,
    });
    const r2Res = await Resident.create({
      organization: orgA._id,
      property: hostelEliteA._id,
      user: r2User._id,
      residentCode: 'RES-AE2',
      fullName: r2User.fullName,
      email: r2User.email,
      phone: r2User.phone,
      status: 'ACTIVE',
    });
    r2Stay = await Stay.create({
      stayNumber: 'STY-AE2',
      organization: orgA._id,
      property: hostelEliteA._id,
      building: setupA.building._id,
      floor: setupA.floor._id,
      room: setupA.room._id,
      bed: r2Bed._id,
      resident: r2Res._id,
      user: r2User._id,
      checkInDate: new Date(Date.now() - 3 * 864e5),
      expectedCheckoutDate: new Date(Date.now() + 27 * 864e5),
      monthlyRentPaise: 600000,
      securityDepositPaise: 600000,
      status: 'ACTIVE',
      activatedBy: ownerA._id,
      communityOptIn: true,
    });

    const setupPro = await createPropertyWithStay({
      org: orgA,
      owner: ownerA,
      slug: 'alpha-pro-hostel',
      name: 'Alpha Pro Hostel',
      residentUser: rProUser,
      bedCode: 'AP1',
    });
    hostelProA = setupPro.prop;

    const setupB = await createPropertyWithStay({
      org: orgB,
      owner: ownerB,
      slug: 'beta-elite-hostel',
      name: 'Beta Elite Hostel',
      residentUser: r3User,
      bedCode: 'BE1',
    });

    const now = new Date();
    const end = new Date(now.getTime() + 30 * 864e5);
    await Subscription.create([
      {
        organization: orgA._id,
        property: hostelEliteA._id,
        plan: elitePlan._id,
        billingCycle: 'MONTHLY',
        pricePaise: elitePlan.billingCycles.monthlyPaise,
        status: 'ACTIVE',
        currentPeriodStart: now,
        currentPeriodEnd: end,
      },
      {
        organization: orgA._id,
        property: hostelProA._id,
        plan: proPlan._id,
        billingCycle: 'MONTHLY',
        pricePaise: proPlan.billingCycles.monthlyPaise,
        status: 'ACTIVE',
        currentPeriodStart: now,
        currentPeriodEnd: end,
      },
      {
        organization: orgB._id,
        property: setupB.prop._id,
        plan: elitePlan._id,
        billingCycle: 'MONTHLY',
        pricePaise: elitePlan.billingCycles.monthlyPaise,
        status: 'ACTIVE',
        currentPeriodStart: now,
        currentPeriodEnd: end,
      },
    ]);

    await Announcement.create({
      organization: orgA._id,
      property: hostelProA._id,
      title: 'PRO_HIDDEN_ANN',
      body: 'Should not leak on PRO plan',
      audience: 'RESIDENTS',
      status: 'SENT',
      createdBy: ownerA._id,
    });

    adminToken = signAccessToken(adminUser);
    ownerAToken = signAccessToken(ownerA);
    r1Token = signAccessToken(r1User);
    r2Token = signAccessToken(r2User);
    r3Token = signAccessToken(r3User);
    rProToken = signAccessToken(rProUser);
  });

  afterAll(async () => {
    await mongoose.disconnect();
    if (replSet) await replSet.stop();
  });

  it('locks My Stay features softly for non-Elite (PRO) hostels without leaking Wi-Fi or announcements', async () => {
    const stayRes = await request(app)
      .get('/api/v1/stays/my-stay')
      .set('Authorization', `Bearer ${rProToken}`);
    expect(stayRes.status).toBe(200);
    expect(stayRes.body.data.activeStayDetails.eliteEnabled).toBe(false);
    expect(stayRes.body.data.activeStayDetails.wifiCredentials).toBeNull();
    expect(stayRes.body.data.activeStayDetails.announcements).toEqual([]);
    expect(stayRes.body.data.activeStayDetails.myStayLockedMessage).toContain('Elite');

    for (const reqCall of [
      request(app).get('/api/v1/food/menu').set('Authorization', `Bearer ${rProToken}`),
      request(app)
        .post('/api/v1/meal-rsvp')
        .set('Authorization', `Bearer ${rProToken}`)
        .send({ foodMenuId: new mongoose.Types.ObjectId().toString(), response: 'YES' }),
      request(app).get('/api/v1/complaints').set('Authorization', `Bearer ${rProToken}`),
      request(app).get('/api/v1/stays/channel').set('Authorization', `Bearer ${rProToken}`),
      request(app)
        .post('/api/v1/stays/channel/posts')
        .set('Authorization', `Bearer ${rProToken}`)
        .send({ body: 'Should be blocked on Pro' }),
    ]) {
      const res = await reqCall;
      expect(res.status).toBe(403);
      expect(res.body.code).toBe('ELITE_PLAN_REQUIRED');
    }

    // Owner cannot post to PRO hostel channel directly either
    const ownerProPost = await request(app)
      .post('/api/v1/owner/community/message')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-organization-id', orgA._id.toString())
      .send({ propertyId: hostelProA._id.toString(), text: 'Blocked Pro post' });
    expect(ownerProPost.status).toBe(403);
    expect(['ELITE_PLAN_REQUIRED', 'SUBSCRIPTION_ENTITLEMENT_REQUIRED']).toContain(ownerProPost.body.code);
  });

  it('delivers menu/RSVP, complaint alerts, channel post/pin/report/remove & isolates cross-hostel access', async () => {
    const today = new Date().toISOString().slice(0, 10);
    const menuRes = await request(app)
      .post('/api/v1/owner/food/menu')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-organization-id', orgA._id.toString())
      .send({
        propertyId: hostelEliteA._id.toString(),
        date: today,
        mealType: 'LUNCH',
        items: ['Dal', 'Rice', 'Curd'],
        startTime: '12:30',
        endTime: '14:30',
        rsvpCutoffAt: new Date(Date.now() + 6 * 3600 * 1000).toISOString(),
      });
    expect(menuRes.status).toBe(201);
    const menuId = menuRes.body.data.menu._id;

    const r1Menu = await request(app)
      .get(`/api/v1/food/menu?date=${today}`)
      .set('Authorization', `Bearer ${r1Token}`);
    expect(r1Menu.status).toBe(200);
    expect(r1Menu.body.data.menus.some((m) => m._id === menuId)).toBe(true);

    const r1Rsvp = await request(app)
      .post('/api/v1/meal-rsvp')
      .set('Authorization', `Bearer ${r1Token}`)
      .send({ foodMenuId: menuId, response: 'YES' });
    expect(r1Rsvp.status).toBe(200);

    const ownerFood = await request(app)
      .get(`/api/v1/owner/food?date=${today}`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-organization-id', orgA._id.toString());
    expect(ownerFood.status).toBe(200);
    const lunchProd = ownerFood.body.data.productions.find((p) => String(p.foodMenu) === String(menuId));
    expect(lunchProd?.yesCount).toBe(1);

    // Complaint lifecycle -> Resident receives real DB notification
    const cmpRes = await request(app)
      .post('/api/v1/complaints')
      .set('Authorization', `Bearer ${r1Token}`)
      .send({
        category: 'Electrical',
        priority: 'HIGH',
        title: 'Ceiling fan making noise',
        description: 'Fan in room 101 wobbles on high speed and needs electrician inspection.',
      });
    expect(cmpRes.status).toBe(201);
    const cmpId = cmpRes.body.data.complaint._id;

    const updCmp = await request(app)
      .patch(`/api/v1/owner/complaints/${cmpId}`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-organization-id', orgA._id.toString())
      .send({ status: 'IN_PROGRESS', resolutionNotes: 'Electrician assigned' });
    expect(updCmp.status).toBe(200);

    const alertDoc = await Notification.findOne({
      user: r1User._id,
      type: 'COMPLAINT',
      actionUrl: `/my-stay/complaints/${cmpId}`,
    });
    expect(alertDoc).toBeTruthy();

    // Owner posts to Elite hostel channel -> R1 & R2 see it
    const ownerPost = await request(app)
      .post('/api/v1/owner/community/message')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-organization-id', orgA._id.toString())
      .send({ propertyId: hostelEliteA._id.toString(), text: 'Sunday terrace cleanup at 10 AM!' });
    expect(ownerPost.status).toBe(201);
    expect(ownerPost.body.data.post.authorRole).toBe('OWNER');

    const r2Chan = await request(app)
      .get('/api/v1/stays/channel')
      .set('Authorization', `Bearer ${r2Token}`);
    expect(r2Chan.status).toBe(200);
    expect(r2Chan.body.data.posts.some((p) => p.body === 'Sunday terrace cleanup at 10 AM!')).toBe(true);
    const channelConvId = r2Chan.body.data.conversationId;

    // Resident R1 posts -> Owner pins -> R2 reports -> Appears in Owner & Super Admin moderation -> Owner removes
    const r1Post = await request(app)
      .post('/api/v1/stays/channel/posts')
      .set('Authorization', `Bearer ${r1Token}`)
      .send({ body: 'Looking for a badminton partner tonight' });
    expect(r1Post.status).toBe(201);
    const r1PostId = r1Post.body.data.post._id;

    const pinRes = await request(app)
      .patch(`/api/v1/owner/community/messages/${r1PostId}/pin`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-organization-id', orgA._id.toString())
      .send({ isPinned: true });
    expect(pinRes.status).toBe(200);
    expect(pinRes.body.data.message.isPinned).toBe(true);

    const reportRes = await request(app)
      .post(`/api/v1/stays/channel/posts/${r1PostId}/report`)
      .set('Authorization', `Bearer ${r2Token}`)
      .send({ reason: 'Spam or unwanted promotion' });
    expect(reportRes.status).toBe(201);

    const ownerComm = await request(app)
      .get('/api/v1/owner/community')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-organization-id', orgA._id.toString());
    expect(ownerComm.status).toBe(200);
    expect(ownerComm.body.data.reports.length).toBeGreaterThanOrEqual(1);
    expect(ownerComm.body.data.channelPosts[0]._id).toBe(r1PostId); // pinned first

    const adminMod = await request(app)
      .get('/api/v1/admin/community-moderation')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminMod.status).toBe(200);
    expect(adminMod.body.data.reports.some((rep) => String(rep.message?._id || rep.message) === String(r1PostId))).toBe(true);

    // Cross-hostel isolation: R3 (Beta Elite Hostel) CANNOT read/post/report in Alpha Elite Hostel
    const r3Read = await request(app)
      .get(`/api/v1/stays/channel?propertyId=${hostelEliteA._id}`)
      .set('Authorization', `Bearer ${r3Token}`);
    expect(r3Read.status).toBe(403);
    expect(r3Read.body.code).toBe('OTHER_HOSTEL_FORBIDDEN');

    const r3ConvRead = await request(app)
      .get(`/api/v1/messages/${channelConvId}`)
      .set('Authorization', `Bearer ${r3Token}`);
    expect(r3ConvRead.status).toBe(403);

    const r3Post = await request(app)
      .post('/api/v1/stays/channel/posts')
      .set('Authorization', `Bearer ${r3Token}`)
      .send({ body: 'Intrusion post', propertyId: hostelEliteA._id.toString() });
    expect(r3Post.status).toBe(403);

    const r3Report = await request(app)
      .post(`/api/v1/stays/channel/posts/${r1PostId}/report`)
      .set('Authorization', `Bearer ${r3Token}`)
      .send({ reason: 'Cross-hostel report' });
    expect(r3Report.status).toBe(403);

    // Owner removes post -> hidden from feed, retained in DB
    const delRes = await request(app)
      .delete(`/api/v1/owner/community/messages/${r1PostId}`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-organization-id', orgA._id.toString());
    expect(delRes.status).toBe(200);

    const afterRemove = await request(app)
      .get('/api/v1/stays/channel')
      .set('Authorization', `Bearer ${r1Token}`);
    expect(afterRemove.body.data.posts.some((p) => p._id === r1PostId)).toBe(false);
    const dbMsg = await Message.findById(r1PostId).lean();
    expect(dbMsg?.isHiddenByModeration).toBe(true);
  });

  it('ends active My Stay/channel access on checkout while preserving past stay history', async () => {
    await Stay.findByIdAndUpdate(r2Stay._id, {
      $set: { status: 'COMPLETED', actualCheckoutDate: new Date() },
    });

    const chanRes = await request(app)
      .get('/api/v1/stays/channel')
      .set('Authorization', `Bearer ${r2Token}`);
    expect(chanRes.status).toBe(403);
    expect(chanRes.body.code).toBe('ACTIVE_STAY_REQUIRED');

    const foodRes = await request(app)
      .get('/api/v1/food/menu')
      .set('Authorization', `Bearer ${r2Token}`);
    expect(foodRes.status).toBe(403);

    const overviewRes = await request(app)
      .get('/api/v1/stays/my-stay')
      .set('Authorization', `Bearer ${r2Token}`);
    expect(overviewRes.status).toBe(200);
    expect(overviewRes.body.data.activeStayDetails).toBeNull();
    expect(overviewRes.body.data.pastStays.some((s) => s._id === r2Stay._id.toString())).toBe(true);
  });

  it('locks Elite features when downgraded from Elite to Pro while keeping all DB records', async () => {
    await Subscription.findOneAndUpdate(
      { property: hostelEliteA._id },
      { $set: { plan: proPlan._id, pricePaise: proPlan.billingCycles.monthlyPaise } }
    );

    for (const url of ['/api/v1/food/menu', '/api/v1/complaints', '/api/v1/stays/channel']) {
      const res = await request(app).get(url).set('Authorization', `Bearer ${r1Token}`);
      expect(res.status).toBe(403);
      expect(res.body.code).toBe('ELITE_PLAN_REQUIRED');
    }

    const ownerComm = await request(app)
      .get('/api/v1/owner/community')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-organization-id', orgA._id.toString());
    expect(ownerComm.status).toBe(403);

    // Data preserved in MongoDB!
    const [menus, rsvps, complaints, messages] = await Promise.all([
      FoodMenu.countDocuments({ property: hostelEliteA._id }),
      MealRSVP.countDocuments({ property: hostelEliteA._id }),
      Complaint.countDocuments({ property: hostelEliteA._id }),
      Message.countDocuments({ property: hostelEliteA._id }),
    ]);
    expect(menus).toBeGreaterThanOrEqual(1);
    expect(rsvps).toBeGreaterThanOrEqual(1);
    expect(complaints).toBeGreaterThanOrEqual(1);
    expect(messages).toBeGreaterThanOrEqual(2);
  });
});
