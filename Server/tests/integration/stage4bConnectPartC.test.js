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
import ConnectConversation from '../../src/models/ConnectConversation.js';
import ConnectMessage from '../../src/models/ConnectMessage.js';
import Notification from '../../src/models/Notification.js';
import { ROLES } from '../../src/constants/index.js';
import { signAccessToken } from '../../src/utils/security.js';
import {
  decryptGroupMessage,
  encryptGroupMessage,
  generateGroupSymmetricKey,
  generateIdentityKeyPair,
  unwrapGroupKey,
  wrapGroupKeyForMember,
} from '../../../client/src/utils/connectE2ee.js';

let replSet;
let adminToken;
let alice;
let bob;
let charlie;
let stranger;
let aliceToken;
let bobToken;
let charlieToken;
let aliceKeys;
let bobKeys;
let charlieKeys;

async function setupAdult(user, keyPair) {
  const token = signAccessToken(user);
  await request(app).post('/api/v1/connect/confirm-age').set('Authorization', `Bearer ${token}`).expect(200);
  await request(app)
    .patch('/api/v1/connect/profile')
    .set('Authorization', `Bearer ${token}`)
    .send({ discoveryEnabled: true })
    .expect(200);
  await request(app)
    .put('/api/v1/connect/location')
    .set('Authorization', `Bearer ${token}`)
    .send({ presetKey: 'vizag-mvp' })
    .expect(200);
  await request(app)
    .put('/api/v1/connect/keys')
    .set('Authorization', `Bearer ${token}`)
    .send({ publicKey: keyPair.publicKeyJwk })
    .expect(200);
  return token;
}

async function connectPair(fromToken, toUser, toToken) {
  const reqRes = await request(app)
    .post('/api/v1/connect/requests')
    .set('Authorization', `Bearer ${fromToken}`)
    .send({ toUserId: toUser._id.toString() });
  expect(reqRes.status).toBe(201);
  await request(app)
    .post(`/api/v1/connect/requests/${reqRes.body.data.request._id}/accept`)
    .set('Authorization', `Bearer ${toToken}`)
    .expect(200);
}

describe('Stage 4B Connect Part C: E2EE Groups, Member Management, Key Rotation & Reporting', () => {
  beforeAll(async () => {
    replSet = await MongoMemoryReplSet.create({
      replSet: { count: 1, name: 'rs0', storageEngine: 'wiredTiger' },
    });
    const uri = replSet.getUri('hostelzzz_stage4b_partc_test');
    await mongoose.connect(uri);
    await ConnectProfile.syncIndexes();

    const admin = await User.create({
      fullName: 'Group Admin',
      email: 'admin.4bc@hostelzzz.in',
      phone: '+919600001000',
      roles: [ROLES.SUPER_ADMIN],
      status: 'ACTIVE',
    });
    adminToken = signAccessToken(admin);

    alice = await User.create({ fullName: 'Alice 4BC', email: 'alice.4bc@example.com', phone: '+919600001001', roles: [ROLES.CUSTOMER], status: 'ACTIVE' });
    bob = await User.create({ fullName: 'Bob 4BC', email: 'bob.4bc@example.com', phone: '+919600001002', roles: [ROLES.CUSTOMER], status: 'ACTIVE' });
    charlie = await User.create({ fullName: 'Charlie 4BC', email: 'charlie.4bc@example.com', phone: '+919600001003', roles: [ROLES.CUSTOMER], status: 'ACTIVE' });
    stranger = await User.create({ fullName: 'Stranger 4BC', email: 'stranger.4bc@example.com', phone: '+919600001004', roles: [ROLES.CUSTOMER], status: 'ACTIVE' });

    aliceKeys = await generateIdentityKeyPair();
    bobKeys = await generateIdentityKeyPair();
    charlieKeys = await generateIdentityKeyPair();
    const strangerKeys = await generateIdentityKeyPair();

    aliceToken = await setupAdult(alice, aliceKeys);
    bobToken = await setupAdult(bob, bobKeys);
    charlieToken = await setupAdult(charlie, charlieKeys);
    await setupAdult(stranger, strangerKeys);

    // Connect Alice <-> Bob and Alice <-> Charlie (NOT Stranger)
    await connectPair(aliceToken, bob, bobToken);
    await connectPair(aliceToken, charlie, charlieToken);
  });

  afterAll(async () => {
    await mongoose.disconnect();
    if (replSet) await replSet.stop();
  });

  it('rejects creating a group with non-accepted users and manages full E2EE group lifecycle with key rotation & reporting', async () => {
    // 1. Stranger is NOT an accepted connection -> 403 CONNECTION_REQUIRED
    const badGroup = await request(app)
      .post('/api/v1/connect/groups')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({ title: 'Bad Group', memberUserIds: [stranger._id.toString()], groupKeyBundles: [] });
    expect(badGroup.status).toBe(403);
    expect(badGroup.body.code).toBe('CONNECTION_REQUIRED');

    // 2. Create E2EE group with Alice, Bob & Charlie
    const v1 = await generateGroupSymmetricKey();
    const v1Bundles = [
      { user: alice._id.toString(), ...(await wrapGroupKeyForMember(v1.rawKeyBytes, aliceKeys.privateKeyJwk, aliceKeys.publicKeyJwk, aliceKeys.publicKeyJwk)) },
      { user: bob._id.toString(), ...(await wrapGroupKeyForMember(v1.rawKeyBytes, aliceKeys.privateKeyJwk, aliceKeys.publicKeyJwk, bobKeys.publicKeyJwk)) },
      { user: charlie._id.toString(), ...(await wrapGroupKeyForMember(v1.rawKeyBytes, aliceKeys.privateKeyJwk, aliceKeys.publicKeyJwk, charlieKeys.publicKeyJwk)) },
    ];
    const createRes = await request(app)
      .post('/api/v1/connect/groups')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({
        title: 'Vizag Badminton Crew',
        memberUserIds: [bob._id.toString(), charlie._id.toString()],
        groupKeyBundles: v1Bundles,
      });
    expect(createRes.status).toBe(201);
    const groupId = createRes.body.data.group.conversationId;

    // 3. Exchange v1 encrypted group message -> DB stores ciphertext only
    const msgV1 = await encryptGroupMessage('Match at 7 PM!', v1.cryptoKey, aliceKeys.publicKeyJwk, 1);
    const sendV1 = await request(app)
      .post(`/api/v1/connect/chats/${groupId}/messages`)
      .set('Authorization', `Bearer ${aliceToken}`)
      .send(msgV1);
    expect(sendV1.status).toBe(201);
    const dbMsg = await ConnectMessage.findById(sendV1.body.data.message._id).lean();
    expect(dbMsg.ciphertext).not.toContain('Match');

    const bobAlert = await Notification.findOne({ user: bob._id, title: 'New message in Vizag Badminton Crew' });
    expect(bobAlert).toBeTruthy();

    const charlieFetch = await request(app)
      .get(`/api/v1/connect/chats/${groupId}/messages`)
      .set('Authorization', `Bearer ${charlieToken}`);
    expect(charlieFetch.status).toBe(200);
    const charlieV1Key = await unwrapGroupKey(charlieFetch.body.data.myKeyBundles[0], charlieKeys.privateKeyJwk);
    expect(await decryptGroupMessage(charlieFetch.body.data.messages[0], charlieV1Key)).toEqual({
      ok: true,
      text: 'Match at 7 PM!',
    });

    // 4. Non-admin Bob cannot remove Charlie
    const nonAdminRemove = await request(app)
      .delete(`/api/v1/connect/groups/${groupId}/members/${charlie._id}`)
      .set('Authorization', `Bearer ${bobToken}`)
      .send({});
    expect(nonAdminRemove.status).toBe(403);
    expect(nonAdminRemove.body.code).toBe('ONLY_GROUP_ADMIN');

    // 5. Admin Alice removes Charlie & rotates to v2 wrapped for Alice & Bob ONLY
    const v2 = await generateGroupSymmetricKey();
    const v2Bundles = [
      { user: alice._id.toString(), ...(await wrapGroupKeyForMember(v2.rawKeyBytes, aliceKeys.privateKeyJwk, aliceKeys.publicKeyJwk, aliceKeys.publicKeyJwk)) },
      { user: bob._id.toString(), ...(await wrapGroupKeyForMember(v2.rawKeyBytes, aliceKeys.privateKeyJwk, aliceKeys.publicKeyJwk, bobKeys.publicKeyJwk)) },
    ];
    const remRes = await request(app)
      .delete(`/api/v1/connect/groups/${groupId}/members/${charlie._id}`)
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({ rotatedKeyBundles: v2Bundles });
    expect(remRes.status).toBe(200);
    expect(remRes.body.data.group.groupKeyVersion).toBe(2);

    // Charlie locked out & bundles purged
    const charlieDenied = await request(app)
      .get(`/api/v1/connect/chats/${groupId}/messages`)
      .set('Authorization', `Bearer ${charlieToken}`);
    expect(charlieDenied.status).toBe(403);
    const dbConv = await ConnectConversation.findById(groupId).lean();
    expect(dbConv.groupKeyBundles.some((b) => String(b.user) === String(charlie._id))).toBe(false);

    // Post-rotation v2 message decrypts for Bob but NOT for Charlie's old v1 key
    const msgV2 = await encryptGroupMessage('Court changed to MVP Arena', v2.cryptoKey, aliceKeys.publicKeyJwk, 2);
    await request(app)
      .post(`/api/v1/connect/chats/${groupId}/messages`)
      .set('Authorization', `Bearer ${aliceToken}`)
      .send(msgV2)
      .expect(201);
    const bobFetchV2 = await request(app)
      .get(`/api/v1/connect/chats/${groupId}/messages`)
      .set('Authorization', `Bearer ${bobToken}`);
    const bobV2Bundle = bobFetchV2.body.data.myKeyBundles.find((b) => b.keyVersion === 2);
    const bobV2Key = await unwrapGroupKey(bobV2Bundle, bobKeys.privateKeyJwk);
    expect(await decryptGroupMessage(bobFetchV2.body.data.messages[1], bobV2Key)).toEqual({
      ok: true,
      text: 'Court changed to MVP Arena',
    });
    expect((await decryptGroupMessage(msgV2, charlieV1Key)).ok).toBe(false);

    // 6. Bob reports group -> appears in Super Admin moderation with group title
    const repRes = await request(app)
      .post(`/api/v1/connect/groups/${groupId}/report`)
      .set('Authorization', `Bearer ${bobToken}`)
      .send({ reason: 'Spam or scam group' });
    expect(repRes.status).toBe(201);

    const modList = await request(app)
      .get('/api/v1/admin/community-moderation')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(modList.status).toBe(200);
    const found = modList.body.data.reports.find((r) => String(r._id) === String(repRes.body.data.report._id));
    expect(found).toBeTruthy();
    expect(found.targetType).toBe('GROUP');
    expect(found.propertyName).toBe('Connect Group: Vizag Badminton Crew');

    // 7. Creator Alice leaves -> Bob becomes admin; Bob leaves -> group becomes inactive
    await request(app)
      .post(`/api/v1/connect/groups/${groupId}/leave`)
      .set('Authorization', `Bearer ${aliceToken}`)
      .expect(200);
    const midConv = await ConnectConversation.findById(groupId).lean();
    expect(midConv.admins.map(String)).toContain(String(bob._id));

    await request(app)
      .post(`/api/v1/connect/groups/${groupId}/leave`)
      .set('Authorization', `Bearer ${bobToken}`)
      .expect(200);
    const finalConv = await ConnectConversation.findById(groupId).lean();
    expect(finalConv.isActive).toBe(false);
  });
});
