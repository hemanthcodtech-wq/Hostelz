import mongoose from 'mongoose';
import Property from '../models/Property.js';
import Room from '../models/Room.js';
import Bed from '../models/Bed.js';
import Booking from '../models/Booking.js';
import BookingHold from '../models/BookingHold.js';
import InventoryLock from '../models/InventoryLock.js';
import Coupon from '../models/Coupon.js';
import CouponUsage from '../models/CouponUsage.js';
import Resident from '../models/Resident.js';
import Stay from '../models/Stay.js';
import BedAllocation from '../models/BedAllocation.js';
import Deposit from '../models/Deposit.js';
import Commission from '../models/Commission.js';
import OrganizationMembership from '../models/OrganizationMembership.js';
import User from '../models/User.js';
import Payment from '../models/Payment.js';
import Refund from '../models/Refund.js';
import { BED_STATUS, BOOKING_STATUS, PAYMENT_STATUS, ROLES } from '../constants/index.js';
import { badRequest, conflict, forbidden, notFound } from '../utils/ApiError.js';
import { generateReference } from '../utils/security.js';
import { getPlatformConfigMap } from '../repositories/booking.repository.js';
import { syncPropertyBedCounts } from '../repositories/property.repository.js';
import { emitToInventory, emitToOrganization, emitToUser } from '../config/socket.js';
import { notifyUser, notifyUsers } from './notification.service.js';
import { recordAudit } from './audit.service.js';

async function computeCouponDiscount({ couponCode, userId, propertyId, organizationId, basePaise, session }) {
  if (!couponCode) return { discountPaise: 0, coupon: null };
  const now = new Date();
  const coupon = await Coupon.findOne({
    code: couponCode.toUpperCase().trim(),
    isActive: true,
    validFrom: { $lte: now },
    validUntil: { $gte: now },
  }).session(session);

  if (!coupon) {
    throw badRequest('Invalid or expired coupon code', 'INVALID_COUPON');
  }
  if (coupon.scope === 'ORGANIZATION') {
    if (coupon.organization?.toString() !== organizationId.toString()) {
      throw badRequest('Coupon is not valid for this property', 'COUPON_NOT_APPLICABLE');
    }
    if (coupon.property && coupon.property.toString() !== propertyId.toString()) {
      throw badRequest('Coupon is not valid for this property', 'COUPON_NOT_APPLICABLE');
    }
  }
  if (basePaise < (coupon.minBookingAmountPaise || 0)) {
    throw badRequest('Booking amount does not meet coupon minimum requirement', 'COUPON_MIN_NOT_MET');
  }
  if (coupon.usageLimitTotal > 0 && coupon.usedCount >= coupon.usageLimitTotal) {
    throw badRequest('Coupon usage limit reached', 'COUPON_EXHAUSTED');
  }
  const userUses = await CouponUsage.countDocuments({ coupon: coupon._id, user: userId }).session(session);
  if (userUses >= (coupon.usageLimitPerUser || 1)) {
    throw badRequest('You have already used this coupon', 'COUPON_USER_LIMIT');
  }
  if (coupon.newUsersOnly) {
    const priorBookings = await Booking.countDocuments({
      customer: userId,
      status: { $in: [BOOKING_STATUS.CONFIRMED, BOOKING_STATUS.CHECKED_IN, BOOKING_STATUS.COMPLETED] },
    }).session(session);
    if (priorBookings > 0) {
      throw badRequest('This coupon is valid only for first-time bookings', 'COUPON_NEW_USER_ONLY');
    }
  }

  let discountPaise =
    coupon.discountType === 'PERCENT'
      ? Math.round((basePaise * coupon.discountValue) / 100)
      : coupon.discountValue;

  if (coupon.maxDiscountPaise > 0) {
    discountPaise = Math.min(discountPaise, coupon.maxDiscountPaise);
  }
  discountPaise = Math.min(discountPaise, basePaise);

  return { discountPaise, coupon };
}

export async function createBookingRequest(user, payload, req) {
  if (!payload.termsAccepted) {
    throw badRequest('You must accept cancellation and booking terms before submitting');
  }

  const idempotencyKey = payload.idempotencyKey || generateReference('IDEM');

  // Idempotency return if already processed
  const existingBooking = await Booking.findOne({ idempotencyKey, customer: user._id })
    .populate('property', 'name slug city locality images')
    .populate('room', 'roomNumber sharingType')
    .populate('bed', 'bedNumber bedLabel monthlyRentPaise');

  if (existingBooking) {
    return { booking: existingBooking, idempotentReplay: true };
  }

  const platformConfig = await getPlatformConfigMap();
  const holdMinutes = platformConfig.bookingHoldMinutes || 15;
  const now = new Date();
  const holdExpiresAt = new Date(now.getTime() + holdMinutes * 60 * 1000);

  const session = await mongoose.startSession();
  let createdBooking;

  try {
    await session.withTransaction(async () => {
      const property = await Property.findOne({
        _id: payload.propertyId,
        isPublished: true,
        status: 'ACTIVE',
      }).session(session);

      if (!property) {
        throw notFound('Property not found or unavailable for booking');
      }

      // Release any expired locks/holds on this bed before attempting atomic claim
      await InventoryLock.updateMany(
        { bed: payload.bedId, active: true, expiresAt: { $lte: now } },
        { $set: { active: false } },
        { session }
      );
      await BookingHold.updateMany(
        { bed: payload.bedId, status: 'ACTIVE', expiresAt: { $lte: now } },
        { $set: { status: 'EXPIRED' } },
        { session }
      );

      // Atomic conditional bed lock
      const bed = await Bed.findOneAndUpdate(
        {
          _id: payload.bedId,
          property: property._id,
          $or: [
            { status: BED_STATUS.AVAILABLE },
            { status: BED_STATUS.HELD, holdExpiresAt: { $lte: now } },
          ],
        },
        {
          $set: {
            status: BED_STATUS.PENDING_APPROVAL,
            holdExpiresAt,
          },
        },
        { new: true, session }
      );

      if (!bed) {
        throw conflict(
          'This bed is currently unavailable or held by another resident. Please select another bed.',
          'BED_UNAVAILABLE'
        );
      }

      const room = await Room.findById(bed.room).session(session);
      const monthlyRentPaise = bed.monthlyRentPaise;
      const securityDepositPaise = bed.depositPaise ?? property.securityDepositPaise ?? 0;
      const bookingAdvancePaise = property.bookingAdvancePaise || monthlyRentPaise;
      const maintenanceChargePaise = property.maintenanceChargePaise || 0;

      const grossPayablePaise =
        property.bookingPaymentPolicy === 'FIRST_MONTH_AND_DEPOSIT'
          ? monthlyRentPaise + securityDepositPaise + maintenanceChargePaise
          : property.bookingPaymentPolicy === 'PAY_AT_PROPERTY'
            ? 0
            : bookingAdvancePaise;

      const { discountPaise, coupon } = await computeCouponDiscount({
        couponCode: payload.couponCode,
        userId: user._id,
        propertyId: property._id,
        organizationId: property.organization,
        basePaise: Math.max(grossPayablePaise, monthlyRentPaise),
        session,
      });

      const payableNowPaise =
        property.bookingPaymentPolicy === 'PAY_AT_PROPERTY'
          ? 0
          : Math.max(0, grossPayablePaise - discountPaise);

      const bookingNumber = generateReference('BKG');
      const [booking] = await Booking.create(
        [
          {
            bookingNumber,
            organization: property.organization,
            property: property._id,
            building: bed.building,
            floor: bed.floor,
            room: bed.room,
            bed: bed._id,
            customer: user._id,
            source: 'MARKETPLACE',
            idempotencyKey,
            moveInDate: new Date(payload.moveInDate),
            intendedStayMonths: payload.intendedStayMonths || 1,
            residentDetails: {
              fullName: payload.residentDetails.fullName,
              email: payload.residentDetails.email || user.email || '',
              phone: payload.residentDetails.phone,
              gender: payload.residentDetails.gender || '',
              occupation: payload.residentDetails.occupation || '',
              emergencyContactName: payload.residentDetails.emergencyContactName || '',
              emergencyContactPhone: payload.residentDetails.emergencyContactPhone || '',
            },
            pricing: {
              monthlyRentPaise,
              securityDepositPaise,
              bookingAdvancePaise,
              maintenanceChargePaise,
              discountPaise,
              couponCode: coupon ? coupon.code : '',
              payableNowPaise,
              paidPaise: 0,
            },
            paymentPolicy: property.bookingPaymentPolicy,
            status: BOOKING_STATUS.PENDING_APPROVAL,
            paymentStatus: payableNowPaise === 0 ? PAYMENT_STATUS.PAID : PAYMENT_STATUS.UNPAID,
            holdExpiresAt,
            termsAcceptedAt: now,
            notes: payload.notes || '',
          },
        ],
        { session }
      );

      await InventoryLock.create(
        [
          {
            organization: property.organization,
            property: property._id,
            bed: bed._id,
            lockedByUser: user._id,
            booking: booking._id,
            lockType: 'BOOKING_HOLD',
            idempotencyKey,
            active: true,
            expiresAt: new Date(now.getTime() + Math.max(holdMinutes, 120) * 60 * 1000),
          },
        ],
        { session }
      );

      await BookingHold.create(
        [
          {
            booking: booking._id,
            organization: property.organization,
            property: property._id,
            bed: bed._id,
            user: user._id,
            status: 'ACTIVE',
            expiresAt: holdExpiresAt,
          },
        ],
        { session }
      );

      if (coupon) {
        await Coupon.findByIdAndUpdate(coupon._id, { $inc: { usedCount: 1 } }, { session });
        await CouponUsage.create(
          [{ coupon: coupon._id, user: user._id, booking: booking._id, discountPaise }],
          { session }
        );
      }

      bed.currentBooking = booking._id;
      await bed.save({ session });

      await syncPropertyBedCounts(property._id, session);
      createdBooking = booking;
    });
  } finally {
    await session.endSession();
  }

  const hydrated = await Booking.findById(createdBooking._id)
    .populate('property', 'name slug city locality images bookingPaymentPolicy')
    .populate('room', 'roomNumber sharingType')
    .populate('bed', 'bedNumber bedLabel monthlyRentPaise')
    .lean();

  // Notify organization owners & property managers
  const staffMembers = await OrganizationMembership.find({
    organization: hydrated.organization,
    status: 'ACTIVE',
    role: { $in: [ROLES.OWNER, ROLES.PROPERTY_MANAGER, ROLES.WARDEN] },
  })
    .select('user')
    .lean();

  await notifyUsers(
    staffMembers.map((m) => m.user),
    {
      organizationId: hydrated.organization,
      propertyId: hydrated.property._id,
      type: 'BOOKING',
      title: 'New Booking Request',
      message: `${hydrated.residentDetails.fullName} requested Bed ${hydrated.bed.bedNumber} at ${hydrated.property.name}.`,
      actionUrl: '/owner/bookings',
      metadata: { bookingId: hydrated._id.toString() },
    }
  );

  emitToInventory(hydrated.property._id.toString(), 'inventory:updated', {
    propertyId: hydrated.property._id.toString(),
    bedId: hydrated.bed._id.toString(),
  });
  emitToOrganization(hydrated.organization.toString(), 'booking:new', hydrated);

  return { booking: hydrated, idempotentReplay: false };
}

export async function listCustomerBookings(userId, query = {}) {
  const filter = { customer: userId };
  if (query.tab && query.tab !== 'ALL') {
    const tabMap = {
      PENDING: [BOOKING_STATUS.HOLD, BOOKING_STATUS.PENDING_APPROVAL],
      UPCOMING: [BOOKING_STATUS.APPROVED, BOOKING_STATUS.CONFIRMED],
      ONGOING: [BOOKING_STATUS.CHECKED_IN],
      COMPLETED: [BOOKING_STATUS.COMPLETED],
      CANCELLED: [BOOKING_STATUS.CANCELLED, BOOKING_STATUS.REJECTED, BOOKING_STATUS.EXPIRED],
    };
    if (tabMap[query.tab.toUpperCase()]) {
      filter.status = { $in: tabMap[query.tab.toUpperCase()] };
    }
  }

  const bookings = await Booking.find(filter)
    .populate('property', 'name slug city locality images isVerified')
    .populate('room', 'roomNumber sharingType')
    .populate('bed', 'bedNumber bedLabel monthlyRentPaise')
    .sort({ createdAt: -1 })
    .lean();

  const statusOrder = {
    [BOOKING_STATUS.CHECKED_IN]: 1,
    [BOOKING_STATUS.CONFIRMED]: 2,
    [BOOKING_STATUS.APPROVED]: 3,
    [BOOKING_STATUS.PENDING_APPROVAL]: 4,
    [BOOKING_STATUS.HOLD]: 5,
    [BOOKING_STATUS.COMPLETED]: 6,
    [BOOKING_STATUS.CANCELLED]: 7,
    [BOOKING_STATUS.REJECTED]: 8,
    [BOOKING_STATUS.EXPIRED]: 9,
  };

  bookings.sort(
    (a, b) =>
      (statusOrder[a.status] || 99) - (statusOrder[b.status] || 99) ||
      new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );

  // Also compute counts for tabs
  const all = await Booking.find({ customer: userId }).select('status').lean();
  const counts = {
    ALL: all.length,
    PENDING: all.filter((b) => [BOOKING_STATUS.HOLD, BOOKING_STATUS.PENDING_APPROVAL].includes(b.status)).length,
    UPCOMING: all.filter((b) => [BOOKING_STATUS.APPROVED, BOOKING_STATUS.CONFIRMED].includes(b.status)).length,
    ONGOING: all.filter((b) => b.status === BOOKING_STATUS.CHECKED_IN).length,
    COMPLETED: all.filter((b) => b.status === BOOKING_STATUS.COMPLETED).length,
    CANCELLED: all.filter((b) => [BOOKING_STATUS.CANCELLED, BOOKING_STATUS.REJECTED, BOOKING_STATUS.EXPIRED].includes(b.status)).length,
  };

  return { bookings, counts };
}

export async function getBookingDetailsForCustomer(userId, bookingId) {
  const booking = await Booking.findOne({ _id: bookingId, customer: userId })
    .populate('property', 'name slug city locality addressLine images isVerified houseRules')
    .populate('building', 'name code')
    .populate('floor', 'label floorNumber')
    .populate('room', 'roomNumber sharingType isAc hasAttachedBath')
    .populate('bed', 'bedNumber bedLabel monthlyRentPaise depositPaise')
    .lean();

  if (!booking) throw notFound('Booking not found');
  const payments = await Payment.find({ booking: booking._id }).sort({ createdAt: -1 }).lean();
  return { booking, payments };
}

export async function ownerDecisionOnBooking({ organizationId, bookingId, decision, reason = '', actorId, req }) {
  const session = await mongoose.startSession();
  let updated;

  try {
    await session.withTransaction(async () => {
    const booking = await Booking.findOne({ _id: bookingId, organization: organizationId }).session(session);
    if (!booking) throw notFound('Booking not found');
    if (![BOOKING_STATUS.PENDING_APPROVAL, BOOKING_STATUS.HOLD].includes(booking.status)) {
      throw conflict(`Booking is already ${booking.status}`);
    }

    if (decision === 'ACCEPT') {
      const nextStatus =
        booking.paymentPolicy === 'PAY_AT_PROPERTY' || booking.pricing.payableNowPaise === 0
          ? BOOKING_STATUS.CONFIRMED
          : BOOKING_STATUS.APPROVED;

      booking.status = nextStatus;
      booking.approvedBy = actorId;
      booking.approvedAt = new Date();
      booking.holdExpiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24h payment completion window
      await booking.save({ session });

      const lockedBed = await Bed.findOneAndUpdate(
        { _id: booking.bed, currentBooking: booking._id },
        {
          $set: {
            status: nextStatus === BOOKING_STATUS.CONFIRMED ? BED_STATUS.CONFIRMED : BED_STATUS.HELD,
            holdExpiresAt: nextStatus === BOOKING_STATUS.CONFIRMED ? null : booking.holdExpiresAt,
          },
        },
        { new: true, session }
      );
      if (!lockedBed) {
        throw conflict('Bed is no longer held for this booking');
      }
    } else {
      booking.status = BOOKING_STATUS.REJECTED;
      booking.rejectionReason = reason || 'Rejected by property owner';
      await booking.save({ session });

      await Bed.findByIdAndUpdate(
        booking.bed,
        { $set: { status: BED_STATUS.AVAILABLE, currentBooking: null, holdExpiresAt: null } },
        { session }
      );
      await InventoryLock.updateMany(
        { booking: booking._id, active: true },
        { $set: { active: false } },
        { session }
      );
      await BookingHold.updateMany(
        { booking: booking._id, status: 'ACTIVE' },
        { $set: { status: 'RELEASED' } },
        { session }
      );
    }

    await syncPropertyBedCounts(booking.property, session);
    updated = booking;
    });
  } finally {
    await session.endSession();
  }

  await notifyUser({
    userId: updated.customer,
    organizationId: updated.organization,
    propertyId: updated.property,
    type: 'BOOKING',
    title: decision === 'ACCEPT' ? 'Booking Request Approved' : 'Booking Request Declined',
    message:
      decision === 'ACCEPT'
        ? `Your booking ${updated.bookingNumber} was approved. ${updated.status === BOOKING_STATUS.APPROVED ? 'Complete payment to confirm your bed.' : 'Your bed is confirmed!'}`
        : `Your booking ${updated.bookingNumber} was declined: ${updated.rejectionReason}`,
    actionUrl: `/bookings/${updated._id}`,
  });

  emitToUser(updated.customer.toString(), 'booking:updated', updated);
  emitToInventory(updated.property.toString(), 'inventory:updated', { propertyId: updated.property.toString() });

  await recordAudit({
    req,
    actorId,
    organizationId,
    propertyId: updated.property,
    action: decision === 'ACCEPT' ? 'BOOKING_APPROVED' : 'BOOKING_REJECTED',
    resourceType: 'Booking',
    resourceId: updated._id,
  });

  return updated;
}

export async function rescheduleCustomerBooking(userId, bookingId, newMoveInDate) {
  const booking = await Booking.findOne({ _id: bookingId, customer: userId });
  if (!booking) throw notFound('Booking not found');
  if (![BOOKING_STATUS.PENDING_APPROVAL, BOOKING_STATUS.APPROVED, BOOKING_STATUS.CONFIRMED].includes(booking.status)) {
    throw badRequest('Only pending or upcoming bookings can be rescheduled');
  }
  const target = new Date(newMoveInDate);
  if (Number.isNaN(target.getTime()) || target < new Date(Date.now() - 86400000)) {
    throw badRequest('Please choose a valid future move-in date');
  }
  booking.moveInDate = target;
  await booking.save();

  emitToOrganization(booking.organization.toString(), 'booking:updated', booking);
  return booking;
}

export async function cancelCustomerBooking(userId, bookingId, reason = '') {
  const session = await mongoose.startSession();
  let cancelled;

  try {
    await session.withTransaction(async () => {
    const booking = await Booking.findOne({ _id: bookingId, customer: userId }).session(session);
    if (!booking) throw notFound('Booking not found');
    if (
      ![
        BOOKING_STATUS.HOLD,
        BOOKING_STATUS.PENDING_APPROVAL,
        BOOKING_STATUS.APPROVED,
        BOOKING_STATUS.CONFIRMED,
      ].includes(booking.status)
    ) {
      throw badRequest(`Cannot cancel booking in ${booking.status} state`);
    }

    booking.status = BOOKING_STATUS.CANCELLED;
    booking.cancellationReason = reason || 'Cancelled by customer';
    booking.cancelledBy = userId;
    booking.cancelledAt = new Date();
    await booking.save({ session });

    await Bed.findByIdAndUpdate(
      booking.bed,
      { $set: { status: BED_STATUS.AVAILABLE, currentBooking: null, holdExpiresAt: null } },
      { session }
    );
    await InventoryLock.updateMany({ booking: booking._id, active: true }, { $set: { active: false } }, { session });
    await BookingHold.updateMany({ booking: booking._id, status: 'ACTIVE' }, { $set: { status: 'RELEASED' } }, { session });

    // Create refund request automatically if online payment was completed
    if (booking.pricing.paidPaise > 0) {
      const paidPayment = await Payment.findOne({ booking: booking._id, status: PAYMENT_STATUS.PAID }).session(session);
      if (paidPayment) {
        await Refund.create(
          [
            {
              refundReference: generateReference('RFD'),
              organization: booking.organization,
              property: booking.property,
              payment: paidPayment._id,
              booking: booking._id,
              user: userId,
              amountPaise: paidPayment.amountPaise,
              reason: booking.cancellationReason,
              status: 'REQUESTED',
            },
          ],
          { session }
        );
      }
    }

    // Reverse any pending commission on cancellation
    await Commission.updateMany(
      { booking: booking._id, status: { $in: ['PENDING', 'INVOICED'] } },
      { $set: { status: 'REVERSED', netCommissionPaise: 0, notes: 'Reversed due to booking cancellation' } },
      { session }
    );

    await syncPropertyBedCounts(booking.property, session);
    cancelled = booking;
    });
  } finally {
    await session.endSession();
  }

  emitToInventory(cancelled.property.toString(), 'inventory:updated', { propertyId: cancelled.property.toString() });
  emitToOrganization(cancelled.organization.toString(), 'booking:updated', cancelled);
  return cancelled;
}

export async function checkInBookingToActiveStay({ organizationId, bookingId, actorId, expectedCheckoutDate, req }) {
  const platformConfig = await getPlatformConfigMap();
  const session = await mongoose.startSession();
  let stayDoc;
  let residentDoc;

  await session.withTransaction(async () => {
    const booking = await Booking.findOne({ _id: bookingId, organization: organizationId }).session(session);
    if (!booking) throw notFound('Booking not found');
    if (![BOOKING_STATUS.CONFIRMED, BOOKING_STATUS.APPROVED].includes(booking.status)) {
      throw conflict(`Booking must be confirmed/approved before check-in (current: ${booking.status})`);
    }
    if (booking.pricing.payableNowPaise > 0 && booking.paymentStatus !== PAYMENT_STATUS.PAID && booking.paymentPolicy !== 'PAY_AT_PROPERTY') {
      throw badRequest('Booking payment must be completed before check-in');
    }

    const checkInDate = new Date();
    const checkoutDate = expectedCheckoutDate
      ? new Date(expectedCheckoutDate)
      : new Date(checkInDate.getTime() + (booking.intendedStayMonths || 1) * 30 * 24 * 60 * 60 * 1000);

    // Ensure Resident profile exists for property
    residentDoc = await Resident.findOne({
      property: booking.property,
      user: booking.customer,
    }).session(session);

    if (!residentDoc) {
      const [createdRes] = await Resident.create(
        [
          {
            organization: organizationId,
            property: booking.property,
            user: booking.customer,
            residentCode: generateReference('RES').slice(0, 12),
            fullName: booking.residentDetails.fullName,
            email: booking.residentDetails.email,
            phone: booking.residentDetails.phone,
            gender: booking.residentDetails.gender,
            occupation: booking.residentDetails.occupation,
            emergencyContact: {
              name: booking.residentDetails.emergencyContactName,
              phone: booking.residentDetails.emergencyContactPhone,
            },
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
          property: booking.property,
          building: booking.building,
          floor: booking.floor,
          room: booking.room,
          bed: booking.bed,
          resident: residentDoc._id,
          user: booking.customer,
          booking: booking._id,
          checkInDate,
          expectedCheckoutDate: checkoutDate,
          monthlyRentPaise: booking.pricing.monthlyRentPaise,
          securityDepositPaise: booking.pricing.securityDepositPaise,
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
          property: booking.property,
          room: booking.room,
          bed: booking.bed,
          resident: residentDoc._id,
          stay: stay._id,
          booking: booking._id,
          startDate: checkInDate,
          status: 'ACTIVE',
          allocatedBy: actorId,
        },
      ],
      { session }
    );

    if (booking.pricing.securityDepositPaise > 0) {
      await Deposit.create(
        [
          {
            organization: organizationId,
            property: booking.property,
            stay: stay._id,
            resident: residentDoc._id,
            user: booking.customer,
            amountHeldPaise: booking.pricing.securityDepositPaise,
            status: 'HELD',
          },
        ],
        { session }
      );
    }

    await Bed.findByIdAndUpdate(
      booking.bed,
      {
        $set: {
          status: BED_STATUS.OCCUPIED,
          currentResident: residentDoc._id,
          currentBooking: booking._id,
          holdExpiresAt: null,
        },
      },
      { session }
    );

    await InventoryLock.updateMany({ booking: booking._id, active: true }, { $set: { active: false } }, { session });
    await BookingHold.updateMany({ booking: booking._id, status: 'ACTIVE' }, { $set: { status: 'CONVERTED' } }, { session });

    booking.status = BOOKING_STATUS.CHECKED_IN;
    booking.checkedInAt = checkInDate;
    await booking.save({ session });

    await User.findByIdAndUpdate(
      booking.customer,
      { $addToSet: { roles: ROLES.RESIDENT } },
      { session }
    );

    // Marketplace commission on first-month rent ONLY (never recurring monthly rent)
    if (booking.source === 'MARKETPLACE') {
      const existingComm = await Commission.findOne({ booking: booking._id }).session(session);
      if (!existingComm) {
        const rate = platformConfig.commissionRatePercent;
        const basePaise = booking.pricing.monthlyRentPaise;
        const commPaise = Math.round((basePaise * rate) / 100);
        await Commission.create(
          [
            {
              commissionNumber: generateReference('COM'),
              organization: organizationId,
              property: booking.property,
              booking: booking._id,
              stay: stay._id,
              attributionSource: 'MARKETPLACE',
              commissionTrigger: platformConfig.commissionTrigger,
              baseAmountPaise: basePaise,
              commissionRatePercent: rate,
              commissionAmountPaise: commPaise,
              netCommissionPaise: commPaise,
              isRecurringRentExempt: platformConfig.commissionRecurringExempt,
              status: 'PENDING',
            },
          ],
          { session }
        );
      }
    }

    await syncPropertyBedCounts(booking.property, session);
  });
  await session.endSession();

  await notifyUser({
    userId: stayDoc.user,
    organizationId,
    propertyId: stayDoc.property,
    type: 'BOOKING',
    title: 'Welcome! My Stay Activated',
    message: `You are checked in (${stayDoc.stayNumber}). Open My Stay to view Wi-Fi credentials, food menu, and rent details.`,
    actionUrl: '/my-stay',
  });

  emitToUser(stayDoc.user.toString(), 'stay:activated', stayDoc);
  emitToInventory(stayDoc.property.toString(), 'inventory:updated', { propertyId: stayDoc.property.toString() });

  await recordAudit({
    req,
    actorId,
    organizationId,
    propertyId: stayDoc.property,
    action: 'RESIDENT_CHECKED_IN',
    resourceType: 'Stay',
    resourceId: stayDoc._id,
  });

  return { stay: stayDoc, resident: residentDoc };
}

export async function releaseExpiredBookingHolds() {
  const now = new Date();
  const expiredHolds = await BookingHold.find({
    status: 'ACTIVE',
    expiresAt: { $lte: now },
  }).lean();

  if (expiredHolds.length === 0) return { releasedCount: 0 };

  let releasedCount = 0;
  for (const hold of expiredHolds) {
    let didExpire = false;
    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        const booking = await Booking.findById(hold.booking).session(session);
        if (
          booking &&
          [BOOKING_STATUS.HOLD, BOOKING_STATUS.PENDING_APPROVAL, BOOKING_STATUS.APPROVED].includes(booking.status)
        ) {
          booking.status = BOOKING_STATUS.EXPIRED;
          await booking.save({ session });
        }
        await Bed.findOneAndUpdate(
          { _id: hold.bed, currentBooking: hold.booking, status: { $in: [BED_STATUS.HELD, BED_STATUS.PENDING_APPROVAL] } },
          { $set: { status: BED_STATUS.AVAILABLE, currentBooking: null, holdExpiresAt: null } },
          { session }
        );
        const holdUpdated = await BookingHold.findOneAndUpdate(
          { _id: hold._id, status: 'ACTIVE' },
          { $set: { status: 'EXPIRED' } },
          { session }
        );
        await InventoryLock.updateMany({ booking: hold.booking, active: true }, { $set: { active: false } }, { session });
        await syncPropertyBedCounts(hold.property, session);
        if (holdUpdated) {
          didExpire = true;
          releasedCount += 1;
        }
      });
    } finally {
      await session.endSession();
    }

    if (didExpire) {
      await notifyUser({
        userId: hold.user,
        organizationId: hold.organization,
        propertyId: hold.property,
        type: 'HOLD',
        title: 'Your Bed Hold Expired',
        message: `Your hold ${hold.holdNumber || ''} has expired and the bed is vacant again.`,
        actionUrl: '/bookings',
        metadata: { holdId: String(hold._id) },
      });

      const ownerMembers = await OrganizationMembership.find({
        organization: hold.organization,
        status: 'ACTIVE',
        role: { $in: [ROLES.OWNER, ROLES.PROPERTY_MANAGER, ROLES.WARDEN] },
      })
        .select('user')
        .lean();
      await notifyUsers(
        ownerMembers.map((m) => m.user),
        {
          organizationId: hold.organization,
          propertyId: hold.property,
          type: 'HOLD',
          title: 'Bed Hold Expired',
          message: `Hold ${hold.holdNumber || ''} expired. The bed is now available again.`,
          actionUrl: '/owner/bookings',
          metadata: { holdId: String(hold._id) },
        }
      );

      emitToInventory(String(hold.property), 'inventory:updated', { propertyId: String(hold.property) });
    }
  }

  return { releasedCount };
}
