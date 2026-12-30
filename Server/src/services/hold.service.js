import mongoose from 'mongoose';
import Property from '../models/Property.js';
import Bed from '../models/Bed.js';
import Booking from '../models/Booking.js';
import BookingHold from '../models/BookingHold.js';
import InventoryLock from '../models/InventoryLock.js';
import Resident from '../models/Resident.js';
import Stay from '../models/Stay.js';
import BedAllocation from '../models/BedAllocation.js';
import OrganizationMembership from '../models/OrganizationMembership.js';
import User from '../models/User.js';
import { BED_STATUS, BOOKING_STATUS, ROLES } from '../constants/index.js';
import { badRequest, conflict, forbidden, notFound, tooManyRequests } from '../utils/ApiError.js';
import { generateReference } from '../utils/security.js';
import { calculateExtendedHoldExpiry, calculateHoldExpiryIST } from '../utils/holdClock.js';
import { getPlatformConfigMap } from '../repositories/booking.repository.js';
import { syncPropertyBedCounts } from '../repositories/property.repository.js';
import { getEffectivePropertySubscription } from '../middleware/subscription.middleware.js';
import { emitToInventory, emitToOrganization, emitToUser } from '../config/socket.js';
import { notifyUser, notifyUsers } from './notification.service.js';
import { recordAudit } from './audit.service.js';

const OWNER_NOTIFY_ROLES = [ROLES.OWNER, ROLES.PROPERTY_MANAGER, ROLES.WARDEN];
const VALID_OWNER_CANCEL_REASONS = ['NO_ANSWER_2_CALLS', 'OFFLINE_CUSTOMER', 'OTHER'];

async function getOwnerRecipients(organizationId) {
  const members = await OrganizationMembership.find({
    organization: organizationId,
    status: 'ACTIVE',
    role: { $in: OWNER_NOTIFY_ROLES },
  })
    .select('user')
    .lean();
  return members.map((m) => m.user);
}

async function expireStaleHoldsForQuery(filter) {
  const now = new Date();
  const staleHolds = await BookingHold.find({
    ...filter,
    status: 'ACTIVE',
    expiresAt: { $lte: now },
  }).lean();

  if (staleHolds.length === 0) return;

  for (const hold of staleHolds) {
    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        const updated = await BookingHold.findOneAndUpdate(
          { _id: hold._id, status: 'ACTIVE', expiresAt: { $lte: now } },
          { $set: { status: 'EXPIRED' } },
          { new: true, session }
        );
        if (!updated) return;

        await Booking.findByIdAndUpdate(
          hold.booking,
          { $set: { status: BOOKING_STATUS.EXPIRED } },
          { session }
        );
        await Bed.findOneAndUpdate(
          {
            _id: hold.bed,
            currentBooking: hold.booking,
            status: { $in: [BED_STATUS.HELD, BED_STATUS.PENDING_APPROVAL] },
          },
          { $set: { status: BED_STATUS.AVAILABLE, currentBooking: null, holdExpiresAt: null } },
          { session }
        );
        await InventoryLock.updateMany(
          { booking: hold.booking, active: true },
          { $set: { active: false } },
          { session }
        );
        await syncPropertyBedCounts(hold.property, session);
      });
    } finally {
      await session.endSession();
    }
  }
}

async function hydrateOwnerContactMap(propertyIds) {
  const ids = [...new Set(propertyIds.map((id) => String(id)))];
  if (ids.length === 0) return new Map();
  const props = await Property.find({ _id: { $in: ids } })
    .select('contactPhoneMasked +contactPhonePrivate +whatsappPhone addressLine locality city location')
    .lean();
  const map = new Map();
  for (const p of props) {
    const phone = p.contactPhonePrivate || p.contactPhoneMasked || '';
    map.set(String(p._id), {
      phone,
      whatsappPhone: p.whatsappPhone || phone,
      addressLine: p.addressLine || `${p.locality}, ${p.city}`,
      coordinates: p.location?.coordinates || null,
    });
  }
  return map;
}

export async function createInstantHold(user, { propertyId, bedId }, req) {
  const property = await Property.findOne({
    _id: propertyId,
    isPublished: true,
    status: 'ACTIVE',
  })
    .select('+contactPhonePrivate +whatsappPhone')
    .lean();

  if (!property) {
    throw notFound('Property not found or unavailable', 'PROPERTY_NOT_FOUND');
  }

  const sub = await getEffectivePropertySubscription(property.organization, property._id);
  if (!sub?.plan?.entitlements?.requestHold) {
    throw forbidden(
      'Instant bed holds are available on Pro and Elite hostels only. Please call or WhatsApp the hostel directly.',
      'HOLD_NOT_ENABLED_ON_PLAN'
    );
  }

  const now = new Date();
  await expireStaleHoldsForQuery({ user: user._id });

  const existingActive = await BookingHold.findOne({
    user: user._id,
    status: 'ACTIVE',
    expiresAt: { $gt: now },
  }).lean();
  if (existingActive) {
    throw conflict(
      'You already have an active bed hold. Cancel your current hold before holding another bed.',
      'ACTIVE_HOLD_LIMIT_REACHED'
    );
  }

  const platformConfig = await getPlatformConfigMap();
  const cooldownHours = Number(platformConfig.holdReholdCooldownHours ?? 24);
  const holdMinutes = Number(platformConfig.bookingHoldMinutes ?? 180);

  if (cooldownHours > 0) {
    const cooldownSince = new Date(now.getTime() - cooldownHours * 60 * 60 * 1000);
    const recentHoldSameBed = await BookingHold.findOne({
      user: user._id,
      bed: bedId,
      status: { $in: ['EXPIRED', 'CANCELLED', 'RELEASED'] },
      updatedAt: { $gte: cooldownSince },
    }).lean();
    if (recentHoldSameBed) {
      throw tooManyRequests(
        `You recently held this bed. Please wait ${cooldownHours} hours before holding the same bed again.`,
        'BED_REHOLD_COOLDOWN'
      );
    }
  }

  const holdExpiresAt = calculateHoldExpiryIST(now, holdMinutes);
  const session = await mongoose.startSession();
  let createdHold;
  let createdBooking;

  try {
    await session.withTransaction(async () => {
      await InventoryLock.updateMany(
        { bed: bedId, active: true, expiresAt: { $lte: now } },
        { $set: { active: false } },
        { session }
      );
      await BookingHold.updateMany(
        { bed: bedId, status: 'ACTIVE', expiresAt: { $lte: now } },
        { $set: { status: 'EXPIRED' } },
        { session }
      );

      const bed = await Bed.findOneAndUpdate(
        {
          _id: bedId,
          property: property._id,
          $or: [
            { status: BED_STATUS.AVAILABLE },
            { status: BED_STATUS.HELD, holdExpiresAt: { $lte: now } },
          ],
        },
        {
          $set: {
            status: BED_STATUS.HELD,
            holdExpiresAt,
          },
        },
        { new: true, session }
      );

      if (!bed) {
        throw conflict(
          'This bed is already held or occupied. Please choose another available bed.',
          'BED_UNAVAILABLE'
        );
      }

      const [booking] = await Booking.create(
        [
          {
            bookingNumber: generateReference('HLD'),
            organization: property.organization,
            property: property._id,
            building: bed.building,
            floor: bed.floor,
            room: bed.room,
            bed: bed._id,
            customer: user._id,
            source: 'MARKETPLACE',
            idempotencyKey: generateReference('HLDIDEM'),
            moveInDate: now,
            intendedStayMonths: 1,
            residentDetails: {
              fullName: user.fullName || 'Customer',
              email: user.email || '',
              phone: user.phone || 'N/A',
            },
            pricing: {
              monthlyRentPaise: bed.monthlyRentPaise,
              securityDepositPaise: bed.depositPaise ?? property.securityDepositPaise ?? 0,
              bookingAdvancePaise: 0,
              maintenanceChargePaise: 0,
              discountPaise: 0,
              couponCode: '',
              payableNowPaise: 0,
              paidPaise: 0,
            },
            paymentPolicy: 'PAY_AT_PROPERTY',
            status: BOOKING_STATUS.HOLD,
            paymentStatus: 'UNPAID',
            holdExpiresAt,
            termsAcceptedAt: now,
          },
        ],
        { session }
      );
      createdBooking = booking;

      const [hold] = await BookingHold.create(
        [
          {
            holdNumber: booking.bookingNumber,
            booking: booking._id,
            organization: property.organization,
            property: property._id,
            room: bed.room,
            bed: bed._id,
            user: user._id,
            customerName: user.fullName || 'Customer',
            customerPhone: user.phone || '',
            customerEmail: user.email || '',
            status: 'ACTIVE',
            startedAt: now,
            originalExpiresAt: holdExpiresAt,
            expiresAt: holdExpiresAt,
          },
        ],
        { session }
      );
      createdHold = hold;

      await InventoryLock.create(
        [
          {
            organization: property.organization,
            property: property._id,
            bed: bed._id,
            lockedByUser: user._id,
            booking: booking._id,
            lockType: 'BOOKING_HOLD',
            idempotencyKey: booking.idempotencyKey,
            active: true,
            expiresAt: holdExpiresAt,
          },
        ],
        { session }
      );

      bed.currentBooking = booking._id;
      await bed.save({ session });

      await syncPropertyBedCounts(property._id, session);
    });
  } finally {
    await session.endSession();
  }

  const hydrated = await BookingHold.findById(createdHold._id)
    .populate('property', 'name slug city locality addressLine images isVerified')
    .populate('room', 'roomNumber sharingType isAc hasAttachedBath')
    .populate('bed', 'bedNumber bedLabel monthlyRentPaise depositPaise status')
    .lean();

  const ownerPhone = property.contactPhonePrivate || property.contactPhoneMasked || '';
  const ownerContact = {
    phone: ownerPhone,
    whatsappPhone: property.whatsappPhone || ownerPhone,
    addressLine: property.addressLine || `${property.locality}, ${property.city}`,
  };

  const ownerUserIds = await getOwnerRecipients(property.organization);
  await notifyUsers(ownerUserIds, {
    organizationId: property.organization,
    propertyId: property._id,
    type: 'HOLD',
    title: 'New Bed Hold',
    message: `${user.fullName || 'A customer'} placed a 3-hour hold on Bed ${hydrated.bed?.bedNumber || ''} at ${property.name}.`,
    actionUrl: '/owner/bookings',
    metadata: { holdId: String(createdHold._id), bookingId: String(createdBooking._id) },
  });

  emitToInventory(String(property._id), 'inventory:updated', {
    propertyId: String(property._id),
    bedId: String(bedId),
  });
  emitToOrganization(String(property.organization), 'hold:new', hydrated);

  await recordAudit({
    req,
    actorId: user._id,
    actorRoles: user.roles,
    organizationId: property.organization,
    propertyId: property._id,
    action: 'HOLD_CREATED',
    resourceType: 'BookingHold',
    resourceId: createdHold._id,
  });

  return { hold: { ...hydrated, ownerContact } };
}

export async function listCustomerHolds(userId, tab = 'ALL') {
  await expireStaleHoldsForQuery({ user: userId });

  const all = await BookingHold.find({ user: userId })
    .populate('property', 'name slug city locality images isVerified')
    .populate('room', 'roomNumber sharingType')
    .populate('bed', 'bedNumber bedLabel monthlyRentPaise depositPaise status')
    .sort({ createdAt: -1 })
    .lean();

  const activePropIds = all.filter((h) => h.status === 'ACTIVE').map((h) => h.property?._id || h.property);
  const contactMap = await hydrateOwnerContactMap(activePropIds);

  const enriched = all.map((h) => ({
    ...h,
    ownerContact:
      h.status === 'ACTIVE' ? contactMap.get(String(h.property?._id || h.property)) || null : null,
  }));

  const normTab = String(tab || 'ALL').toUpperCase();
  const filtered = enriched.filter((h) => {
    if (normTab === 'ACTIVE') return h.status === 'ACTIVE';
    if (normTab === 'EXPIRED') return h.status === 'EXPIRED';
    if (normTab === 'CANCELLED') return h.status === 'CANCELLED' || h.status === 'RELEASED';
    if (normTab === 'JOINED') return h.status === 'CONVERTED';
    return true;
  });

  return {
    holds: filtered,
    counts: {
      ALL: enriched.length,
      ACTIVE: enriched.filter((h) => h.status === 'ACTIVE').length,
      EXPIRED: enriched.filter((h) => h.status === 'EXPIRED').length,
      CANCELLED: enriched.filter((h) => h.status === 'CANCELLED' || h.status === 'RELEASED').length,
      JOINED: enriched.filter((h) => h.status === 'CONVERTED').length,
    },
  };
}

export async function getCustomerHoldDetail(userId, holdOrBookingId) {
  await expireStaleHoldsForQuery({ user: userId });

  const hold = await BookingHold.findOne({
    user: userId,
    $or: [{ _id: holdOrBookingId }, { booking: holdOrBookingId }],
  })
    .populate('property', 'name slug city locality images isVerified houseRules')
    .populate('room', 'roomNumber sharingType isAc hasAttachedBath')
    .populate('bed', 'bedNumber bedLabel monthlyRentPaise depositPaise status')
    .lean();

  if (!hold) throw notFound('Hold not found');
  const contactMap = await hydrateOwnerContactMap([hold.property?._id || hold.property]);
  return {
    hold: {
      ...hold,
      ownerContact: contactMap.get(String(hold.property?._id || hold.property)) || null,
    },
  };
}

export async function cancelCustomerHold(userId, holdOrBookingId, reason = '', req = null) {
  const session = await mongoose.startSession();
  let cancelled;

  try {
    await session.withTransaction(async () => {
      const hold = await BookingHold.findOne({
        user: userId,
        $or: [{ _id: holdOrBookingId }, { booking: holdOrBookingId }],
      }).session(session);
      if (!hold) throw notFound('Hold not found');
      if (hold.status !== 'ACTIVE') {
        throw badRequest(`Cannot cancel hold in ${hold.status} state`);
      }

      hold.status = 'CANCELLED';
      hold.cancelledAt = new Date();
      hold.cancelledBy = userId;
      hold.cancelledByRole = 'CUSTOMER';
      hold.cancelReasonCode = 'CUSTOMER_CANCELLED';
      hold.cancelReasonText = String(reason || 'Cancelled by customer').slice(0, 300);
      await hold.save({ session });

      await Booking.findByIdAndUpdate(
        hold.booking,
        {
          $set: {
            status: BOOKING_STATUS.CANCELLED,
            cancelledBy: userId,
            cancelledAt: hold.cancelledAt,
            cancellationReason: hold.cancelReasonText,
          },
        },
        { session }
      );
      await Bed.findOneAndUpdate(
        { _id: hold.bed, currentBooking: hold.booking },
        { $set: { status: BED_STATUS.AVAILABLE, currentBooking: null, holdExpiresAt: null } },
        { session }
      );
      await InventoryLock.updateMany(
        { booking: hold.booking, active: true },
        { $set: { active: false } },
        { session }
      );
      await syncPropertyBedCounts(hold.property, session);
      cancelled = hold;
    });
  } finally {
    await session.endSession();
  }

  const ownerUserIds = await getOwnerRecipients(cancelled.organization);
  await notifyUsers(ownerUserIds, {
    organizationId: cancelled.organization,
    propertyId: cancelled.property,
    type: 'HOLD',
    title: 'Bed Hold Cancelled',
    message: `${cancelled.customerName || 'A customer'} cancelled hold ${cancelled.holdNumber || ''}. The bed is vacant again.`,
    actionUrl: '/owner/bookings',
    metadata: { holdId: String(cancelled._id) },
  });

  emitToInventory(String(cancelled.property), 'inventory:updated', { propertyId: String(cancelled.property) });
  emitToOrganization(String(cancelled.organization), 'hold:updated', cancelled);

  await recordAudit({
    req,
    actorId: userId,
    organizationId: cancelled.organization,
    propertyId: cancelled.property,
    action: 'HOLD_CANCELLED_BY_CUSTOMER',
    resourceType: 'BookingHold',
    resourceId: cancelled._id,
  });

  return { hold: cancelled };
}

export async function listOwnerHolds(tenant, query = {}, entitledPropertyIds = null) {
  const filter = { organization: tenant.organizationId };
  if (tenant.propertyId) filter.property = tenant.propertyId;
  else if (Array.isArray(entitledPropertyIds)) filter.property = { $in: entitledPropertyIds };
  else if (tenant.allowedPropertyIds) filter.property = { $in: tenant.allowedPropertyIds };

  await expireStaleHoldsForQuery(filter);

  const all = await BookingHold.find(filter)
    .populate('property', 'name slug locality city')
    .populate('room', 'roomNumber sharingType')
    .populate('bed', 'bedNumber bedLabel monthlyRentPaise status')
    .populate('user', 'fullName phone email')
    .sort({ createdAt: -1 })
    .lean();

  const tab = String(query.tab || 'ALL').toUpperCase();
  const holds = all.filter((h) => {
    if (tab === 'ACTIVE') return h.status === 'ACTIVE';
    if (tab === 'EXPIRED') return h.status === 'EXPIRED';
    if (tab === 'CANCELLED') return h.status === 'CANCELLED' || h.status === 'RELEASED';
    if (tab === 'JOINED') return h.status === 'CONVERTED';
    return true;
  });

  return {
    holds,
    counts: {
      ALL: all.length,
      ACTIVE: all.filter((h) => h.status === 'ACTIVE').length,
      EXPIRED: all.filter((h) => h.status === 'EXPIRED').length,
      CANCELLED: all.filter((h) => h.status === 'CANCELLED' || h.status === 'RELEASED').length,
      JOINED: all.filter((h) => h.status === 'CONVERTED').length,
    },
  };
}

export async function ownerCancelHold({ organizationId, holdId, reasonCode, reasonText = '', actorId, req }) {
  const cleanReason = String(reasonCode || '').toUpperCase();
  if (!VALID_OWNER_CANCEL_REASONS.includes(cleanReason)) {
    throw badRequest(
      'Please choose a valid cancellation reason: NO_ANSWER_2_CALLS, OFFLINE_CUSTOMER, or OTHER',
      'CANCEL_REASON_REQUIRED'
    );
  }

  const session = await mongoose.startSession();
  let cancelled;
  try {
    await session.withTransaction(async () => {
      const hold = await BookingHold.findOne({
        _id: holdId,
        organization: organizationId,
      }).session(session);
      if (!hold) throw notFound('Hold not found');
      if (hold.status !== 'ACTIVE') {
        throw conflict(`Hold is already ${hold.status}`);
      }

      hold.status = 'CANCELLED';
      hold.cancelledAt = new Date();
      hold.cancelledBy = actorId;
      hold.cancelledByRole = 'OWNER';
      hold.cancelReasonCode = cleanReason;
      hold.cancelReasonText = String(reasonText || '').slice(0, 300);
      await hold.save({ session });

      await Booking.findByIdAndUpdate(
        hold.booking,
        {
          $set: {
            status: BOOKING_STATUS.CANCELLED,
            cancelledBy: actorId,
            cancelledAt: hold.cancelledAt,
            cancellationReason: `${cleanReason}${hold.cancelReasonText ? `: ${hold.cancelReasonText}` : ''}`,
          },
        },
        { session }
      );
      await Bed.findOneAndUpdate(
        { _id: hold.bed, currentBooking: hold.booking },
        { $set: { status: BED_STATUS.AVAILABLE, currentBooking: null, holdExpiresAt: null } },
        { session }
      );
      await InventoryLock.updateMany(
        { booking: hold.booking, active: true },
        { $set: { active: false } },
        { session }
      );
      await syncPropertyBedCounts(hold.property, session);
      cancelled = hold;
    });
  } finally {
    await session.endSession();
  }

  const labelMap = {
    NO_ANSWER_2_CALLS: 'No answer to 2 calls',
    OFFLINE_CUSTOMER: 'Offline customer took the bed',
    OTHER: cancelled.cancelReasonText || 'Cancelled by property owner',
  };
  await notifyUser({
    userId: cancelled.user,
    organizationId,
    propertyId: cancelled.property,
    type: 'HOLD',
    title: 'Your Bed Hold Was Cancelled',
    message: `Hold ${cancelled.holdNumber || ''} was cancelled by the hostel owner (${labelMap[cleanReason]}).`,
    actionUrl: '/bookings',
    metadata: { holdId: String(cancelled._id), reasonCode: cleanReason },
  });

  emitToUser(String(cancelled.user), 'hold:updated', cancelled);
  emitToInventory(String(cancelled.property), 'inventory:updated', { propertyId: String(cancelled.property) });

  await recordAudit({
    req,
    actorId,
    organizationId,
    propertyId: cancelled.property,
    action: 'HOLD_CANCELLED_BY_OWNER',
    resourceType: 'BookingHold',
    resourceId: cancelled._id,
    changes: { reasonCode: cleanReason },
  });

  return { hold: cancelled };
}

export async function ownerExtendHold({ organizationId, holdId, extendHours = 2, actorId, req }) {
  const hold = await BookingHold.findOne({ _id: holdId, organization: organizationId });
  if (!hold) throw notFound('Hold not found');
  if (hold.status !== 'ACTIVE') {
    throw conflict(`Cannot extend hold in ${hold.status} state`);
  }

  const newExpiry = calculateExtendedHoldExpiry(
    hold.startedAt || hold.createdAt,
    hold.expiresAt,
    extendHours
  );

  hold.expiresAt = newExpiry;
  hold.extensionCount = (hold.extensionCount || 0) + 1;
  hold.totalExtendedHours = (hold.totalExtendedHours || 0) + Number(extendHours);
  await hold.save();

  await Promise.all([
    Booking.findByIdAndUpdate(hold.booking, { $set: { holdExpiresAt: newExpiry } }),
    Bed.findOneAndUpdate(
      { _id: hold.bed, currentBooking: hold.booking },
      { $set: { holdExpiresAt: newExpiry } }
    ),
    InventoryLock.updateMany(
      { booking: hold.booking, active: true },
      { $set: { expiresAt: newExpiry } }
    ),
  ]);

  await notifyUser({
    userId: hold.user,
    organizationId,
    propertyId: hold.property,
    type: 'HOLD',
    title: 'Bed Hold Extended',
    message: `Your hold ${hold.holdNumber || ''} was extended until ${newExpiry.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST.`,
    actionUrl: '/bookings',
    metadata: { holdId: String(hold._id), expiresAt: newExpiry.toISOString() },
  });

  emitToUser(String(hold.user), 'hold:updated', hold);
  emitToInventory(String(hold.property), 'inventory:updated', { propertyId: String(hold.property) });

  await recordAudit({
    req,
    actorId,
    organizationId,
    propertyId: hold.property,
    action: 'HOLD_EXTENDED_BY_OWNER',
    resourceType: 'BookingHold',
    resourceId: hold._id,
    changes: { extendHours: Number(extendHours), newExpiry },
  });

  return { hold };
}

export async function ownerMarkHoldJoined({ organizationId, holdId, actorId, req }) {
  const session = await mongoose.startSession();
  let stayDoc;
  let residentDoc;
  let holdDoc;

  try {
    await session.withTransaction(async () => {
      const hold = await BookingHold.findOne({ _id: holdId, organization: organizationId }).session(session);
      if (!hold) throw notFound('Hold not found');
      if (hold.status !== 'ACTIVE') {
        throw conflict(`Hold is already ${hold.status}`);
      }
      holdDoc = hold;

      const bed = await Bed.findById(hold.bed).session(session);
      if (!bed) throw notFound('Bed not found');

      const user = await User.findById(hold.user).lean();
      const checkInDate = new Date();
      const checkoutDate = new Date(checkInDate.getTime() + 30 * 24 * 60 * 60 * 1000);

      residentDoc = await Resident.findOne({
        property: hold.property,
        user: hold.user,
      }).session(session);

      if (!residentDoc) {
        const [createdRes] = await Resident.create(
          [
            {
              organization: organizationId,
              property: hold.property,
              user: hold.user,
              residentCode: generateReference('RES').slice(0, 12),
              fullName: hold.customerName || user?.fullName || 'Resident',
              email: hold.customerEmail || user?.email || '',
              phone: hold.customerPhone || user?.phone || '',
              inviteStatus: 'ACTIVATED',
              status: 'ACTIVE',
            },
          ],
          { session }
        );
        residentDoc = createdRes;
      } else {
        residentDoc.status = 'ACTIVE';
        await residentDoc.save({ session });
      }

      const [stay] = await Stay.create(
        [
          {
            stayNumber: generateReference('STY'),
            organization: organizationId,
            property: hold.property,
            building: bed.building,
            floor: bed.floor,
            room: bed.room,
            bed: bed._id,
            resident: residentDoc._id,
            user: hold.user,
            booking: hold.booking,
            checkInDate,
            expectedCheckoutDate: checkoutDate,
            monthlyRentPaise: bed.monthlyRentPaise || 0,
            securityDepositPaise: bed.depositPaise || 0,
            status: 'ACTIVE',
            activatedBy: actorId,
          },
        ],
        { session }
      );
      stayDoc = stay;

      await BedAllocation.create(
        [
          {
            organization: organizationId,
            property: hold.property,
            room: bed.room,
            bed: bed._id,
            resident: residentDoc._id,
            stay: stay._id,
            booking: hold.booking,
            startDate: checkInDate,
            status: 'ACTIVE',
            allocatedBy: actorId,
          },
        ],
        { session }
      );

      bed.status = BED_STATUS.OCCUPIED;
      bed.currentResident = residentDoc._id;
      bed.currentBooking = hold.booking;
      bed.holdExpiresAt = null;
      await bed.save({ session });

      hold.status = 'CONVERTED';
      await hold.save({ session });

      await Booking.findByIdAndUpdate(
        hold.booking,
        { $set: { status: BOOKING_STATUS.CHECKED_IN, checkedInAt: checkInDate } },
        { session }
      );
      await InventoryLock.updateMany(
        { booking: hold.booking, active: true },
        { $set: { active: false } },
        { session }
      );
      await User.findByIdAndUpdate(
        hold.user,
        { $addToSet: { roles: ROLES.RESIDENT } },
        { session }
      );

      await syncPropertyBedCounts(hold.property, session);
    });
  } finally {
    await session.endSession();
  }

  const sub = await getEffectivePropertySubscription(organizationId, holdDoc.property);
  const myStayEnabled = Boolean(sub?.plan?.entitlements?.myStay);

  await notifyUser({
    userId: holdDoc.user,
    organizationId,
    propertyId: holdDoc.property,
    type: 'HOLD',
    title: 'Welcome! Checked In',
    message: myStayEnabled
      ? `You have joined and checked in (${stayDoc.stayNumber}). Open My Stay for food, Wi-Fi & support.`
      : `You have joined and checked in (${stayDoc.stayNumber}).`,
    actionUrl: myStayEnabled ? '/my-stay' : '/bookings',
  });

  emitToUser(String(holdDoc.user), 'stay:activated', stayDoc);
  emitToInventory(String(holdDoc.property), 'inventory:updated', { propertyId: String(holdDoc.property) });

  await recordAudit({
    req,
    actorId,
    organizationId,
    propertyId: holdDoc.property,
    action: 'HOLD_MARKED_JOINED',
    resourceType: 'Stay',
    resourceId: stayDoc._id,
  });

  return { hold: holdDoc, stay: stayDoc, resident: residentDoc };
}
