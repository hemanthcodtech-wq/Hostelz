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
  decryptDirectMessage,
  encryptDirectMessage,
  generateIdentityKeyPair,
} from '../../../client/src/utils/connectE2ee.js';

let replSet;
let adminToken;
let alice;
let bob;
let aliceToken;
let bobToken;
let aliceKeys;
let bobKeys;
const extraTokens = [];
const extraUsers = [];

async function setupAdultUser(user, presetKey = 'vizag-mvp') {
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
    .send({ presetKey })
    .expect(200);
  return token;
}

describe('Stage 4B Connect Part B: Requests, Rate Limits, E2EE 1-to-1 Chat, Block & Moderation', () => {
  beforeAll(async () => {
    replSet = await MongoMemoryReplSet.create({
      replSet: { count: 1, name: 'rs0', storageEngine: 'wiredTiger' },
    });
    const uri = replSet.getUri('hostelzzz_stage4b_partb_test');
    await mongoose.connect(uri);
    await ConnectProfile.syncIndexes();

    const admin = await User.create({
      fullName: 'Safety Admin',
      email: 'admin.4bb@hostelzzz.in',
      phone: '+919700001000',
      roles: [ROLES.SUPER_ADMIN],
      status: 'ACTIVE',
    });
    adminToken = signAccessToken(admin);

    alice = await User.create({
      fullName: 'Alice 4BB',
      email: 'alice.4bb@example.com',
      phone: '+919700001001',
      roles: [ROLES.CUSTOMER],
      status: 'ACTIVE',
    });
    bob = await User.create({
      fullName: 'Bob 4BB',
      email: 'bob.4bb@example.com',
      phone: '+919700001002',
      roles: [ROLES.CUSTOMER],
      status: 'ACTIVE',
    });

    aliceToken = await setupAdultUser(alice);
    bobToken = await setupAdultUser(bob);

    for (let i = 0; i < 6; i += 1) {
      const u = await User.create({
        fullName: `Peer ${i}`,
        email: `peer${i}.4bb@example.com`,
        phone: `+91970000110${i}`,
        roles: [ROLES.CUSTOMER],
        status: 'ACTIVE',
      });
      extraUsers.push(u);
      extraTokens.push(await setupAdultUser(u));
    }

    aliceKeys = await generateIdentityKeyPair();
    bobKeys = await generateIdentityKeyPair();
  });

  afterAll(async () => {
    await mongoose.disconnect();
    if (replSet) await replSet.stop();
  });

  it('rejects private key uploads, blocks chat before accept, enforces cancel/decline/accept & new-account daily limit', async () => {
    // Private key field `d` MUST be rejected
    const badKey = await request(app)
      .put('/api/v1/connect/keys')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({ publicKey: aliceKeys.privateKeyJwk });
    expect(badKey.status).toBe(400);
    expect(badKey.body.code).toBe('INVALID_PUBLIC_KEY');

    await request(app)
      .put('/api/v1/connect/keys')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({ publicKey: aliceKeys.publicKeyJwk })
      .expect(200);
    await request(app)
      .put('/api/v1/connect/keys')
      .set('Authorization', `Bearer ${bobToken}`)
      .send({ publicKey: bobKeys.publicKeyJwk })
      .expect(200);

    // No chat before accept
    const noChat = await request(app)
      .post('/api/v1/connect/chats/direct')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({ peerUserId: bob._id.toString() });
    expect(noChat.status).toBe(403);
    expect(noChat.body.code).toBe('CONNECTION_REQUIRED');

    // Send & Cancel
    const req1 = await request(app)
      .post('/api/v1/connect/requests')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({ toUserId: bob._id.toString(), note: 'Hey neighbor!' });
    expect(req1.status).toBe(201);
    const bobNotif = await Notification.findOne({ user: bob._id, title: 'New Connect request' });
    expect(bobNotif).toBeTruthy();

    await request(app)
      .post(`/api/v1/connect/requests/${req1.body.data.request._id}/cancel`)
      .set('Authorization', `Bearer ${aliceToken}`)
      .expect(200);

    // Send & Decline (uses 2nd of 5 daily quota)
    const req2 = await request(app)
      .post('/api/v1/connect/requests')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({ toUserId: bob._id.toString() });
    expect(req2.status).toBe(201);
    await request(app)
      .post(`/api/v1/connect/requests/${req2.body.data.request._id}/decline`)
      .set('Authorization', `Bearer ${bobToken}`)
      .expect(200);

    // Send 3 more (total 5) -> 6th MUST hit 429 DAILY_REQUEST_LIMIT_REACHED
    for (let i = 0; i < 3; i += 1) {
      const r = await request(app)
        .post('/api/v1/connect/requests')
        .set('Authorization', `Bearer ${aliceToken}`)
        .send({ toUserId: extraUsers[i]._id.toString() });
      expect(r.status).toBe(201);
    }
    const sixth = await request(app)
      .post('/api/v1/connect/requests')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({ toUserId: extraUsers[3]._id.toString() });
    expect(sixth.status).toBe(429);
    expect(sixth.body.code).toBe('DAILY_REQUEST_LIMIT_REACHED');
  });

  it('delivers real E2EE 1-to-1 chat, stores ciphertext only, routes reports to Admin moderation, and enforces mutual block', async () => {
    // Bob sends request to Alice (Bob has quota left) -> Alice accepts
    const reqRes = await request(app)
      .post('/api/v1/connect/requests')
      .set('Authorization', `Bearer ${bobToken}`)
      .send({ toUserId: alice._id.toString() });
    expect(reqRes.status).toBe(201);

    const accRes = await request(app)
      .post(`/api/v1/connect/requests/${reqRes.body.data.request._id}/accept`)
      .set('Authorization', `Bearer ${aliceToken}`);
    expect(accRes.status).toBe(200);
    const convId = accRes.body.data.conversation._id;

    // Plaintext message rejected
    const plainAttempt = await request(app)
      .post(`/api/v1/connect/chats/${convId}/messages`)
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({ body: 'Should be rejected' });
    expect(plainAttempt.status).toBe(400);
    expect(plainAttempt.body.code).toBe('E2EE_REQUIRED');

    // Encrypt locally and send
    const secretText = 'Meet near RK Beach at 6 PM?';
    const envelope = await encryptDirectMessage(
      secretText,
      aliceKeys.privateKeyJwk,
      aliceKeys.publicKeyJwk,
      bobKeys.publicKeyJwk,
      convId
    );
    const sendRes = await request(app)
      .post(`/api/v1/connect/chats/${convId}/messages`)
      .set('Authorization', `Bearer ${aliceToken}`)
      .send(envelope);
    expect(sendRes.status).toBe(201);
    const msgId = sendRes.body.data.message._id;

    // DB stores ciphertext ONLY — never plaintext!
    const dbMsg = await ConnectMessage.findById(msgId).lean();
    expect(dbMsg.ciphertext).not.toContain('RK Beach');
    const dbConv = await ConnectConversation.findById(convId).lean();
    expect(dbConv.lastMessagePreview).toBe('Encrypted message');

    // Bob fetches & decrypts locally + gets notification
    const bobMsgs = await request(app)
      .get(`/api/v1/connect/chats/${convId}/messages`)
      .set('Authorization', `Bearer ${bobToken}`);
    expect(bobMsgs.status).toBe(200);
    const fetched = bobMsgs.body.data.messages[0];
    const dec = await decryptDirectMessage(fetched, bob._id.toString(), bobKeys.privateKeyJwk, convId);
    expect(dec).toEqual({ ok: true, text: secretText });

    const msgAlert = await Notification.findOne({
      user: bob._id,
      title: 'New encrypted message on Connect',
    });
    expect(msgAlert).toBeTruthy();

    // Report message -> appears in Super Admin moderation -> warn notifies Alice
    const repRes = await request(app)
      .post('/api/v1/connect/reports')
      .set('Authorization', `Bearer ${bobToken}`)
      .send({
        targetType: 'MESSAGE',
        reportedUserId: alice._id.toString(),
        conversationId: convId,
        messageId: msgId,
        reason: 'Spam or scam',
        reportedExcerpt: secretText,
      });
    expect(repRes.status).toBe(201);
    const repId = repRes.body.data.report._id;

    const modList = await request(app)
      .get('/api/v1/admin/community-moderation')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(modList.status).toBe(200);
    const foundRep = modList.body.data.reports.find((r) => String(r._id) === String(repId));
    expect(foundRep).toBeTruthy();
    expect(foundRep.source).toBe('CONNECT');
    expect(foundRep.reportedMessageBody).toBe(secretText);

    await request(app)
      .patch(`/api/v1/admin/community-moderation/${repId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'REVIEWED', warnUser: true, actionNotes: 'Please follow guidelines.' })
      .expect(200);
    const warnNotif = await Notification.findOne({
      user: alice._id,
      title: 'Safety Warning from Hostelzzz',
    });
    expect(warnNotif).toBeTruthy();

    // Block stops chat, hides both users from nearby/chats/requests
    await request(app)
      .post('/api/v1/connect/blocks')
      .set('Authorization', `Bearer ${bobToken}`)
      .send({ targetUserId: alice._id.toString(), reason: 'Unwanted messages' })
      .expect(200);

    const sendBlocked = await request(app)
      .post(`/api/v1/connect/chats/${convId}/messages`)
      .set('Authorization', `Bearer ${aliceToken}`)
      .send(envelope);
    expect(sendBlocked.status).toBe(403);
    expect(sendBlocked.body.code).toBe('USER_BLOCKED');

    const aliceChats = await request(app)
      .get('/api/v1/connect/chats')
      .set('Authorization', `Bearer ${aliceToken}`);
    expect(aliceChats.body.data.chats.some((c) => String(c.conversationId) === String(convId))).toBe(false);

    const aliceNear = await request(app)
      .get('/api/v1/connect/nearby')
      .set('Authorization', `Bearer ${aliceToken}`);
    expect(aliceNear.body.data.people.some((p) => String(p.userId) === String(bob._id))).toBe(false);

    // Admin suspend disables user and turns discovery OFF
    const badPeer = extraUsers[5];
    const rep2 = await request(app)
      .post('/api/v1/connect/reports')
      .set('Authorization', `Bearer ${bobToken}`)
      .send({ targetType: 'USER', reportedUserId: badPeer._id.toString(), reason: 'Scam' });
    await request(app)
      .patch(`/api/v1/admin/community-moderation/${rep2.body.data.report._id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'ACTION_TAKEN', suspendAccount: true, actionNotes: 'Suspended for scam' })
      .expect(200);
    const dbBadUser = await User.findById(badPeer._id).lean();
    const dbBadProf = await ConnectProfile.findOne({ user: badPeer._id }).lean();
    expect(dbBadUser.status).toBe('SUSPENDED');
    expect(dbBadProf.discoveryEnabled).toBe(false);
  });
});
