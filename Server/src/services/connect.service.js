import ConnectProfile from '../models/ConnectProfile.js';
import ConnectBlock from '../models/ConnectBlock.js';
import ConnectRequest from '../models/ConnectRequest.js';
import ConnectConversation from '../models/ConnectConversation.js';
import ConnectMessage from '../models/ConnectMessage.js';
import ConnectReport from '../models/ConnectReport.js';
import User from '../models/User.js';
import Stay from '../models/Stay.js';
import { badRequest, conflict, forbidden, notFound, tooManyRequests } from '../utils/ApiError.js';
import {
  ROUGH_AREA_PRESETS,
  formatRoughDistanceLabel,
  getPublicAreaPresets,
  haversineDistanceKm,
  snapToRoughGrid,
} from '../utils/connectGeo.js';
import { geocodeReverse, isMapsConfigured } from '../config/maps.js';
import { emitToAdmin, emitToUser } from '../config/socket.js';
import { notifyUser, notifyUsers } from './notification.service.js';

export const NEW_ACCOUNT_AGE_DAYS = 7;
export const NEW_ACCOUNT_DAILY_REQUEST_LIMIT = 5;
export const ESTABLISHED_DAILY_REQUEST_LIMIT = 20;
export const E2EE_ALGORITHM = 'ECDH-P256-AES-256-GCM';
export const GROUP_E2EE_ALGORITHM = 'GROUP-AES-256-GCM';
export const MAX_GROUP_MEMBERS = 25;

function makePairKey(idA, idB) {
  return [String(idA), String(idB)].sort().join(':');
}

async function isBlockedBetween(userA, userB) {
  const existing = await ConnectBlock.findOne({
    $or: [
      { blocker: userA, blocked: userB },
      { blocker: userB, blocked: userA },
    ],
  })
    .select('_id')
    .lean();
  return Boolean(existing);
}

async function getExcludedBlockUserIds(userId) {
  const blocks = await ConnectBlock.find({
    $or: [{ blocker: userId }, { blocked: userId }],
  })
    .select('blocker blocked')
    .lean();
  const excluded = new Set();
  for (const b of blocks) {
    const blocker = String(b.blocker);
    const blocked = String(b.blocked);
    if (blocker !== String(userId)) excluded.add(blocker);
    if (blocked !== String(userId)) excluded.add(blocked);
  }
  return excluded;
}

function validatePublicKeyJwk(jwk) {
  if (!jwk || typeof jwk !== 'object' || Array.isArray(jwk)) {
    throw badRequest('Invalid E2EE public key object', 'INVALID_PUBLIC_KEY');
  }
  if (jwk.d !== undefined) {
    throw badRequest('Never send your private key (d) to the server', 'INVALID_PUBLIC_KEY');
  }
  if (jwk.kty !== 'EC' || jwk.crv !== 'P-256' || typeof jwk.x !== 'string' || typeof jwk.y !== 'string') {
    throw badRequest('Public key must be an EC P-256 JWK with x and y coordinates', 'INVALID_PUBLIC_KEY');
  }
  return {
    kty: 'EC',
    crv: 'P-256',
    x: jwk.x,
    y: jwk.y,
    ext: true,
  };
}

async function ensureAdultProfile(userId, message = 'Confirm you are 18 or older to use Connect') {
  const profile = await ConnectProfile.findOne({ user: userId }).lean();
  if (!profile?.ageConfirmed18Plus) {
    throw forbidden(message, 'ADULT_AGE_REQUIRED');
  }
  return profile;
}

function formatSafePeer(userDoc, connectProfileDoc, hostelName = '') {
  if (!userDoc) return null;
  const showPhoto = connectProfileDoc?.showPhoto !== false;
  const showBio = connectProfileDoc?.showBio !== false;
  const showInterests = connectProfileDoc?.showInterests !== false;
  const showHostelName = Boolean(connectProfileDoc?.showHostelName);
  return {
    userId: userDoc._id,
    fullName: userDoc.fullName,
    avatarUrl: showPhoto ? (userDoc.avatarUrl || '') : '',
    bio: showBio ? (connectProfileDoc?.bio || '') : '',
    interests: showInterests ? (connectProfileDoc?.interests || []) : [],
    hostelName: showHostelName ? (hostelName || '') : '',
    roughAreaLabel: connectProfileDoc?.roughAreaLabel || '',
    roughCity: connectProfileDoc?.roughCity || '',
    hasE2eeKey: Boolean(connectProfileDoc?.e2eePublicKey),
    e2eePublicKey: connectProfileDoc?.e2eePublicKey || null,
  };
}

function sanitizeInterests(raw) {
  if (!Array.isArray(raw)) return [];
  const seen = new Set();
  const out = [];
  for (const item of raw) {
    const clean = String(item || '').trim().slice(0, 30);
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(clean);
    if (out.length >= 10) break;
  }
  return out;
}

function serializeOwnProfile(profile, user, currentHostelName = '') {
  const hasLocation = Boolean(
    Array.isArray(profile?.roughLocation?.coordinates) &&
      profile.roughLocation.coordinates.length === 2
  );
  return {
    ageConfirmed18Plus: Boolean(profile?.ageConfirmed18Plus),
    ageConfirmedAt: profile?.ageConfirmedAt || null,
    discoveryEnabled: Boolean(profile?.discoveryEnabled),
    showPhoto: profile?.showPhoto !== false,
    showBio: profile?.showBio !== false,
    showInterests: profile?.showInterests !== false,
    showHostelName: Boolean(profile?.showHostelName),
    bio: profile?.bio || '',
    interests: Array.isArray(profile?.interests) ? profile.interests : [],
    roughAreaLabel: profile?.roughAreaLabel || '',
    roughCity: profile?.roughCity || '',
    hasLocation,
    locationUpdatedAt: profile?.locationUpdatedAt || null,
    displayName: user?.fullName || 'Member',
    avatarUrl: user?.avatarUrl || '',
    currentHostelName: currentHostelName || '',
    hasE2eeKey: Boolean(profile?.e2eePublicKey),
    e2eePublicKey: profile?.e2eePublicKey || null,
  };
}

async function getCurrentHostelNameForUser(userId) {
  const stay = await Stay.findOne({
    user: userId,
    status: { $in: ['ACTIVE', 'NOTICE_PERIOD'] },
  })
    .populate('property', 'name')
    .sort({ checkInDate: -1 })
    .lean();
  return stay?.property?.name || '';
}

export async function getMyConnectProfile(userId) {
  const [profile, user, currentHostelName] = await Promise.all([
    ConnectProfile.findOne({ user: userId }).lean(),
    User.findById(userId).select('fullName avatarUrl preferredCity').lean(),
    getCurrentHostelNameForUser(userId),
  ]);
  return {
    profile: serializeOwnProfile(profile, user, currentHostelName),
    areaPresets: getPublicAreaPresets(),
  };
}

export async function confirmConnectAge18Plus(userId) {
  const now = new Date();
  const [profile, user, currentHostelName] = await Promise.all([
    ConnectProfile.findOneAndUpdate(
      { user: userId },
      { $set: { ageConfirmed18Plus: true, ageConfirmedAt: now } },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    ).lean(),
    User.findById(userId).select('fullName avatarUrl preferredCity').lean(),
    getCurrentHostelNameForUser(userId),
  ]);
  return { profile: serializeOwnProfile(profile, user, currentHostelName) };
}

export async function updateMyConnectProfile(userId, payload = {}) {
  const existing = await ConnectProfile.findOne({ user: userId }).lean();
  const confirmsAgeNow = payload.ageConfirmed18Plus === true;
  const isAdult = Boolean(existing?.ageConfirmed18Plus || confirmsAgeNow);

  if (payload.discoveryEnabled === true && !isAdult) {
    throw forbidden(
      'Please confirm you are 18 or older before turning on Connect discovery',
      'ADULT_AGE_REQUIRED'
    );
  }

  const update = {};
  if (confirmsAgeNow && !existing?.ageConfirmed18Plus) {
    update.ageConfirmed18Plus = true;
    update.ageConfirmedAt = new Date();
  }
  for (const key of ['discoveryEnabled', 'showPhoto', 'showBio', 'showInterests', 'showHostelName']) {
    if (typeof payload[key] === 'boolean') {
      update[key] = payload[key];
    }
  }
  if (typeof payload.bio === 'string') {
    update.bio = payload.bio.trim().slice(0, 240);
  }
  if (Array.isArray(payload.interests)) {
    update.interests = sanitizeInterests(payload.interests);
  }

  const [profile, user, currentHostelName] = await Promise.all([
    ConnectProfile.findOneAndUpdate(
      { user: userId },
      { $set: update },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    ).lean(),
    User.findById(userId).select('fullName avatarUrl preferredCity').lean(),
    getCurrentHostelNameForUser(userId),
  ]);

  return { profile: serializeOwnProfile(profile, user, currentHostelName) };
}

export async function updateMyConnectLocation(
  userId,
  { lat, lng, presetKey, areaLabel, city } = {}
) {
  const [existing, user, currentHostelName] = await Promise.all([
    ConnectProfile.findOne({ user: userId }).lean(),
    User.findById(userId).select('fullName avatarUrl preferredCity').lean(),
    getCurrentHostelNameForUser(userId),
  ]);

  if (!existing?.ageConfirmed18Plus) {
    throw forbidden(
      'Confirm you are 18 or older before setting your Connect area',
      'ADULT_AGE_REQUIRED'
    );
  }

  let snapped;
  let roughAreaLabel = '';
  let roughCity = '';

  if (presetKey) {
    const preset = ROUGH_AREA_PRESETS.find((p) => p.key === String(presetKey).trim());
    if (!preset) {
      throw badRequest('Unknown area preset', 'INVALID_AREA_PRESET');
    }
    snapped = snapToRoughGrid(preset.lat, preset.lng);
    roughAreaLabel = preset.label;
    roughCity = preset.city;
  } else {
    snapped = snapToRoughGrid(lat, lng);
    roughAreaLabel = String(areaLabel || '').trim().slice(0, 100);
    roughCity = String(city || '').trim().slice(0, 80);

    if ((!roughAreaLabel || !roughCity) && process.env.NODE_ENV !== 'test' && isMapsConfigured()) {
      try {
        const rev = await geocodeReverse({ lng: snapped.lng, lat: snapped.lat });
        if (!roughAreaLabel) roughAreaLabel = String(rev?.locality || rev?.name || '').trim().slice(0, 100);
        if (!roughCity) roughCity = String(rev?.city || '').trim().slice(0, 80);
      } catch {
        // Fallback silently below
      }
    }
    if (!roughCity) roughCity = user?.preferredCity || 'Visakhapatnam';
    if (!roughAreaLabel) roughAreaLabel = roughCity;
  }

  const updated = await ConnectProfile.findOneAndUpdate(
    { user: userId },
    {
      $set: {
        roughLocation: { type: 'Point', coordinates: snapped.coordinates },
        roughAreaLabel,
        roughCity,
        locationUpdatedAt: new Date(),
      },
    },
    { new: true }
  ).lean();

  return { profile: serializeOwnProfile(updated, user, currentHostelName) };
}

export async function clearMyConnectLocation(userId) {
  const [updated, user, currentHostelName] = await Promise.all([
    ConnectProfile.findOneAndUpdate(
      { user: userId },
      {
        $unset: { roughLocation: 1 },
        $set: {
          roughAreaLabel: '',
          roughCity: '',
          locationUpdatedAt: null,
          discoveryEnabled: false,
        },
      },
      { new: true }
    ).lean(),
    User.findById(userId).select('fullName avatarUrl preferredCity').lean(),
    getCurrentHostelNameForUser(userId),
  ]);

  return { profile: serializeOwnProfile(updated, user, currentHostelName) };
}

export async function listNearbyConnectUsers(
  userId,
  { maxDistanceKm = 10, interest = '', limit = 30 } = {}
) {
  const myProfile = await ConnectProfile.findOne({ user: userId }).lean();
  if (!myProfile?.ageConfirmed18Plus) {
    throw forbidden(
      'Confirm you are 18 or older to use Connect nearby discovery',
      'ADULT_AGE_REQUIRED'
    );
  }

  const hasLocation = Boolean(
    Array.isArray(myProfile.roughLocation?.coordinates) &&
      myProfile.roughLocation.coordinates.length === 2
  );

  if (!myProfile.discoveryEnabled) {
    return {
      discoveryEnabled: false,
      hasLocation,
      needsLocation: !hasLocation,
      people: [],
      reason: 'Turn on Discovery to see people nearby.',
    };
  }

  if (!hasLocation) {
    return {
      discoveryEnabled: true,
      hasLocation: false,
      needsLocation: true,
      people: [],
      reason: 'Set your rough area to see people nearby.',
    };
  }

  const blocks = await ConnectBlock.find({
    $or: [{ blocker: userId }, { blocked: userId }],
  })
    .select('blocker blocked')
    .lean();

  const excludedSet = new Set([String(userId)]);
  for (const b of blocks) {
    excludedSet.add(String(b.blocker));
    excludedSet.add(String(b.blocked));
  }
  const excludedIds = Array.from(excludedSet);

  const [myLng, myLat] = myProfile.roughLocation.coordinates;
  const maxKm = Math.min(Math.max(Number(maxDistanceKm) || 10, 1), 25);
  const clampedLimit = Math.min(Math.max(Number(limit) || 30, 1), 50);

  const candidates = await ConnectProfile.find({
    user: { $nin: excludedIds },
    discoveryEnabled: true,
    ageConfirmed18Plus: true,
    roughLocation: {
      $geoWithin: {
        $centerSphere: [[myLng, myLat], maxKm / 6378.1],
      },
    },
  })
    .populate('user', 'fullName avatarUrl status')
    .limit(clampedLimit * 2)
    .lean();

  const interestNeedle = String(interest || '').trim().toLowerCase();

  const matched = [];
  for (const cand of candidates) {
    if (!cand.user || cand.user.status !== 'ACTIVE') continue;
    if (!Array.isArray(cand.roughLocation?.coordinates) || cand.roughLocation.coordinates.length !== 2) {
      continue;
    }
    if (interestNeedle) {
      if (cand.showInterests === false) continue;
      const hasInterest = (cand.interests || []).some((tag) =>
        String(tag).toLowerCase().includes(interestNeedle)
      );
      if (!hasInterest) continue;
    }
    const [candLng, candLat] = cand.roughLocation.coordinates;
    const distKm = haversineDistanceKm(myLat, myLng, candLat, candLng);
    if (distKm > maxKm) continue;
    matched.push({ cand, distKm });
  }

  matched.sort((a, b) => a.distKm - b.distKm);
  const top = matched.slice(0, clampedLimit);

  const hostelUserIds = top
    .filter(({ cand }) => cand.showHostelName === true)
    .map(({ cand }) => cand.user._id);

  const hostelNameByUser = new Map();
  if (hostelUserIds.length > 0) {
    const activeStays = await Stay.find({
      user: { $in: hostelUserIds },
      status: { $in: ['ACTIVE', 'NOTICE_PERIOD'] },
    })
      .populate('property', 'name')
      .sort({ checkInDate: -1 })
      .lean();
    for (const s of activeStays) {
      const uid = String(s.user);
      if (!hostelNameByUser.has(uid) && s.property?.name) {
        hostelNameByUser.set(uid, s.property.name);
      }
    }
  }

  const peopleIds = top.map(({ cand }) => cand.user._id);
  const relRequests = peopleIds.length
    ? await ConnectRequest.find({
        $or: [
          { fromUser: userId, toUser: { $in: peopleIds } },
          { fromUser: { $in: peopleIds }, toUser: userId },
        ],
        status: { $in: ['PENDING', 'ACCEPTED'] },
      })
        .select('_id fromUser toUser status')
        .lean()
    : [];

  const relByUser = new Map();
  for (const reqDoc of relRequests) {
    const isSent = String(reqDoc.fromUser) === String(userId);
    const otherId = isSent ? String(reqDoc.toUser) : String(reqDoc.fromUser);
    relByUser.set(otherId, {
      requestId: reqDoc._id,
      connectionStatus:
        reqDoc.status === 'ACCEPTED'
          ? 'ACCEPTED'
          : isSent
            ? 'PENDING_SENT'
            : 'PENDING_RECEIVED',
    });
  }

  const people = top.map(({ cand, distKm }) => {
    const rel = relByUser.get(String(cand.user._id));
    return {
      userId: cand.user._id,
      fullName: cand.user.fullName,
      avatarUrl: cand.showPhoto !== false ? (cand.user.avatarUrl || '') : '',
      bio: cand.showBio !== false ? (cand.bio || '') : '',
      interests: cand.showInterests !== false ? (cand.interests || []) : [],
      hostelName: cand.showHostelName === true ? (hostelNameByUser.get(String(cand.user._id)) || '') : '',
      roughAreaLabel: cand.roughAreaLabel || '',
      roughCity: cand.roughCity || '',
      distanceLabel: formatRoughDistanceLabel(distKm),
      connectionStatus: rel?.connectionStatus || 'NONE',
      requestId: rel?.requestId || null,
    };
  });

  return {
    discoveryEnabled: true,
    hasLocation: true,
    needsLocation: false,
    people,
    reason: '',
  };
}

export async function registerConnectPublicKey(userId, publicKey) {
  const cleanKey = validatePublicKeyJwk(publicKey);
  const [updated, user, currentHostelName] = await Promise.all([
    ConnectProfile.findOneAndUpdate(
      { user: userId },
      { $set: { e2eePublicKey: cleanKey, e2eeKeyUpdatedAt: new Date() } },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    ).lean(),
    User.findById(userId).select('fullName avatarUrl preferredCity').lean(),
    getCurrentHostelNameForUser(userId),
  ]);
  return { profile: serializeOwnProfile(updated, user, currentHostelName) };
}

async function getDailyRequestQuota(senderId) {
  const sender = await User.findById(senderId).select('createdAt').lean();
  const ageMs = Date.now() - new Date(sender?.createdAt || Date.now()).getTime();
  const isNewAccount = ageMs < NEW_ACCOUNT_AGE_DAYS * 864e5;
  const limit = isNewAccount ? NEW_ACCOUNT_DAILY_REQUEST_LIMIT : ESTABLISHED_DAILY_REQUEST_LIMIT;
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const usedToday = await ConnectRequest.countDocuments({
    fromUser: senderId,
    createdAt: { $gte: since },
  });
  return { usedToday, limit, isNewAccount };
}

export async function sendConnectRequest(senderId, { toUserId, note = '' } = {}) {
  await ensureAdultProfile(senderId, 'Confirm you are 18 or older before sending Connect requests');
  if (!toUserId || String(toUserId) === String(senderId)) {
    throw badRequest('Invalid target user for connection request');
  }
  if (await isBlockedBetween(senderId, toUserId)) {
    throw forbidden('You cannot connect with this user', 'USER_BLOCKED');
  }

  const [targetUser, targetProfile] = await Promise.all([
    User.findById(toUserId).select('fullName status').lean(),
    ConnectProfile.findOne({ user: toUserId }).lean(),
  ]);
  if (!targetUser || targetUser.status !== 'ACTIVE') {
    throw notFound('User not found');
  }
  if (!targetProfile?.ageConfirmed18Plus || !targetProfile?.discoveryEnabled) {
    throw forbidden('This user is not accepting Connect requests right now');
  }

  const pairKey = makePairKey(senderId, toUserId);
  const existingAccepted = await ConnectRequest.findOne({ pairKey, status: 'ACCEPTED' }).lean();
  if (existingAccepted) {
    throw conflict('You are already connected with this user', 'ALREADY_CONNECTED');
  }
  const existingPending = await ConnectRequest.findOne({ pairKey, status: 'PENDING' }).lean();
  if (existingPending) {
    throw conflict('A connection request is already pending between you', 'REQUEST_ALREADY_PENDING');
  }

  const quota = await getDailyRequestQuota(senderId);
  if (quota.usedToday >= quota.limit) {
    throw tooManyRequests(
      `Daily Connect request limit reached (${quota.limit} per 24 hours). Please try again later.`,
      'DAILY_REQUEST_LIMIT_REACHED'
    );
  }

  const reqDoc = await ConnectRequest.create({
    pairKey,
    fromUser: senderId,
    toUser: toUserId,
    status: 'PENDING',
    note: String(note || '').trim().slice(0, 200),
  });

  await notifyUser({
    userId: toUserId,
    type: 'COMMUNITY',
    title: 'New Connect request',
    message: 'Someone nearby sent you a Connect request.',
    actionUrl: '/connect',
  });
  emitToUser(toUserId.toString(), 'connect:request', { requestId: reqDoc._id.toString() });

  return { request: reqDoc, dailyQuota: { ...quota, usedToday: quota.usedToday + 1 } };
}

export async function listConnectRequestsAndConnections(userId) {
  await ensureAdultProfile(userId, 'Confirm you are 18 or older to view Connect requests');
  const excludedIds = await getExcludedBlockUserIds(userId);
  const [rawReqs, dailyQuota] = await Promise.all([
    ConnectRequest.find({
      $or: [{ fromUser: userId }, { toUser: userId }],
      status: { $in: ['PENDING', 'ACCEPTED'] },
    })
      .populate('fromUser', 'fullName avatarUrl status')
      .populate('toUser', 'fullName avatarUrl status')
      .sort({ updatedAt: -1 })
      .lean(),
    getDailyRequestQuota(userId),
  ]);

  const otherIds = new Set();
  for (const r of rawReqs) {
    const fromId = String(r.fromUser?._id || r.fromUser);
    const toId = String(r.toUser?._id || r.toUser);
    const otherId = fromId === String(userId) ? toId : fromId;
    if (!excludedIds.has(otherId)) otherIds.add(otherId);
  }
  const otherIdArr = Array.from(otherIds);

  const [profiles, stays] = otherIdArr.length
    ? await Promise.all([
        ConnectProfile.find({ user: { $in: otherIdArr } }).lean(),
        Stay.find({ user: { $in: otherIdArr }, status: { $in: ['ACTIVE', 'NOTICE_PERIOD'] } })
          .populate('property', 'name')
          .sort({ checkInDate: -1 })
          .lean(),
      ])
    : [[], []];

  const profileMap = new Map(profiles.map((p) => [String(p.user), p]));
  const hostelMap = new Map();
  for (const s of stays) {
    const uid = String(s.user);
    if (!hostelMap.has(uid) && s.property?.name) hostelMap.set(uid, s.property.name);
  }

  const incoming = [];
  const outgoing = [];
  const connections = [];

  for (const r of rawReqs) {
    const isSender = String(r.fromUser?._id || r.fromUser) === String(userId);
    const otherUser = isSender ? r.toUser : r.fromUser;
    if (!otherUser || otherUser.status !== 'ACTIVE') continue;
    const otherId = String(otherUser._id);
    if (excludedIds.has(otherId)) continue;

    const peer = formatSafePeer(otherUser, profileMap.get(otherId), hostelMap.get(otherId));
    if (r.status === 'ACCEPTED') {
      connections.push({
        requestId: r._id,
        connectedAt: r.respondedAt || r.updatedAt,
        peer,
      });
    } else if (isSender) {
      outgoing.push({
        requestId: r._id,
        note: r.note || '',
        createdAt: r.createdAt,
        peer: { ...peer, e2eePublicKey: undefined },
      });
    } else {
      incoming.push({
        requestId: r._id,
        note: r.note || '',
        createdAt: r.createdAt,
        peer: { ...peer, e2eePublicKey: undefined },
      });
    }
  }

  return { incoming, outgoing, connections, dailyQuota };
}

export async function acceptConnectRequest(userId, requestId) {
  await ensureAdultProfile(userId);
  const reqDoc = await ConnectRequest.findById(requestId);
  if (!reqDoc) throw notFound('Connection request not found');
  if (String(reqDoc.toUser) !== String(userId)) {
    throw forbidden('Only the recipient can accept this request');
  }
  if (reqDoc.status !== 'PENDING') {
    throw conflict(`Request is already ${reqDoc.status.toLowerCase()}`);
  }
  if (await isBlockedBetween(reqDoc.fromUser, reqDoc.toUser)) {
    throw forbidden('Cannot accept request because a block is active', 'USER_BLOCKED');
  }

  reqDoc.status = 'ACCEPTED';
  reqDoc.respondedAt = new Date();
  await reqDoc.save();

  const directPairKey = makePairKey(reqDoc.fromUser, reqDoc.toUser);
  let conv = await ConnectConversation.findOne({ directPairKey });
  if (!conv) {
    conv = await ConnectConversation.create({
      type: 'DIRECT',
      directPairKey,
      participants: [reqDoc.fromUser, reqDoc.toUser],
      createdBy: reqDoc.fromUser,
      isActive: true,
    });
  } else if (!conv.isActive) {
    conv.isActive = true;
    await conv.save();
  }

  await notifyUser({
    userId: reqDoc.fromUser,
    type: 'COMMUNITY',
    title: 'Connect request accepted',
    message: 'Your Connect request was accepted. You can now start an encrypted chat.',
    actionUrl: '/connect',
  });
  emitToUser(reqDoc.fromUser.toString(), 'connect:accepted', {
    requestId: reqDoc._id.toString(),
    conversationId: conv._id.toString(),
  });
  emitToUser(reqDoc.toUser.toString(), 'connect:accepted', {
    requestId: reqDoc._id.toString(),
    conversationId: conv._id.toString(),
  });

  return { request: reqDoc, conversation: conv };
}

export async function declineConnectRequest(userId, requestId) {
  await ensureAdultProfile(userId);
  const reqDoc = await ConnectRequest.findById(requestId);
  if (!reqDoc) throw notFound('Connection request not found');
  if (String(reqDoc.toUser) !== String(userId)) {
    throw forbidden('Only the recipient can decline this request');
  }
  if (reqDoc.status !== 'PENDING') {
    throw conflict(`Request is already ${reqDoc.status.toLowerCase()}`);
  }
  reqDoc.status = 'DECLINED';
  reqDoc.respondedAt = new Date();
  await reqDoc.save();
  return { request: reqDoc };
}

export async function cancelConnectRequest(userId, requestId) {
  await ensureAdultProfile(userId);
  const reqDoc = await ConnectRequest.findById(requestId);
  if (!reqDoc) throw notFound('Connection request not found');
  if (String(reqDoc.fromUser) !== String(userId)) {
    throw forbidden('Only the sender can cancel this request');
  }
  if (reqDoc.status !== 'PENDING') {
    throw conflict(`Request is already ${reqDoc.status.toLowerCase()}`);
  }
  reqDoc.status = 'CANCELLED';
  reqDoc.respondedAt = new Date();
  await reqDoc.save();
  return { request: reqDoc };
}

async function assertAcceptedConnection(userA, userB) {
  if (await isBlockedBetween(userA, userB)) {
    throw forbidden('Messaging is blocked between these users', 'USER_BLOCKED');
  }
  const pairKey = makePairKey(userA, userB);
  const accepted = await ConnectRequest.findOne({ pairKey, status: 'ACCEPTED' }).select('_id').lean();
  if (!accepted) {
    throw forbidden('You must be accepted connections before starting a chat', 'CONNECTION_REQUIRED');
  }
}

export async function listConnectDirectChats(userId) {
  await ensureAdultProfile(userId);
  const excludedIds = await getExcludedBlockUserIds(userId);
  const convs = await ConnectConversation.find({
    type: 'DIRECT',
    participants: userId,
    isActive: true,
  })
    .populate('participants', 'fullName avatarUrl status')
    .sort({ lastMessageAt: -1 })
    .lean();

  const peerIds = [];
  for (const c of convs) {
    const peerDoc = (c.participants || []).find((p) => String(p._id) !== String(userId));
    if (peerDoc && !excludedIds.has(String(peerDoc._id))) {
      peerIds.push(peerDoc._id);
    }
  }

  const [acceptedReqs, peerProfiles] = peerIds.length
    ? await Promise.all([
        ConnectRequest.find({
          pairKey: { $in: peerIds.map((pid) => makePairKey(userId, pid)) },
          status: 'ACCEPTED',
        })
          .select('pairKey')
          .lean(),
        ConnectProfile.find({ user: { $in: peerIds } }).lean(),
      ])
    : [[], []];

  const acceptedPairKeys = new Set(acceptedReqs.map((r) => r.pairKey));
  const profileMap = new Map(peerProfiles.map((p) => [String(p.user), p]));

  const chats = [];
  for (const c of convs) {
    const peerDoc = (c.participants || []).find((p) => String(p._id) !== String(userId));
    if (!peerDoc || peerDoc.status !== 'ACTIVE') continue;
    if (excludedIds.has(String(peerDoc._id))) continue;
    if (!acceptedPairKeys.has(makePairKey(userId, peerDoc._id))) continue;

    chats.push({
      conversationId: c._id,
      type: c.type,
      lastMessageAt: c.lastMessageAt,
      lastMessagePreview: c.lastMessagePreview || '',
      peer: formatSafePeer(peerDoc, profileMap.get(String(peerDoc._id))),
    });
  }

  return { chats };
}

export async function openDirectConnectChat(userId, peerUserId) {
  await ensureAdultProfile(userId);
  if (!peerUserId || String(peerUserId) === String(userId)) {
    throw badRequest('Invalid peer user');
  }
  await assertAcceptedConnection(userId, peerUserId);

  const directPairKey = makePairKey(userId, peerUserId);
  let conv = await ConnectConversation.findOne({ directPairKey });
  if (!conv) {
    conv = await ConnectConversation.create({
      type: 'DIRECT',
      directPairKey,
      participants: [userId, peerUserId],
      createdBy: userId,
      isActive: true,
    });
  } else if (!conv.isActive) {
    conv.isActive = true;
    await conv.save();
  }

  const [peerUser, peerProfile] = await Promise.all([
    User.findById(peerUserId).select('fullName avatarUrl status').lean(),
    ConnectProfile.findOne({ user: peerUserId }).lean(),
  ]);

  return {
    conversation: {
      _id: conv._id,
      type: conv.type,
      lastMessageAt: conv.lastMessageAt,
      lastMessagePreview: conv.lastMessagePreview || '',
    },
    peer: formatSafePeer(peerUser, peerProfile),
  };
}

export async function getConnectConversationMessages(userId, conversationId) {
  await ensureAdultProfile(userId);
  const conv = await ConnectConversation.findById(conversationId).lean();
  if (!conv) throw notFound('Conversation not found');
  const isParticipant = (conv.participants || []).some((p) => String(p) === String(userId));
  if (!isParticipant) {
    throw forbidden(
      conv.type === 'GROUP' ? 'You are not a member of this group' : 'You are not a participant in this conversation',
      conv.type === 'GROUP' ? 'NOT_GROUP_MEMBER' : 'FORBIDDEN'
    );
  }

  let peer = null;
  let participants = [];
  let myKeyBundles = [];
  if (conv.type === 'DIRECT') {
    const peerId = (conv.participants || []).find((p) => String(p) !== String(userId));
    if (!peerId) throw notFound('Conversation peer not found');
    await assertAcceptedConnection(userId, peerId);
    if (!conv.isActive) throw forbidden('This conversation is inactive', 'USER_BLOCKED');

    const [peerUser, peerProfile] = await Promise.all([
      User.findById(peerId).select('fullName avatarUrl status').lean(),
      ConnectProfile.findOne({ user: peerId }).lean(),
    ]);
    peer = formatSafePeer(peerUser, peerProfile);
  } else {
    if (!conv.isActive) throw forbidden('This group is no longer active');
    const [memberUsers, memberProfiles] = await Promise.all([
      User.find({ _id: { $in: conv.participants } }).select('fullName avatarUrl status').lean(),
      ConnectProfile.find({ user: { $in: conv.participants } }).lean(),
    ]);
    const profMap = new Map(memberProfiles.map((p) => [String(p.user), p]));
    participants = memberUsers
      .filter((u) => u.status === 'ACTIVE')
      .map((u) => formatSafePeer(u, profMap.get(String(u._id))));
    myKeyBundles = (conv.groupKeyBundles || []).filter((b) => String(b.user) === String(userId));
  }

  const messages = await ConnectMessage.find({
    conversation: conv._id,
    isHiddenByModeration: false,
  })
    .populate('sender', 'fullName avatarUrl')
    .sort({ createdAt: 1 })
    .limit(150)
    .lean();

  if (conv.type === 'GROUP') {
    return {
      conversation: {
        _id: conv._id,
        type: conv.type,
        title: conv.title,
        createdBy: conv.createdBy,
        admins: conv.admins || [],
        groupKeyVersion: conv.groupKeyVersion || 1,
        lastMessageAt: conv.lastMessageAt,
        lastMessagePreview: conv.lastMessagePreview || '',
        isActive: conv.isActive,
      },
      participants,
      groupKeyVersion: conv.groupKeyVersion || 1,
      myKeyBundles,
      messages,
    };
  }

  return { conversation: conv, peer, messages };
}

export async function sendConnectEncryptedMessage(userId, conversationId, payload = {}) {
  await ensureAdultProfile(userId);
  const conv = await ConnectConversation.findById(conversationId);
  if (!conv) throw notFound('Conversation not found');
  const isParticipant = (conv.participants || []).some((p) => String(p) === String(userId));
  if (!isParticipant) {
    throw forbidden(
      conv.type === 'GROUP' ? 'You are not a member of this group' : 'You are not a participant in this conversation',
      conv.type === 'GROUP' ? 'NOT_GROUP_MEMBER' : 'FORBIDDEN'
    );
  }
  if (!conv.isActive) {
    throw forbidden(
      conv.type === 'GROUP' ? 'This group is no longer active' : 'This conversation is inactive',
      conv.type === 'GROUP' ? 'GROUP_INACTIVE' : 'USER_BLOCKED'
    );
  }

  let peerId = null;
  if (conv.type === 'DIRECT') {
    peerId = (conv.participants || []).find((p) => String(p) !== String(userId));
    await assertAcceptedConnection(userId, peerId);
  }

  const expectedAlgo = conv.type === 'GROUP' ? GROUP_E2EE_ALGORITHM : E2EE_ALGORITHM;
  if (payload.encryption !== expectedAlgo) {
    throw badRequest('Connect messages must be end-to-end encrypted', 'E2EE_REQUIRED');
  }
  const ciphertext = String(payload.ciphertext || '').trim();
  const iv = String(payload.iv || '').trim();
  if (!ciphertext || !iv) {
    throw badRequest('Encrypted ciphertext and iv are required', 'E2EE_REQUIRED');
  }
  const cleanSenderKey = validatePublicKeyJwk(payload.senderPublicKey);
  const cleanRecipientKey = payload.recipientPublicKey
    ? validatePublicKeyJwk(payload.recipientPublicKey)
    : null;

  const created = await ConnectMessage.create({
    conversation: conv._id,
    sender: userId,
    encryption: expectedAlgo,
    ciphertext,
    iv,
    senderPublicKey: cleanSenderKey,
    recipientPublicKey: cleanRecipientKey,
    keyVersion: Number(payload.keyVersion || conv.groupKeyVersion || 1),
    readBy: [userId],
  });

  conv.lastMessageAt = new Date();
  conv.lastMessagePreview = 'Encrypted message';
  await conv.save();

  const populated = await ConnectMessage.findById(created._id)
    .populate('sender', 'fullName avatarUrl')
    .lean();

  const eventPayload = {
    conversationId: conv._id.toString(),
    message: populated,
  };
  for (const participantId of conv.participants || []) {
    emitToUser(participantId.toString(), 'connect:message', eventPayload);
  }

  if (peerId) {
    await notifyUser({
      userId: peerId,
      type: 'COMMUNITY',
      title: 'New encrypted message on Connect',
      message: 'You have a new private message in Connect.',
      actionUrl: '/connect',
    });
  } else if (conv.type === 'GROUP') {
    const others = (conv.participants || []).filter((pid) => String(pid) !== String(userId));
    if (others.length > 0) {
      await notifyUsers(others, {
        type: 'COMMUNITY',
        title: `New message in ${conv.title || 'group'}`,
        message: 'You have a new encrypted group message in Connect.',
        actionUrl: '/connect',
      });
    }
  }

  return { message: populated };
}

export async function blockConnectUser(userId, { targetUserId, reason = '' } = {}) {
  await ensureAdultProfile(userId);
  if (!targetUserId || String(targetUserId) === String(userId)) {
    throw badRequest('Invalid user to block');
  }

  await ConnectBlock.findOneAndUpdate(
    { blocker: userId, blocked: targetUserId },
    { $set: { reason: String(reason || '').trim().slice(0, 200) } },
    { upsert: true, new: true }
  );

  const pairKey = makePairKey(userId, targetUserId);
  await Promise.all([
    ConnectRequest.updateMany(
      { pairKey, status: { $in: ['PENDING', 'ACCEPTED'] } },
      { $set: { status: 'CANCELLED', respondedAt: new Date() } }
    ),
    ConnectConversation.updateMany(
      { type: 'DIRECT', directPairKey: pairKey },
      { $set: { isActive: false } }
    ),
  ]);

  emitToUser(String(userId), 'connect:blocked', { targetUserId: String(targetUserId) });
  emitToUser(String(targetUserId), 'connect:blocked', { targetUserId: String(userId) });

  return { blocked: true };
}

export async function listBlockedConnectUsers(userId) {
  await ensureAdultProfile(userId);
  const blocks = await ConnectBlock.find({ blocker: userId })
    .populate('blocked', 'fullName avatarUrl')
    .sort({ createdAt: -1 })
    .lean();
  return {
    blocks: blocks
      .filter((b) => b.blocked)
      .map((b) => ({
        blockId: b._id,
        userId: b.blocked._id,
        fullName: b.blocked.fullName,
        reason: b.reason || '',
        createdAt: b.createdAt,
      })),
  };
}

export async function unblockConnectUser(userId, targetUserId) {
  await ensureAdultProfile(userId);
  await ConnectBlock.deleteOne({ blocker: userId, blocked: targetUserId });
  return { unblocked: true };
}

export async function reportConnectSafetyIssue(
  userId,
  {
    targetType = 'USER',
    reportedUserId,
    conversationId = null,
    messageId = null,
    reason,
    reportedExcerpt = '',
  } = {}
) {
  await ensureAdultProfile(userId);
  if (!reportedUserId || String(reportedUserId) === String(userId)) {
    throw badRequest('Invalid reported user');
  }
  const cleanReason = String(reason || '').trim().slice(0, 500);
  if (!cleanReason) {
    throw badRequest('Please provide a reason for your report');
  }

  let resolvedType = ['USER', 'MESSAGE', 'GROUP'].includes(String(targetType).toUpperCase())
    ? String(targetType).toUpperCase()
    : 'USER';

  if (messageId) {
    resolvedType = 'MESSAGE';
    await ConnectMessage.findByIdAndUpdate(messageId, { $set: { isFlagged: true } });
  }

  const report = await ConnectReport.create({
    targetType: resolvedType,
    reportedUser: reportedUserId,
    reportedBy: userId,
    conversation: conversationId || null,
    message: messageId || null,
    reason: cleanReason,
    reportedExcerpt: String(reportedExcerpt || '').trim().slice(0, 1000),
    status: 'OPEN',
  });

  emitToAdmin('admin:moderation-report', {
    source: 'CONNECT',
    reportId: report._id.toString(),
    targetType: resolvedType,
  });

  return { report };
}

function validateGroupKeyBundles(bundles, allowedUserIdSet, targetKeyVersion) {
  if (!Array.isArray(bundles)) {
    throw badRequest('groupKeyBundles must be an array', 'INVALID_KEY_BUNDLE');
  }
  const cleaned = [];
  for (const b of bundles) {
    const uid = String(b?.user || '');
    if (!uid || !allowedUserIdSet.has(uid)) {
      throw badRequest('Key bundle references a user who is not a group member', 'INVALID_KEY_BUNDLE');
    }
    const wrappedKey = String(b?.wrappedKey || '').trim();
    const iv = String(b?.iv || '').trim();
    if (!wrappedKey || !iv) {
      throw badRequest('Each key bundle requires wrappedKey and iv', 'INVALID_KEY_BUNDLE');
    }
    const wrappedByPublicKey = validatePublicKeyJwk(b?.wrappedByPublicKey);
    cleaned.push({
      user: uid,
      keyVersion: Number(targetKeyVersion || 1),
      wrappedKey,
      iv,
      wrappedByPublicKey,
    });
  }
  return cleaned;
}

async function serializeGroupConversation(convDoc, viewerUserId) {
  const participantIds = (convDoc.participants || []).map((p) => p._id || p);
  const [users, profiles] = await Promise.all([
    User.find({ _id: { $in: participantIds } }).select('fullName avatarUrl status').lean(),
    ConnectProfile.find({ user: { $in: participantIds } }).lean(),
  ]);
  const profMap = new Map(profiles.map((p) => [String(p.user), p]));
  const participants = users
    .filter((u) => u.status === 'ACTIVE')
    .map((u) => formatSafePeer(u, profMap.get(String(u._id))));

  return {
    conversationId: convDoc._id,
    title: convDoc.title || 'Group',
    createdBy: convDoc.createdBy,
    admins: (convDoc.admins || []).map((a) => String(a)),
    participants,
    groupKeyVersion: convDoc.groupKeyVersion || 1,
    myKeyBundles: (convDoc.groupKeyBundles || []).filter(
      (b) => String(b.user) === String(viewerUserId)
    ),
    lastMessageAt: convDoc.lastMessageAt,
    lastMessagePreview: convDoc.lastMessagePreview || '',
    isActive: convDoc.isActive,
  };
}

export async function listConnectGroups(userId) {
  await ensureAdultProfile(userId, 'Confirm you are 18 or older to use Connect groups');
  const convs = await ConnectConversation.find({
    type: 'GROUP',
    participants: userId,
    isActive: true,
  })
    .sort({ lastMessageAt: -1 })
    .lean();

  const groups = await Promise.all(convs.map((c) => serializeGroupConversation(c, userId)));
  return { groups };
}

export async function createConnectGroup(
  creatorId,
  { title, memberUserIds = [], groupKeyBundles = [] } = {}
) {
  await ensureAdultProfile(creatorId, 'Confirm you are 18 or older before creating a group');
  const cleanTitle = String(title || '').trim().slice(0, 80);
  if (cleanTitle.length < 2) {
    throw badRequest('Group name must be at least 2 characters');
  }

  const dedupedMembers = Array.from(
    new Set(
      (Array.isArray(memberUserIds) ? memberUserIds : [])
        .map((id) => String(id || '').trim())
        .filter((id) => id && id !== String(creatorId))
    )
  );
  if (dedupedMembers.length < 1) {
    throw badRequest('Select at least 1 accepted connection to start a group');
  }
  if (dedupedMembers.length + 1 > MAX_GROUP_MEMBERS) {
    throw badRequest(`Groups can have at most ${MAX_GROUP_MEMBERS} members`);
  }

  for (const memberId of dedupedMembers) {
    await assertAcceptedConnection(creatorId, memberId);
  }

  const allParticipantIds = [String(creatorId), ...dedupedMembers];
  const allowedSet = new Set(allParticipantIds);
  const cleanBundles = validateGroupKeyBundles(groupKeyBundles, allowedSet, 1);

  const conv = await ConnectConversation.create({
    type: 'GROUP',
    title: cleanTitle,
    createdBy: creatorId,
    admins: [creatorId],
    participants: allParticipantIds,
    groupKeyVersion: 1,
    groupKeyBundles: cleanBundles,
    isActive: true,
    lastMessageAt: new Date(),
    lastMessagePreview: 'Group created',
  });

  await notifyUsers(dedupedMembers, {
    type: 'COMMUNITY',
    title: `Added to group: ${cleanTitle}`,
    message: 'You were added to a private Connect group.',
    actionUrl: '/connect',
  });

  for (const pid of allParticipantIds) {
    emitToUser(pid, 'connect:group-updated', { groupId: conv._id.toString() });
  }

  return { group: await serializeGroupConversation(conv.toObject(), creatorId) };
}

export async function addConnectGroupMember(
  adminId,
  groupId,
  { memberUserId, groupKeyBundles = [], rotate = false } = {}
) {
  await ensureAdultProfile(adminId);
  const conv = await ConnectConversation.findById(groupId);
  if (!conv || conv.type !== 'GROUP' || !conv.isActive) {
    throw notFound('Group not found');
  }
  if (!(conv.admins || []).some((a) => String(a) === String(adminId))) {
    throw forbidden('Only group admins can add members', 'ONLY_GROUP_ADMIN');
  }
  const targetId = String(memberUserId || '').trim();
  if (!targetId) throw badRequest('memberUserId is required');
  if ((conv.participants || []).some((p) => String(p) === targetId)) {
    throw conflict('User is already a member of this group');
  }
  if ((conv.participants || []).length >= MAX_GROUP_MEMBERS) {
    throw badRequest(`Groups can have at most ${MAX_GROUP_MEMBERS} members`);
  }

  await assertAcceptedConnection(adminId, targetId);

  const nextVersion = rotate ? (conv.groupKeyVersion || 1) + 1 : conv.groupKeyVersion || 1;
  conv.participants.push(targetId);
  const allowedSet = new Set(conv.participants.map((p) => String(p)));

  if (Array.isArray(groupKeyBundles) && groupKeyBundles.length > 0) {
    const cleanBundles = validateGroupKeyBundles(groupKeyBundles, allowedSet, nextVersion);
    conv.groupKeyBundles.push(...cleanBundles);
  }
  conv.groupKeyVersion = nextVersion;
  await conv.save();

  await notifyUser({
    userId: targetId,
    type: 'COMMUNITY',
    title: `Added to group: ${conv.title}`,
    message: 'You were added to a private Connect group.',
    actionUrl: '/connect',
  });
  for (const pid of conv.participants) {
    emitToUser(String(pid), 'connect:group-updated', { groupId: conv._id.toString() });
  }

  return { group: await serializeGroupConversation(conv.toObject(), adminId) };
}

export async function removeConnectGroupMember(
  adminId,
  groupId,
  targetUserId,
  { rotatedKeyBundles = [] } = {}
) {
  await ensureAdultProfile(adminId);
  const conv = await ConnectConversation.findById(groupId);
  if (!conv || conv.type !== 'GROUP' || !conv.isActive) {
    throw notFound('Group not found');
  }
  if (!(conv.admins || []).some((a) => String(a) === String(adminId))) {
    throw forbidden('Only group admins can remove members', 'ONLY_GROUP_ADMIN');
  }
  const targetId = String(targetUserId || '').trim();
  if (!targetId || targetId === String(adminId)) {
    throw badRequest('Use Leave group to remove yourself');
  }
  if (!(conv.participants || []).some((p) => String(p) === targetId)) {
    throw notFound('Member not found in this group');
  }

  conv.participants = conv.participants.filter((p) => String(p) !== targetId);
  conv.admins = (conv.admins || []).filter((a) => String(a) !== targetId);
  conv.groupKeyBundles = (conv.groupKeyBundles || []).filter((b) => String(b.user) !== targetId);

  if (Array.isArray(rotatedKeyBundles) && rotatedKeyBundles.length > 0) {
    const nextVersion = (conv.groupKeyVersion || 1) + 1;
    const allowedSet = new Set(conv.participants.map((p) => String(p)));
    const cleanRotated = validateGroupKeyBundles(rotatedKeyBundles, allowedSet, nextVersion);
    conv.groupKeyVersion = nextVersion;
    conv.groupKeyBundles.push(...cleanRotated);
  }

  await conv.save();

  emitToUser(targetId, 'connect:group-removed', { groupId: conv._id.toString() });
  for (const pid of conv.participants) {
    emitToUser(String(pid), 'connect:group-updated', { groupId: conv._id.toString() });
  }

  return { group: await serializeGroupConversation(conv.toObject(), adminId) };
}

export async function leaveConnectGroup(userId, groupId) {
  await ensureAdultProfile(userId);
  const conv = await ConnectConversation.findById(groupId);
  if (!conv || conv.type !== 'GROUP' || !conv.isActive) {
    throw notFound('Group not found');
  }
  const uid = String(userId);
  if (!(conv.participants || []).some((p) => String(p) === uid)) {
    throw forbidden('You are not a member of this group', 'NOT_GROUP_MEMBER');
  }

  conv.participants = conv.participants.filter((p) => String(p) !== uid);
  conv.admins = (conv.admins || []).filter((a) => String(a) !== uid);
  conv.groupKeyBundles = (conv.groupKeyBundles || []).filter((b) => String(b.user) !== uid);

  if (conv.participants.length === 0) {
    conv.isActive = false;
  } else if (conv.admins.length === 0) {
    conv.admins = [conv.participants[0]];
  }

  await conv.save();

  for (const pid of conv.participants) {
    emitToUser(String(pid), 'connect:group-updated', { groupId: conv._id.toString() });
  }

  return { left: true, groupActive: conv.isActive };
}

export async function rotateConnectGroupKeys(adminId, groupId, { groupKeyBundles = [] } = {}) {
  await ensureAdultProfile(adminId);
  const conv = await ConnectConversation.findById(groupId);
  if (!conv || conv.type !== 'GROUP' || !conv.isActive) {
    throw notFound('Group not found');
  }
  if (!(conv.admins || []).some((a) => String(a) === String(adminId))) {
    throw forbidden('Only group admins can rotate group keys', 'ONLY_GROUP_ADMIN');
  }
  if (!Array.isArray(groupKeyBundles) || groupKeyBundles.length === 0) {
    throw badRequest('Rotated group key bundles are required');
  }

  const nextVersion = (conv.groupKeyVersion || 1) + 1;
  const allowedSet = new Set(conv.participants.map((p) => String(p)));
  const cleanBundles = validateGroupKeyBundles(groupKeyBundles, allowedSet, nextVersion);
  conv.groupKeyVersion = nextVersion;
  conv.groupKeyBundles.push(...cleanBundles);
  await conv.save();

  for (const pid of conv.participants) {
    emitToUser(String(pid), 'connect:group-updated', { groupId: conv._id.toString() });
  }

  return { group: await serializeGroupConversation(conv.toObject(), adminId) };
}

export async function reportConnectGroup(
  userId,
  groupId,
  { reason, messageId = null, reportedExcerpt = '' } = {}
) {
  await ensureAdultProfile(userId);
  const conv = await ConnectConversation.findById(groupId);
  if (!conv || conv.type !== 'GROUP') {
    throw notFound('Group not found');
  }
  if (!(conv.participants || []).some((p) => String(p) === String(userId))) {
    throw forbidden('You are not a member of this group', 'NOT_GROUP_MEMBER');
  }
  const cleanReason = String(reason || '').trim().slice(0, 500);
  if (!cleanReason) {
    throw badRequest('Please provide a reason for reporting this group');
  }

  let reportedUser = conv.createdBy || conv.admins?.[0] || userId;
  if (messageId) {
    const msg = await ConnectMessage.findById(messageId);
    if (msg && String(msg.conversation) === String(conv._id)) {
      reportedUser = msg.sender;
      msg.isFlagged = true;
      await msg.save();
    }
  } else if (String(reportedUser) === String(userId)) {
    const other = (conv.participants || []).find((p) => String(p) !== String(userId));
    if (other) reportedUser = other;
  }

  const report = await ConnectReport.create({
    targetType: 'GROUP',
    reportedUser,
    reportedBy: userId,
    conversation: conv._id,
    message: messageId || null,
    reason: cleanReason,
    reportedExcerpt: String(reportedExcerpt || '').trim().slice(0, 1000),
    status: 'OPEN',
  });

  emitToAdmin('admin:moderation-report', {
    source: 'CONNECT',
    reportId: report._id.toString(),
    targetType: 'GROUP',
  });

  return { report };
}
