import crypto from 'crypto';
import mongoose from 'mongoose';
import Organization from '../models/Organization.js';
import Brand from '../models/Brand.js';
import Property from '../models/Property.js';
import PropertyPolicy from '../models/PropertyPolicy.js';
import PropertyVerification from '../models/PropertyVerification.js';
import Room from '../models/Room.js';
import Bed from '../models/Bed.js';
import BedAllocation from '../models/BedAllocation.js';
import Booking from '../models/Booking.js';
import Resident from '../models/Resident.js';
import Stay from '../models/Stay.js';
import StayExtension from '../models/StayExtension.js';
import CheckoutNotice from '../models/CheckoutNotice.js';
import Deposit from '../models/Deposit.js';
import RentInvoice from '../models/RentInvoice.js';
import Payment from '../models/Payment.js';
import Expense from '../models/Expense.js';
import FoodMenu from '../models/FoodMenu.js';
import MealRSVP from '../models/MealRSVP.js';
import MealProduction from '../models/MealProduction.js';
import FoodExpense from '../models/FoodExpense.js';
import Complaint from '../models/Complaint.js';
import ServiceRequest from '../models/ServiceRequest.js';
import Announcement from '../models/Announcement.js';
import Staff from '../models/Staff.js';
import StaffAttendance from '../models/StaffAttendance.js';
import StaffSalary from '../models/StaffSalary.js';
import OrganizationMembership from '../models/OrganizationMembership.js';
import Offer from '../models/Offer.js';
import Coupon from '../models/Coupon.js';
import Commission from '../models/Commission.js';
import CommissionInvoice from '../models/CommissionInvoice.js';
import Subscription from '../models/Subscription.js';
import SubscriptionPlan from '../models/SubscriptionPlan.js';
import SubscriptionInvoice from '../models/SubscriptionInvoice.js';
import User from '../models/User.js';
import { BED_STATUS, BOOKING_STATUS, PAYMENT_STATUS, ROLES } from '../constants/index.js';
import { badRequest, conflict, notFound } from '../utils/ApiError.js';
import { generateReference } from '../utils/security.js';
import { slugify } from '../utils/format.js';
import { syncPropertyBedCounts } from '../repositories/property.repository.js';
import { syncMealProductionCounts } from './resident.service.js';
import { appendLedgerEntry } from './ledger.service.js';
import { notifyUser } from './notification.service.js';
import { emitToInventory, emitToUser } from '../config/socket.js';
import env from '../config/env.js';
import { DEFAULT_MAP_CENTER, geocodeForward, isMapsConfigured } from '../config/maps.js';
import logger from '../utils/logger.js';

function isValidCoordinates(coords) {
  return (
    Array.isArray(coords) &&
    coords.length === 2 &&
    Number.isFinite(Number(coords[0])) &&
    Number.isFinite(Number(coords[1])) &&
    Number(coords[0]) >= -180 &&
    Number(coords[0]) <= 180 &&
    Number(coords[1]) >= -90 &&
    Number(coords[1]) <= 90
  );
}

async function resolvePropertyCoordinates({
  coordinates,
  addressLine,
  locality,
  city,
  pincode,
  fallback = DEFAULT_MAP_CENTER,
}) {
  if (isValidCoordinates(coordinates)) {
    return [Number(coordinates[0]), Number(coordinates[1])];
  }
  if (isMapsConfigured() && env.NODE_ENV !== 'test') {
    const query = [addressLine, locality, city, pincode].filter(Boolean).join(', ');
    if (query.trim().length >= 2) {
      try {
        const results = await geocodeForward({ query, country: 'IN', limit: 1 });
        if (results[0] && isValidCoordinates(results[0].coordinates)) {
          return results[0].coordinates;
        }
      } catch (err) {
        logger.warn('Auto-geocoding property coordinates failed; using fallback', {
          query,
          error: err.message,
        });
      }
    }
  }
  return fallback;
}

function buildPropertyScopeFilter(tenant, extra = {}) {
  const filter = { organization: tenant.organizationId, ...extra };
  if (tenant.propertyId) {
    filter.property = tenant.propertyId;
  } else if (tenant.allowedPropertyIds) {
    filter.property = { $in: tenant.allowedPropertyIds };
  }
  return filter;
}

export async function getOwnerDashboardAnalytics(tenant, query = {}) {
  const propFilter = { organization: tenant.organizationId, status: { $ne: 'INACTIVE' } };
  if (tenant.propertyId) propFilter._id = tenant.propertyId;
  else if (tenant.allowedPropertyIds) propFilter._id = { $in: tenant.allowedPropertyIds };
  if (query.brandId) propFilter.brand = query.brandId;

  const properties = await Property.find(propFilter).lean();
  const propertyIds = properties.map((p) => p._id);

  const now = new Date();
  const currentMonthStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const next7Days = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

  const [
    roomsCount,
    beds,
    activeResidentsCount,
    pendingBookingsCount,
    upcomingCheckInsCount,
    upcomingCheckoutsCount,
    monthInvoices,
    monthPayments,
    monthExpenses,
    foodProductions,
    openComplaintsCount,
  ] = await Promise.all([
    Room.countDocuments({ property: { $in: propertyIds }, status: 'ACTIVE' }),
    Bed.find({ property: { $in: propertyIds } }).lean(),
    Stay.countDocuments({ property: { $in: propertyIds }, status: { $in: ['ACTIVE', 'NOTICE_PERIOD'] } }),
    Booking.countDocuments({
      property: { $in: propertyIds },
      status: { $in: [BOOKING_STATUS.PENDING_APPROVAL, BOOKING_STATUS.HOLD] },
    }),
    Booking.countDocuments({
      property: { $in: propertyIds },
      status: { $in: [BOOKING_STATUS.APPROVED, BOOKING_STATUS.CONFIRMED] },
      moveInDate: { $lte: next7Days },
    }),
    Stay.countDocuments({
      property: { $in: propertyIds },
      status: { $in: ['ACTIVE', 'NOTICE_PERIOD'] },
      expectedCheckoutDate: { $lte: next7Days },
    }),
    RentInvoice.find({
      property: { $in: propertyIds },
      billingMonth: query.month || currentMonthStr,
      status: { $ne: 'VOID' },
    }).lean(),
    Payment.find({
      property: { $in: propertyIds },
      status: PAYMENT_STATUS.PAID,
      paidAt: { $gte: monthStart },
    }).lean(),
    Expense.find({
      property: { $in: propertyIds },
      expenseDate: { $gte: monthStart },
    }).lean(),
    MealProduction.find({ property: { $in: propertyIds } }).sort({ date: -1 }).limit(14).lean(),
    Complaint.countDocuments({
      property: { $in: propertyIds },
      status: { $nin: ['RESOLVED', 'CLOSED'] },
    }),
  ]);

  const totalBeds = beds.length;
  const occupiedBeds = beds.filter((b) => [BED_STATUS.OCCUPIED, BED_STATUS.NOTICE_PERIOD].includes(b.status)).length;
  const blockedBeds = beds.filter((b) => [BED_STATUS.MAINTENANCE, BED_STATUS.BLOCKED].includes(b.status)).length;
  const availableBeds = beds.filter((b) => b.status === BED_STATUS.AVAILABLE).length;
  const occupancyPercent = totalBeds > 0 ? Math.round((occupiedBeds / totalBeds) * 1000) / 10 : 0;

  // Vacancy revenue opportunity: sum of monthlyRentPaise for rentable vacant beds (excludes maintenance & blocked)
  const vacancyRevenueOpportunityPaise = beds
    .filter((b) => [BED_STATUS.AVAILABLE, BED_STATUS.HELD, BED_STATUS.PENDING_APPROVAL].includes(b.status))
    .reduce((sum, b) => sum + b.monthlyRentPaise, 0);

  const monthlyRentBilledPaise = monthInvoices.reduce((sum, i) => sum + i.totalAmountPaise, 0);
  const outstandingRentPaise = monthInvoices.reduce((sum, i) => sum + i.balanceAmountPaise, 0);
  const rentCollectedPaise = monthPayments.reduce((sum, p) => sum + p.amountPaise, 0);
  const monthlyExpensesPaise = monthExpenses.reduce((sum, e) => sum + e.amountPaise, 0);
  const netOperatingSurplusPaise = rentCollectedPaise - monthlyExpensesPaise;

  // Property-wise breakdown
  const propertyPerformance = properties.map((p) => {
    const pBeds = beds.filter((b) => b.property.toString() === p._id.toString());
    const pOccupied = pBeds.filter((b) => [BED_STATUS.OCCUPIED, BED_STATUS.NOTICE_PERIOD].includes(b.status)).length;
    const pCollected = monthPayments
      .filter((pay) => pay.property?.toString() === p._id.toString())
      .reduce((s, pay) => s + pay.amountPaise, 0);
    return {
      propertyId: p._id,
      name: p.name,
      city: p.city,
      totalBeds: pBeds.length,
      occupiedBeds: pOccupied,
      occupancyPercent: pBeds.length ? Math.round((pOccupied / pBeds.length) * 100) : 0,
      collectedPaise: pCollected,
    };
  });

  // Monthly trends over last 6 months from Payments and Expenses
  const sixMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 5, 1);
  const [recentPayments, recentExpenses] = await Promise.all([
    Payment.find({ property: { $in: propertyIds }, status: PAYMENT_STATUS.PAID, paidAt: { $gte: sixMonthsAgo } }).lean(),
    Expense.find({ property: { $in: propertyIds }, expenseDate: { $gte: sixMonthsAgo } }).lean(),
  ]);

  const monthlySeries = [];
  for (let i = 5; i >= 0; i -= 1) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const label = d.toLocaleString('en-IN', { month: 'short' });
    const incomePaise = recentPayments
      .filter((p) => {
        const pd = new Date(p.paidAt);
        return `${pd.getFullYear()}-${String(pd.getMonth() + 1).padStart(2, '0')}` === key;
      })
      .reduce((s, p) => s + p.amountPaise, 0);
    const expensePaise = recentExpenses
      .filter((e) => {
        const ed = new Date(e.expenseDate);
        return `${ed.getFullYear()}-${String(ed.getMonth() + 1).padStart(2, '0')}` === key;
      })
      .reduce((s, e) => s + e.amountPaise, 0);
    monthlySeries.push({
      month: label,
      incomeRupees: Math.round(incomePaise / 100),
      expenseRupees: Math.round(expensePaise / 100),
    });
  }

  return {
    summary: {
      totalProperties: properties.length,
      totalRooms: roomsCount,
      totalBeds,
      occupiedBeds,
      availableBeds,
      blockedBeds,
      occupancyPercent,
      activeResidents: activeResidentsCount,
      pendingBookings: pendingBookingsCount,
      upcomingCheckIns: upcomingCheckInsCount,
      upcomingCheckouts: upcomingCheckoutsCount,
      openComplaints: openComplaintsCount,
      monthlyRentBilledPaise,
      rentCollectedPaise,
      outstandingRentPaise,
      monthlyExpensesPaise,
      netOperatingSurplusPaise,
      vacancyRevenueOpportunity: {
        amountPaise: vacancyRevenueOpportunityPaise,
        isEstimate: true,
        label: 'Estimated monthly revenue opportunity (excludes maintenance & blocked beds)',
      },
    },
    charts: {
      monthlySeries,
      propertyPerformance,
      foodConsumption: foodProductions.map((f) => ({
        date: f.date,
        mealType: f.mealType,
        planned: f.plannedServings,
        prepared: f.preparedPortions,
        served: f.servedPortions,
        wasted: f.wastedPortions,
      })),
    },
  };
}

export async function listOwnerBrands(organizationId) {
  return Brand.find({ organization: organizationId }).sort({ createdAt: -1 }).lean();
}

export async function createOwnerBrand(organizationId, payload) {
  const slug = slugify(payload.name);
  return Brand.create({
    organization: organizationId,
    name: payload.name,
    slug,
    tagline: payload.tagline || '',
    description: payload.description || '',
    logoUrl: payload.logoUrl || '',
  });
}

export async function listOwnerProperties(tenant) {
  const filter = { organization: tenant.organizationId };
  if (tenant.allowedPropertyIds) filter._id = { $in: tenant.allowedPropertyIds };
  return Property.find(filter).populate('brand', 'name').sort({ createdAt: -1 }).lean();
}

export async function createOwnerProperty(organizationId, payload) {
  const slugBase = slugify(payload.name);
  const slug = `${slugBase}-${crypto.randomBytes(2).toString('hex')}`;
  const resolvedCoords = await resolvePropertyCoordinates({
    coordinates: payload.coordinates,
    addressLine: payload.addressLine,
    locality: payload.locality,
    city: payload.city,
    pincode: payload.pincode,
  });
  const property = await Property.create({
    organization: organizationId,
    brand: payload.brandId || null,
    name: payload.name,
    slug,
    propertyType: payload.propertyType,
    genderEligibility: payload.genderEligibility || 'UNISEX',
    tagline: payload.tagline || '',
    description: payload.description || '',
    city: payload.city,
    locality: payload.locality,
    addressLine: payload.addressLine,
    pincode: payload.pincode || '',
    landmark: payload.landmark || '',
    location: { type: 'Point', coordinates: resolvedCoords },
    images: payload.images || [],
    hasFood: Boolean(payload.hasFood),
    hasWifi: payload.hasWifi ?? true,
    hasAc: payload.hasAc ?? true,
    hasLaundry: payload.hasLaundry ?? true,
    hasCctv: payload.hasCctv ?? true,
    hasParking: Boolean(payload.hasParking),
    hasAttachedBath: payload.hasAttachedBath ?? true,
    startingRentPaise: payload.startingRentPaise,
    securityDepositPaise: payload.securityDepositPaise ?? payload.startingRentPaise,
    bookingAdvancePaise: payload.bookingAdvancePaise ?? 200000,
    bookingPaymentPolicy: payload.bookingPaymentPolicy || 'ADVANCE_ONLY',
    noticePeriodDays: payload.noticePeriodDays ?? 30,
    houseRules: payload.houseRules || [],
    contactPhoneMasked: payload.contactPhone || '',
    contactPhonePrivate: payload.contactPhone || '',
    verificationStatus: 'DRAFT',
    isPublished: false,
  });

  await PropertyPolicy.create({
    organization: organizationId,
    property: property._id,
  });

  return property;
}

export async function updateOwnerProperty(organizationId, propertyId, updates) {
  const property = await Property.findOne({ _id: propertyId, organization: organizationId });
  if (!property) throw notFound('Property not found');

  const allowedFields = [
    'name',
    'propertyType',
    'genderEligibility',
    'tagline',
    'description',
    'city',
    'locality',
    'addressLine',
    'pincode',
    'landmark',
    'images',
    'hasFood',
    'foodDetails',
    'hasWifi',
    'wifiDetails',
    'hasAc',
    'hasLaundry',
    'hasCctv',
    'hasParking',
    'hasAttachedBath',
    'startingRentPaise',
    'securityDepositPaise',
    'maintenanceChargePaise',
    'bookingAdvancePaise',
    'bookingPaymentPolicy',
    'noticePeriodDays',
    'houseRules',
    'securityFeatures',
    'reviewsEnabled',
  ];

  for (const field of allowedFields) {
    if (updates[field] !== undefined) {
      property[field] = updates[field];
    }
  }
  const addressChanged = ['addressLine', 'locality', 'city', 'pincode'].some(
    (field) => updates[field] !== undefined
  );
  if (isValidCoordinates(updates.coordinates)) {
    property.location = {
      type: 'Point',
      coordinates: [Number(updates.coordinates[0]), Number(updates.coordinates[1])],
    };
  } else if (addressChanged) {
    const resolvedCoords = await resolvePropertyCoordinates({
      addressLine: property.addressLine,
      locality: property.locality,
      city: property.city,
      pincode: property.pincode,
      fallback: property.location?.coordinates || DEFAULT_MAP_CENTER,
    });
    property.location = {
      type: 'Point',
      coordinates: resolvedCoords,
    };
  }
  if (updates.isPublished !== undefined) {
    if (updates.isPublished && !property.isVerified) {
      throw badRequest('Property must be verified by Hostelzzz before publishing to the marketplace');
    }
    property.isPublished = Boolean(updates.isPublished);
  }
  await property.save();
  return property;
}

export async function submitPropertyVerification(organizationId, propertyId, userId, payload) {
  const property = await Property.findOne({ _id: propertyId, organization: organizationId });
  if (!property) throw notFound('Property not found');

  property.verificationStatus = 'PENDING';
  await property.save();

  return PropertyVerification.create({
    organization: organizationId,
    property: property._id,
    submittedBy: userId,
    documents: payload.documents || [],
    notes: payload.notes || '',
    status: 'PENDING',
  });
}

export async function listOwnerBookings(tenant, query = {}) {
  const filter = buildPropertyScopeFilter(tenant);
  if (query.status) filter.status = query.status;

  return Booking.find(filter)
    .populate('property', 'name city locality')
    .populate('room', 'roomNumber sharingType')
    .populate('bed', 'bedNumber monthlyRentPaise')
    .populate('customer', 'fullName email phone')
    .sort({ createdAt: -1 })
    .lean();
}

export async function listOwnerResidents(tenant, query = {}) {
  const filter = buildPropertyScopeFilter(tenant);
  if (query.status) filter.status = query.status;

  const [residents, stays, extensions, checkoutNotices] = await Promise.all([
    Resident.find(filter).populate('property', 'name city').sort({ createdAt: -1 }).lean(),
    Stay.find(filter)
      .populate('property', 'name')
      .populate('room', 'roomNumber')
      .populate('bed', 'bedNumber monthlyRentPaise')
      .populate('resident', 'fullName phone email residentCode kycStatus inviteStatus')
      .sort({ checkInDate: -1 })
      .lean(),
    StayExtension.find({ organization: tenant.organizationId, status: 'PENDING' })
      .populate('stay', 'stayNumber expectedCheckoutDate')
      .lean(),
    CheckoutNotice.find(buildPropertyScopeFilter(tenant))
      .populate('resident', 'fullName phone')
      .populate('stay', 'stayNumber')
      .sort({ createdAt: -1 })
      .lean(),
  ]);

  return { residents, stays, pendingExtensions: extensions, checkoutNotices };
}

export async function createWalkInResident({ organizationId, propertyId, actorId, payload }) {
  const session = await mongoose.startSession();
  let residentDoc;
  let stayDoc;

  await session.withTransaction(async () => {
    const bed = await Bed.findOneAndUpdate(
      { _id: payload.bedId, property: propertyId, organization: organizationId, status: BED_STATUS.AVAILABLE },
      { $set: { status: BED_STATUS.OCCUPIED, holdExpiresAt: null } },
      { new: true, session }
    );
    if (!bed) throw conflict('Selected bed is not available');

    let user = null;
    if (payload.email || payload.phone) {
      const or = [];
      if (payload.email) or.push({ email: payload.email.toLowerCase() });
      if (payload.phone) or.push({ phone: payload.phone });
      user = await User.findOne({ $or: or }).session(session);
    }

    const inviteToken = crypto.randomBytes(16).toString('hex');
    const [resident] = await Resident.create(
      [
        {
          organization: organizationId,
          property: propertyId,
          user: user?._id || null,
          residentCode: generateReference('RES').slice(0, 12),
          fullName: payload.fullName,
          email: payload.email || '',
          phone: payload.phone,
          gender: payload.gender || '',
          occupation: payload.occupation || '',
          emergencyContact: payload.emergencyContact || {},
          kycStatus: payload.kycStatus || 'PENDING',
          inviteTokenHash: crypto.createHash('sha256').update(inviteToken).digest('hex'),
          inviteStatus: user ? 'ACTIVATED' : 'INVITED',
          status: 'ACTIVE',
        },
      ],
      { session }
    );
    residentDoc = resident;

    const checkInDate = payload.checkInDate ? new Date(payload.checkInDate) : new Date();
    const expectedCheckoutDate = payload.expectedCheckoutDate
      ? new Date(payload.expectedCheckoutDate)
      : new Date(checkInDate.getTime() + 90 * 24 * 60 * 60 * 1000);

    const [stay] = await Stay.create(
      [
        {
          stayNumber: generateReference('STY'),
          organization: organizationId,
          property: propertyId,
          building: bed.building,
          floor: bed.floor,
          room: bed.room,
          bed: bed._id,
          resident: resident._id,
          user: user?._id || null,
          checkInDate,
          expectedCheckoutDate,
          monthlyRentPaise: payload.monthlyRentPaise ?? bed.monthlyRentPaise,
          securityDepositPaise: payload.securityDepositPaise ?? bed.depositPaise,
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
          property: propertyId,
          room: bed.room,
          bed: bed._id,
          resident: resident._id,
          stay: stay._id,
          startDate: checkInDate,
          status: 'ACTIVE',
          allocatedBy: actorId,
        },
      ],
      { session }
    );

    if (stay.securityDepositPaise > 0) {
      await Deposit.create(
        [
          {
            organization: organizationId,
            property: propertyId,
            stay: stay._id,
            resident: resident._id,
            user: user?._id || null,
            amountHeldPaise: stay.securityDepositPaise,
            status: 'HELD',
          },
        ],
        { session }
      );
    }

    bed.currentResident = resident._id;
    await bed.save({ session });

    if (user) {
      await User.findByIdAndUpdate(user._id, { $addToSet: { roles: ROLES.RESIDENT } }, { session });
    }

    await syncPropertyBedCounts(propertyId, session);
  });
  await session.endSession();

  emitToInventory(propertyId.toString(), 'inventory:updated', { propertyId: propertyId.toString() });
  return { resident: residentDoc, stay: stayDoc };
}

export async function transferResidentBed({ organizationId, stayId, targetBedId, actorId, reason = '' }) {
  const session = await mongoose.startSession();
  let updatedStay;

  await session.withTransaction(async () => {
    const stay = await Stay.findOne({ _id: stayId, organization: organizationId, status: { $in: ['ACTIVE', 'NOTICE_PERIOD'] } }).session(session);
    if (!stay) throw notFound('Active stay not found');

    const newBed = await Bed.findOneAndUpdate(
      { _id: targetBedId, property: stay.property, organization: organizationId, status: BED_STATUS.AVAILABLE },
      { $set: { status: BED_STATUS.OCCUPIED, currentResident: stay.resident } },
      { new: true, session }
    );
    if (!newBed) throw conflict('Target bed is not available');

    const oldBedId = stay.bed;
    await Bed.findByIdAndUpdate(
      oldBedId,
      { $set: { status: BED_STATUS.AVAILABLE, currentResident: null, currentBooking: null } },
      { session }
    );

    await BedAllocation.updateMany(
      { stay: stay._id, status: 'ACTIVE' },
      { $set: { status: 'TRANSFERRED', endDate: new Date(), releasedBy: actorId, releaseReason: reason || 'Bed transfer' } },
      { session }
    );

    await BedAllocation.create(
      [
        {
          organization: organizationId,
          property: stay.property,
          room: newBed.room,
          bed: newBed._id,
          resident: stay.resident,
          stay: stay._id,
          startDate: new Date(),
          status: 'ACTIVE',
          allocatedBy: actorId,
        },
      ],
      { session }
    );

    stay.building = newBed.building;
    stay.floor = newBed.floor;
    stay.room = newBed.room;
    stay.bed = newBed._id;
    stay.monthlyRentPaise = newBed.monthlyRentPaise;
    await stay.save({ session });
    await syncPropertyBedCounts(stay.property, session);
    updatedStay = stay;
  });
  await session.endSession();

  emitToInventory(updatedStay.property.toString(), 'inventory:updated', { propertyId: updatedStay.property.toString() });
  return updatedStay;
}

export async function approveAndCompleteCheckout({ organizationId, noticeId, actorId, deductionsPaise = 0, deductionNotes = '' }) {
  const session = await mongoose.startSession();
  let settledNotice;

  await session.withTransaction(async () => {
    const notice = await CheckoutNotice.findOne({ _id: noticeId, organization: organizationId }).session(session);
    if (!notice) throw notFound('Checkout notice not found');
    if (notice.status === 'COMPLETED') throw conflict('Checkout already completed');

    const stay = await Stay.findById(notice.stay).session(session);
    if (!stay) throw notFound('Stay not found');

    const deposit = await Deposit.findOne({ stay: stay._id }).session(session);
    const depositHeldPaise = deposit?.amountHeldPaise || stay.securityDepositPaise || 0;
    const pendingRent = notice.settlement.pendingRentPaise || 0;
    const totalDeducted = pendingRent + deductionsPaise;
    const netRefundablePaise = Math.max(0, depositHeldPaise - totalDeducted);
    const netDueFromResidentPaise = Math.max(0, totalDeducted - depositHeldPaise);

    notice.settlement.deductionsPaise = deductionsPaise;
    notice.settlement.deductionNotes = deductionNotes;
    notice.settlement.netRefundablePaise = netRefundablePaise;
    notice.settlement.netDueFromResidentPaise = netDueFromResidentPaise;
    notice.settlement.refundStatus = netRefundablePaise > 0 ? 'INITIATED' : 'NOT_APPLICABLE';
    notice.status = 'COMPLETED';
    notice.approvedBy = actorId;
    notice.completedAt = new Date();
    await notice.save({ session });

    if (deposit) {
      deposit.deductionsPaise = deductionsPaise + pendingRent;
      deposit.refundedPaise = netRefundablePaise;
      deposit.status = netRefundablePaise > 0 ? 'REFUNDED' : 'FORFEITED';
      deposit.notes = deductionNotes;
      await deposit.save({ session });
    }

    stay.status = 'COMPLETED';
    stay.actualCheckoutDate = new Date();
    await stay.save({ session });

    await Resident.findByIdAndUpdate(stay.resident, { $set: { status: 'CHECKED_OUT' } }, { session });

    if (stay.booking) {
      await Booking.findByIdAndUpdate(
        stay.booking,
        { $set: { status: BOOKING_STATUS.COMPLETED, completedAt: new Date() } },
        { session }
      );
    }

    await BedAllocation.updateMany(
      { stay: stay._id, status: 'ACTIVE' },
      { $set: { status: 'RELEASED', endDate: new Date(), releasedBy: actorId, releaseReason: 'Resident checkout completed' } },
      { session }
    );

    await Bed.findByIdAndUpdate(
      stay.bed,
      { $set: { status: BED_STATUS.AVAILABLE, currentResident: null, currentBooking: null, holdExpiresAt: null } },
      { session }
    );

    await syncPropertyBedCounts(stay.property, session);
    settledNotice = notice;
  });
  await session.endSession();

  if (settledNotice.user) {
    await notifyUser({
      userId: settledNotice.user,
      organizationId,
      propertyId: settledNotice.property,
      type: 'BOOKING',
      title: 'Checkout Completed',
      message: 'Your checkout and deposit settlement are complete. Your invoices and receipts remain available in Booking History.',
      actionUrl: '/bookings',
    });
  }

  emitToInventory(settledNotice.property.toString(), 'inventory:updated', { propertyId: settledNotice.property.toString() });
  return settledNotice;
}

export async function generateMonthlyRentInvoices({ organizationId, propertyId = null, billingMonth }) {
  const filter = { organization: organizationId, status: { $in: ['ACTIVE', 'NOTICE_PERIOD'] } };
  if (propertyId) filter.property = propertyId;

  const activeStays = await Stay.find(filter).lean();
  const [year, month] = billingMonth.split('-').map(Number);
  const dueDate = new Date(year, month - 1, 5);

  let createdCount = 0;
  for (const stay of activeStays) {
    const exists = await RentInvoice.findOne({ stay: stay._id, billingMonth }).lean();
    if (exists) continue;

    await RentInvoice.create({
      invoiceNumber: generateReference('INV'),
      organization: organizationId,
      property: stay.property,
      stay: stay._id,
      resident: stay.resident,
      user: stay.user || null,
      billingMonth,
      dueDate,
      lineItems: [{ label: `Monthly Bed Rent (${billingMonth})`, type: 'RENT', amountPaise: stay.monthlyRentPaise }],
      rentAmountPaise: stay.monthlyRentPaise,
      totalAmountPaise: stay.monthlyRentPaise,
      paidAmountPaise: 0,
      balanceAmountPaise: stay.monthlyRentPaise,
      status: 'ISSUED',
    });

    await Stay.findByIdAndUpdate(stay._id, { $inc: { outstandingDuesPaise: stay.monthlyRentPaise } });

    if (stay.user) {
      await notifyUser({
        userId: stay.user,
        organizationId,
        propertyId: stay.property,
        type: 'RENT',
        title: `Rent Invoice Ready (${billingMonth})`,
        message: `Your monthly rent invoice for ${billingMonth} has been generated.`,
        actionUrl: '/my-stay/payments',
      });
    }
    createdCount += 1;
  }

  return { createdCount, billingMonth };
}

export async function listOwnerRentAndCollections(tenant, query = {}) {
  const filter = buildPropertyScopeFilter(tenant);
  if (query.status) filter.status = query.status;
  if (query.billingMonth) filter.billingMonth = query.billingMonth;

  const [invoices, payments] = await Promise.all([
    RentInvoice.find(filter)
      .populate('property', 'name')
      .populate('resident', 'fullName phone residentCode')
      .sort({ dueDate: -1 })
      .limit(100)
      .lean(),
    Payment.find(buildPropertyScopeFilter(tenant, { status: PAYMENT_STATUS.PAID }))
      .populate('property', 'name')
      .populate('recordedBy', 'fullName')
      .sort({ paidAt: -1 })
      .limit(100)
      .lean(),
  ]);

  return { invoices, payments };
}

export async function upsertFoodMenu({ organizationId, propertyId, actorId, payload }) {
  const menu = await FoodMenu.findOneAndUpdate(
    { property: propertyId, date: payload.date, mealType: payload.mealType },
    {
      $set: {
        organization: organizationId,
        items: payload.items,
        startTime: payload.startTime,
        endTime: payload.endTime,
        rsvpCutoffAt: new Date(payload.rsvpCutoffAt),
        gracePortions: payload.gracePortions ?? 5,
        estimatedCostPerPortionPaise: payload.estimatedCostPerPortionPaise ?? 5500,
        notes: payload.notes || '',
        createdBy: actorId,
      },
    },
    { upsert: true, new: true }
  );

  await syncMealProductionCounts(menu._id, propertyId, organizationId, payload.date, payload.mealType);
  return menu;
}

export async function getOwnerFoodDashboard(tenant, date = null) {
  const filter = buildPropertyScopeFilter(tenant);
  if (date) filter.date = date;

  const [menus, productions, foodExpenses] = await Promise.all([
    FoodMenu.find(filter).populate('property', 'name').sort({ date: -1, mealType: 1 }).limit(40).lean(),
    MealProduction.find(filter).populate('property', 'name').sort({ date: -1 }).limit(40).lean(),
    FoodExpense.find(buildPropertyScopeFilter(tenant)).sort({ date: -1 }).limit(40).lean(),
  ]);

  return { menus, productions, foodExpenses };
}

export async function recordMealProductionStats({ organizationId, foodMenuId, actorId, payload }) {
  const menu = await FoodMenu.findOne({ _id: foodMenuId, organization: organizationId });
  if (!menu) throw notFound('Food menu not found');

  const prod = await syncMealProductionCounts(menu._id, menu.property, organizationId, menu.date, menu.mealType);
  prod.preparedPortions = payload.preparedPortions ?? prod.preparedPortions;
  prod.servedPortions = payload.servedPortions ?? prod.servedPortions;
  prod.wastedPortions = payload.wastedPortions ?? Math.max(0, prod.preparedPortions - prod.servedPortions);
  prod.wasteWeightKg = payload.wasteWeightKg ?? prod.wasteWeightKg;
  if (typeof payload.measuredSavingsPaise === 'number') {
    prod.measuredSavingsPaise = payload.measuredSavingsPaise;
  }
  prod.recordedBy = actorId;
  await prod.save();
  return prod;
}

export async function listOwnerComplaintsAndServices(tenant) {
  const filter = buildPropertyScopeFilter(tenant);
  const [complaints, serviceRequests] = await Promise.all([
    Complaint.find(filter)
      .populate('property', 'name')
      .populate('resident', 'fullName phone')
      .populate('room', 'roomNumber')
      .populate('assignedTo', 'fullName')
      .sort({ createdAt: -1 })
      .lean(),
    ServiceRequest.find(filter)
      .populate('property', 'name')
      .populate('resident', 'fullName phone')
      .populate('assignedTo', 'fullName')
      .sort({ createdAt: -1 })
      .lean(),
  ]);
  return { complaints, serviceRequests };
}

export async function updateOwnerComplaint({ organizationId, complaintId, actorId, updates }) {
  const complaint = await Complaint.findOne({ _id: complaintId, organization: organizationId });
  if (!complaint) throw notFound('Complaint not found');

  if (updates.status) {
    complaint.status = updates.status;
    if (updates.status === 'RESOLVED') complaint.resolvedAt = new Date();
    if (updates.status === 'CLOSED') complaint.closedAt = new Date();
  }
  if (updates.assignedTo) complaint.assignedTo = updates.assignedTo;
  if (typeof updates.escalated === 'boolean') complaint.escalated = updates.escalated;
  if (typeof updates.resolutionNotes === 'string') complaint.resolutionNotes = updates.resolutionNotes;
  await complaint.save();

  await notifyUser({
    userId: complaint.user,
    organizationId,
    propertyId: complaint.property,
    type: 'COMPLAINT',
    title: `Complaint ${complaint.ticketNumber} Updated`,
    message: `Status changed to ${complaint.status}.`,
    actionUrl: `/my-stay/complaints/${complaint._id}`,
  });

  emitToUser(complaint.user.toString(), 'complaint:updated', complaint);
  return complaint;
}

export async function listOwnerStaff(organizationId) {
  const [staff, attendance, salaries] = await Promise.all([
    Staff.find({ organization: organizationId })
      .populate('user', 'fullName email phone status')
      .populate('assignedProperties', 'name')
      .sort({ createdAt: -1 })
      .lean(),
    StaffAttendance.find({ organization: organizationId }).sort({ date: -1 }).limit(100).lean(),
    StaffSalary.find({ organization: organizationId }).sort({ month: -1 }).limit(100).lean(),
  ]);
  return { staff, attendance, salaries };
}

export async function createOwnerStaffMember({ organizationId, actorId, payload }) {
  const email = payload.email?.toLowerCase().trim();
  let user = await User.findOne({ $or: [...(email ? [{ email }] : []), { phone: payload.phone }] });

  if (!user) {
    const tempPassHash = await User.hashPassword(payload.password || 'Staff@Hostelzzz2026');
    user = await User.create({
      fullName: payload.fullName,
      email: email || undefined,
      phone: payload.phone,
      passwordHash: tempPassHash,
      roles: [payload.role],
    });
  } else if (!user.roles.includes(payload.role)) {
    user.roles.push(payload.role);
    await user.save();
  }

  const membership = await OrganizationMembership.findOneAndUpdate(
    { organization: organizationId, user: user._id },
    {
      $set: {
        role: payload.role,
        allProperties: payload.allProperties ?? false,
        properties: payload.assignedProperties || [],
        status: 'ACTIVE',
        invitedBy: actorId,
      },
    },
    { upsert: true, new: true }
  );

  const staff = await Staff.create({
    organization: organizationId,
    user: user._id,
    membership: membership._id,
    employeeCode: generateReference('EMP').slice(0, 10),
    role: payload.role,
    assignedProperties: payload.assignedProperties || [],
    monthlySalaryPaise: payload.monthlySalaryPaise || 0,
    shiftTiming: payload.shiftTiming || '09:00 AM - 06:00 PM',
  });

  return staff;
}

export async function listOwnerExpenses(tenant) {
  return Expense.find(buildPropertyScopeFilter(tenant))
    .populate('property', 'name')
    .populate('recordedBy', 'fullName')
    .sort({ expenseDate: -1 })
    .lean();
}

export async function createOwnerExpense({ organizationId, propertyId, actorId, payload }) {
  const expense = await Expense.create({
    organization: organizationId,
    property: propertyId,
    category: payload.category,
    title: payload.title,
    description: payload.description || '',
    amountPaise: payload.amountPaise,
    expenseDate: payload.expenseDate ? new Date(payload.expenseDate) : new Date(),
    paymentMethod: payload.paymentMethod,
    vendorName: payload.vendorName || '',
    receiptUrl: payload.receiptUrl || '',
    recordedBy: actorId,
  });

  await appendLedgerEntry({
    organizationId,
    propertyId,
    entryType: 'DEBIT',
    accountHead: 'EXPENSE',
    amountPaise: expense.amountPaise,
    referenceModel: 'Expense',
    referenceId: expense._id,
    description: `${expense.category}: ${expense.title}`,
    createdBy: actorId,
  });

  return expense;
}

export async function listOwnerSubscriptionAndPlans(organizationId) {
  const [currentSubscription, plans, invoices, commissions, commissionInvoices] = await Promise.all([
    Subscription.findOne({ organization: organizationId }).populate('plan').sort({ createdAt: -1 }).lean(),
    SubscriptionPlan.find({ isActive: true }).sort({ displayOrder: 1 }).lean(),
    SubscriptionInvoice.find({ organization: organizationId }).sort({ createdAt: -1 }).lean(),
    Commission.find({ organization: organizationId }).populate('property', 'name').populate('booking', 'bookingNumber').sort({ createdAt: -1 }).lean(),
    CommissionInvoice.find({ organization: organizationId }).sort({ createdAt: -1 }).lean(),
  ]);
  return { currentSubscription, plans, invoices, commissions, commissionInvoices };
}

export async function changeOwnerSubscriptionPlan({ organizationId, planId, billingCycle }) {
  const plan = await SubscriptionPlan.findOne({ _id: planId, isActive: true });
  if (!plan) throw notFound('Subscription plan not found');

  const pricePaise =
    billingCycle === 'ANNUAL'
      ? plan.billingCycles.annualPaise
      : billingCycle === 'QUARTERLY'
        ? plan.billingCycles.quarterlyPaise
        : plan.billingCycles.monthlyPaise;

  const days = billingCycle === 'ANNUAL' ? 365 : billingCycle === 'QUARTERLY' ? 90 : 30;
  const now = new Date();
  const periodEnd = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);

  await Subscription.updateMany(
    { organization: organizationId, status: { $in: ['TRIAL', 'ACTIVE', 'GRACE_PERIOD'] } },
    { $set: { status: 'CANCELLED', cancelledAt: now } }
  );

  const subscription = await Subscription.create({
    organization: organizationId,
    plan: plan._id,
    billingCycle,
    pricePaise,
    status: pricePaise === 0 ? 'ACTIVE' : 'TRIAL',
    currentPeriodStart: now,
    currentPeriodEnd: periodEnd,
    graceEndsAt: new Date(periodEnd.getTime() + plan.gracePeriodDays * 24 * 60 * 60 * 1000),
  });

  const invoice = await SubscriptionInvoice.create({
    invoiceNumber: generateReference('SUB'),
    organization: organizationId,
    subscription: subscription._id,
    plan: plan._id,
    billingCycle,
    amountPaise: pricePaise,
    taxPaise: Math.round(pricePaise * 0.18),
    totalAmountPaise: Math.round(pricePaise * 1.18),
    status: pricePaise === 0 ? 'PAID' : 'ISSUED',
    dueDate: new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000),
    paidAt: pricePaise === 0 ? now : null,
  });

  return { subscription, invoice };
}
