import Property from '../models/Property.js';
import Building from '../models/Building.js';
import Floor from '../models/Floor.js';
import Room from '../models/Room.js';
import Bed from '../models/Bed.js';
import PropertyPolicy from '../models/PropertyPolicy.js';
import SavedProperty from '../models/SavedProperty.js';
import Review from '../models/Review.js';
import Banner from '../models/Banner.js';
import Category from '../models/Category.js';
import Amenity from '../models/Amenity.js';
import Location from '../models/Location.js';
import Offer from '../models/Offer.js';
import User from '../models/User.js';
import PropertyLead from '../models/PropertyLead.js';
import OrganizationMembership from '../models/OrganizationMembership.js';
import { getEffectivePropertySubscription } from '../middleware/subscription.middleware.js';
import { notifyUsers } from './notification.service.js';
import { findPublicProperties } from '../repositories/property.repository.js';
import { groupBedCountsByProperty, summarizeBedCounts } from '../utils/bedCounts.js';
import { buildPaginationMeta, parsePagination, rupeesToPaise } from '../utils/format.js';
import { badRequest, notFound } from '../utils/ApiError.js';
import { BED_STATUS, ROLES } from '../constants/index.js';

const VALID_CONTACT_ACTIONS = ['CALL', 'WHATSAPP', 'DIRECTIONS', 'PHONE_REVEAL'];

function sanitizePropertyForAudience(prop, isAuthenticated) {
  if (!prop) return prop;
  const copy = { ...prop };
  delete copy.contactPhonePrivate;
  delete copy.whatsappPhone;
  delete copy.wifiDetails;
  if (!isAuthenticated) {
    copy.addressLine = '';
    copy.landmark = '';
    copy.location = null;
    copy.contactPhoneMasked = '';
    copy.emergencyContacts = [];
    copy.contactGated = true;
  } else {
    copy.contactGated = false;
  }
  return copy;
}

function escapeRegex(value) {
  return String(value || '')
    .trim()
    .slice(0, 80)
    .replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export async function getMarketplaceHomeData({ city = 'Visakhapatnam', userId = null }) {
  const now = new Date();
  const baseFilter = { isPublished: true, status: 'ACTIVE' };
  const safeCity = city ? escapeRegex(city) : '';
  const cityFilter = safeCity ? { ...baseFilter, city: new RegExp(`^${safeCity}$`, 'i') } : baseFilter;

  const [
    categories,
    amenities,
    locations,
    banners,
    activeOffers,
    popularProperties,
    featuredProperties,
    budgetProperties,
    recommendedProperties,
    savedIds,
    userDoc,
  ] = await Promise.all([
    Category.find({ isActive: true }).sort({ displayOrder: 1 }).lean(),
    Amenity.find({ isActive: true }).sort({ displayOrder: 1 }).lean(),
    Location.find({ isSupported: true }).sort({ displayOrder: 1 }).lean(),
    Banner.find({
      isActive: true,
      $and: [
        { $or: [{ validFrom: null }, { validFrom: { $lte: now } }] },
        { $or: [{ validUntil: null }, { validUntil: { $gte: now } }] },
      ],
    })
      .sort({ displayOrder: 1 })
      .lean(),
    Offer.find({
      isActive: true,
      validFrom: { $lte: now },
      validUntil: { $gte: now },
    })
      .sort({ createdAt: -1 })
      .limit(5)
      .lean(),
    Property.find(cityFilter)
      .select('-contactPhonePrivate -wifiDetails')
      .populate('amenities', 'code name icon category')
      .sort({ isFeatured: -1, ratingAvg: -1, availableBedsCount: -1 })
      .limit(10)
      .lean(),
    Property.find({ ...baseFilter, isFeatured: true })
      .select('-contactPhonePrivate -wifiDetails')
      .populate('amenities', 'code name icon category')
      .sort({ ratingAvg: -1 })
      .limit(8)
      .lean(),
    Property.find(cityFilter)
      .select('-contactPhonePrivate -wifiDetails')
      .populate('amenities', 'code name icon category')
      .sort({ startingRentPaise: 1 })
      .limit(8)
      .lean(),
    Property.find(cityFilter)
      .select('-contactPhonePrivate -wifiDetails')
      .populate('amenities', 'code name icon category')
      .sort({ availableBedsCount: -1, isVerified: -1 })
      .limit(8)
      .lean(),
    userId ? SavedProperty.find({ user: userId }).select('property').lean() : Promise.resolve([]),
    userId ? User.findById(userId).select('recentlyViewedProperties').lean() : Promise.resolve(null),
  ]);

  let recentlyViewed = [];
  if (userDoc?.recentlyViewedProperties?.length) {
    recentlyViewed = await Property.find({
      _id: { $in: userDoc.recentlyViewedProperties },
      isPublished: true,
      status: 'ACTIVE',
    })
      .select('-contactPhonePrivate -wifiDetails')
      .populate('amenities', 'code name icon category')
      .limit(6)
      .lean();
  }

  const isAuthenticated = Boolean(userId);
  const popularIds = new Set(popularProperties.map((p) => String(p._id)));
  const uniqueRecommended = recommendedProperties.filter((p) => !popularIds.has(String(p._id)));
  const seenIds = new Set([...popularIds, ...uniqueRecommended.map((p) => String(p._id))]);
  const uniqueBudget = budgetProperties.filter((p) => !seenIds.has(String(p._id)));

  const allHomeProps = [
    ...popularProperties,
    ...featuredProperties,
    ...uniqueBudget,
    ...uniqueRecommended,
    ...recentlyViewed,
  ];
  const homeBeds = allHomeProps.length
    ? await Bed.find({ property: { $in: allHomeProps.map((p) => p._id) } })
        .select('property status')
        .lean()
    : [];
  const homeBedMap = groupBedCountsByProperty(homeBeds, allHomeProps);
  const attachCounts = (p) => {
    const sanitized = sanitizePropertyForAudience(p, isAuthenticated);
    const bc = homeBedMap.get(String(p._id)) || summarizeBedCounts([], p);
    return { ...sanitized, bedCounts: bc, totalBedsCount: bc.total, availableBedsCount: bc.vacant };
  };

  return {
    city,
    categories,
    amenities,
    locations,
    banners,
    offers: activeOffers.filter((o) => o.scope === 'ORGANIZATION'),
    popularProperties: popularProperties.map(attachCounts),
    featuredProperties: featuredProperties.map(attachCounts),
    budgetProperties: uniqueBudget.map(attachCounts),
    recommendedProperties: uniqueRecommended.map(attachCounts),
    recentlyViewed: recentlyViewed.map(attachCounts),
    savedPropertyIds: savedIds.map((s) => s.property.toString()),
  };
}

export async function searchMarketplaceProperties(query, userId = null) {
  const { page, limit, skip } = parsePagination(query);
  const filter = { isPublished: true, status: 'ACTIVE' };

  if (query.city) filter.city = new RegExp(`^${escapeRegex(query.city)}$`, 'i');
  if (query.locality) filter.locality = new RegExp(escapeRegex(query.locality), 'i');
  if (query.propertyType) filter.propertyType = query.propertyType.toUpperCase();
  if (query.genderEligibility) filter.genderEligibility = query.genderEligibility.toUpperCase();
  if (query.sharingType) filter.sharingTypes = query.sharingType.toUpperCase();
  if (query.hasAc === 'true') filter.hasAc = true;
  if (query.hasFood === 'true') filter.hasFood = true;
  if (query.hasWifi === 'true') filter.hasWifi = true;
  if (query.hasLaundry === 'true') filter.hasLaundry = true;
  if (query.hasCctv === 'true') filter.hasCctv = true;
  if (query.hasParking === 'true') filter.hasParking = true;
  if (query.hasAttachedBath === 'true') filter.hasAttachedBath = true;
  if (query.verifiedOnly === 'true') filter.isVerified = true;
  if (query.availableOnly === 'true') filter.availableBedsCount = { $gt: 0 };

  if (query.minRent || query.maxRent) {
    filter.startingRentPaise = {};
    if (query.minRent) filter.startingRentPaise.$gte = rupeesToPaise(query.minRent);
    if (query.maxRent) filter.startingRentPaise.$lte = rupeesToPaise(query.maxRent);
  }

  if (query.q) {
    const regex = new RegExp(escapeRegex(query.q), 'i');
    filter.$or = [
      { name: regex },
      { locality: regex },
      { city: regex },
      { landmark: regex },
      { addressLine: regex },
    ];
  }

  const hasBox = ['swLng', 'swLat', 'neLng', 'neLat'].every(
    (k) => query[k] !== undefined && String(query[k]).trim() !== ''
  );
  if (hasBox) {
    const swLng = Number(query.swLng);
    const swLat = Number(query.swLat);
    const neLng = Number(query.neLng);
    const neLat = Number(query.neLat);
    if (
      Number.isFinite(swLng) &&
      Number.isFinite(swLat) &&
      Number.isFinite(neLng) &&
      Number.isFinite(neLat)
    ) {
      filter.location = {
        $geoWithin: {
          $box: [
            [swLng, swLat],
            [neLng, neLat],
          ],
        },
      };
    }
  } else if (query.lat && query.lng) {
    const lat = Number(query.lat);
    const lng = Number(query.lng);
    const maxKm = Number(query.maxDistanceKm || 15);
    if (Number.isFinite(lat) && Number.isFinite(lng) && Number.isFinite(maxKm) && maxKm > 0) {
      filter.location = {
        $geoWithin: {
          $centerSphere: [[lng, lat], maxKm / 6378.1],
        },
      };
    }
  }

  let sortObj = { isFeatured: -1, isVerified: -1, ratingAvg: -1 };
  if (query.sort === 'rent_asc') sortObj = { startingRentPaise: 1 };
  else if (query.sort === 'rent_desc') sortObj = { startingRentPaise: -1 };
  else if (query.sort === 'rating') sortObj = { ratingAvg: -1, reviewsCount: -1 };
  else if (query.sort === 'newest') sortObj = { createdAt: -1 };

  const { items, total } = await findPublicProperties({ filter, sortObj, skip, limit });

  let savedPropertyIds = [];
  if (userId) {
    const saved = await SavedProperty.find({ user: userId }).select('property').lean();
    savedPropertyIds = saved.map((s) => s.property.toString());
  }

  const isAuthenticated = Boolean(userId);
  const searchBeds = items.length
    ? await Bed.find({ property: { $in: items.map((p) => p._id) } })
        .select('property status')
        .lean()
    : [];
  const searchBedMap = groupBedCountsByProperty(searchBeds, items);
  return {
    items: items.map((p) => {
      const bc = searchBedMap.get(String(p._id)) || summarizeBedCounts([], p);
      return {
        ...sanitizePropertyForAudience(p, isAuthenticated),
        bedCounts: bc,
        totalBedsCount: bc.total,
        availableBedsCount: bc.vacant,
        isSaved: savedPropertyIds.includes(p._id.toString()),
      };
    }),
    meta: buildPaginationMeta({ total, page, limit }),
  };
}

export async function getPublicPropertyDetails(slugOrId, userId = null) {
  const isObjectId = /^[a-f\d]{24}$/i.test(String(slugOrId));
  const query = isObjectId ? { _id: slugOrId } : { slug: String(slugOrId).toLowerCase() };

  const property = await Property.findOne({ ...query, isPublished: true, status: 'ACTIVE' })
    .select('-contactPhonePrivate -wifiDetails')
    .populate('brand', 'name slug tagline logoUrl')
    .populate('amenities', 'code name icon category')
    .lean();

  if (!property) {
    throw notFound('Property not found or currently unavailable', 'PROPERTY_NOT_FOUND');
  }

  const now = new Date();
  // Release expired holds lazily for accurate display (writes also happen in background job & hold tx)
  await Promise.all([
    Bed.updateMany(
      { property: property._id, status: BED_STATUS.HELD, holdExpiresAt: { $lte: now } },
      { $set: { status: BED_STATUS.AVAILABLE, holdExpiresAt: null, currentBooking: null } }
    ),
    // Page view increments view count ONLY — never creates a lead.
    Property.updateOne({ _id: property._id }, { $inc: { viewsCount: 1 } }),
  ]);

  const [policy, buildings, floors, rooms, beds, reviews, offers, saved, effectiveSub] = await Promise.all([
    PropertyPolicy.findOne({ property: property._id }).lean(),
    Building.find({ property: property._id, status: 'ACTIVE' }).lean(),
    Floor.find({ property: property._id, status: 'ACTIVE' }).sort({ floorNumber: 1 }).lean(),
    Room.find({ property: property._id, status: 'ACTIVE' }).sort({ roomNumber: 1 }).lean(),
    Bed.find({ property: property._id }).sort({ bedNumber: 1 }).lean(),
    property.reviewsEnabled
      ? Review.find({ property: property._id, moderationStatus: 'PUBLISHED' })
          .populate('user', 'fullName avatarUrl')
          .sort({ createdAt: -1 })
          .limit(20)
          .lean()
      : Promise.resolve([]),
    Offer.find({
      isActive: true,
      scope: 'ORGANIZATION',
      validFrom: { $lte: now },
      validUntil: { $gte: now },
      $or: [{ property: property._id }, { organization: property.organization, property: null }],
    }).lean(),
    userId ? SavedProperty.findOne({ user: userId, property: property._id }).lean() : Promise.resolve(null),
    getEffectivePropertySubscription(property.organization, property._id),
  ]);

  if (userId) {
    await User.findByIdAndUpdate(userId, {
      $pull: { recentlyViewedProperties: property._id },
    });
    await User.findByIdAndUpdate(userId, {
      $push: { recentlyViewedProperties: { $each: [property._id], $position: 0, $slice: 10 } },
    });
  }

  const sanitized = sanitizePropertyForAudience(property, Boolean(userId));
  const ent = effectiveSub?.plan?.entitlements || {};
  const bedCounts = summarizeBedCounts(beds, property);

  return {
    property: {
      ...sanitized,
      bedCounts,
      totalBedsCount: bedCounts.total,
      availableBedsCount: bedCounts.vacant,
      isSaved: Boolean(saved),
      planCapabilities: {
        planCode: effectiveSub?.plan?.code || 'START',
        holdEnabled: Boolean(ent.requestHold),
        leadsEnabled: Boolean(ent.leads),
        myStayEnabled: Boolean(ent.myStay),
      },
    },
    policy,
    inventory: {
      buildings,
      floors,
      rooms,
      beds: beds.map((b) => ({
        _id: b._id,
        building: b.building,
        floor: b.floor,
        room: b.room,
        bedNumber: b.bedNumber,
        bedLabel: b.bedLabel,
        monthlyRentPaise: b.monthlyRentPaise,
        depositPaise: b.depositPaise,
        status: b.status,
        availableFrom: b.availableFrom,
        holdExpiresAt: b.holdExpiresAt,
        position: b.position,
      })),
    },
    reviews,
    offers,
  };
}

export async function toggleSavedProperty(userId, propertyId) {
  const property = await Property.findById(propertyId).select('_id');
  if (!property) throw notFound('Property not found');

  const existing = await SavedProperty.findOne({ user: userId, property: propertyId });
  if (existing) {
    await SavedProperty.deleteOne({ _id: existing._id });
    return { saved: false };
  }
  await SavedProperty.create({ user: userId, property: propertyId });
  return { saved: true };
}

export async function listSavedProperties(userId) {
  const saved = await SavedProperty.find({ user: userId })
    .populate({
      path: 'property',
      select: '-contactPhonePrivate -wifiDetails',
      match: { status: 'ACTIVE' },
    })
    .sort({ createdAt: -1 })
    .lean();

  return saved.filter((s) => s.property).map((s) => ({ ...s.property, isSaved: true }));
}

export async function revealPropertyContactAndLogLead(userId, propertyId, rawAction = 'PHONE_REVEAL') {
  const action = String(rawAction || 'PHONE_REVEAL').toUpperCase();
  if (!VALID_CONTACT_ACTIONS.includes(action)) {
    throw badRequest(`Invalid contact action: ${action}`, 'INVALID_CONTACT_ACTION');
  }

  const [property, user] = await Promise.all([
    Property.findOne({ _id: propertyId, isPublished: true, status: 'ACTIVE' })
      .select('+contactPhonePrivate +whatsappPhone')
      .lean(),
    User.findById(userId).select('fullName phone email').lean(),
  ]);

  if (!property) {
    throw notFound('Property not found or unavailable', 'PROPERTY_NOT_FOUND');
  }
  if (!user) {
    throw notFound('User not found');
  }

  const now = new Date();
  const windowStart = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  let lead = await PropertyLead.findOne({
    property: property._id,
    customer: user._id,
    lastCheckedAt: { $gte: windowStart },
  });

  const deduplicated = Boolean(lead);
  if (lead) {
    lead.lastAction = action;
    if (!lead.actions.includes(action)) lead.actions.push(action);
    lead.interactionCount = (lead.interactionCount || 1) + 1;
    lead.lastCheckedAt = now;
    if (user.phone && !lead.customerPhone) lead.customerPhone = user.phone;
    await lead.save();
  } else {
    lead = await PropertyLead.create({
      organization: property.organization,
      property: property._id,
      customer: user._id,
      customerName: user.fullName || 'Customer',
      customerPhone: user.phone || '',
      customerEmail: user.email || '',
      actions: [action],
      lastAction: action,
      interactionCount: 1,
      status: 'NEW',
      lastCheckedAt: now,
    });

    const effectiveSub = await getEffectivePropertySubscription(property.organization, property._id);
    if (effectiveSub?.plan?.entitlements?.leads) {
      const recipients = await OrganizationMembership.find({
        organization: property.organization,
        status: 'ACTIVE',
        role: { $in: [ROLES.OWNER, ROLES.PROPERTY_MANAGER, ROLES.WARDEN] },
      })
        .select('user')
        .lean();
      const actionLabel =
        action === 'WHATSAPP'
          ? 'WhatsApp'
          : action === 'DIRECTIONS'
            ? 'directions'
            : 'phone number';
      await notifyUsers(
        recipients.map((m) => m.user),
        {
          organizationId: property.organization,
          propertyId: property._id,
          type: 'LEAD',
          title: 'New Hostel Lead',
          message: `${user.fullName || 'A customer'} checked ${actionLabel} for ${property.name}.`,
          actionUrl: '/owner/leads',
          metadata: { leadId: String(lead._id), action },
        }
      );
    }
  }

  const coords = property.location?.coordinates;
  const hasCoords = Array.isArray(coords) && coords.length === 2 && coords.every(Number.isFinite);
  const mapsUrl = hasCoords
    ? `https://www.google.com/maps/dir/?api=1&destination=${coords[1]},${coords[0]}`
    : '';
  const phone = property.contactPhonePrivate || property.contactPhoneMasked || '';
  const whatsappPhone = property.whatsappPhone || phone;

  return {
    phone,
    whatsappPhone,
    addressLine: property.addressLine || `${property.locality}, ${property.city}`,
    coordinates: hasCoords ? coords : null,
    mapsUrl,
    leadId: lead._id,
    deduplicated,
  };
}
