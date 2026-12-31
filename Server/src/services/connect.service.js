import ConnectProfile from '../models/ConnectProfile.js';
import ConnectBlock from '../models/ConnectBlock.js';
import User from '../models/User.js';
import Stay from '../models/Stay.js';
import { badRequest, forbidden } from '../utils/ApiError.js';
import {
  ROUGH_AREA_PRESETS,
  formatRoughDistanceLabel,
  getPublicAreaPresets,
  haversineDistanceKm,
  snapToRoughGrid,
} from '../utils/connectGeo.js';
import { geocodeReverse, isMapsConfigured } from '../config/maps.js';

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

  const people = top.map(({ cand, distKm }) => ({
    userId: cand.user._id,
    fullName: cand.user.fullName,
    avatarUrl: cand.showPhoto !== false ? (cand.user.avatarUrl || '') : '',
    bio: cand.showBio !== false ? (cand.bio || '') : '',
    interests: cand.showInterests !== false ? (cand.interests || []) : [],
    hostelName: cand.showHostelName === true ? (hostelNameByUser.get(String(cand.user._id)) || '') : '',
    roughAreaLabel: cand.roughAreaLabel || '',
    roughCity: cand.roughCity || '',
    distanceLabel: formatRoughDistanceLabel(distKm),
  }));

  return {
    discoveryEnabled: true,
    hasLocation: true,
    needsLocation: false,
    people,
    reason: '',
  };
}
