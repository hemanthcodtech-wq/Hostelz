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
import ConnectProfile from '../../src/models/ConnectProfile.js';
import ConnectBlock from '../../src/models/ConnectBlock.js';
import Organization from '../../src/models/Organization.js';
import Property from '../../src/models/Property.js';
import Building from '../../src/models/Building.js';
import Floor from '../../src/models/Floor.js';
import Room from '../../src/models/Room.js';
import Bed from '../../src/models/Bed.js';
import Resident from '../../src/models/Resident.js';
import Stay from '../../src/models/Stay.js';
import { BED_STATUS, ROLES } from '../../src/constants/index.js';
import { signAccessToken } from '../../src/utils/security.js';
import { snapToRoughGrid } from '../../src/utils/connectGeo.js';

let replSet;
let alice;
let bob;
let charlie;
let farUser;
let aliceToken;
let bobToken;
let charlieToken;
let farToken;

describe('Stage 4B Connect Part A: 18+ Profile, Privacy Switches & Rough-Area Nearby Discovery', () => {
  beforeAll(async () => {
    replSet = await MongoMemoryReplSet.create({
      replSet: { count: 1, name: 'rs0', storageEngine: 'wiredTiger' },
    });
    const uri = replSet.getUri('hostelzzz_stage4b_parta_test');
    await mongoose.connect(uri);
    await ConnectProfile.syncIndexes();

    const ownerUser = await User.create({
      fullName: 'Vizag Host',
      email: 'host.4ba@example.com',
      phone: '+919800001000',
      roles: [ROLES.OWNER],
      status: 'ACTIVE',
    });
    alice = await User.create({
      fullName: 'Alice Vizag',
      email: 'alice.4ba@example.com',
      phone: '+919800001001',
      avatarUrl: 'https://example.com/alice.jpg',
      roles: [ROLES.CUSTOMER],
      status: 'ACTIVE',
    });
    bob = await User.create({
      fullName: 'Bob Vizag',
      email: 'bob.4ba@example.com',
      phone: '+919800001002',
      avatarUrl: 'https://example.com/bob.jpg',
      roles: [ROLES.CUSTOMER, ROLES.RESIDENT],
      status: 'ACTIVE',
    });
    charlie = await User.create({
      fullName: 'Charlie Blocked',
      email: 'charlie.4ba@example.com',
      phone: '+919800001003',
      avatarUrl: 'https://example.com/charlie.jpg',
      roles: [ROLES.CUSTOMER],
      status: 'ACTIVE',
    });
    farUser = await User.create({
      fullName: 'Far Hyderabad',
      email: 'far.4ba@example.com',
      phone: '+919800001004',
      roles: [ROLES.CUSTOMER],
      status: 'ACTIVE',
    });

    // Give Bob an active stay so hostel-name privacy switch can be tested
    const org = await Organization.create({
      name: 'Seaside Stays',
      slug: 'seaside-stays-4ba',
      ownerUser: ownerUser._id,
      contactEmail: 'host.4ba@example.com',
      contactPhone: '+919800001000',
      address: { city: 'Visakhapatnam' },
    });
    const prop = await Property.create({
      organization: org._id,
      name: 'Seaside Residency MVP',
      slug: 'seaside-residency-mvp-4ba',
      propertyType: 'HOSTEL',
      genderEligibility: 'UNISEX',
      city: 'Visakhapatnam',
      locality: 'MVP Colony',
      addressLine: '10 Beach Rd',
      startingRentPaise: 650000,
      isPublished: true,
      isVerified: true,
      status: 'ACTIVE',
    });
    const building = await Building.create({
      organization: org._id,
      property: prop._id,
      name: 'A Block',
      code: 'A4B',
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
      baseRentPaise: 650000,
    });
    const bed = await Bed.create({
      organization: org._id,
      property: prop._id,
      building: building._id,
      floor: floor._id,
      room: room._id,
      bedNumber: '4BA-1',
      monthlyRentPaise: 650000,
      status: BED_STATUS.OCCUPIED,
    });
    const resident = await Resident.create({
      organization: org._id,
      property: prop._id,
      user: bob._id,
      residentCode: 'RES-4BA-BOB',
      fullName: bob.fullName,
      email: bob.email,
      phone: bob.phone,
      status: 'ACTIVE',
    });
    await Stay.create({
      stayNumber: 'STY-4BA-BOB',
      organization: org._id,
      property: prop._id,
      building: building._id,
      floor: floor._id,
      room: room._id,
      bed: bed._id,
      resident: resident._id,
      user: bob._id,
      checkInDate: new Date(Date.now() - 864e5),
      expectedCheckoutDate: new Date(Date.now() + 29 * 864e5),
      monthlyRentPaise: 650000,
      status: 'ACTIVE',
      activatedBy: ownerUser._id,
    });

    aliceToken = signAccessToken(alice);
    bobToken = signAccessToken(bob);
    charlieToken = signAccessToken(charlie);
    farToken = signAccessToken(farUser);
  });

  afterAll(async () => {
    await mongoose.disconnect();
    if (replSet) await replSet.stop();
  });

  it('defaults Discovery and Hostel Name to OFF and enforces 18+ confirmation', async () => {
    const profRes = await request(app)
      .get('/api/v1/connect/profile')
      .set('Authorization', `Bearer ${aliceToken}`);
    expect(profRes.status).toBe(200);
    expect(profRes.body.data.profile.ageConfirmed18Plus).toBe(false);
    expect(profRes.body.data.profile.discoveryEnabled).toBe(false);
    expect(profRes.body.data.profile.showHostelName).toBe(false);
    expect(profRes.body.data.profile.hasLocation).toBe(false);
    expect(profRes.body.data.profile.roughLocation).toBeUndefined();
    expect(profRes.body.data.areaPresets[0].city).toBe('Visakhapatnam');
    expect(profRes.body.data.areaPresets[0].lat).toBeUndefined();

    const blockedNearby = await request(app)
      .get('/api/v1/connect/nearby')
      .set('Authorization', `Bearer ${aliceToken}`);
    expect(blockedNearby.status).toBe(403);
    expect(blockedNearby.body.code).toBe('ADULT_AGE_REQUIRED');

    const blockedEnable = await request(app)
      .patch('/api/v1/connect/profile')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({ discoveryEnabled: true });
    expect(blockedEnable.status).toBe(403);
    expect(blockedEnable.body.code).toBe('ADULT_AGE_REQUIRED');

    const blockedLoc = await request(app)
      .put('/api/v1/connect/location')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({ presetKey: 'vizag-mvp' });
    expect(blockedLoc.status).toBe(403);
    expect(blockedLoc.body.code).toBe('ADULT_AGE_REQUIRED');
  });

  it('snaps raw GPS coordinates to rough grid and never exposes coordinates or PII', async () => {
    await request(app).post('/api/v1/connect/confirm-age').set('Authorization', `Bearer ${aliceToken}`).expect(200);
    await request(app).post('/api/v1/connect/confirm-age').set('Authorization', `Bearer ${bobToken}`).expect(200);
    await request(app).post('/api/v1/connect/confirm-age').set('Authorization', `Bearer ${charlieToken}`).expect(200);
    await request(app).post('/api/v1/connect/confirm-age').set('Authorization', `Bearer ${farToken}`).expect(200);

    const exactLat = 17.744871;
    const exactLng = 83.336429;
    const expectedSnapped = snapToRoughGrid(exactLat, exactLng);

    const locRes = await request(app)
      .put('/api/v1/connect/location')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({ lat: exactLat, lng: exactLng, areaLabel: 'MVP Colony', city: 'Visakhapatnam' });
    expect(locRes.status).toBe(200);
    expect(locRes.body.data.profile.hasLocation).toBe(true);
    expect(locRes.body.data.profile.roughLocation).toBeUndefined();
    expect(locRes.body.data.profile.lat).toBeUndefined();
    expect(locRes.body.data.profile.lng).toBeUndefined();

    const dbAlice = await ConnectProfile.findOne({ user: alice._id }).lean();
    expect(dbAlice.roughLocation.coordinates).toEqual(expectedSnapped.coordinates);
    expect(dbAlice.roughLocation.coordinates[1]).not.toBe(exactLat);
    expect(dbAlice.roughLocation.coordinates[0]).not.toBe(exactLng);

    // Bob nearby (same snapped cell), Charlie nearby (will be blocked), Far user in Hyderabad
    await request(app)
      .put('/api/v1/connect/location')
      .set('Authorization', `Bearer ${bobToken}`)
      .send({ presetKey: 'vizag-mvp' })
      .expect(200);
    await request(app)
      .put('/api/v1/connect/location')
      .set('Authorization', `Bearer ${charlieToken}`)
      .send({ presetKey: 'vizag-mvp' })
      .expect(200);
    await request(app)
      .put('/api/v1/connect/location')
      .set('Authorization', `Bearer ${farToken}`)
      .send({ presetKey: 'hyd-madhapur' })
      .expect(200);

    // Discovery OFF returns empty even with location set
    const offRes = await request(app)
      .get('/api/v1/connect/nearby')
      .set('Authorization', `Bearer ${aliceToken}`);
    expect(offRes.status).toBe(200);
    expect(offRes.body.data.discoveryEnabled).toBe(false);
    expect(offRes.body.data.people).toEqual([]);

    // Enable discovery & set profiles
    await request(app)
      .patch('/api/v1/connect/profile')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({ discoveryEnabled: true, bio: 'Alice here', interests: ['Badminton'] })
      .expect(200);
    await request(app)
      .patch('/api/v1/connect/profile')
      .set('Authorization', `Bearer ${bobToken}`)
      .send({
        discoveryEnabled: true,
        bio: 'Software dev into badminton',
        interests: ['Badminton', 'Coding'],
        showPhoto: false,
        showBio: false,
        showInterests: true,
        showHostelName: false,
      })
      .expect(200);
    await request(app)
      .patch('/api/v1/connect/profile')
      .set('Authorization', `Bearer ${charlieToken}`)
      .send({ discoveryEnabled: true, interests: ['Music'] })
      .expect(200);
    await request(app)
      .patch('/api/v1/connect/profile')
      .set('Authorization', `Bearer ${farToken}`)
      .send({ discoveryEnabled: true, interests: ['Badminton'] })
      .expect(200);

    // Block Charlie mutually
    await ConnectBlock.create({ blocker: alice._id, blocked: charlie._id, reason: 'Test block' });

    const nearRes = await request(app)
      .get('/api/v1/connect/nearby?maxDistanceKm=10')
      .set('Authorization', `Bearer ${aliceToken}`);
    expect(nearRes.status).toBe(200);
    expect(nearRes.body.data.people).toHaveLength(1);

    const seenBob = nearRes.body.data.people[0];
    expect(seenBob.userId).toBe(bob._id.toString());
    expect(seenBob.fullName).toBe('Bob Vizag');
    expect(seenBob.avatarUrl).toBe(''); // showPhoto OFF
    expect(seenBob.bio).toBe(''); // showBio OFF
    expect(seenBob.interests).toEqual(['Badminton', 'Coding']); // showInterests ON
    expect(seenBob.hostelName).toBe(''); // showHostelName OFF
    expect(seenBob.distanceLabel).toBe('within 1 km');
    // Strict zero leakage of coordinates, exact distance, email, phone
    expect(seenBob.email).toBeUndefined();
    expect(seenBob.phone).toBeUndefined();
    expect(seenBob.lat).toBeUndefined();
    expect(seenBob.lng).toBeUndefined();
    expect(seenBob.coordinates).toBeUndefined();
    expect(seenBob.roughLocation).toBeUndefined();
    expect(seenBob.distanceKm).toBeUndefined();

    // Charlie also cannot see Alice (mutual block exclusion)
    const charlieNear = await request(app)
      .get('/api/v1/connect/nearby?maxDistanceKm=10')
      .set('Authorization', `Bearer ${charlieToken}`);
    expect(charlieNear.status).toBe(200);
    expect(charlieNear.body.data.people.some((p) => p.userId === alice._id.toString())).toBe(false);

    // Turning showHostelName ON reveals hostel name only (no room/bed)
    await request(app)
      .patch('/api/v1/connect/profile')
      .set('Authorization', `Bearer ${bobToken}`)
      .send({ showHostelName: true })
      .expect(200);

    const nearWithHostel = await request(app)
      .get('/api/v1/connect/nearby?maxDistanceKm=10&interest=badminton')
      .set('Authorization', `Bearer ${aliceToken}`);
    expect(nearWithHostel.status).toBe(200);
    expect(nearWithHostel.body.data.people[0].hostelName).toBe('Seaside Residency MVP');
    expect(nearWithHostel.body.data.people[0].roomNumber).toBeUndefined();
    expect(nearWithHostel.body.data.people[0].bedNumber).toBeUndefined();
  });

  it('removes location cleanly and disables discovery on DELETE /connect/location', async () => {
    const delRes = await request(app)
      .delete('/api/v1/connect/location')
      .set('Authorization', `Bearer ${aliceToken}`);
    expect(delRes.status).toBe(200);
    expect(delRes.body.data.profile.hasLocation).toBe(false);
    expect(delRes.body.data.profile.discoveryEnabled).toBe(false);

    const dbAlice = await ConnectProfile.findOne({ user: alice._id }).lean();
    expect(dbAlice.roughLocation).toBeUndefined();
  });
});
