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
import BookingHold from '../models/BookingHold.js';
import OtpVerification from '../models/OtpVerification.js';
import Resident from '../models/Resident.js';
import Stay from '../models/Stay.js';
import StayExtension from '../models/StayExtension.js';
import CheckoutNotice from '../models/CheckoutNotice.js';
import Deposit from '../models/Deposit.js';
import RentInvoice from '../models/RentInvoice.js';
import Payment from '../models/Payment.js';
import Receipt from '../models/Receipt.js';
import Expense from '../models/Expense.js';
import FoodMenu from '../models/FoodMenu.js';
import MealRSVP from '../models/MealRSVP.js';
import MealProduction from '../models/MealProduction.js';
import FoodExpense from '../models/FoodExpense.js';
import Complaint from '../models/Complaint.js';
import ServiceRequest from '../models/ServiceRequest.js';
import Announcement from '../models/Announcement.js';
import Conversation from '../models/Conversation.js';
import Message from '../models/Message.js';
import MessageReport from '../models/MessageReport.js';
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
import PropertyLead from '../models/PropertyLead.js';
import Notification from '../models/Notification.js';
import { BED_STATUS, BOOKING_STATUS, PAYMENT_STATUS, ROLES } from '../constants/index.js';
import { addCalendarMonths, getNextPlanCode, normalizePlanEntitlements } from '../constants/planFeatures.js';
import { getEffectivePropertySubscription } from '../middleware/subscription.middleware.js';
import { getPlatformConfigMap } from '../repositories/booking.repository.js';
import { getRazorpayClient, verifyRazorpaySubscriptionSignature } from '../config/razorpay.js';
import { badRequest, conflict, forbidden, notFound } from '../utils/ApiError.js';
import { generateReference, hashToken } from '../utils/security.js';
import { groupBedCountsByProperty, mergeBedCounts, summarizeBedCounts } from '../utils/bedCounts.js';
import { sendSmsOtp } from '../config/sms.js';
import { recordAudit } from './audit.service.js';
import { slugify } from '../utils/format.js';
import { syncPropertyBedCounts } from '../repositories/property.repository.js';
import { syncMealProductionCounts } from './resident.service.js';
import { appendLedgerEntry } from './ledger.service.js';
import { notifyUser, notifyUsers } from './notification.service.js';
import { emitToInventory, emitToOrganization, emitToProperty, emitToResidentProperty, emitToUser } from '../config/socket.js';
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
  const propFilter = { organization: tenant.organizationId, status: { $nin: ['INACTIVE', 'DELETED'] } };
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
    activeBookingsForMoney,
    heldDeposits,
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
    Booking.find({
      property: { $in: propertyIds },
      status: { $in: [BOOKING_STATUS.APPROVED, BOOKING_STATUS.CONFIRMED, BOOKING_STATUS.CHECKED_IN] },
    })
      .select('pricing')
      .lean(),
    Deposit.find({ property: { $in: propertyIds }, status: 'HELD' })
      .select('amountHeldPaise')
      .lean(),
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

  const bedCountMap = groupBedCountsByProperty(beds, properties);
  const overallBedCounts = mergeBedCounts(Array.from(bedCountMap.values()));
  const totalBeds = overallBedCounts.total;
  const occupiedBeds = overallBedCounts.occupied;
  const bookedBeds = overallBedCounts.booked;
  const onHoldBeds = overallBedCounts.onHold;
  const availableBeds = overallBedCounts.vacant;
  const blockedBeds = overallBedCounts.blocked;
  const occupancyPercent = overallBedCounts.occupancyPercent;

  // Vacancy revenue opportunity: sum of monthlyRentPaise for rentable vacant beds (excludes maintenance & blocked)
  const vacancyRevenueOpportunityPaise = beds
    .filter((b) => [BED_STATUS.AVAILABLE, BED_STATUS.HELD, BED_STATUS.PENDING_APPROVAL].includes(b.status))
    .reduce((sum, b) => sum + b.monthlyRentPaise, 0);

  const monthlyRentBilledPaise = monthInvoices.reduce((sum, i) => sum + i.totalAmountPaise, 0);
  const outstandingRentPaise = monthInvoices.reduce((sum, i) => sum + i.balanceAmountPaise, 0);
  // Strictly separate Rent vs Advance vs Security Deposit — NEVER count an advance as rent!
  const rentCollectedPaise = monthPayments
    .filter((p) => p.purpose === 'RENT_INVOICE')
    .reduce((sum, p) => sum + p.amountPaise, 0);
  const advanceCollectedPaise = monthPayments
    .filter((p) => p.purpose === 'BOOKING_ADVANCE')
    .reduce((sum, p) => sum + p.amountPaise, 0);
  const depositCollectedPaise = monthPayments
    .filter((p) => p.purpose === 'SECURITY_DEPOSIT')
    .reduce((sum, p) => sum + p.amountPaise, 0);
  const depositsHeldPaise = heldDeposits.reduce((sum, d) => sum + (d.amountHeldPaise || 0), 0);
  const advancePendingPaise = activeBookingsForMoney.reduce((sum, b) => {
    const adv = b.pricing?.bookingAdvancePaise || 0;
    const paid = Math.min(adv, b.pricing?.paidPaise || 0);
    return sum + Math.max(0, adv - paid);
  }, 0);
  const totalExpectedDepositsPaise = activeBookingsForMoney.reduce(
    (sum, b) => sum + (b.pricing?.securityDepositPaise || 0),
    0
  );
  const depositPendingPaise = Math.max(0, totalExpectedDepositsPaise - depositsHeldPaise);

  const monthlyExpensesPaise = monthExpenses.reduce((sum, e) => sum + e.amountPaise, 0);
  const netOperatingSurplusPaise = rentCollectedPaise - monthlyExpensesPaise;

  // Property-wise breakdown using unified bed counts
  const propertyPerformance = properties.map((p) => {
    const bc = bedCountMap.get(String(p._id)) || summarizeBedCounts([], p);
    const pCollected = monthPayments
      .filter((pay) => pay.property?.toString() === p._id.toString() && pay.purpose === 'RENT_INVOICE')
      .reduce((s, pay) => s + pay.amountPaise, 0);
    return {
      propertyId: p._id,
      name: p.name,
      city: p.city,
      totalBeds: bc.total,
      occupiedBeds: bc.occupied,
      bookedBeds: bc.booked,
      onHoldBeds: bc.onHold,
      availableBeds: bc.vacant,
      blockedBeds: bc.blocked,
      bedCounts: bc,
      occupancyPercent: bc.occupancyPercent,
      collectedPaise: pCollected,
    };
  });

  // Monthly trends over last 6 months from Rent Payments and Expenses
  const sixMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 5, 1);
  const [recentPayments, recentExpenses] = await Promise.all([
    Payment.find({
      property: { $in: propertyIds },
      purpose: 'RENT_INVOICE',
      status: PAYMENT_STATUS.PAID,
      paidAt: { $gte: sixMonthsAgo },
    }).lean(),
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
      bookedBeds,
      onHoldBeds,
      availableBeds,
      blockedBeds,
      bedCounts: overallBedCounts,
      occupancyPercent,
      activeResidents: activeResidentsCount,
      pendingBookings: pendingBookingsCount,
      upcomingCheckIns: upcomingCheckInsCount,
      upcomingCheckouts: upcomingCheckoutsCount,
      openComplaints: openComplaintsCount,
      monthlyRentBilledPaise,
      rentCollectedPaise,
      advanceCollectedPaise,
      depositCollectedPaise,
      depositsHeldPaise,
      outstandingRentPaise,
      moneyBreakdown: {
        rent: {
          billedPaise: monthlyRentBilledPaise,
          receivedPaise: rentCollectedPaise,
          pendingPaise: outstandingRentPaise,
        },
        advance: {
          receivedPaise: advanceCollectedPaise,
          pendingPaise: advancePendingPaise,
        },
        deposit: {
          receivedPaise: depositCollectedPaise,
          heldPaise: depositsHeldPaise,
          pendingPaise: depositPendingPaise,
        },
        ownerRecordedOnly: true,
      },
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
  const [brands, properties, beds, stays] = await Promise.all([
    Brand.find({ organization: organizationId }).sort({ createdAt: -1 }).lean(),
    Property.find({ organization: organizationId, status: { $nin: ['INACTIVE', 'DELETED'] } })
      .select('_id brand totalBedsCount availableBedsCount')
      .lean(),
    Bed.find({ organization: organizationId }).select('property status').lean(),
    Stay.find({ organization: organizationId, status: { $in: ['ACTIVE', 'NOTICE_PERIOD'] } })
      .select('property monthlyRentPaise')
      .lean(),
  ]);

  const singleBrandId = brands.length === 1 ? String(brands[0]._id) : null;
  const propsByBrand = new Map();
  const brandByProp = new Map();
  for (const p of properties) {
    const bid = p.brand ? String(p.brand) : singleBrandId;
    if (!bid) continue;
    brandByProp.set(String(p._id), bid);
    const list = propsByBrand.get(bid) || [];
    list.push(p);
    propsByBrand.set(bid, list);
  }

  const totalBedsByBrand = new Map();
  const occupiedBedsByBrand = new Map();
  for (const b of beds) {
    const bid = brandByProp.get(String(b.property));
    if (!bid) continue;
    totalBedsByBrand.set(bid, (totalBedsByBrand.get(bid) || 0) + 1);
    if (['OCCUPIED', 'NOTICE_PERIOD'].includes(b.status)) {
      occupiedBedsByBrand.set(bid, (occupiedBedsByBrand.get(bid) || 0) + 1);
    }
  }

  const revenueByBrand = new Map();
  for (const s of stays) {
    const bid = brandByProp.get(String(s.property));
    if (!bid) continue;
    revenueByBrand.set(bid, (revenueByBrand.get(bid) || 0) + (s.monthlyRentPaise || 0));
  }

  return brands.map((brand) => {
    const bid = String(brand._id);
    const totalBeds = totalBedsByBrand.get(bid) || 0;
    const occupiedBeds = occupiedBedsByBrand.get(bid) || 0;
    return {
      ...brand,
      propertiesCount: (propsByBrand.get(bid) || []).length,
      occupancyPercent: totalBeds > 0 ? Math.round((occupiedBeds / totalBeds) * 100) : 0,
      monthlyRevenuePaise: revenueByBrand.get(bid) || 0,
    };
  });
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

export async function updateOwnerBrand(organizationId, brandId, payload = {}) {
  const brand = await Brand.findOne({ _id: brandId, organization: organizationId });
  if (!brand) throw notFound('Brand not found');

  if (typeof payload.name === 'string' && payload.name.trim()) {
    brand.name = payload.name.trim();
    brand.slug = slugify(brand.name);
  }
  if (typeof payload.tagline === 'string') brand.tagline = payload.tagline.trim();
  if (typeof payload.description === 'string') brand.description = payload.description.trim();
  if (typeof payload.logoUrl === 'string') brand.logoUrl = payload.logoUrl.trim();
  if (payload.status && ['ACTIVE', 'INACTIVE'].includes(payload.status)) {
    brand.status = payload.status;
  }

  await brand.save();
  return brand;
}

export async function listOwnerProperties(tenant) {
  const filter = { organization: tenant.organizationId, status: { $ne: 'DELETED' } };
  if (tenant.allowedPropertyIds) filter._id = { $in: tenant.allowedPropertyIds };
  const properties = await Property.find(filter)
    .select('+wifiDetails.password +whatsappPhone +caretakerPhone')
    .populate('brand', 'name')
    .sort({ createdAt: -1 })
    .lean();
  const propIds = properties.map((p) => p._id);
  const beds = propIds.length
    ? await Bed.find({ property: { $in: propIds } }).select('property status').lean()
    : [];
  const bedMap = groupBedCountsByProperty(beds, properties);
  return properties.map((p) => {
    const bc = bedMap.get(String(p._id)) || summarizeBedCounts([], p);
    return {
      ...p,
      bedCounts: bc,
      totalBedsCount: bc.total,
      occupiedBedsCount: bc.occupied,
      bookedBedsCount: bc.booked,
      onHoldBedsCount: bc.onHold,
      availableBedsCount: bc.vacant,
      blockedBedsCount: bc.blocked,
    };
  });
}

function normalizeIndianPhone(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 10) return `+91${digits}`;
  if (digits.length === 12 && digits.startsWith('91')) return `+${digits}`;
  return String(phone).trim();
}

async function hasRecentlyVerifiedPhoneOtp(phone) {
  const normalized = normalizeIndianPhone(phone);
  if (!normalized) return false;
  const digits = normalized.replace(/\D/g, '');
  const variants = [normalized, digits, digits.slice(-10)];
  const since = new Date(Date.now() - 30 * 60 * 1000);
  const doc = await OtpVerification.findOne({
    identifier: { $in: variants },
    purpose: 'VERIFY_PHONE',
    verifiedAt: { $gte: since },
  }).lean();
  return Boolean(doc);
}

export async function createOwnerProperty(organizationId, payload, userId = null) {
  const slugBase = slugify(payload.name);
  const slug = `${slugBase}-${crypto.randomBytes(2).toString('hex')}`;
  const resolvedCoords = await resolvePropertyCoordinates({
    coordinates: payload.coordinates,
    addressLine: payload.addressLine,
    locality: payload.locality,
    city: payload.city,
    pincode: payload.pincode,
  });

  let brandId = payload.brandId || null;
  if (!brandId) {
    const defaultBrand = await Brand.findOne({ organization: organizationId, status: { $ne: 'INACTIVE' } })
      .sort({ createdAt: 1 })
      .select('_id')
      .lean();
    brandId = defaultBrand?._id || null;
  }

  const normalizedPhone = normalizeIndianPhone(payload.contactPhone || '');
  const mobileVerified = normalizedPhone ? await hasRecentlyVerifiedPhoneOtp(normalizedPhone) : false;
  const totalBedsCount = Math.max(0, Math.round(Number(payload.totalBedsCount || 0)));
  const availableBedsCount = Math.min(
    totalBedsCount,
    Math.max(0, Math.round(Number(payload.availableBedsCount ?? totalBedsCount)))
  );
  const occupiedCount = Math.max(0, totalBedsCount - availableBedsCount);

  const property = await Property.create({
    organization: organizationId,
    brand: brandId,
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
    amenities: Array.isArray(payload.amenities) ? payload.amenities : [],
    amenityCodes: Array.isArray(payload.amenityCodes) ? payload.amenityCodes : [],
    hasFood: Boolean(payload.hasFood),
    foodDetails: payload.foodDetails || undefined,
    hasWifi: payload.hasWifi ?? false,
    hasAc: payload.hasAc ?? false,
    hasLaundry: payload.hasLaundry ?? false,
    hasCctv: payload.hasCctv ?? false,
    hasParking: Boolean(payload.hasParking),
    hasAttachedBath: payload.hasAttachedBath ?? false,
    sharingPricing: Array.isArray(payload.sharingPricing) ? payload.sharingPricing : [],
    sharingTypes: Array.isArray(payload.sharingPricing)
      ? Array.from(new Set(payload.sharingPricing.map((s) => s.sharingType)))
      : [],
    totalBedsCount,
    availableBedsCount,
    bedCounts: {
      occupied: occupiedCount,
      booked: 0,
      onHold: 0,
      vacant: availableBedsCount,
      blocked: 0,
    },
    startingRentPaise: payload.startingRentPaise,
    securityDepositPaise: payload.securityDepositPaise ?? payload.startingRentPaise,
    bookingAdvancePaise: payload.bookingAdvancePaise ?? 0,
    bookingPaymentPolicy: payload.bookingPaymentPolicy || 'PAY_AT_PROPERTY',
    noticePeriodDays: payload.noticePeriodDays ?? 30,
    gateClosingTime: payload.gateClosingTime || '',
    visitorPolicy: payload.visitorPolicy || '',
    houseRules: payload.houseRules || [],
    contactPhoneMasked: normalizedPhone || payload.contactPhone || '',
    contactPhonePrivate: normalizedPhone || payload.contactPhone || '',
    whatsappPhone: normalizeIndianPhone(payload.whatsappPhone || '') || normalizedPhone,
    caretakerName: payload.caretakerName || '',
    caretakerPhone: normalizeIndianPhone(payload.caretakerPhone || ''),
    mobileVerified,
    mobileVerifiedAt: mobileVerified ? new Date() : null,
    verificationStatus: 'DRAFT',
    isPublished: false,
  });

  await PropertyPolicy.create({
    organization: organizationId,
    property: property._id,
  });

  if (
    !payload.saveAsDraft &&
    userId &&
    Array.isArray(payload.verificationDocuments) &&
    payload.verificationDocuments.length > 0
  ) {
    property.verificationStatus = 'PENDING';
    await property.save();
    await PropertyVerification.create({
      organization: organizationId,
      property: property._id,
      submittedBy: userId,
      documents: payload.verificationDocuments.map((d) => ({
        docType: d.docType || 'Verification document',
        url: d.url || '',
        key: d.key || '',
        assetId: d.assetId || null,
        verified: false,
      })),
      notes: 'Submitted from Add Property wizard.',
      status: 'PENDING',
    });
  }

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
    'amenities',
    'amenityCodes',
    'sharingPricing',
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
    'gateClosingTime',
    'visitorPolicy',
    'caretakerName',
    'caretakerPhone',
    'whatsappPhone',
    'houseRules',
    'securityFeatures',
    'emergencyContacts',
    'importantTimings',
    'communityEnabled',
    'reviewsEnabled',
  ];

  for (const field of allowedFields) {
    if (updates[field] !== undefined) {
      property[field] = updates[field];
    }
  }
  if (updates.contactPhone !== undefined) {
    const nextPhone = normalizeIndianPhone(updates.contactPhone);
    if (nextPhone && nextPhone !== property.contactPhonePrivate) {
      property.contactPhoneMasked = nextPhone;
      property.contactPhonePrivate = nextPhone;
      const verified = await hasRecentlyVerifiedPhoneOtp(nextPhone);
      property.mobileVerified = verified;
      property.mobileVerifiedAt = verified ? new Date() : null;
    }
  }
  if (updates.totalBedsCount !== undefined) {
    const existingBeds = await Bed.countDocuments({ property: property._id });
    if (existingBeds === 0) {
      const t = Math.max(0, Math.round(Number(updates.totalBedsCount)));
      const a = Math.min(t, Math.max(0, Math.round(Number(updates.availableBedsCount ?? t))));
      property.totalBedsCount = t;
      property.availableBedsCount = a;
      property.bedCounts = { occupied: t - a, booked: 0, onHold: 0, vacant: a, blocked: 0 };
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

export async function requestPropertyMobileOtp({ organizationId, propertyId, phone, userId = null }) {
  const property = await Property.findOne({ _id: propertyId, organization: organizationId });
  if (!property) throw notFound('Property not found');
  const normalized = normalizeIndianPhone(phone);
  if (!normalized || normalized.replace(/\D/g, '').length < 10) {
    throw badRequest('Enter a valid 10-digit Indian mobile number');
  }
  const code = String(crypto.randomInt(100000, 999999));
  const expiresAt = new Date(Date.now() + env.OTP_EXPIRY_MINUTES * 60 * 1000);
  await OtpVerification.create({
    user: userId || null,
    identifier: normalized,
    channel: 'PHONE',
    purpose: 'VERIFY_PHONE',
    otpHash: hashToken(`${normalized}:${code}`),
    expiresAt,
  });
  await sendSmsOtp({ phone: normalized, code, purpose: 'VERIFY_PHONE' });
  return {
    phone: normalized,
    expiresInMinutes: env.OTP_EXPIRY_MINUTES,
    ...(env.NODE_ENV === 'development' || String(env.OTP_PROVIDER).toLowerCase() === 'test'
      ? { devOtp: code }
      : {}),
  };
}

export async function confirmPropertyMobileOtp({ organizationId, propertyId, phone, code }) {
  const property = await Property.findOne({ _id: propertyId, organization: organizationId });
  if (!property) throw notFound('Property not found');
  const normalized = normalizeIndianPhone(phone);
  const cleanCode = String(code || '').trim();
  const otpDoc = await OtpVerification.findOne({
    identifier: normalized,
    purpose: 'VERIFY_PHONE',
    verifiedAt: null,
  })
    .select('+otpHash')
    .sort({ createdAt: -1 });
  if (!otpDoc || otpDoc.expiresAt < new Date()) {
    throw badRequest('OTP expired or not found. Please request a new OTP.', 'OTP_EXPIRED');
  }
  if (otpDoc.attempts >= otpDoc.maxAttempts) {
    throw badRequest('Too many invalid OTP attempts. Please request a new OTP.', 'OTP_MAX_ATTEMPTS');
  }
  if (otpDoc.otpHash !== hashToken(`${normalized}:${cleanCode}`)) {
    otpDoc.attempts += 1;
    await otpDoc.save();
    throw badRequest('Invalid OTP code', 'INVALID_OTP');
  }
  otpDoc.verifiedAt = new Date();
  await otpDoc.save();
  property.contactPhoneMasked = normalized;
  property.contactPhonePrivate = normalized;
  property.mobileVerified = true;
  property.mobileVerifiedAt = new Date();
  await property.save();
  return {
    verified: true,
    phone: normalized,
    mobileVerifiedAt: property.mobileVerifiedAt,
    property: {
      _id: property._id,
      mobileVerified: true,
      mobileVerifiedAt: property.mobileVerifiedAt,
    },
  };
}

export async function deleteOwnerProperty({ organizationId, propertyId, actorId, req }) {
  const property = await Property.findOne({ _id: propertyId, organization: organizationId });
  if (!property) throw notFound('Property not found');
  if (property.status === 'DELETED') {
    return { deleted: true, propertyId: property._id };
  }

  const now = new Date();
  const [activeStaysCount, activeHoldsCount] = await Promise.all([
    Stay.countDocuments({
      property: property._id,
      status: { $in: ['ACTIVE', 'NOTICE_PERIOD'] },
    }),
    BookingHold.countDocuments({
      property: property._id,
      status: 'ACTIVE',
      expiresAt: { $gt: now },
    }),
  ]);

  if (activeStaysCount > 0 || activeHoldsCount > 0) {
    const reasons = [];
    if (activeStaysCount > 0) reasons.push(`${activeStaysCount} active resident${activeStaysCount === 1 ? '' : 's'}`);
    if (activeHoldsCount > 0) reasons.push(`${activeHoldsCount} active hold${activeHoldsCount === 1 ? '' : 's'}`);
    throw conflict(
      `Cannot delete ${property.name} while it has ${reasons.join(' and ')}. Check out residents and resolve holds first.`,
      'PROPERTY_HAS_ACTIVE_RECORDS'
    );
  }

  property.status = 'DELETED';
  property.isPublished = false;
  property.deletedAt = now;
  property.deletedBy = actorId || null;
  await property.save();

  await recordAudit({
    req,
    actorId,
    organizationId,
    propertyId: property._id,
    action: 'PROPERTY_DELETED',
    resourceType: 'Property',
    resourceId: property._id,
    changes: { name: property.name, softDeleted: true },
  });

  return { deleted: true, propertyId: property._id };
}

export async function listOwnerBookings(tenant, query = {}) {
  const filter = buildPropertyScopeFilter(tenant);
  if (query.status) filter.status = query.status;

  const bookings = await Booking.find(filter)
    .populate('property', 'name city locality')
    .populate('room', 'roomNumber sharingType')
    .populate('bed', 'bedNumber monthlyRentPaise')
    .populate('customer', 'fullName email phone')
    .sort({ createdAt: -1 })
    .lean();

  const bookingIds = bookings.map((b) => b._id);
  const propIds = Array.from(new Set(bookings.map((b) => String(b.property?._id || b.property)).filter(Boolean)));
  const [payments, deposits, subChecks] = await Promise.all([
    bookingIds.length
      ? Payment.find({ booking: { $in: bookingIds }, status: PAYMENT_STATUS.PAID })
          .select('booking purpose amountPaise')
          .lean()
      : Promise.resolve([]),
    bookingIds.length
      ? Deposit.find({ booking: { $in: bookingIds }, status: 'HELD' })
          .select('booking amountHeldPaise')
          .lean()
      : Promise.resolve([]),
    Promise.all(
      propIds.map(async (pid) => {
        const sub = await getEffectivePropertySubscription(tenant.organizationId, pid);
        return [pid, Boolean(sub?.plan?.entitlements?.myStay)];
      })
    ),
  ]);

  const myStayByProp = new Map(subChecks);
  const payByBooking = new Map();
  for (const p of payments) {
    const bid = String(p.booking);
    const entry = payByBooking.get(bid) || { advance: 0, deposit: 0, rent: 0 };
    if (p.purpose === 'BOOKING_ADVANCE') entry.advance += p.amountPaise || 0;
    else if (p.purpose === 'SECURITY_DEPOSIT') entry.deposit += p.amountPaise || 0;
    else if (p.purpose === 'RENT_INVOICE') entry.rent += p.amountPaise || 0;
    payByBooking.set(bid, entry);
  }
  const depByBooking = new Map();
  for (const d of deposits) {
    const bid = String(d.booking);
    depByBooking.set(bid, (depByBooking.get(bid) || 0) + (d.amountHeldPaise || 0));
  }

  return bookings.map((b) => {
    const bid = String(b._id);
    const pid = String(b.property?._id || b.property || '');
    const paid = payByBooking.get(bid) || { advance: 0, deposit: 0, rent: 0 };
    const advDue = b.pricing?.bookingAdvancePaise || 0;
    const depDue = b.pricing?.securityDepositPaise || 0;
    const rentDue = b.pricing?.monthlyRentPaise || 0;
    const depReceived = Math.max(paid.deposit, depByBooking.get(bid) || 0);
    const statusOf = (due, recv) =>
      due <= 0 ? 'NOT_REQUIRED' : recv >= due ? 'RECEIVED' : recv > 0 ? 'PARTIAL' : 'PENDING';

    return {
      ...b,
      myStayEligible: Boolean(myStayByProp.get(pid)),
      paymentBreakdown: {
        advance: { amountPaise: advDue, paidPaise: paid.advance, status: statusOf(advDue, paid.advance) },
        deposit: { amountPaise: depDue, paidPaise: depReceived, status: statusOf(depDue, depReceived) },
        rent: { amountPaise: rentDue, paidPaise: paid.rent, status: statusOf(rentDue, paid.rent) },
        ownerRecordedOnly: true,
      },
    };
  });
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
      .populate('property', 'name')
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

  try {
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
  } finally {
    await session.endSession();
  }

  emitToInventory(propertyId.toString(), 'inventory:updated', { propertyId: propertyId.toString() });
  return { resident: residentDoc, stay: stayDoc };
}

export async function transferResidentBed({ organizationId, stayId, targetBedId, actorId, reason = '' }) {
  const session = await mongoose.startSession();
  let updatedStay;

  try {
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
  } finally {
    await session.endSession();
  }

  emitToInventory(updatedStay.property.toString(), 'inventory:updated', { propertyId: updatedStay.property.toString() });
  return updatedStay;
}

export async function approveAndCompleteCheckout({ organizationId, noticeId, actorId, deductionsPaise = 0, deductionNotes = '' }) {
  const session = await mongoose.startSession();
  let settledNotice;

  try {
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
  } finally {
    await session.endSession();
  }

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
      .populate({
        path: 'stay',
        select: 'stayNumber bed room',
        populate: [
          { path: 'bed', select: 'bedNumber' },
          { path: 'room', select: 'roomNumber' },
        ],
      })
      .sort({ dueDate: -1 })
      .limit(100)
      .lean(),
    Payment.find(
      buildPropertyScopeFilter(tenant, {
        status: { $in: [PAYMENT_STATUS.PAID, PAYMENT_STATUS.REFUNDED] },
      })
    )
      .populate('property', 'name')
      .populate('resident', 'fullName phone')
      .populate('user', 'fullName')
      .populate('rentInvoice', 'invoiceNumber billingMonth')
      .populate('booking', 'bookingNumber')
      .populate('recordedBy', 'fullName')
      .sort({ paidAt: -1 })
      .limit(100)
      .lean(),
  ]);

  const paymentIds = payments.map((p) => p._id);
  const receipts = paymentIds.length
    ? await Receipt.find({ payment: { $in: paymentIds } })
        .select('_id receiptNumber payment')
        .lean()
    : [];
  const receiptByPayment = new Map(receipts.map((r) => [String(r.payment), r]));

  const enrichedPayments = payments.map((p) => {
    const receipt = receiptByPayment.get(String(p._id));
    return {
      ...p,
      receiptId: receipt?._id || null,
      receiptNumber: receipt?.receiptNumber || '',
    };
  });

  return { invoices, payments: enrichedPayments };
}

export async function adjustOwnerRentInvoice({
  organizationId,
  invoiceId,
  adjustmentPaise = 0,
  label = '',
  type = 'OTHER',
}) {
  const invoice = await RentInvoice.findOne({ _id: invoiceId, organization: organizationId });
  if (!invoice) throw notFound('Rent invoice not found');

  const delta = Math.round(Number(adjustmentPaise));
  if (!Number.isFinite(delta) || delta === 0) {
    throw badRequest('Non-zero adjustment amount is required');
  }

  const allowedTypes = ['LATE_FEE', 'CONCESSION', 'CREDIT', 'MAINTENANCE', 'ELECTRICITY', 'OTHER'];
  const safeType = allowedTypes.includes(String(type).toUpperCase())
    ? String(type).toUpperCase()
    : 'OTHER';

  const prevBalance = invoice.balanceAmountPaise;
  invoice.lineItems.push({
    label: String(label || (delta > 0 ? 'Adjustment' : 'Concession')).trim(),
    type: safeType,
    amountPaise: delta,
  });

  if (safeType === 'LATE_FEE' && delta > 0) {
    invoice.lateFeePaise += delta;
  }
  if (delta < 0) {
    invoice.concessionPaise += Math.abs(delta);
  }

  invoice.totalAmountPaise = Math.max(0, invoice.totalAmountPaise + delta);
  invoice.balanceAmountPaise = Math.max(0, invoice.totalAmountPaise - invoice.paidAmountPaise);
  invoice.status =
    invoice.balanceAmountPaise === 0
      ? PAYMENT_STATUS.PAID
      : invoice.paidAmountPaise > 0
        ? PAYMENT_STATUS.PARTIALLY_PAID
        : 'ISSUED';

  await invoice.save();

  await Stay.findByIdAndUpdate(invoice.stay, {
    $inc: { outstandingDuesPaise: invoice.balanceAmountPaise - prevBalance },
  });

  return invoice;
}

export async function remindOwnerRentInvoice({ organizationId, invoiceId }) {
  const invoice = await RentInvoice.findOne({ _id: invoiceId, organization: organizationId });
  if (!invoice) throw notFound('Rent invoice not found');

  invoice.reminderSentAt = new Date();
  await invoice.save();

  if (invoice.user) {
    await notifyUser({
      userId: invoice.user,
      organizationId,
      propertyId: invoice.property,
      type: 'RENT',
      title: `Rent Reminder (${invoice.billingMonth})`,
      message: `Reminder: Rent invoice ${invoice.invoiceNumber} has a pending balance.`,
      actionUrl: '/my-stay/payments',
    });
  }

  return invoice;
}

export async function listOwnerDeposits(tenant) {
  const scopeFilter = buildPropertyScopeFilter(tenant);
  const [deposits, openNotices, candidateBookings] = await Promise.all([
    Deposit.find(scopeFilter)
      .populate('resident', 'fullName phone residentCode')
      .populate('property', 'name city locality')
      .populate('stay', 'stayNumber checkInDate expectedCheckoutDate actualCheckoutDate status')
      .sort({ createdAt: -1 })
      .lean(),
    CheckoutNotice.find({ ...scopeFilter, status: { $ne: 'COMPLETED' } })
      .select('stay requestedCheckoutDate status')
      .lean(),
    Booking.find({
      ...scopeFilter,
      status: { $in: [BOOKING_STATUS.APPROVED, BOOKING_STATUS.CONFIRMED] },
    })
      .populate('property', 'name')
      .populate('bed', 'bedNumber')
      .sort({ createdAt: -1 })
      .lean(),
  ]);

  const openNoticeByStay = new Map(openNotices.map((n) => [String(n.stay), n]));

  const mappedDeposits = deposits.map((d) => {
    const stayId = String(d.stay?._id || d.stay || '');
    const openNotice = openNoticeByStay.get(stayId) || null;
    const inSettlement = Boolean(d.status === 'HELD' && openNotice);
    return {
      ...d,
      inSettlement,
      checkoutNoticeId: openNotice?._id || null,
      moveOutDate: openNotice?.requestedCheckoutDate || d.stay?.expectedCheckoutDate || null,
    };
  });

  const dueBookings = candidateBookings
    .filter((b) => {
      const depPaise = b.pricing?.securityDepositPaise || 0;
      const rentPaise = b.pricing?.monthlyRentPaise || 0;
      const paidPaise = b.pricing?.paidPaise || 0;
      return depPaise > 0 && paidPaise < depPaise + rentPaise;
    })
    .map((b) => ({
      _id: b._id,
      bookingNumber: b.bookingNumber,
      residentName: b.residentDetails?.fullName || 'Applicant',
      property: b.property?._id || b.property,
      propertyName: b.property?.name || 'Property',
      bedNumber: b.bed?.bedNumber || '—',
      amountPaise: b.pricing?.securityDepositPaise || 0,
      moveInDate: b.moveInDate,
    }));

  const summary = {
    totalHeldPaise: mappedDeposits
      .filter((d) => d.status === 'HELD')
      .reduce((s, d) => s + (d.amountHeldPaise || 0), 0),
    heldCount: mappedDeposits.filter((d) => d.status === 'HELD').length,
    inSettlementCount: mappedDeposits.filter((d) => d.inSettlement).length,
    refundedTotalPaise: mappedDeposits.reduce((s, d) => s + (d.refundedPaise || 0), 0),
    dueCount: dueBookings.length,
  };

  return { deposits: mappedDeposits, dueBookings, summary };
}

export async function settleOwnerDepositRefund({
  organizationId,
  depositId,
  actorId,
  deductionsPaise = 0,
  reference = '',
  notes = '',
}) {
  const deposit = await Deposit.findOne({ _id: depositId, organization: organizationId });
  if (!deposit) throw notFound('Deposit not found');
  if (['REFUNDED', 'FORFEITED'].includes(deposit.status)) {
    throw conflict('Deposit has already been settled');
  }

  const safeDeductions = Math.max(
    0,
    Math.min(deposit.amountHeldPaise, Math.round(Number(deductionsPaise || 0)))
  );
  const refundedPaise = deposit.amountHeldPaise - safeDeductions;

  deposit.deductionsPaise = safeDeductions;
  deposit.refundedPaise = refundedPaise;
  deposit.status = refundedPaise > 0 ? 'REFUNDED' : 'FORFEITED';
  deposit.notes = [
    String(notes || '').trim(),
    reference ? `Ref: ${String(reference).trim()}` : '',
  ]
    .filter(Boolean)
    .join(' • ');
  await deposit.save();

  if (refundedPaise > 0) {
    await appendLedgerEntry({
      organizationId,
      propertyId: deposit.property,
      entryType: 'DEBIT',
      accountHead: 'DEPOSIT_REFUND',
      amountPaise: refundedPaise,
      referenceModel: 'Deposit',
      referenceId: deposit._id,
      description: `Security deposit refund${reference ? ` (${reference})` : ''}`,
      createdBy: actorId,
    });
  }

  return deposit;
}

const EXPENSE_LABELS = {
  Food: 'Food & groceries',
  Electricity: 'Electricity',
  Water: 'Water',
  'Property Rent': 'Property rent',
  Internet: 'Internet',
  'Staff Salaries': 'Staff salaries',
  Maintenance: 'Maintenance',
  Cleaning: 'Cleaning',
  Other: 'Other',
};

export async function getOwnerFinanceOverview(tenant, query = {}) {
  const rawPeriod = String(query.period || '').toUpperCase();
  const period = ['DAILY', 'WEEKLY', 'MONTHLY', 'YEARLY'].includes(rawPeriod)
    ? rawPeriod
    : 'MONTHLY';

  const parsedAnchor = query.date
    ? new Date(`${String(query.date).slice(0, 10)}T00:00:00`)
    : query.month
      ? new Date(`${String(query.month).slice(0, 7)}-01T00:00:00`)
      : new Date();
  const anchor = Number.isNaN(parsedAnchor.getTime()) ? new Date() : parsedAnchor;

  const fmtYM = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  let start;
  let end;
  let label;
  let billingMonthFilter;

  if (period === 'DAILY') {
    start = new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate());
    end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 1);
    label = start.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
    billingMonthFilter = fmtYM(start);
  } else if (period === 'WEEKLY') {
    const dayOfWeek = (anchor.getDay() + 6) % 7; // Monday = 0
    start = new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate() - dayOfWeek);
    end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 7);
    const weekEnd = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6);
    label = `${start.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })} – ${weekEnd.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}`;
    const startYM = fmtYM(start);
    const endYM = fmtYM(weekEnd);
    billingMonthFilter = startYM === endYM ? startYM : { $in: [startYM, endYM] };
  } else if (period === 'YEARLY') {
    start = new Date(anchor.getFullYear(), 0, 1);
    end = new Date(anchor.getFullYear() + 1, 0, 1);
    label = String(anchor.getFullYear());
    billingMonthFilter = new RegExp(`^${anchor.getFullYear()}-`);
  } else {
    start = new Date(anchor.getFullYear(), anchor.getMonth(), 1);
    end = new Date(anchor.getFullYear(), anchor.getMonth() + 1, 1);
    label = start.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
    billingMonthFilter = fmtYM(start);
  }

  const propFilter = { organization: tenant.organizationId, status: { $nin: ['INACTIVE', 'DELETED'] } };
  if (tenant.propertyId) propFilter._id = tenant.propertyId;
  else if (tenant.allowedPropertyIds) propFilter._id = { $in: tenant.allowedPropertyIds };

  const properties = await Property.find(propFilter).sort({ createdAt: -1 }).lean();
  const propertyIds = properties.map((p) => p._id);

  const [beds, invoices, payments, expenses, deposits, commissions, activeBookings] = await Promise.all([
    Bed.find({ property: { $in: propertyIds } }).select('property status').lean(),
    RentInvoice.find({
      property: { $in: propertyIds },
      billingMonth: billingMonthFilter,
      status: { $ne: 'VOID' },
    })
      .select('property resident totalAmountPaise paidAmountPaise balanceAmountPaise status')
      .lean(),
    Payment.find({
      property: { $in: propertyIds },
      status: PAYMENT_STATUS.PAID,
      paidAt: { $gte: start, $lt: end },
    })
      .select('property amountPaise purpose')
      .lean(),
    Expense.find({
      property: { $in: propertyIds },
      expenseDate: { $gte: start, $lt: end },
    })
      .select('property category amountPaise')
      .lean(),
    Deposit.find({ property: { $in: propertyIds }, status: 'HELD' })
      .select('amountHeldPaise')
      .lean(),
    Commission.find({ organization: tenant.organizationId, status: { $ne: 'SETTLED' } })
      .select('netCommissionPaise')
      .lean(),
    Booking.find({
      property: { $in: propertyIds },
      status: { $in: [BOOKING_STATUS.APPROVED, BOOKING_STATUS.CONFIRMED, BOOKING_STATUS.CHECKED_IN] },
    })
      .select('pricing')
      .lean(),
  ]);

  const rentBilledPaise = invoices.reduce((s, i) => s + (i.totalAmountPaise || 0), 0);
  // Strictly separate Rent vs Advance vs Security Deposit!
  const rentCollectedPaise = payments
    .filter((p) => p.purpose === 'RENT_INVOICE')
    .reduce((s, p) => s + (p.amountPaise || 0), 0);
  const advanceCollectedPaise = payments
    .filter((p) => p.purpose === 'BOOKING_ADVANCE')
    .reduce((s, p) => s + (p.amountPaise || 0), 0);
  const depositCollectedPaise = payments
    .filter((p) => p.purpose === 'SECURITY_DEPOSIT')
    .reduce((s, p) => s + (p.amountPaise || 0), 0);
  const collectionPercent =
    rentBilledPaise > 0 ? Math.min(100, Math.round((rentCollectedPaise / rentBilledPaise) * 100)) : 0;
  const outstandingRentPaise = invoices.reduce((s, i) => s + (i.balanceAmountPaise || 0), 0);
  const outstandingResidentsCount = new Set(
    invoices.filter((i) => (i.balanceAmountPaise || 0) > 0).map((i) => String(i.resident))
  ).size;

  const operatingExpensesPaise = expenses.reduce((s, e) => s + (e.amountPaise || 0), 0);
  const foodExpenditurePaise = expenses
    .filter((e) => e.category === 'Food')
    .reduce((s, e) => s + (e.amountPaise || 0), 0);
  const salaryExpenditurePaise = expenses
    .filter((e) => e.category === 'Staff Salaries')
    .reduce((s, e) => s + (e.amountPaise || 0), 0);

  const depositsHeldPaise = deposits.reduce((s, d) => s + (d.amountHeldPaise || 0), 0);
  const advancePendingPaise = activeBookings.reduce((sum, b) => {
    const adv = b.pricing?.bookingAdvancePaise || 0;
    const paid = Math.min(adv, b.pricing?.paidPaise || 0);
    return sum + Math.max(0, adv - paid);
  }, 0);
  const depositPendingPaise = Math.max(
    0,
    activeBookings.reduce((s, b) => s + (b.pricing?.securityDepositPaise || 0), 0) - depositsHeldPaise
  );
  const commissionLiabilityPaise = commissions.reduce(
    (s, c) => s + (c.netCommissionPaise || 0),
    0
  );
  const netOperatingSurplusPaise = rentCollectedPaise - operatingExpensesPaise;

  const bedCountMap = groupBedCountsByProperty(beds, properties);
  const overallBedCounts = mergeBedCounts(Array.from(bedCountMap.values()));
  const totalBeds = overallBedCounts.total;
  const occupiedBeds = overallBedCounts.occupied;
  const occupancyPercent = overallBedCounts.occupancyPercent;

  const expByCategory = new Map();
  for (const e of expenses) {
    const key = e.category || 'Other';
    expByCategory.set(key, (expByCategory.get(key) || 0) + (e.amountPaise || 0));
  }
  const expenseBreakdown = Array.from(expByCategory.entries())
    .map(([category, amountPaise]) => ({
      category,
      label: EXPENSE_LABELS[category] || category,
      amountPaise,
      percent:
        operatingExpensesPaise > 0 ? Math.round((amountPaise / operatingExpensesPaise) * 100) : 0,
    }))
    .sort((a, b) => b.amountPaise - a.amountPaise);

  const propertyBreakdown = properties.map((p) => {
    const pid = String(p._id);
    const bc = bedCountMap.get(pid) || summarizeBedCounts([], p);
    const pCollected = payments
      .filter((pay) => String(pay.property) === pid && pay.purpose === 'RENT_INVOICE')
      .reduce((s, pay) => s + (pay.amountPaise || 0), 0);
    const pExpenses = expenses
      .filter((exp) => String(exp.property) === pid)
      .reduce((s, exp) => s + (exp.amountPaise || 0), 0);
    return {
      _id: p._id,
      name: p.name,
      city: p.city,
      locality: p.locality,
      isLive: Boolean(p.isVerified && p.isPublished),
      verificationStatus: p.verificationStatus,
      occupiedBeds: bc.occupied,
      bookedBeds: bc.booked,
      onHoldBeds: bc.onHold,
      availableBeds: bc.vacant,
      blockedBeds: bc.blocked,
      totalBeds: bc.total,
      bedCounts: bc,
      collectedPaise: pCollected,
      expensesPaise: pExpenses,
      surplusPaise: pCollected - pExpenses,
    };
  });

  return {
    period,
    range: { start, end, label },
    summary: {
      rentBilledPaise,
      rentCollectedPaise,
      advanceCollectedPaise,
      depositCollectedPaise,
      collectionPercent,
      outstandingRentPaise,
      outstandingResidentsCount,
      operatingExpensesPaise,
      foodExpenditurePaise,
      salaryExpenditurePaise,
      depositsHeldPaise,
      commissionLiabilityPaise,
      netOperatingSurplusPaise,
      moneyBreakdown: {
        rent: {
          billedPaise: rentBilledPaise,
          receivedPaise: rentCollectedPaise,
          pendingPaise: outstandingRentPaise,
        },
        advance: {
          receivedPaise: advanceCollectedPaise,
          pendingPaise: advancePendingPaise,
        },
        deposit: {
          receivedPaise: depositCollectedPaise,
          heldPaise: depositsHeldPaise,
          pendingPaise: depositPendingPaise,
        },
        ownerRecordedOnly: true,
      },
      totalBeds,
      occupiedBeds,
      bookedBeds: overallBedCounts.booked,
      onHoldBeds: overallBedCounts.onHold,
      availableBeds: overallBedCounts.vacant,
      blockedBeds: overallBedCounts.blocked,
      bedCounts: overallBedCounts,
      occupancyPercent,
    },
    expenseBreakdown,
    propertyBreakdown,
  };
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
  const requestedProps = Array.isArray(payload.assignedProperties) ? payload.assignedProperties.filter(Boolean) : [];
  let validPropIds = [];
  if (requestedProps.length > 0) {
    const ownedProps = await Property.find({
      _id: { $in: requestedProps },
      organization: organizationId,
    })
      .select('_id')
      .lean();
    validPropIds = ownedProps.map((p) => p._id);
    if (validPropIds.length !== requestedProps.length) {
      throw badRequest('One or more assigned properties do not belong to this organization');
    }
  }

  let user = await User.findOne({ $or: [...(email ? [{ email }] : []), { phone: payload.phone }] });

  if (!user) {
    const generatedPassword = payload.password || crypto.randomBytes(12).toString('base64url');
    const tempPassHash = await User.hashPassword(generatedPassword);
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
        properties: validPropIds,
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
    assignedProperties: validPropIds,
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
    receiptKey: payload.receiptKey || '',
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

export async function listOwnerSubscriptionAndPlans(organizationId, propertyId = null) {
  const [plansRaw, invoices, commissions, commissionInvoices, properties, platformConfig] = await Promise.all([
    SubscriptionPlan.find({ isActive: true }).sort({ displayOrder: 1 }).lean(),
    SubscriptionInvoice.find({ organization: organizationId }).sort({ createdAt: -1 }).lean(),
    Commission.find({ organization: organizationId }).populate('property', 'name').populate('booking', 'bookingNumber').sort({ createdAt: -1 }).lean(),
    CommissionInvoice.find({ organization: organizationId }).sort({ createdAt: -1 }).lean(),
    Property.find({ organization: organizationId, status: { $ne: 'INACTIVE' } })
      .select('name locality city totalBedsCount isVerified isPublished verificationStatus')
      .sort({ createdAt: -1 })
      .lean(),
    getPlatformConfigMap(),
  ]);

  const plans = plansRaw.map((p) => ({
    ...p,
    entitlements: normalizePlanEntitlements(p.entitlements),
  }));

  const propertySubscriptions = await Promise.all(
    properties.map(async (prop) => {
      const sub = await getEffectivePropertySubscription(organizationId, prop._id);
      return {
        ...prop,
        subscription: sub,
      };
    })
  );

  const selectedPropId = propertyId || properties[0]?._id || null;
  const currentSubscription = selectedPropId
    ? await getEffectivePropertySubscription(organizationId, selectedPropId)
    : await getEffectivePropertySubscription(organizationId, null);

  return {
    currentSubscription,
    selectedPropertyId: selectedPropId ? String(selectedPropId) : null,
    freePeriodMonths: Number(platformConfig.planFreePeriodMonths ?? 3),
    plans,
    properties: propertySubscriptions,
    invoices,
    commissions,
    commissionInvoices,
  };
}

export async function changeOwnerSubscriptionPlan({ organizationId, propertyId = null, planId, billingCycle, actorId = null }) {
  const cleanCycle = String(billingCycle || 'MONTHLY').toUpperCase();
  if (!['MONTHLY', 'ANNUAL'].includes(cleanCycle)) {
    throw badRequest('Only MONTHLY and ANNUAL billing cycles are supported. Quarterly billing has been removed.', 'INVALID_BILLING_CYCLE');
  }

  const plan = await SubscriptionPlan.findOne({ _id: planId, isActive: true });
  if (!plan) throw notFound('Subscription plan not found');

  let resolvedPropertyId = null;
  if (propertyId) {
    const ownedProp = await Property.findOne({ _id: propertyId, organization: organizationId }).select('_id name').lean();
    if (!ownedProp) throw notFound('Property not found in your organization');
    resolvedPropertyId = ownedProp._id;
  }

  const pricePaise =
    cleanCycle === 'ANNUAL' ? plan.billingCycles.annualPaise : plan.billingCycles.monthlyPaise;
  const now = new Date();
  const isFree = plan.code === 'START' || pricePaise === 0;

  if (isFree) {
    // Downgrading keeps all existing hostel/lead/resident data intact; only hides locked features.
    await Subscription.updateMany(
      {
        organization: organizationId,
        property: resolvedPropertyId,
        status: { $in: ['TRIAL', 'ACTIVE', 'GRACE_PERIOD', 'PENDING_PAYMENT'] },
      },
      { $set: { status: 'CANCELLED', autoRenew: false, autoPayStatus: 'CANCELLED', cancelledAt: now } }
    );

    const subscription = await Subscription.create({
      organization: organizationId,
      property: resolvedPropertyId,
      plan: plan._id,
      billingCycle: cleanCycle,
      pricePaise: 0,
      status: 'ACTIVE',
      currentPeriodStart: now,
      currentPeriodEnd: null,
      freePeriodMonths: 0,
      freePeriodEndsAt: null,
      graceEndsAt: null,
      autoRenew: false,
      autoPayStatus: 'NOT_STARTED',
    });

    return {
      subscription: {
        ...subscription.toObject(),
        plan: { ...plan.toObject(), entitlements: normalizePlanEntitlements(plan.entitlements) },
        nextPlanCode: getNextPlanCode(plan.code),
      },
      invoice: null,
      requiresAutoPay: false,
    };
  }

  const platformConfig = await getPlatformConfigMap();
  const freeMonths = Number(platformConfig.planFreePeriodMonths ?? 3);
  const freePeriodEndsAt = addCalendarMonths(now, freeMonths);
  const paidMonths = cleanCycle === 'ANNUAL' ? 12 : 1;
  const currentPeriodEnd = addCalendarMonths(freePeriodEndsAt, paidMonths);

  let razorpayPlanId = '';
  let razorpaySubscriptionId = '';
  let razorpayShortUrl = '';
  let gatewayConfigured = false;

  if (env.integrations.razorpay) {
    if (env.RAZORPAY_KEY_ID.startsWith('rzp_live_')) {
      throw badRequest('AutoPay setup is restricted to Razorpay TEST mode during staging.', 'TEST_MODE_REQUIRED');
    }
    const client = getRazorpayClient();
    const rzpPlan = await client.plans.create({
      period: cleanCycle === 'ANNUAL' ? 'yearly' : 'monthly',
      interval: 1,
      item: {
        name: `Hostelzzz ${plan.name} (${cleanCycle === 'ANNUAL' ? 'Yearly' : 'Monthly'})`,
        amount: pricePaise,
        currency: 'INR',
        description: `${plan.name} plan (excluding GST)`,
      },
    });
    const rzpSub = await client.subscriptions.create({
      plan_id: rzpPlan.id,
      total_count: cleanCycle === 'ANNUAL' ? 10 : 120,
      quantity: 1,
      customer_notify: 1,
      start_at: Math.floor(freePeriodEndsAt.getTime() / 1000),
      notes: {
        organizationId: String(organizationId),
        propertyId: resolvedPropertyId ? String(resolvedPropertyId) : '',
        planCode: plan.code,
        actorId: actorId ? String(actorId) : '',
      },
    });
    razorpayPlanId = rzpPlan.id;
    razorpaySubscriptionId = rzpSub.id;
    razorpayShortUrl = rzpSub.short_url || '';
    gatewayConfigured = true;
  } else if (env.NODE_ENV !== 'production') {
    razorpaySubscriptionId = `sub_test_${crypto.randomBytes(6).toString('hex')}`;
  }

  // Paid plan stays PENDING_PAYMENT / autoPayStatus PENDING until Razorpay confirms mandate!
  const subscription = await Subscription.create({
    organization: organizationId,
    property: resolvedPropertyId,
    plan: plan._id,
    billingCycle: cleanCycle,
    pricePaise,
    status: 'PENDING_PAYMENT',
    currentPeriodStart: now,
    currentPeriodEnd,
    freePeriodMonths: freeMonths,
    freePeriodEndsAt,
    graceEndsAt: new Date(currentPeriodEnd.getTime() + (plan.gracePeriodDays || 7) * 24 * 60 * 60 * 1000),
    autoRenew: false,
    autoPayStatus: 'PENDING',
    razorpayPlanId,
    razorpaySubscriptionId,
    razorpayShortUrl,
  });

  return {
    subscription: {
      ...subscription.toObject(),
      plan: { ...plan.toObject(), entitlements: normalizePlanEntitlements(plan.entitlements) },
      nextPlanCode: getNextPlanCode(plan.code),
    },
    invoice: null,
    requiresAutoPay: true,
    gatewayConfigured,
    razorpay: razorpaySubscriptionId
      ? {
          keyId: env.RAZORPAY_KEY_ID || '',
          subscriptionId: razorpaySubscriptionId,
          shortUrl: razorpayShortUrl,
        }
      : null,
  };
}

export async function verifyOwnerSubscriptionAutoPay({
  organizationId,
  subscriptionId,
  razorpaySubscriptionId,
  razorpayPaymentId,
  razorpaySignature,
  actorId = null,
}) {
  const sub = await Subscription.findOne({ _id: subscriptionId, organization: organizationId }).populate('plan');
  if (!sub) throw notFound('Subscription not found');

  if (env.integrations.razorpay && !String(sub.razorpaySubscriptionId || '').startsWith('sub_test_')) {
    const valid = verifyRazorpaySubscriptionSignature({
      subscriptionId: razorpaySubscriptionId || sub.razorpaySubscriptionId,
      paymentId: razorpayPaymentId,
      signature: razorpaySignature,
    });
    if (!valid) {
      throw badRequest('Invalid Razorpay AutoPay signature', 'INVALID_PAYMENT_SIGNATURE');
    }
  }

  const now = new Date();
  await Subscription.updateMany(
    {
      organization: organizationId,
      property: sub.property || null,
      _id: { $ne: sub._id },
      status: { $in: ['TRIAL', 'ACTIVE', 'GRACE_PERIOD', 'PENDING_PAYMENT'] },
    },
    { $set: { status: 'CANCELLED', autoRenew: false, autoPayStatus: 'CANCELLED', cancelledAt: now } }
  );

  sub.autoPayStatus = 'ACTIVE';
  sub.autoRenew = true;
  sub.status = sub.freePeriodEndsAt && sub.freePeriodEndsAt > now ? 'TRIAL' : 'ACTIVE';
  await sub.save();

  if (actorId) {
    await notifyUser({
      userId: actorId,
      organizationId,
      propertyId: sub.property || null,
      type: 'SUBSCRIPTION',
      title: 'AutoPay Activated',
      message: `${sub.plan?.name || 'Paid plan'} is now active with ${sub.freePeriodMonths || 3} calendar months free. You can cancel anytime.`,
      actionUrl: '/owner/subscription',
    });
  }

  return { subscription: sub };
}

export async function cancelOwnerSubscriptionAutoPay({ organizationId, subscriptionId, actorId = null }) {
  const sub = await Subscription.findOne({ _id: subscriptionId, organization: organizationId }).populate('plan');
  if (!sub) throw notFound('Subscription not found');

  if (
    env.integrations.razorpay &&
    sub.razorpaySubscriptionId &&
    !String(sub.razorpaySubscriptionId).startsWith('sub_test_')
  ) {
    try {
      const client = getRazorpayClient();
      await client.subscriptions.cancel(sub.razorpaySubscriptionId, true);
    } catch (err) {
      logger.warn('Razorpay subscription cancel API returned error', { error: err.message });
    }
  }

  sub.autoPayStatus = 'CANCELLED';
  sub.autoRenew = false;
  sub.cancelledAt = new Date();
  await sub.save();

  if (actorId) {
    await notifyUser({
      userId: actorId,
      organizationId,
      propertyId: sub.property || null,
      type: 'SUBSCRIPTION',
      title: 'AutoPay Cancelled',
      message: `AutoPay for ${sub.plan?.name || 'your plan'} has been cancelled. No future charges will be made.`,
      actionUrl: '/owner/subscription',
    });
  }

  return { subscription: sub };
}

const VALID_LEAD_STATUSES = ['NEW', 'CALLED', 'VISITED', 'JOINED', 'NOT_INTERESTED'];

export async function listOwnerLeads(tenant, query = {}, entitledPropertyIds = null) {
  const filter = { organization: tenant.organizationId };
  if (query.propertyId) {
    filter.property = query.propertyId;
  } else if (tenant.propertyId) {
    filter.property = tenant.propertyId;
  } else if (Array.isArray(entitledPropertyIds)) {
    filter.property = { $in: entitledPropertyIds };
  } else if (tenant.allowedPropertyIds) {
    filter.property = { $in: tenant.allowedPropertyIds };
  }

  if (query.status && VALID_LEAD_STATUSES.includes(String(query.status).toUpperCase())) {
    filter.status = String(query.status).toUpperCase();
  }

  const leads = await PropertyLead.find(filter)
    .populate('property', 'name locality city')
    .sort({ lastCheckedAt: -1 })
    .lean();

  const countFilter = { ...filter };
  delete countFilter.status;
  const allForCounts = await PropertyLead.find(countFilter).select('status').lean();

  return {
    leads,
    counts: {
      ALL: allForCounts.length,
      NEW: allForCounts.filter((l) => l.status === 'NEW').length,
      CALLED: allForCounts.filter((l) => l.status === 'CALLED').length,
      VISITED: allForCounts.filter((l) => l.status === 'VISITED').length,
      JOINED: allForCounts.filter((l) => l.status === 'JOINED').length,
      NOT_INTERESTED: allForCounts.filter((l) => l.status === 'NOT_INTERESTED').length,
    },
  };
}

export async function updateOwnerLeadStatus({
  organizationId,
  leadId,
  status,
  notes,
  entitledPropertyIds = null,
}) {
  const filter = { _id: leadId, organization: organizationId };
  if (Array.isArray(entitledPropertyIds)) {
    filter.property = { $in: entitledPropertyIds };
  }
  const update = {};
  if (status !== undefined) {
    const clean = String(status).toUpperCase();
    if (!VALID_LEAD_STATUSES.includes(clean)) {
      throw badRequest(`Invalid lead status: ${status}`);
    }
    update.status = clean;
  }
  if (typeof notes === 'string') {
    update.notes = notes.slice(0, 1000);
  }
  const lead = await PropertyLead.findOneAndUpdate(filter, { $set: update }, { new: true })
    .populate('property', 'name locality city')
    .lean();
  if (!lead) throw notFound('Lead not found');
  return { lead };
}

export async function listOwnerNotifications(userId, organizationId, query = {}) {
  const filter = { user: userId };
  if (query.onlyOrg === 'true' && organizationId) {
    filter.organization = organizationId;
  }
  if (query.type && String(query.type).toUpperCase() !== 'ALL') {
    filter.type = String(query.type).toUpperCase();
  }
  const [notifications, unreadCount] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1 }).limit(100).lean(),
    Notification.countDocuments({ user: userId, isRead: false }),
  ]);
  return { notifications, unreadCount };
}

export async function markOwnerNotificationRead(userId, notificationId) {
  if (notificationId === 'all') {
    await Notification.updateMany({ user: userId, isRead: false }, { $set: { isRead: true, readAt: new Date() } });
    return { markedAll: true };
  }
  await Notification.findOneAndUpdate(
    { _id: notificationId, user: userId },
    { $set: { isRead: true, readAt: new Date() } }
  );
  return { marked: true };
}

export async function getOwnerVacancyOverview(tenant) {
  const propFilter = { organization: tenant.organizationId, status: { $nin: ['INACTIVE', 'DELETED'] } };
  if (tenant.propertyId) propFilter._id = tenant.propertyId;
  else if (tenant.allowedPropertyIds) propFilter._id = { $in: tenant.allowedPropertyIds };

  const properties = await Property.find(propFilter).sort({ createdAt: -1 }).lean();
  const propertyIds = properties.map((p) => p._id);

  const [rooms, beds] = await Promise.all([
    Room.find({ property: { $in: propertyIds } }).lean(),
    Bed.find({ property: { $in: propertyIds } }).lean(),
  ]);

  const roomMap = new Map(rooms.map((r) => [String(r._id), r]));
  const bedCountMap = groupBedCountsByProperty(beds, properties);
  const overallBedCounts = mergeBedCounts(Array.from(bedCountMap.values()));
  const blockedExcludedCount = overallBedCounts.blocked;

  const excludedProperties = properties
    .filter((p) => !(p.isVerified && p.isPublished))
    .map((p) => ({
      _id: p._id,
      name: p.name,
      verificationStatus: p.verificationStatus,
      isPublished: p.isPublished,
    }));

  const propertyStats = properties.map((p) => {
    const pBeds = beds.filter((b) => String(b.property) === String(p._id));
    const bc = bedCountMap.get(String(p._id)) || summarizeBedCounts([], p);
    const pVacantBeds = pBeds
      .filter((b) => b.status === BED_STATUS.AVAILABLE)
      .map((b) => ({
        _id: b._id,
        bedNumber: b.bedNumber,
        roomNumber: roomMap.get(String(b.room))?.roomNumber || '—',
        monthlyRentPaise: b.monthlyRentPaise,
      }));
    const potentialMonthlyPaise = pVacantBeds.reduce(
      (sum, b) => sum + (b.monthlyRentPaise || 0),
      0
    );
    return {
      _id: p._id,
      name: p.name,
      slug: p.slug,
      locality: p.locality,
      city: p.city,
      isLive: Boolean(p.isVerified && p.isPublished),
      totalBeds: bc.total,
      occupiedCount: bc.occupied,
      bookedCount: bc.booked,
      onHoldCount: bc.onHold,
      blockedCount: bc.blocked,
      vacantCount: bc.vacant,
      bedCounts: bc,
      occupancyPercent: bc.occupancyPercent,
      potentialMonthlyPaise,
      vacantBeds: pVacantBeds,
    };
  });

  const liveStats = propertyStats.filter((ps) => ps.isLive);
  const effectiveForSummary = liveStats.length > 0 ? liveStats : propertyStats;
  const vacantBeds = effectiveForSummary.flatMap((ps) =>
    ps.vacantBeds.map((b) => ({
      ...b,
      propertyId: ps._id,
      propertyName: ps.name,
    }))
  );
  const totalRentableVacant = vacantBeds.length;
  const totalPotentialMonthlyPaise = vacantBeds.reduce(
    (sum, b) => sum + (b.monthlyRentPaise || 0),
    0
  );

  return {
    vacantBeds,
    propertyStats,
    excludedProperties,
    bedCounts: overallBedCounts,
    totalRentableVacant,
    totalPotentialMonthlyPaise,
    blockedExcludedCount,
    liveCount: liveStats.length,
  };
}

export async function getOwnerCommunityOverview(tenant) {
  const propFilter = { organization: tenant.organizationId, status: { $ne: 'INACTIVE' } };
  if (tenant.propertyId) propFilter._id = tenant.propertyId;
  else if (tenant.allowedPropertyIds) propFilter._id = { $in: tenant.allowedPropertyIds };

  const properties = await Property.find(propFilter).sort({ createdAt: -1 }).lean();
  const propertyIds = properties.map((p) => p._id);
  const propNameMap = new Map(properties.map((p) => [String(p._id), p.name]));

  const [activeStays, reports, groupConvs] = await Promise.all([
    Stay.find({
      property: { $in: propertyIds },
      status: { $in: ['ACTIVE', 'NOTICE_PERIOD'] },
    })
      .select('property')
      .lean(),
    MessageReport.find({ property: { $in: propertyIds } })
      .populate('property', 'name')
      .populate('reportedBy', 'fullName')
      .populate({
        path: 'message',
        select: 'body sender createdAt isHiddenByModeration',
        populate: { path: 'sender', select: 'fullName' },
      })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean(),
    Conversation.find({
      property: { $in: propertyIds },
      type: 'PROPERTY_GROUP',
    })
      .select('_id property')
      .lean(),
  ]);

  const convIds = groupConvs.map((c) => c._id);
  const rawChannelPosts = convIds.length
    ? await Message.find({
        conversation: { $in: convIds },
        isHiddenByModeration: false,
      })
        .populate('sender', 'fullName avatarUrl roles')
        .sort({ isPinned: -1, pinnedAt: -1, createdAt: -1 })
        .limit(100)
        .lean()
    : [];

  const stayCounts = new Map();
  for (const s of activeStays) {
    const key = String(s.property);
    stayCounts.set(key, (stayCounts.get(key) || 0) + 1);
  }

  const openReportCounts = new Map();
  for (const r of reports) {
    if (r.status === 'OPEN') {
      const key = String(r.property?._id || r.property);
      openReportCounts.set(key, (openReportCounts.get(key) || 0) + 1);
    }
  }

  const mappedProperties = properties.map((p) => ({
    _id: p._id,
    name: p.name,
    communityEnabled: p.communityEnabled !== false,
    isVerified: p.isVerified,
    isPublished: p.isPublished,
    verificationStatus: p.verificationStatus,
    activeMembersCount: stayCounts.get(String(p._id)) || 0,
    openReportsCount: openReportCounts.get(String(p._id)) || 0,
  }));

  const formattedReports = reports.map((r) => ({
    _id: r._id,
    propertyId: r.property?._id || r.property,
    propertyName: r.property?.name || 'Property',
    reportedByName: r.reportedBy?.fullName || 'Resident',
    reportedUserName: r.message?.sender?.fullName || 'Member',
    messageBody: r.message?.body || '',
    isHiddenByModeration: Boolean(r.message?.isHiddenByModeration),
    reason: r.reason,
    status: r.status,
    actionNotes: r.actionNotes || '',
    createdAt: r.createdAt,
  }));

  const channelPosts = rawChannelPosts.map((m) => ({
    ...m,
    propertyId: m.property,
    propertyName: propNameMap.get(String(m.property)) || 'Property',
  }));

  return { properties: mappedProperties, reports: formattedReports, channelPosts };
}

export async function postOwnerCommunityMessage({ organizationId, propertyId, actorId, text }) {
  const cleanText = String(text || '').trim();
  if (!cleanText) throw badRequest('Message text is required');
  if (cleanText.length > 2000) throw badRequest('Message must be 2000 characters or fewer');
  const property = await Property.findOne({ _id: propertyId, organization: organizationId }).lean();
  if (!property) throw notFound('Property not found');

  const propSub = await getEffectivePropertySubscription(organizationId, property._id);
  if (!propSub?.plan?.entitlements?.communityChannel) {
    throw forbidden(
      'Hostel community channel is available only on the Elite plan.',
      'ELITE_PLAN_REQUIRED'
    );
  }

  let groupConv = await Conversation.findOne({
    property: property._id,
    type: 'PROPERTY_GROUP',
  });
  if (!groupConv) {
    groupConv = await Conversation.create({
      organization: organizationId,
      property: property._id,
      type: 'PROPERTY_GROUP',
      title: `${property.name} Residents Channel`,
      participants: [actorId],
      isActive: true,
    });
  } else if (!groupConv.participants.some((p) => String(p) === String(actorId))) {
    groupConv.participants.push(actorId);
  }

  const createdMsg = await Message.create({
    conversation: groupConv._id,
    property: property._id,
    sender: actorId,
    authorRole: 'OWNER',
    body: cleanText,
    readBy: [actorId],
  });
  groupConv.lastMessageAt = new Date();
  groupConv.lastMessagePreview = cleanText.slice(0, 120);
  await groupConv.save();

  const announcement = await Announcement.create({
    organization: organizationId,
    property: property._id,
    title: 'Community host update',
    body: cleanText,
    priority: 'NORMAL',
    audience: 'RESIDENTS',
    createdBy: actorId,
  });

  const post = await Message.findById(createdMsg._id)
    .populate('sender', 'fullName avatarUrl roles')
    .lean();

  const payload = {
    conversationId: groupConv._id.toString(),
    propertyId: property._id.toString(),
    message: post,
  };
  emitToResidentProperty(property._id.toString(), 'community:message', payload);
  emitToOrganization(organizationId.toString(), 'community:message', payload);
  emitToProperty(property._id.toString(), 'community:message', payload);

  const activeStays = await Stay.find({
    property: property._id,
    status: { $in: ['ACTIVE', 'NOTICE_PERIOD'] },
    user: { $ne: null },
  })
    .select('user')
    .lean();
  if (activeStays.length > 0) {
    await notifyUsers(
      activeStays.map((s) => s.user),
      {
        organizationId,
        propertyId: property._id,
        type: 'COMMUNITY',
        title: `New post in ${property.name} channel`,
        message: cleanText.slice(0, 120),
        actionUrl: '/my-stay/community',
      }
    );
  }

  return { post, announcement };
}

export async function togglePinOwnerCommunityMessage({ organizationId, messageId, actorId, isPinned }) {
  const msg = await Message.findById(messageId);
  if (!msg) throw notFound('Community message not found');
  const property = await Property.findOne({ _id: msg.property, organization: organizationId }).lean();
  if (!property) throw notFound('Community message not found in your organization');

  const propSub = await getEffectivePropertySubscription(organizationId, property._id);
  if (!propSub?.plan?.entitlements?.communityChannel) {
    throw forbidden(
      'Hostel community channel is available only on the Elite plan.',
      'ELITE_PLAN_REQUIRED'
    );
  }

  const nextPinned = typeof isPinned === 'boolean' ? isPinned : !msg.isPinned;
  msg.isPinned = nextPinned;
  msg.pinnedAt = nextPinned ? new Date() : null;
  msg.pinnedBy = nextPinned ? actorId : null;
  await msg.save();

  const populated = await Message.findById(msg._id).populate('sender', 'fullName avatarUrl roles').lean();
  const payload = { propertyId: property._id.toString(), messageId: msg._id.toString(), isPinned: nextPinned };
  emitToResidentProperty(property._id.toString(), 'community:updated', payload);
  emitToOrganization(organizationId.toString(), 'community:updated', payload);
  return populated;
}

export async function removeOwnerCommunityMessage({ organizationId, messageId }) {
  const msg = await Message.findById(messageId);
  if (!msg) throw notFound('Community message not found');
  const property = await Property.findOne({ _id: msg.property, organization: organizationId }).lean();
  if (!property) throw notFound('Community message not found in your organization');

  const propSub = await getEffectivePropertySubscription(organizationId, property._id);
  if (!propSub?.plan?.entitlements?.communityChannel) {
    throw forbidden(
      'Hostel community channel is available only on the Elite plan.',
      'ELITE_PLAN_REQUIRED'
    );
  }

  msg.isHiddenByModeration = true;
  msg.isPinned = false;
  msg.pinnedAt = null;
  await msg.save();

  const payload = { propertyId: property._id.toString(), messageId: msg._id.toString(), removed: true };
  emitToResidentProperty(property._id.toString(), 'community:updated', payload);
  emitToOrganization(organizationId.toString(), 'community:updated', payload);
  return { removed: true, messageId: msg._id };
}

export async function decideOwnerCommunityReport({
  organizationId,
  reportId,
  actorId,
  action,
  reason = '',
}) {
  const report = await MessageReport.findById(reportId);
  if (!report) throw notFound('Report not found');

  const property = await Property.findOne({
    _id: report.property,
    organization: organizationId,
  }).lean();
  if (!property) throw notFound('Report not found in your organization');

  report.reviewedBy = actorId;
  report.actionNotes = [action, String(reason || '').trim()].filter(Boolean).join(': ');
  report.status = action === 'dismiss' ? 'DISMISSED' : 'ACTION_TAKEN';

  if (action === 'remove_message' && report.message) {
    await Message.findByIdAndUpdate(report.message, {
      $set: { isHiddenByModeration: true, isFlagged: true },
    });
  }

  await report.save();
  return { report };
}

export async function updateOwnerStaffMember({ organizationId, staffId, updates = {} }) {
  const staff = await Staff.findOne({ _id: staffId, organization: organizationId });
  if (!staff) throw notFound('Staff member not found');

  const allowedStatuses = ['ACTIVE', 'ON_LEAVE', 'INACTIVE'];
  if (updates.status && allowedStatuses.includes(updates.status)) {
    staff.status = updates.status;
  }
  const allowedRoles = [
    ROLES.PROPERTY_MANAGER,
    ROLES.WARDEN,
    ROLES.ACCOUNTANT,
    ROLES.KITCHEN_STAFF,
    ROLES.HOUSEKEEPING_STAFF,
    ROLES.MAINTENANCE_STAFF,
  ];
  if (updates.role && allowedRoles.includes(updates.role)) {
    staff.role = updates.role;
  }
  if (updates.monthlySalaryPaise !== undefined) {
    staff.monthlySalaryPaise = Math.max(0, Math.round(Number(updates.monthlySalaryPaise || 0)));
  }
  if (typeof updates.shiftTiming === 'string' && updates.shiftTiming.trim()) {
    staff.shiftTiming = updates.shiftTiming.trim();
  }
  if (Array.isArray(updates.assignedProperties)) {
    const requestedProps = updates.assignedProperties.filter(Boolean);
    if (requestedProps.length > 0) {
      const ownedProps = await Property.find({
        _id: { $in: requestedProps },
        organization: organizationId,
      })
        .select('_id')
        .lean();
      if (ownedProps.length !== requestedProps.length) {
        throw badRequest('One or more assigned properties do not belong to this organization');
      }
      staff.assignedProperties = ownedProps.map((p) => p._id);
    } else {
      staff.assignedProperties = [];
    }
  }

  await staff.save();

  if (staff.membership) {
    await OrganizationMembership.findByIdAndUpdate(staff.membership, {
      $set: {
        role: staff.role,
        properties: staff.assignedProperties,
        status: staff.status === 'INACTIVE' ? 'SUSPENDED' : 'ACTIVE',
      },
    });
  }

  return staff;
}

const BASELINE_OWNER_ROLES = [
  {
    key: 'OWNER',
    label: 'Owner',
    description: 'Full access across all properties, team, and billing',
    locked: true,
    financialAccess: true,
    permissions: {
      bookings: 'manage',
      residents: 'manage',
      inventory: 'manage',
      rent: 'manage',
      expenses: 'manage',
      food: 'manage',
      complaints: 'manage',
      announcements: 'manage',
    },
  },
  {
    key: ROLES.PROPERTY_MANAGER,
    label: 'Property manager',
    description: 'Bookings, residents, beds, complaints & announcements; finance view-only',
    locked: false,
    financialAccess: true,
    permissions: {
      bookings: 'manage',
      residents: 'manage',
      inventory: 'manage',
      rent: 'view',
      expenses: 'view',
      food: 'manage',
      complaints: 'manage',
      announcements: 'manage',
    },
  },
  {
    key: ROLES.ACCOUNTANT,
    label: 'Accountant',
    description: 'Rent, deposits, payments, expenses & financial reports',
    locked: false,
    financialAccess: true,
    permissions: {
      bookings: 'view',
      residents: 'view',
      inventory: 'view',
      rent: 'manage',
      expenses: 'manage',
      food: 'none',
      complaints: 'none',
      announcements: 'none',
    },
  },
  {
    key: ROLES.WARDEN,
    label: 'Warden',
    description: 'Bookings, check-in, residents, beds & complaints (no financial edits)',
    locked: false,
    financialAccess: false,
    permissions: {
      bookings: 'manage',
      residents: 'manage',
      inventory: 'view',
      rent: 'none',
      expenses: 'none',
      food: 'view',
      complaints: 'manage',
      announcements: 'manage',
    },
  },
  {
    key: ROLES.KITCHEN_STAFF,
    label: 'Kitchen staff',
    description: 'Food menu, meal RSVP counts & kitchen production logs',
    locked: false,
    financialAccess: false,
    permissions: {
      bookings: 'none',
      residents: 'none',
      inventory: 'none',
      rent: 'none',
      expenses: 'none',
      food: 'manage',
      complaints: 'none',
      announcements: 'none',
    },
  },
  {
    key: ROLES.HOUSEKEEPING_STAFF,
    label: 'Housekeeping staff',
    description: 'Assigned housekeeping & cleanliness tickets',
    locked: false,
    financialAccess: false,
    permissions: {
      bookings: 'none',
      residents: 'none',
      inventory: 'view',
      rent: 'none',
      expenses: 'none',
      food: 'none',
      complaints: 'manage',
      announcements: 'none',
    },
  },
  {
    key: ROLES.MAINTENANCE_STAFF,
    label: 'Maintenance staff',
    description: 'Assigned repair & maintenance tickets only',
    locked: false,
    financialAccess: false,
    permissions: {
      bookings: 'none',
      residents: 'none',
      inventory: 'view',
      rent: 'none',
      expenses: 'none',
      food: 'none',
      complaints: 'manage',
      announcements: 'none',
    },
  },
];

const PERM_KEYS = [
  'bookings',
  'residents',
  'inventory',
  'rent',
  'expenses',
  'food',
  'complaints',
  'announcements',
];

function normalizePermissions(raw = {}) {
  const out = {};
  for (const k of PERM_KEYS) {
    const val = raw[k];
    if (val === 'manage' || val === 'view' || val === 'none') out[k] = val;
    else if (val === true) out[k] = 'manage';
    else out[k] = 'none';
  }
  return out;
}

export async function listOwnerStaffRoles(organizationId) {
  const [org, memberships, staffMembers] = await Promise.all([
    Organization.findById(organizationId).lean(),
    OrganizationMembership.find({ organization: organizationId, status: 'ACTIVE' })
      .populate('user', 'fullName')
      .lean(),
    Staff.find({ organization: organizationId, status: { $ne: 'INACTIVE' } })
      .populate('user', 'fullName')
      .lean(),
  ]);

  const savedRoles = Array.isArray(org?.customRoles) ? org.customRoles : [];
  const savedByKey = new Map(savedRoles.map((r) => [String(r.key || r._id), r]));
  const baselineKeys = new Set(BASELINE_OWNER_ROLES.map((r) => r.key));

  const merged = BASELINE_OWNER_ROLES.map((tpl) => {
    const override = savedByKey.get(tpl.key);
    return {
      ...tpl,
      _id: tpl.key,
      isCustom: false,
      label: override?.label || tpl.label,
      description: override?.description || tpl.description,
      financialAccess: tpl.locked
        ? true
        : typeof override?.financialAccess === 'boolean'
          ? override.financialAccess
          : tpl.financialAccess,
      permissions: tpl.locked
        ? tpl.permissions
        : normalizePermissions({ ...tpl.permissions, ...(override?.permissions || {}) }),
    };
  });

  for (const sr of savedRoles) {
    const k = String(sr.key || sr._id || '');
    if (!k || baselineKeys.has(k)) continue;
    merged.push({
      _id: k,
      key: k,
      isCustom: true,
      locked: false,
      label: sr.label || 'Custom role',
      description: sr.description || 'Custom team access role',
      financialAccess: Boolean(sr.financialAccess),
      permissions: normalizePermissions(sr.permissions),
    });
  }

  const roles = merged.map((role) => {
    const names = new Set();
    for (const m of memberships) {
      if (m.role === role.key && m.user?.fullName) names.add(m.user.fullName);
    }
    for (const s of staffMembers) {
      if (s.role === role.key && s.user?.fullName) names.add(s.user.fullName);
    }
    const memberNames = Array.from(names);
    return {
      ...role,
      memberCount: memberNames.length,
      memberNames,
    };
  });

  return { roles };
}

export async function upsertOwnerStaffRole({ organizationId, payload = {} }) {
  const org = await Organization.findById(organizationId);
  if (!org) throw notFound('Organization not found');

  const incomingKey = String(payload.key || payload._id || '').trim();
  if (incomingKey === 'OWNER') {
    throw badRequest('Owner role permissions cannot be modified');
  }

  const label = String(payload.label || '').trim();
  if (!label) throw badRequest('Role name is required');

  const key = incomingKey || generateReference('ROLE');
  const baselineKeys = new Set(BASELINE_OWNER_ROLES.map((r) => r.key));
  const entry = {
    _id: key,
    key,
    label,
    description: String(payload.description || '').trim(),
    financialAccess: Boolean(payload.financialAccess),
    permissions: normalizePermissions(payload.permissions),
    isCustom: !baselineKeys.has(key),
  };

  const list = Array.isArray(org.customRoles) ? [...org.customRoles] : [];
  const idx = list.findIndex((r) => String(r.key || r._id) === key);
  if (idx >= 0) list[idx] = { ...list[idx], ...entry };
  else list.push(entry);

  org.customRoles = list;
  org.markModified('customRoles');
  await org.save();

  return listOwnerStaffRoles(organizationId);
}

export async function getOwnerSettings({ organizationId, propertyId = null }) {
  const org = await Organization.findById(organizationId).lean();
  if (!org) throw notFound('Organization not found');

  const orgS = org.settings || {};
  const defaults = {
    noticePeriodDays: orgS.defaultNoticePeriodDays ?? 30,
    allowHoldExtension: orgS.allowHoldExtension ?? true,
    rentInvoiceDay: orgS.rentDueDayOfMonth ?? 1,
    rentRemindersEnabled: orgS.rentRemindersEnabled ?? true,
    remindDaysBeforeDue: orgS.remindDaysBeforeDue ?? 3,
    lateFeeEnabled: orgS.lateFeeEnabled ?? false,
    dailyLateFeePaise: orgS.dailyLateFeePaise ?? 10000,
    lateFeeGraceDays: orgS.lateFeeGraceDays ?? 3,
    mealCutoffTime: orgS.mealCutoffTime || '19:00',
    mealGracePortions: orgS.mealGracePortions ?? 5,
    complaintSlaHours: {
      HIGH: orgS.complaintSlaHours?.HIGH ?? 24,
      MEDIUM: orgS.complaintSlaHours?.MEDIUM ?? 48,
      LOW: orgS.complaintSlaHours?.LOW ?? 72,
    },
  };

  if (!propertyId) {
    return {
      scope: 'ORGANIZATION',
      organizationName: org.name,
      property: null,
      settings: defaults,
    };
  }

  const [property, policy] = await Promise.all([
    Property.findOne({ _id: propertyId, organization: organizationId }).select('name noticePeriodDays').lean(),
    PropertyPolicy.findOne({ property: propertyId, organization: organizationId }).lean(),
  ]);
  if (!property) throw notFound('Property not found');

  const settings = {
    noticePeriodDays:
      typeof property.noticePeriodDays === 'number'
        ? property.noticePeriodDays
        : defaults.noticePeriodDays,
    allowHoldExtension:
      typeof policy?.allowHoldExtension === 'boolean'
        ? policy.allowHoldExtension
        : defaults.allowHoldExtension,
    rentInvoiceDay: policy?.rentInvoiceDay ?? defaults.rentInvoiceDay,
    rentRemindersEnabled:
      typeof policy?.rentRemindersEnabled === 'boolean'
        ? policy.rentRemindersEnabled
        : defaults.rentRemindersEnabled,
    remindDaysBeforeDue: policy?.remindDaysBeforeDue ?? defaults.remindDaysBeforeDue,
    lateFeeEnabled:
      typeof policy?.lateFeeEnabled === 'boolean'
        ? policy.lateFeeEnabled
        : defaults.lateFeeEnabled,
    dailyLateFeePaise: policy?.lateFeePolicy?.dailyLateFeePaise ?? defaults.dailyLateFeePaise,
    lateFeeGraceDays: policy?.lateFeePolicy?.graceDays ?? defaults.lateFeeGraceDays,
    mealCutoffTime: policy?.mealCutoffTime || defaults.mealCutoffTime,
    mealGracePortions: policy?.mealGracePortions ?? defaults.mealGracePortions,
    complaintSlaHours: {
      HIGH: policy?.complaintSlaHours?.HIGH ?? defaults.complaintSlaHours.HIGH,
      MEDIUM: policy?.complaintSlaHours?.MEDIUM ?? defaults.complaintSlaHours.MEDIUM,
      LOW: policy?.complaintSlaHours?.LOW ?? defaults.complaintSlaHours.LOW,
    },
  };

  return {
    scope: 'PROPERTY',
    organizationName: org.name,
    property: { _id: property._id, name: property.name },
    settings,
  };
}

export async function updateOwnerSettings({ organizationId, propertyId = null, payload = {} }) {
  const incoming = payload.settings || payload;
  if (incoming.noticePeriodDays !== undefined) {
    const days = Number(incoming.noticePeriodDays);
    if (!Number.isFinite(days) || days < 0 || days > 90) {
      throw badRequest('Notice period must be between 0 and 90 days');
    }
  }

  if (propertyId) {
    const property = await Property.findOne({ _id: propertyId, organization: organizationId });
    if (!property) throw notFound('Property not found');

    if (incoming.noticePeriodDays !== undefined) {
      property.noticePeriodDays = Math.round(Number(incoming.noticePeriodDays));
      await property.save();
    }

    const policySet = {};
    if (incoming.allowHoldExtension !== undefined) {
      policySet.allowHoldExtension = Boolean(incoming.allowHoldExtension);
    }
    if (incoming.rentInvoiceDay !== undefined) {
      policySet.rentInvoiceDay = Math.min(28, Math.max(1, Math.round(Number(incoming.rentInvoiceDay))));
    }
    if (incoming.rentRemindersEnabled !== undefined) {
      policySet.rentRemindersEnabled = Boolean(incoming.rentRemindersEnabled);
    }
    if (incoming.remindDaysBeforeDue !== undefined) {
      policySet.remindDaysBeforeDue = Math.min(14, Math.max(1, Math.round(Number(incoming.remindDaysBeforeDue))));
    }
    if (incoming.lateFeeEnabled !== undefined) {
      policySet.lateFeeEnabled = Boolean(incoming.lateFeeEnabled);
    }
    if (incoming.dailyLateFeePaise !== undefined) {
      policySet['lateFeePolicy.dailyLateFeePaise'] = Math.max(0, Math.round(Number(incoming.dailyLateFeePaise)));
    }
    if (incoming.lateFeeGraceDays !== undefined) {
      policySet['lateFeePolicy.graceDays'] = Math.min(30, Math.max(0, Math.round(Number(incoming.lateFeeGraceDays))));
    }
    if (typeof incoming.mealCutoffTime === 'string' && incoming.mealCutoffTime.trim()) {
      policySet.mealCutoffTime = incoming.mealCutoffTime.trim();
    }
    if (incoming.mealGracePortions !== undefined) {
      policySet.mealGracePortions = Math.min(100, Math.max(0, Math.round(Number(incoming.mealGracePortions))));
    }
    if (incoming.complaintSlaHours) {
      if (incoming.complaintSlaHours.HIGH !== undefined) {
        policySet['complaintSlaHours.HIGH'] = Math.max(1, Math.round(Number(incoming.complaintSlaHours.HIGH)));
      }
      if (incoming.complaintSlaHours.MEDIUM !== undefined) {
        policySet['complaintSlaHours.MEDIUM'] = Math.max(1, Math.round(Number(incoming.complaintSlaHours.MEDIUM)));
      }
      if (incoming.complaintSlaHours.LOW !== undefined) {
        policySet['complaintSlaHours.LOW'] = Math.max(1, Math.round(Number(incoming.complaintSlaHours.LOW)));
      }
    }

    await PropertyPolicy.findOneAndUpdate(
      { property: propertyId, organization: organizationId },
      { $set: policySet },
      { upsert: true, new: true }
    );

    return getOwnerSettings({ organizationId, propertyId });
  }

  const org = await Organization.findById(organizationId);
  if (!org) throw notFound('Organization not found');
  org.settings = org.settings || {};

  if (incoming.noticePeriodDays !== undefined) {
    org.settings.defaultNoticePeriodDays = Math.round(Number(incoming.noticePeriodDays));
  }
  if (incoming.allowHoldExtension !== undefined) {
    org.settings.allowHoldExtension = Boolean(incoming.allowHoldExtension);
  }
  if (incoming.rentInvoiceDay !== undefined) {
    org.settings.rentDueDayOfMonth = Math.min(28, Math.max(1, Math.round(Number(incoming.rentInvoiceDay))));
  }
  if (incoming.rentRemindersEnabled !== undefined) {
    org.settings.rentRemindersEnabled = Boolean(incoming.rentRemindersEnabled);
  }
  if (incoming.remindDaysBeforeDue !== undefined) {
    org.settings.remindDaysBeforeDue = Math.min(14, Math.max(1, Math.round(Number(incoming.remindDaysBeforeDue))));
  }
  if (incoming.lateFeeEnabled !== undefined) {
    org.settings.lateFeeEnabled = Boolean(incoming.lateFeeEnabled);
  }
  if (incoming.dailyLateFeePaise !== undefined) {
    org.settings.dailyLateFeePaise = Math.max(0, Math.round(Number(incoming.dailyLateFeePaise)));
  }
  if (incoming.lateFeeGraceDays !== undefined) {
    org.settings.lateFeeGraceDays = Math.min(30, Math.max(0, Math.round(Number(incoming.lateFeeGraceDays))));
  }
  if (typeof incoming.mealCutoffTime === 'string' && incoming.mealCutoffTime.trim()) {
    org.settings.mealCutoffTime = incoming.mealCutoffTime.trim();
  }
  if (incoming.mealGracePortions !== undefined) {
    org.settings.mealGracePortions = Math.min(100, Math.max(0, Math.round(Number(incoming.mealGracePortions))));
  }
  if (incoming.complaintSlaHours) {
    org.settings.complaintSlaHours = {
      HIGH: Math.max(1, Math.round(Number(incoming.complaintSlaHours.HIGH ?? org.settings.complaintSlaHours?.HIGH ?? 24))),
      MEDIUM: Math.max(1, Math.round(Number(incoming.complaintSlaHours.MEDIUM ?? org.settings.complaintSlaHours?.MEDIUM ?? 48))),
      LOW: Math.max(1, Math.round(Number(incoming.complaintSlaHours.LOW ?? org.settings.complaintSlaHours?.LOW ?? 72))),
    };
  }

  org.markModified('settings');
  await org.save();

  return getOwnerSettings({ organizationId, propertyId: null });
}
