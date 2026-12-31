import User from '../models/User.js';
import Organization from '../models/Organization.js';
import Brand from '../models/Brand.js';
import Property from '../models/Property.js';
import PropertyVerification from '../models/PropertyVerification.js';
import Booking from '../models/Booking.js';
import Stay from '../models/Stay.js';
import Room from '../models/Room.js';
import Resident from '../models/Resident.js';
import Bed from '../models/Bed.js';
import Message from '../models/Message.js';
import MessageReport from '../models/MessageReport.js';
import ConnectReport from '../models/ConnectReport.js';
import ConnectMessage from '../models/ConnectMessage.js';
import ConnectProfile from '../models/ConnectProfile.js';
import Notification from '../models/Notification.js';
import Session from '../models/Session.js';
import RentInvoice from '../models/RentInvoice.js';
import SubscriptionPlan from '../models/SubscriptionPlan.js';
import Subscription from '../models/Subscription.js';
import SubscriptionInvoice from '../models/SubscriptionInvoice.js';
import Commission from '../models/Commission.js';
import CommissionInvoice from '../models/CommissionInvoice.js';
import Settlement from '../models/Settlement.js';
import Payment from '../models/Payment.js';
import Refund from '../models/Refund.js';
import Location from '../models/Location.js';
import Category from '../models/Category.js';
import Amenity from '../models/Amenity.js';
import Banner from '../models/Banner.js';
import Offer from '../models/Offer.js';
import Coupon from '../models/Coupon.js';
import Review from '../models/Review.js';
import SupportTicket from '../models/SupportTicket.js';
import AuditLog from '../models/AuditLog.js';
import PlatformSetting from '../models/PlatformSetting.js';
import PlatformExpense, { PLATFORM_EXPENSE_CATEGORIES } from '../models/PlatformExpense.js';
import PropertyLead from '../models/PropertyLead.js';
import OwnerLead from '../models/OwnerLead.js';
import OnboardingTask from '../models/OnboardingTask.js';
import {
  BED_STATUS,
  BOOKING_STATUS,
  OWNER_PORTAL_ROLES,
  PAYMENT_STATUS,
  PLATFORM_ROLES,
  REQUIRED_VERIFICATION_CHECKLIST,
  ROLE_PERMISSIONS,
  ROLES,
} from '../constants/index.js';
import { groupBedCountsByProperty, mergeBedCounts, summarizeBedCounts } from '../utils/bedCounts.js';
import { badRequest, conflict, forbidden, notFound } from '../utils/ApiError.js';
import { generateReference } from '../utils/security.js';
import { slugify } from '../utils/format.js';
import { notifyUser } from './notification.service.js';
import { recordAudit } from './audit.service.js';

function resolveRangeStart(range) {
  const now = new Date();
  const code = String(range || '30D').toUpperCase();
  if (code === '7D') return new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  if (code === '30D') return new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  if (code === '90D') return new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
  if (code === 'MONTH') return new Date(now.getFullYear(), now.getMonth(), 1);
  return null;
}

function classifyPlanTier(plan) {
  const label = `${plan?.code || ''} ${plan?.name || ''}`.toUpperCase();
  if (label.includes('ELITE') || label.includes('DIAMOND') || label.includes('ENTERPRISE')) return 'Elite';
  if (label.includes('PRO') || label.includes('PREMIUM')) return 'Pro';
  if (label.includes('PLUS') || label.includes('BASIC') || label.includes('STARTER') || label.includes('GROWTH')) return 'Plus';
  return 'Start';
}

function isSubscriptionInFreePeriod(sub, now = new Date()) {
  if (!sub) return false;
  if (sub.status === 'TRIAL') return true;
  if (['ACTIVE', 'GRACE_PERIOD'].includes(sub.status) && sub.freePeriodEndsAt) {
    return new Date(sub.freePeriodEndsAt) > now;
  }
  return false;
}

function getMonthlyEquivalentPaise(sub) {
  const fromPlan = sub?.plan?.billingCycles?.monthlyPaise;
  if (typeof fromPlan === 'number' && fromPlan >= 0) return fromPlan;
  if (sub?.billingCycle === 'ANNUAL') return Math.round((sub.pricePaise || 0) / 12);
  return sub?.pricePaise || 0;
}

function buildRealPlanCollections(paidSubInvoices = [], paidSubPayments = []) {
  const linkedInvoiceIds = new Set(paidSubInvoices.map((inv) => String(inv._id)));
  const events = [];
  for (const inv of paidSubInvoices) {
    events.push({
      organization: inv.organization ? String(inv.organization) : '',
      amountPaise: inv.totalAmountPaise || 0,
      paidAt: inv.paidAt || inv.createdAt || new Date(),
    });
  }
  for (const p of paidSubPayments) {
    if (p.subscriptionInvoice && linkedInvoiceIds.has(String(p.subscriptionInvoice))) continue;
    events.push({
      organization: p.organization ? String(p.organization) : '',
      amountPaise: p.amountPaise || 0,
      paidAt: p.paidAt || p.createdAt || new Date(),
    });
  }
  return events;
}

export async function getSuperAdminOverview(query = {}) {
  const now = new Date();
  const monthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const in7Days = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
  const in30Days = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
  const cityFilter = String(query.city || '').trim();
  const rangeStart = resolveRangeStart(query.range);

  const allProperties = await Property.find({ status: { $ne: 'DELETED' } })
    .select('name city locality totalBedsCount availableBedsCount isVerified isPublished status organization reviewsCount viewsCount')
    .lean();
  const allLocations = await Location.find({ isActive: { $ne: false } }).select('city').lean();
  const cities = Array.from(
    new Set([
      'Visakhapatnam',
      ...allProperties.map((p) => p.city).filter(Boolean),
      ...allLocations.map((l) => l.city).filter(Boolean),
    ])
  ).sort((a, b) => a.localeCompare(b));

  const scopedProperties = cityFilter
    ? allProperties.filter((p) => String(p.city || '').toLowerCase() === cityFilter.toLowerCase())
    : allProperties;
  const scopedPropertyIds = scopedProperties.map((p) => p._id);
  const propFilter = cityFilter ? { property: { $in: scopedPropertyIds } } : {};
  const createdFilter = rangeStart ? { createdAt: { $gte: rangeStart } } : {};

  const [
    totalUsers,
    activeCustomers,
    ownerUsersCount,
    activeResidents,
    totalOwners,
    totalBrands,
    allSubscriptions,
    allOrgs,
    allRoomsCount,
    pendingVerifDocs,
    allBookings,
    beds,
    paidSubInvoices,
    paidSubPayments,
    platformExpenses,
    openTickets,
    escalatedReports,
    openLeadsCount,
    allPropertyLeads,
    propertyLeadsCount,
    flaggedReviewsCount,
    recentActivities,
  ] = await Promise.all([
    User.countDocuments({ status: 'ACTIVE' }),
    User.countDocuments({
      status: 'ACTIVE',
      roles: {
        $in: [ROLES.CUSTOMER, ROLES.RESIDENT],
        $nin: [...OWNER_PORTAL_ROLES, ...PLATFORM_ROLES],
      },
    }),
    User.countDocuments({ status: 'ACTIVE', roles: { $in: OWNER_PORTAL_ROLES } }),
    Stay.countDocuments({ status: { $in: ['ACTIVE', 'NOTICE_PERIOD'] }, ...propFilter }),
    Organization.countDocuments({ status: 'ACTIVE' }),
    Brand.countDocuments({}),
    Subscription.find({}).populate('plan', 'name code billingCycles').populate('organization', 'name ownerUser address').lean(),
    Organization.find({}).populate('ownerUser', 'fullName email phone').lean(),
    Room.countDocuments(propFilter),
    PropertyVerification.find({ status: { $in: ['PENDING', 'IN_REVIEW', 'INFO_REQUESTED'] }, ...propFilter })
      .populate('property', 'name city locality totalBedsCount')
      .populate('organization', 'name')
      .populate('submittedBy', 'fullName')
      .sort({ createdAt: 1 })
      .lean(),
    Booking.find({ source: 'MARKETPLACE', ...propFilter, ...createdFilter }).select('status createdAt property').lean(),
    Bed.find(propFilter).select('status property').lean(),
    SubscriptionInvoice.find({ status: 'PAID' }).select('organization totalAmountPaise paidAt createdAt').lean(),
    Payment.find({ purpose: 'SUBSCRIPTION', status: PAYMENT_STATUS.PAID }).select('organization subscriptionInvoice amountPaise paidAt createdAt').lean(),
    PlatformExpense.find({}).select('amountPaise expenseDate').lean(),
    SupportTicket.find({ status: { $in: ['OPEN', 'IN_PROGRESS', 'WAITING_USER'] } })
      .populate('user', 'fullName')
      .sort({ createdAt: 1 })
      .lean(),
    MessageReport.find({ status: 'OPEN' })
      .populate('property', 'name')
      .sort({ createdAt: 1 })
      .lean(),
    OwnerLead.countDocuments({ status: { $in: ['NEW', 'CONTACTED', 'DEMO_SCHEDULED'] } }),
    PropertyLead.find(propFilter).select('property').lean(),
    PropertyLead.countDocuments({ ...propFilter, ...createdFilter }),
    Review.countDocuments({ moderationStatus: { $in: ['PENDING', 'FLAGGED'] } }),
    AuditLog.find({}).populate('actor', 'fullName email').sort({ createdAt: -1 }).limit(6).lean(),
  ]);

  const activeStatuses = ['ACTIVE', 'TRIAL', 'GRACE_PERIOD'];
  const activeSubs = allSubscriptions.filter((s) => activeStatuses.includes(s.status));
  const cancelledPlansCount = allSubscriptions.filter((s) => s.status === 'CANCELLED').length;
  const expiredSubscriptions = allSubscriptions.filter((s) => ['EXPIRED', 'CANCELLED'].includes(s.status)).length;

  const totalProperties = scopedProperties.length;
  const verifiedProperties = scopedProperties.filter((p) => p.isVerified && p.status === 'ACTIVE').length;
  const liveProperties = scopedProperties.filter((p) => p.isVerified && p.isPublished && p.status === 'ACTIVE').length;
  const pendingVerifications = pendingVerifDocs.filter((v) => ['PENDING', 'IN_REVIEW'].includes(v.status)).length;

  const overallBedMap = groupBedCountsByProperty(beds, scopedProperties);
  const overallBedCounts = mergeBedCounts(Array.from(overallBedMap.values()));
  const totalBeds = overallBedCounts.total;
  const availableBeds = overallBedCounts.vacant;
  const bookedBeds = overallBedCounts.booked;
  const onHoldBeds = overallBedCounts.onHold;
  const confirmedBeds = overallBedCounts.booked;
  const occupiedOnlyBeds = beds.filter((b) => b.status === BED_STATUS.OCCUPIED).length;
  const noticeBeds = overallBedCounts.noticePeriod;
  const blockedBeds = overallBedCounts.blocked;
  const occupiedBeds = overallBedCounts.occupied;

  const totalBookings = allBookings.length;
  const pendingBookings = allBookings.filter((b) => [BOOKING_STATUS.HOLD, BOOKING_STATUS.PENDING_APPROVAL].includes(b.status)).length;
  const convertedBookings = allBookings.filter((b) =>
    [BOOKING_STATUS.CONFIRMED, BOOKING_STATUS.CHECKED_IN, BOOKING_STATUS.COMPLETED].includes(b.status)
  ).length;

  const platformOccupancyPercent = overallBedCounts.occupancyPercent;
  const bookingConversionRate = totalBookings ? Math.round((convertedBookings / totalBookings) * 1000) / 10 : 0;

  const revenueEvents = buildRealPlanCollections(paidSubInvoices, paidSubPayments);
  const planRevenueTotalPaise = revenueEvents.reduce((s, e) => s + e.amountPaise, 0);
  const planRevenueThisMonthPaise = revenueEvents
    .filter((e) => new Date(e.paidAt).toISOString().slice(0, 7) === monthKey)
    .reduce((s, e) => s + e.amountPaise, 0);
  const platformExpensesTotalPaise = platformExpenses.reduce((s, e) => s + (e.amountPaise || 0), 0);
  const platformExpensesThisMonthPaise = platformExpenses
    .filter((e) => new Date(e.expenseDate).toISOString().slice(0, 7) === monthKey)
    .reduce((s, e) => s + (e.amountPaise || 0), 0);

  const pendingKycOrgs = allOrgs.filter((o) => o.verificationStatus === 'PENDING');
  const failedAutopaySubs = allSubscriptions.filter(
    (s) => s.status === 'GRACE_PERIOD' || s.autoPayStatus === 'FAILED'
  );
  const tierCounts = { Start: 0, Plus: 0, Pro: 0, Elite: 0 };
  let expectedMonthlyRevenuePaise = 0;
  let payingOwnersCount = 0;
  let freePeriodOwnersCount = 0;
  let autopayActiveCount = 0;
  let freePeriodEndingIn30d = 0;
  let freePeriodEndingIn7d = 0;
  let convertedAfterFreeCount = 0;
  let eligibleForConversionCount = 0;
  const autopayMissing = [];
  const ownerMap = new Map(allOrgs.map((o) => [String(o._id), o]));

  for (const sub of allSubscriptions) {
    const tier = classifyPlanTier(sub.plan);
    const monthly = getMonthlyEquivalentPaise(sub);
    if (tier !== 'Start' && monthly > 0) {
      const freeEnd = sub.freePeriodEndsAt ? new Date(sub.freePeriodEndsAt) : null;
      const pastFree = !freeEnd || freeEnd <= now;
      if (pastFree) {
        eligibleForConversionCount += 1;
        if (sub.status === 'ACTIVE') convertedAfterFreeCount += 1;
      }
    }
  }

  for (const sub of activeSubs) {
    const tier = classifyPlanTier(sub.plan);
    tierCounts[tier] = (tierCounts[tier] || 0) + 1;
    const monthly = getMonthlyEquivalentPaise(sub);
    if (tier !== 'Start' && monthly > 0) {
      const inFree = isSubscriptionInFreePeriod(sub, now);
      if (inFree) {
        freePeriodOwnersCount += 1;
        const endDate = sub.freePeriodEndsAt ? new Date(sub.freePeriodEndsAt) : sub.currentPeriodEnd ? new Date(sub.currentPeriodEnd) : null;
        if (endDate && endDate > now) {
          if (endDate <= in30Days) freePeriodEndingIn30d += 1;
          if (endDate <= in7Days) freePeriodEndingIn7d += 1;
        }
      } else {
        payingOwnersCount += 1;
        expectedMonthlyRevenuePaise += monthly;
      }

      if (sub.autoPayStatus === 'ACTIVE' && sub.status !== 'GRACE_PERIOD') {
        autopayActiveCount += 1;
      } else {
        const orgDoc = ownerMap.get(String(sub.organization?._id || sub.organization));
        autopayMissing.push({
          subscriptionId: sub._id,
          orgId: orgDoc?._id || sub.organization?._id || sub.organization,
          orgName: orgDoc?.name || sub.organization?.name || 'Organization',
          ownerUserId: orgDoc?.ownerUser?._id || orgDoc?.ownerUser || null,
          ownerName: orgDoc?.ownerUser?.fullName || 'Owner',
          planName: sub.plan?.name || tier,
          monthlyPaise: monthly,
          periodEnd: sub.freePeriodEndsAt || sub.currentPeriodEnd,
        });
      }
    }
  }

  const paidOwnersCount = payingOwnersCount + freePeriodOwnersCount;
  const freeToPaidConversionPercent =
    eligibleForConversionCount > 0
      ? Math.round((convertedAfterFreeCount / eligibleForConversionCount) * 1000) / 10
      : 0;

  const planBreakdown = ['Start', 'Plus', 'Pro', 'Elite'].map((tier) => ({
    tier,
    count: tierCounts[tier] || 0,
  }));
  const mostPopularEntry = [...planBreakdown].sort((a, b) => b.count - a.count)[0];
  const mostPopularPlan = mostPopularEntry && mostPopularEntry.count > 0 ? mostPopularEntry.tier : 'Start';

  const hostelsPerOwner = allOrgs.map((org) => {
    const oid = String(org._id);
    const orgProps = scopedProperties.filter((p) => String(p.organization) === oid);
    const liveCount = orgProps.filter((p) => p.isVerified && p.isPublished && p.status === 'ACTIVE').length;
    const totalOrgBeds = orgProps.reduce((sum, p) => sum + (overallBedMap.get(String(p._id))?.total || 0), 0);
    return {
      organizationId: org._id,
      organizationName: org.name,
      ownerName: org.ownerUser?.fullName || org.name,
      city: org.address?.city || orgProps[0]?.city || '—',
      totalHostels: orgProps.length,
      liveHostels: liveCount,
      totalBeds: totalOrgBeds,
    };
  }).sort((a, b) => b.totalHostels - a.totalHostels);

  const leadsByProp = new Map();
  for (const l of allPropertyLeads) {
    const pid = String(l.property);
    leadsByProp.set(pid, (leadsByProp.get(pid) || 0) + 1);
  }
  const areaMap = new Map();
  for (const p of scopedProperties) {
    const city = p.city || 'Other';
    const locality = p.locality || 'Central';
    const key = `${city}::${locality}`;
    const entry = areaMap.get(key) || { city, locality, hostelsCount: 0, liveHostelsCount: 0, leadsCount: 0 };
    entry.hostelsCount += 1;
    if (p.isVerified && p.isPublished && p.status === 'ACTIVE') entry.liveHostelsCount += 1;
    entry.leadsCount += leadsByProp.get(String(p._id)) || 0;
    areaMap.set(key, entry);
  }
  const areaBreakdown = Array.from(areaMap.values()).sort(
    (a, b) => b.hostelsCount - a.hostelsCount || b.leadsCount - a.leadsCount
  );

  const firstVerif = pendingVerifDocs[0];
  const firstKyc = pendingKycOrgs[0];
  const firstAutopay = failedAutopaySubs[0];
  const firstTicket = openTickets[0];
  const firstReport = escalatedReports[0];

  const triage = {
    propertiesToVerify: pendingVerifications,
    ownerKycPending: pendingKycOrgs.length,
    autopayFailed: failedAutopaySubs.length,
    supportTicketsOpen: openTickets.length,
    escalatedReports: escalatedReports.length,
    openLeads: openLeadsCount,
    flaggedReviews: flaggedReviewsCount,
  };

  const triagePreviews = {
    verify: firstVerif
      ? {
          title: `${firstVerif.property?.name || 'Property'} · ${firstVerif.property?.totalBedsCount || 0} beds`,
          meta: `${firstVerif.organization?.name || 'Owner'} · ${firstVerif.property?.city || 'India'}`,
          href: '/admin/verifications',
        }
      : null,
    kyc: firstKyc
      ? {
          title: `${firstKyc.ownerUser?.fullName || 'Owner'} · ${firstKyc.name}`,
          meta: `${firstKyc.address?.city || 'India'} · KYC pending review`,
          href: '/admin/owners',
        }
      : null,
    autopay: firstAutopay
      ? {
          title: `${firstAutopay.organization?.name || 'Partner'} · ${firstAutopay.plan?.name || 'Plan'}`,
          meta: `${firstAutopay.status} · Follow up on AutoPay setup`,
          href: '/admin/subscriptions',
        }
      : null,
    tickets: firstTicket
      ? {
          title: `${firstTicket.ticketNumber} · ${firstTicket.subject}`,
          meta: `${firstTicket.user?.fullName || 'User'} · ${firstTicket.priority}`,
          href: '/admin/support',
        }
      : null,
    moderation: firstReport
      ? {
          title: `${firstReport.reason} · ${firstReport.property?.name || 'Property'}`,
          meta: 'Reported community message awaiting moderation',
          href: '/admin/community-moderation',
        }
      : null,
  };

  const ownerValue = {
    listingViews: scopedProperties.reduce((s, p) => s + (p.viewsCount || 0), 0),
    leadsCount: propertyLeadsCount,
    customerLeadsCount: propertyLeadsCount,
    ownerOnboardingLeadsCount: openLeadsCount,
    requestsAndHolds: pendingBookings + onHoldBeds,
    confirmedStays: convertedBookings,
  };

  const revenueSeries = [];
  for (let i = 5; i >= 0; i -= 1) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const label = d.toLocaleString('en-IN', { month: 'short' });
    const subRev = revenueEvents
      .filter((e) => new Date(e.paidAt).toISOString().slice(0, 7) === key)
      .reduce((s, e) => s + e.amountPaise, 0);
    const expSum = platformExpenses
      .filter((e) => new Date(e.expenseDate).toISOString().slice(0, 7) === key)
      .reduce((s, e) => s + (e.amountPaise || 0), 0);
    revenueSeries.push({
      month: label,
      subscriptionRupees: Math.round(subRev / 100),
      expensesRupees: Math.round(expSum / 100),
      profitRupees: Math.round((subRev - expSum) / 100),
    });
  }

  return {
    metrics: {
      totalUsers,
      activeCustomers,
      ownerUsersCount,
      activeResidents,
      totalOwners,
      totalBrands,
      totalProperties,
      liveProperties,
      totalRooms: allRoomsCount,
      totalBeds,
      occupiedBeds,
      bookedBeds,
      onHoldBeds,
      availableBeds,
      blockedBeds,
      bedCounts: overallBedCounts,
      activeSubscriptions: activeSubs.length,
      payingOwnersCount,
      freePeriodOwnersCount,
      freePeriodEndingIn30d,
      freePeriodEndingIn7d,
      freeToPaidConversionPercent,
      cancelledPlansCount,
      expiredSubscriptions,
      verifiedProperties,
      pendingVerifications,
      totalMarketplaceBookings: totalBookings,
      pendingBookings,
      bookingConversionRate,
      platformOccupancyPercent,
      subscriptionRevenuePaise: planRevenueTotalPaise,
      planRevenueTotalPaise,
      planRevenueThisMonthPaise,
      platformExpensesTotalPaise,
      platformExpensesThisMonthPaise,
      monthlyPlatformRevenuePaise: planRevenueThisMonthPaise,
      profitThisMonthPaise: planRevenueThisMonthPaise - platformExpensesThisMonthPaise,
      mostPopularPlan,
    },
    bedBreakdown: {
      occupied: occupiedBeds,
      booked: bookedBeds,
      onHold: onHoldBeds,
      vacant: availableBeds,
      blocked: blockedBeds,
      total: totalBeds,
      AVAILABLE: availableBeds,
      HELD: onHoldBeds,
      PENDING_APPROVAL: 0,
      CONFIRMED: confirmedBeds,
      OCCUPIED: occupiedOnlyBeds,
      NOTICE_PERIOD: noticeBeds,
      BLOCKED: blockedBeds,
    },
    triage,
    triagePreviews,
    planBreakdown,
    mostPopularPlan,
    expectedMonthlyRevenuePaise,
    payingOwnersCount,
    freePeriodOwnersCount,
    paidOwnersCount,
    autopayActiveCount,
    autopayMissing: autopayMissing.slice(0, 10),
    hostelsPerOwner,
    areaBreakdown,
    ownerValue,
    cities,
    charts: { revenueSeries },
    recentActivities,
  };
}

export function isRealPropertyPhoto(img) {
  const url = String(img?.url || '').trim();
  if (!url) return false;
  if (url.includes('room-lakeview.jpg')) return false;
  if (url.includes('/images/demo')) return false;
  return true;
}

export function evaluatePropertyApprovalReadiness({
  property,
  organization,
  verification = null,
  bedsCount = 0,
  requireChecklist = true,
  checklistOverride = null,
}) {
  const realPhotosCount = (Array.isArray(property?.images) ? property.images : []).filter(
    isRealPropertyPhoto
  ).length;
  const effectiveTotalBeds = Math.max(Number(bedsCount || 0), Number(property?.totalBedsCount || 0));
  const checklistList = Array.isArray(checklistOverride)
    ? checklistOverride
    : Array.isArray(verification?.checklist)
      ? verification.checklist
      : [];

  const checks = {
    ownerKycApproved: organization?.verificationStatus === 'VERIFIED',
    hasMin4RealPhotos: realPhotosCount >= 4,
    realPhotosCount,
    mobileVerified: Boolean(property?.mobileVerified),
    hasBeds: effectiveTotalBeds > 0,
    totalBeds: effectiveTotalBeds,
    checklistCount: checklistList.length,
    requiredChecklistCount: REQUIRED_VERIFICATION_CHECKLIST.length,
    checklistComplete:
      !requireChecklist || checklistList.length >= REQUIRED_VERIFICATION_CHECKLIST.length,
  };

  const blockers = [];
  if (!checks.ownerKycApproved) blockers.push('Owner KYC must be approved');
  if (!checks.hasMin4RealPhotos) blockers.push(`At least 4 real photos required (${realPhotosCount}/4)`);
  if (!checks.mobileVerified) blockers.push('Hostel mobile OTP must be verified');
  if (!checks.hasBeds) blockers.push('At least 1 bed (or total bed count) must be entered');
  if (requireChecklist && !checks.checklistComplete) {
    blockers.push(
      `Verification checklist incomplete (${checks.checklistCount}/${checks.requiredChecklistCount})`
    );
  }

  return {
    ready: blockers.length === 0,
    blockers,
    checks,
  };
}

export async function reviewPropertyVerification({
  verificationId,
  decision,
  rejectionReason = '',
  reason = '',
  message = '',
  checklist = null,
  visitInspectorName = undefined,
  visitDate = undefined,
  visitPhotos = undefined,
  actorId,
  req,
}) {
  const verification = await PropertyVerification.findById(verificationId);
  if (!verification) throw notFound('Verification request not found');

  const property = await Property.findById(verification.property);
  if (!property) throw notFound('Property not found');

  if (Array.isArray(checklist)) {
    verification.checklist = checklist;
  }
  if (typeof visitInspectorName === 'string') {
    verification.visitInspectorName = visitInspectorName.trim();
  }
  if (visitDate) {
    const parsedDate = new Date(visitDate);
    if (!Number.isNaN(parsedDate.getTime())) verification.visitDate = parsedDate;
  }
  if (Array.isArray(visitPhotos)) {
    verification.visitPhotos = visitPhotos;
  }

  if (decision === 'APPROVE') {
    if (property.isVerified && property.isPublished) {
      throw conflict('This property is already live on the marketplace.', 'ALREADY_LIVE');
    }
    const [organization, bedsCount] = await Promise.all([
      Organization.findById(property.organization).select('verificationStatus').lean(),
      Bed.countDocuments({ property: property._id }),
    ]);
    const readiness = evaluatePropertyApprovalReadiness({
      property,
      organization,
      verification,
      bedsCount,
      requireChecklist: true,
      checklistOverride: Array.isArray(checklist) ? checklist : verification.checklist,
    });
    if (!readiness.ready) {
      throw badRequest(
        `Cannot approve & publish yet: ${readiness.blockers.join('; ')}`,
        'APPROVAL_PREREQUISITES_FAILED'
      );
    }

    verification.status = 'APPROVED';
    verification.reviewedBy = actorId;
    verification.reviewedAt = new Date();
    property.isVerified = true;
    property.verificationStatus = 'APPROVED';
    property.isPublished = true;
  } else if (decision === 'REQUEST_INFO') {
    const reasonText = String(reason || rejectionReason || message || '').trim();
    if (!reasonText) {
      throw badRequest('Please provide a reason for requesting more information.', 'REASON_REQUIRED');
    }
    verification.status = 'INFO_REQUESTED';
    verification.reviewedBy = actorId;
    verification.reviewedAt = new Date();
    verification.infoRequestReason = reasonText;
    verification.infoRequestMessage = String(message || '').trim();
    property.isPublished = false;
  } else {
    const reasonText = String(rejectionReason || reason || message || '').trim();
    if (!reasonText) {
      throw badRequest('Please provide a reason for rejecting this verification.', 'REASON_REQUIRED');
    }
    verification.status = 'REJECTED';
    verification.reviewedBy = actorId;
    verification.reviewedAt = new Date();
    verification.rejectionReason = reasonText;
    property.isVerified = false;
    property.verificationStatus = 'REJECTED';
    property.isPublished = false;
  }

  await verification.save();
  await property.save();

  await notifyUser({
    userId: verification.submittedBy,
    organizationId: verification.organization,
    propertyId: property._id,
    type: 'VERIFICATION',
    title:
      decision === 'APPROVE'
        ? 'Property Verified & Published'
        : decision === 'REQUEST_INFO'
          ? 'More Information Needed for Verification'
          : 'Verification Needs Attention',
    message:
      decision === 'APPROVE'
        ? `${property.name} is now verified and live on the Hostelzzz marketplace.`
        : decision === 'REQUEST_INFO'
          ? `${property.name}: ${verification.infoRequestReason}${verification.infoRequestMessage ? ` — ${verification.infoRequestMessage}` : ''}`
          : `${property.name} verification was declined: ${verification.rejectionReason}`,
    actionUrl: '/owner/properties',
  });

  await recordAudit({
    req,
    actorId,
    organizationId: verification.organization,
    propertyId: property._id,
    action: `PROPERTY_VERIFICATION_${decision}`,
    resourceType: 'PropertyVerification',
    resourceId: verification._id,
    changes: { decision, reason: reason || rejectionReason || '' },
  });

  return { verification, property };
}

export async function generateCommissionInvoiceForOrganization({ organizationId, billingMonth, commissionId }) {
  let pendingComms = [];
  let targetOrgId = organizationId || null;
  let targetBillingMonth = billingMonth || new Date().toISOString().slice(0, 7);

  if (commissionId) {
    const single = await Commission.findById(commissionId);
    if (!single) throw notFound('Commission record not found');
    if (single.status !== 'PENDING') {
      throw badRequest('Only pending commissions can be invoiced');
    }
    pendingComms = [single];
    targetOrgId = single.organization;
  } else {
    pendingComms = await Commission.find({
      organization: targetOrgId,
      status: 'PENDING',
    });
  }

  if (pendingComms.length === 0) {
    throw badRequest('No pending marketplace commissions found for this organization');
  }

  const totalCommissionPaise = pendingComms.reduce((s, c) => s + c.netCommissionPaise, 0);
  const invoice = await CommissionInvoice.create({
    invoiceNumber: generateReference('CINV'),
    organization: targetOrgId,
    billingMonth: targetBillingMonth,
    commissions: pendingComms.map((c) => c._id),
    totalCommissionPaise,
    status: 'ISSUED',
    dueDate: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000),
  });

  await Commission.updateMany(
    { _id: { $in: pendingComms.map((c) => c._id) } },
    { $set: { status: 'INVOICED', commissionInvoice: invoice._id } }
  );

  return invoice;
}

export async function createSettlementRecord({
  organizationId,
  organizationName = '',
  direction = 'OWNER_TO_PLATFORM',
  commissionIds = [],
  adjustmentsPaise = 0,
  amountPaise = 0,
  utrReference = '',
  reference = '',
  notes = '',
  actorId,
}) {
  let targetOrgId = organizationId || null;
  if (!targetOrgId && organizationName) {
    const orgDoc = await Organization.findOne({
      name: new RegExp(organizationName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'),
    }).select('_id').lean();
    targetOrgId = orgDoc?._id || null;
  }
  if (!targetOrgId) {
    throw badRequest('A valid organization is required to record a settlement');
  }

  const comms = commissionIds.length
    ? await Commission.find({
        _id: { $in: commissionIds },
        organization: targetOrgId,
        status: { $in: ['PENDING', 'INVOICED'] },
      })
    : [];

  const finalRef = utrReference || reference || '';
  const commissionDeductedPaise = comms.reduce((s, c) => s + c.netCommissionPaise, 0);
  const manualAmount = Number(amountPaise || 0);
  const grossAmountPaise = comms.length
    ? comms.reduce((s, c) => s + c.baseAmountPaise, 0)
    : Math.max(0, manualAmount);
  const netAmountPaise = comms.length
    ? Math.max(0, commissionDeductedPaise + Number(adjustmentsPaise || 0))
    : Math.max(0, manualAmount + Number(adjustmentsPaise || 0));

  const settlement = await Settlement.create({
    settlementNumber: generateReference('SET'),
    organization: targetOrgId,
    direction,
    grossAmountPaise,
    commissionDeductedPaise,
    adjustmentsPaise: Number(adjustmentsPaise || 0),
    netAmountPaise,
    commissions: comms.map((c) => c._id),
    status: finalRef ? 'SETTLED' : 'PENDING',
    utrReference: finalRef,
    settledAt: finalRef ? new Date() : null,
    processedBy: actorId,
    reconciliationNotes: notes,
  });

  if (finalRef && comms.length > 0) {
    await Commission.updateMany(
      { _id: { $in: comms.map((c) => c._id) } },
      { $set: { status: 'SETTLED', settlement: settlement._id } }
    );
  }

  return settlement;
}

export async function getAdminFinanceOverview({ period = 'MONTHLY', city = '' } = {}) {
  const now = new Date();
  const [orgs, properties, subscriptions, subInvoices, subPayments, platformExpenses, payments] =
    await Promise.all([
      Organization.find({}).populate('ownerUser', 'fullName email phone').lean(),
      Property.find({ status: { $ne: 'DELETED' } }).select('organization city isPublished isVerified status').lean(),
      Subscription.find({}).populate('plan', 'name code billingCycles').lean(),
      SubscriptionInvoice.find({}).lean(),
      Payment.find({ purpose: 'SUBSCRIPTION', status: PAYMENT_STATUS.PAID }).lean(),
      PlatformExpense.find({}).lean(),
      Payment.find({ purpose: 'RENT_INVOICE', status: PAYMENT_STATUS.PAID }).select('amountPaise property').lean(),
    ]);

  const cities = Array.from(
    new Set([
      'Visakhapatnam',
      ...properties.map((p) => p.city).filter(Boolean),
      ...orgs.map((o) => o.address?.city).filter(Boolean),
    ])
  ).sort((a, b) => a.localeCompare(b));

  const cityFilter = String(city || '').trim().toLowerCase();
  const orgAllowed = cityFilter
    ? new Set(
        orgs
          .filter((o) => {
            if (String(o.address?.city || '').toLowerCase() === cityFilter) return true;
            return properties.some(
              (pr) =>
                String(pr.organization) === String(o._id) &&
                String(pr.city || '').toLowerCase() === cityFilter
            );
          })
          .map((o) => String(o._id))
      )
    : null;

  const scopedOrgs = orgAllowed ? orgs.filter((o) => orgAllowed.has(String(o._id))) : orgs;
  const scopedOrgIds = new Set(scopedOrgs.map((o) => String(o._id)));
  const scopedSubs = subscriptions.filter((sub) => scopedOrgIds.has(String(sub.organization)));
  const scopedPaidSubInvoices = subInvoices.filter(
    (inv) => inv.status === 'PAID' && scopedOrgIds.has(String(inv.organization))
  );
  const scopedPaidSubPayments = subPayments.filter((pay) =>
    scopedOrgIds.has(String(pay.organization))
  );
  const revenueEvents = buildRealPlanCollections(scopedPaidSubInvoices, scopedPaidSubPayments);

  const activeStatuses = ['ACTIVE', 'TRIAL', 'GRACE_PERIOD'];
  const activeSubs = scopedSubs.filter((sub) => activeStatuses.includes(sub.status));
  const tierBuckets = {
    Start: { tier: 'Start', count: 0, monthlyPaise: 0 },
    Plus: { tier: 'Plus', count: 0, monthlyPaise: 0 },
    Pro: { tier: 'Pro', count: 0, monthlyPaise: 0 },
    Elite: { tier: 'Elite', count: 0, monthlyPaise: 0 },
  };
  let committedMonthlyPaise = 0;
  let payingOwnersCount = 0;
  let freePeriodOwnersCount = 0;
  let autopayActiveCount = 0;
  let autopayFailedCount = 0;
  const needsAttention = [];
  const orgMap = new Map(scopedOrgs.map((o) => [String(o._id), o]));

  for (const sub of activeSubs) {
    const tier = classifyPlanTier(sub.plan);
    const monthly = getMonthlyEquivalentPaise(sub);
    const inFree = isSubscriptionInFreePeriod(sub, now);
    tierBuckets[tier].count += 1;
    if (!inFree && tier !== 'Start' && monthly > 0) {
      tierBuckets[tier].monthlyPaise += monthly;
      payingOwnersCount += 1;
      committedMonthlyPaise += monthly;
    } else if (tier !== 'Start' && monthly > 0) {
      freePeriodOwnersCount += 1;
    }

    if (tier !== 'Start' && monthly > 0) {
      const orgDoc = orgMap.get(String(sub.organization));
      if (sub.status === 'GRACE_PERIOD' || sub.autoPayStatus === 'FAILED') {
        autopayFailedCount += 1;
        needsAttention.push({
          subscriptionId: sub._id,
          orgId: orgDoc?._id || sub.organization,
          orgName: orgDoc?.name || 'Organization',
          ownerUserId: orgDoc?.ownerUser?._id || null,
          city: orgDoc?.address?.city || 'India',
          planName: sub.plan?.name || tier,
          amountPaise: monthly,
          issueType: 'FAILED',
        });
      } else if (sub.autoPayStatus === 'ACTIVE') {
        autopayActiveCount += 1;
      } else {
        needsAttention.push({
          subscriptionId: sub._id,
          orgId: orgDoc?._id || sub.organization,
          orgName: orgDoc?.name || 'Organization',
          ownerUserId: orgDoc?.ownerUser?._id || null,
          city: orgDoc?.address?.city || 'India',
          planName: sub.plan?.name || tier,
          amountPaise: monthly,
          issueType: 'MISSING',
        });
      }
    }
  }

  const paidSubRev = revenueEvents.reduce((sum, e) => sum + e.amountPaise, 0);
  const platformExpensesTotalPaise = platformExpenses.reduce((sum, e) => sum + (e.amountPaise || 0), 0);
  const ownerCollectedRentNotePaise = payments.reduce((sum, pay) => sum + (pay.amountPaise || 0), 0);

  const bucketCount = period === 'YEARLY' ? 12 : period === 'QUARTERLY' ? 4 : 6;
  const series = [];
  for (let idx = bucketCount - 1; idx >= 0; idx -= 1) {
    const d = new Date(now.getFullYear(), now.getMonth() - idx, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const label = d.toLocaleString('en-IN', { month: 'short' });
    const subSum = revenueEvents
      .filter((e) => new Date(e.paidAt).toISOString().slice(0, 7) === key)
      .reduce((sum, e) => sum + e.amountPaise, 0);
    const expSum = platformExpenses
      .filter((e) => new Date(e.expenseDate).toISOString().slice(0, 7) === key)
      .reduce((sum, e) => sum + (e.amountPaise || 0), 0);
    series.push({
      period: label,
      planRevenueRupees: Math.round(subSum / 100),
      expensesRupees: Math.round(expSum / 100),
      profitRupees: Math.round((subSum - expSum) / 100),
    });
  }

  const ownerBreakdown = scopedOrgs.map((org) => {
    const oid = String(org._id);
    const subPaid = revenueEvents
      .filter((e) => e.organization === oid)
      .reduce((sum, e) => sum + e.amountPaise, 0);
    const sub =
      activeSubs.find((x) => String(x.organization) === oid) ||
      scopedSubs.find((x) => String(x.organization) === oid);
    const orgProps = properties.filter((pr) => String(pr.organization) === oid);
    const autopayStatus = !sub
      ? 'NONE'
      : sub.status === 'GRACE_PERIOD' || sub.autoPayStatus === 'FAILED'
        ? 'FAILED'
        : sub.autoPayStatus === 'ACTIVE'
          ? 'SET_UP'
          : 'MISSING';
    return {
      _id: org._id,
      organizationId: org._id,
      organizationName: org.name,
      city: org.address?.city || orgProps[0]?.city || 'India',
      propertiesCount: orgProps.length,
      planLabel: sub?.plan?.name || 'Start',
      subscriptionPaise: subPaid,
      totalPlatformRevenuePaise: subPaid,
      inFreePeriod: isSubscriptionInFreePeriod(sub, now),
      autopayStatus,
      status: org.status,
    };
  });

  return {
    summary: {
      totalPlatformRevenuePaise: paidSubRev,
      subscriptionRevenuePaise: paidSubRev,
      platformExpensesTotalPaise,
      netProfitPaise: paidSubRev - platformExpensesTotalPaise,
      committedMonthlyPaise,
      completedCollectionsPaise: paidSubRev,
      ownerCollectedRentNotePaise,
      payingOwnersCount,
      freePeriodOwnersCount,
      paidOwnersCount: payingOwnersCount + freePeriodOwnersCount,
      autopayActiveCount,
      autopayFailedCount,
    },
    planMix: Object.values(tierBuckets),
    series,
    needsAttention,
    ownerBreakdown,
    cities,
  };
}

export async function updateAdminBooking(bookingId, payload, actorId, req) {
  const booking = await Booking.findById(bookingId);
  if (!booking) throw notFound('Booking not found');

  if (typeof payload.disputeFlag === 'boolean') booking.disputeFlag = payload.disputeFlag;
  if (payload.disputeReason !== undefined) booking.disputeReason = payload.disputeReason;
  if (payload.disputeNotes !== undefined) booking.disputeNotes = payload.disputeNotes;
  if (payload.cancellationReason !== undefined) booking.cancellationReason = payload.cancellationReason;

  if (payload.status) {
    booking.status = payload.status;
    if (payload.status === BOOKING_STATUS.CANCELLED) {
      booking.cancelledBy = actorId;
      booking.cancelledAt = new Date();
      await Bed.updateOne(
        { _id: booking.bed, status: { $in: [BED_STATUS.HELD, BED_STATUS.PENDING_APPROVAL, BED_STATUS.CONFIRMED] } },
        { $set: { status: BED_STATUS.AVAILABLE, currentBooking: null, holdExpiresAt: null } }
      );
      await notifyUser({
        userId: booking.customer,
        organizationId: booking.organization,
        propertyId: booking.property,
        type: 'BOOKING',
        title: `Booking ${booking.bookingNumber} cancelled by Admin`,
        message: booking.cancellationReason || 'Booking was cancelled following admin review.',
        actionUrl: `/bookings/${booking._id}`,
      });
    }
  }

  await booking.save();
  await recordAudit({
    req,
    actorId,
    organizationId: booking.organization,
    propertyId: booking.property,
    action: payload.disputeFlag ? 'ADMIN_BOOKING_DISPUTE' : 'ADMIN_UPDATE_BOOKING',
    resourceType: 'Booking',
    resourceId: booking._id,
    changes: payload,
  });
  return booking;
}

export async function updateAdminSubscription(subscriptionId, payload, actorId, req) {
  const sub = await Subscription.findById(subscriptionId).populate('organization', 'name ownerUser').populate('plan', 'name');
  if (!sub) throw notFound('Subscription not found');

  if (payload.sendReminder) {
    sub.renewalReminderSentAt = new Date();
    await sub.save();
    if (sub.organization?.ownerUser) {
      await notifyUser({
        userId: sub.organization.ownerUser,
        organizationId: sub.organization._id,
        type: 'SUBSCRIPTION',
        title: 'Action required: Link AutoPay for your plan',
        message: `Please complete AutoPay setup for ${sub.organization.name} (${sub.plan?.name || 'Plan'}) to prevent listing interruptions.`,
        actionUrl: '/owner/subscription',
      });
    }
  } else {
    if (payload.extendDays) {
      const base = sub.currentPeriodEnd ? new Date(sub.currentPeriodEnd) : new Date();
      sub.currentPeriodEnd = new Date(base.getTime() + Number(payload.extendDays) * 24 * 60 * 60 * 1000);
    }
    if (payload.status) {
      sub.status = payload.status;
      if (payload.status === 'CANCELLED') sub.cancelledAt = new Date();
    }
    if (typeof payload.autoRenew === 'boolean') sub.autoRenew = payload.autoRenew;
    await sub.save();
    if (payload.reason && sub.organization?.ownerUser) {
      await notifyUser({
        userId: sub.organization.ownerUser,
        organizationId: sub.organization._id,
        type: 'SUBSCRIPTION',
        title: 'Subscription updated by Hostelzzz Admin',
        message: payload.reason,
        actionUrl: '/owner/subscription',
      });
    }
  }

  await recordAudit({
    req,
    actorId,
    organizationId: sub.organization?._id || sub.organization,
    action: payload.sendReminder ? 'ADMIN_SUBSCRIPTION_REMINDER' : 'ADMIN_UPDATE_SUBSCRIPTION',
    resourceType: 'Subscription',
    resourceId: sub._id,
    changes: payload,
  });
  return sub;
}

export async function updateAdminCommission(commissionId, payload, actorId, req) {
  const patch = {};
  if (payload.status) patch.status = payload.status;
  if (payload.notes !== undefined) patch.notes = payload.notes;
  const comm = await Commission.findByIdAndUpdate(commissionId, { $set: patch }, { new: true });
  if (!comm) throw notFound('Commission record not found');
  await recordAudit({
    req,
    actorId,
    organizationId: comm.organization,
    propertyId: comm.property,
    action: 'ADMIN_UPDATE_COMMISSION',
    resourceType: 'Commission',
    resourceId: comm._id,
    changes: patch,
  });
  return comm;
}

export async function updateAdminSettlement(settlementId, payload, actorId, req) {
  const patch = {};
  if (payload.status) {
    patch.status = payload.status;
    if (payload.status === 'SETTLED') patch.settledAt = new Date();
  }
  if (payload.utrReference !== undefined) patch.utrReference = payload.utrReference;
  if (payload.reconciliationNotes !== undefined) patch.reconciliationNotes = payload.reconciliationNotes;
  patch.processedBy = actorId;
  const stl = await Settlement.findByIdAndUpdate(settlementId, { $set: patch }, { new: true });
  if (!stl) throw notFound('Settlement record not found');
  await recordAudit({
    req,
    actorId,
    organizationId: stl.organization,
    action: 'ADMIN_UPDATE_SETTLEMENT',
    resourceType: 'Settlement',
    resourceId: stl._id,
    changes: patch,
  });
  return stl;
}

export async function updateAdminTransaction(paymentId, payload, actorId, req) {
  const patch = {};
  if (typeof payload.reconciled === 'boolean') {
    patch.reconciled = payload.reconciled;
    patch.reconciledAt = payload.reconciled ? new Date() : null;
  }
  if (payload.reconciledReference !== undefined) patch.reconciledReference = payload.reconciledReference;
  if (payload.creditNotePaise !== undefined) patch.creditNotePaise = Math.max(0, Number(payload.creditNotePaise));
  if (payload.status) patch.status = payload.status;
  if (payload.notes !== undefined) patch.notes = payload.notes;
  const pay = await Payment.findByIdAndUpdate(paymentId, { $set: patch }, { new: true });
  if (!pay) throw notFound('Payment transaction not found');
  await recordAudit({
    req,
    actorId,
    organizationId: pay.organization,
    propertyId: pay.property,
    action: 'ADMIN_UPDATE_TRANSACTION',
    resourceType: 'Payment',
    resourceId: pay._id,
    changes: patch,
  });
  return pay;
}

export async function listPlatformTeam() {
  return User.find({ roles: { $in: PLATFORM_ROLES } })
    .select('fullName email phone roles status mfaEnabled lastLoginAt createdAt')
    .sort({ createdAt: -1 })
    .lean();
}

export async function createInternalTeamMember(payload, actorId, req) {
  if (!PLATFORM_ROLES.includes(payload.role)) {
    throw badRequest('Invalid platform role');
  }
  if (payload.role === ROLES.SUPER_ADMIN && !req?.user?.roles?.includes(ROLES.SUPER_ADMIN)) {
    throw forbidden('Only a Super Admin can create another Super Admin account');
  }
  const email = payload.email.toLowerCase().trim();
  const existing = await User.findOne({ email });
  if (existing) throw conflict('A user with this email already exists');

  const passwordHash = await User.hashPassword(payload.password);
  const member = await User.create({
    fullName: payload.fullName,
    email,
    phone: payload.phone,
    passwordHash,
    roles: [payload.role],
    isEmailVerified: true,
    status: 'ACTIVE',
  });

  await recordAudit({
    req,
    actorId,
    action: 'CREATE_INTERNAL_TEAM_MEMBER',
    resourceType: 'User',
    resourceId: member._id,
    changes: { role: payload.role },
  });

  return {
    _id: member._id,
    fullName: member.fullName,
    email: member.email,
    phone: member.phone,
    roles: member.roles,
    status: member.status,
  };
}

const DEPRECATED_SETTING_KEYS = new Set([
  'commission_rate_percent',
  'commission_trigger',
  'commission_recurring_exempt',
  'commission_grace_days',
  'commission_auto_invoice',
  'new_user_offer_paise',
  'cms_pages_registry',
  'admin_roles_registry',
  'admin_broadcasts_registry',
]);
const VALID_SETTING_CATEGORIES = ['BOOKING', 'PAYMENT', 'GENERAL', 'FOOD', 'PRIVACY'];
const DEFAULT_CMS_PAGES = [
  {
    _id: 'cms-terms',
    slug: 'terms',
    group: 'Legal',
    title: 'Terms & Conditions',
    subtitle: 'Draft terms for lawyer review covering free bed holds, direct owner payments, leads, and Connect.',
    status: 'PUBLISHED',
    isDraftForLegalReview: true,
    version: 'v2-draft',
    summary: 'Draft — pending legal review. Holds are instant, last 3 hours (8 AM–9 PM IST), and are free. Rent, advance, and deposits are settled directly with hostel owners.',
    sections: [
      { heading: 'Free 3-Hour Bed Holds', body: 'Customers can place one instant bed hold at a time on eligible Pro and Elite hostels. Holds are completely free and remain active for 3 hours counted strictly between 8:00 AM and 9:00 PM IST (pausing overnight).' },
      { heading: 'Direct Rent & Deposit Settlement', body: 'Hostelzzz does not collect rent, booking advances, or security deposits from customers. All stay payments and refunds are agreed upon and settled directly between the customer and the hostel owner.' },
      { heading: 'Contact Reveal & Owner Leads', body: 'To protect hostel owners from spam, phone numbers, exact addresses, and map directions require login. When a logged-in customer views a hostel phone number or directions, their name and mobile number are shared with that hostel owner as a lead.' },
      { heading: 'Hostelzzz Connect (Adults 18+)', body: 'Connect is open to nearby adult users (18+) who explicitly turn discovery on. It is not limited to a single hostel. Users may block or report abusive profiles or messages at any time.' },
    ],
    updatedAt: '2026-12-30T00:00:00.000Z',
  },
  {
    _id: 'cms-privacy',
    slug: 'privacy',
    group: 'Legal',
    title: 'Privacy Policy',
    subtitle: 'Draft privacy policy for lawyer review explaining how Hostelzzz handles contact details, rough Connect areas, and account deletion.',
    status: 'PUBLISHED',
    isDraftForLegalReview: true,
    version: 'v2-draft',
    summary: 'Draft — pending legal review. We hide owner contact details until login, share your name and mobile with a hostel when you tap Call or Directions, and keep Connect discovery OFF by default.',
    sections: [
      { heading: 'Data Shared When Contacting a Hostel', body: 'When you log in and request a hostel phone number, WhatsApp, or directions, your name and mobile number are shared with that hostel owner so they can respond to your stay inquiry.' },
      { heading: 'Nearby Connect Privacy', body: 'Connect discovery is OFF until you switch it on and confirm you are 18 or older. We store only a rough area label and approximate distance (never sharing your exact GPS coordinates with other users).' },
      { heading: 'Private Verification Documents', body: 'Owner ID and ownership/lease proofs are stored privately and opened only by authorized Hostelzzz staff using expiring secure links.' },
      { heading: 'Account Deletion & Retention', body: 'You may delete your account anytime from Profile → Manage or delete account (provided you have no active stay or active bed hold). Legal or billing records may be retained as required by law.' },
    ],
    updatedAt: '2026-12-30T00:00:00.000Z',
  },
  {
    _id: 'cms-faqs',
    slug: 'help',
    group: 'Help & info',
    title: 'Help & FAQs',
    subtitle: 'Draft FAQ guide for lawyer review answering common questions about holds, direct owner payments, and Connect.',
    status: 'PUBLISHED',
    isDraftForLegalReview: true,
    version: 'v2-draft',
    summary: 'Draft — pending legal review. Answers covering free 3-hour bed holds, direct owner settlements, lead sharing, and nearby Connect.',
    sections: [
      { heading: 'How does the 3-hour bed hold work?', body: 'Pick a bed on a Pro or Elite hostel and tap Request for Hold. The bed is locked free of cost for 3 hours counted between 8 AM and 9 PM IST (for example, a hold placed at 8 PM ends at 10 AM the next day).' },
      { heading: 'Do I pay rent, advance, or deposit in the app?', body: 'No. Customers and hostel owners settle advance, security deposit, and monthly rent directly (UPI, Cash, or Bank transfer).' },
      { heading: 'Why do I need to log in to see phone numbers or directions?', body: 'Logging in keeps hostel owners safe from spam. When you check a hostel phone number or directions, your name and number are sent to that hostel owner as a lead.' },
      { heading: 'Who can use Connect?', body: 'Connect is for all nearby adult users (18+) who opt into discovery — not just residents of one hostel. Discovery stays off until you enable it.' },
    ],
    updatedAt: '2026-12-30T00:00:00.000Z',
  },
  {
    _id: 'cms-about',
    slug: 'about',
    group: 'Help & info',
    title: 'About Hostelzzz',
    subtitle: 'Draft overview — Book · Stay · Manage for students, working professionals, and hostel owners.',
    status: 'PUBLISHED',
    isDraftForLegalReview: true,
    version: 'v2-draft',
    summary: 'Draft — pending legal review. Hostelzzz helps students and professionals find verified hostels, PGs, and co-livings, place free 3-hour bed holds, settle stays directly with owners, and connect with nearby adults.',
    sections: [
      { heading: 'Our Mission', body: 'Hostelzzz makes discovering and running hostels, PGs, and co-living spaces simple, transparent, and trustworthy — starting with Visakhapatnam and growing across India.' },
      { heading: 'Free 3-Hour Holds & Direct Settlements', body: 'Place instant, free 3-hour bed holds (8 AM–9 PM IST) with live countdown timers. Rent, advance, and security deposits are settled directly between customers and hostel owners.' },
      { heading: 'Verified Hostels & Hostelzzz Connect', body: 'Listings marked Verified pass owner KYC, real photo checks, mobile OTP verification, and admin checklists. Connect brings nearby adult users (18+) together safely with opt-in discovery, blocking, and moderation.' },
    ],
    updatedAt: '2026-12-30T00:00:00.000Z',
  },
];
const DEFAULT_BROADCAST_TEMPLATES = [
  { _id: 'tpl-autopay', name: 'AutoPay reminder (owners)', audience: 'OWNERS', channel: 'IN_APP', subject: 'Set up AutoPay before your trial ends', body: 'Hi, please link AutoPay in your Owner Portal so your Hostelzzz listings stay live without interruption.' },
  { _id: 'tpl-welcome', name: 'Welcome to My Stay (residents)', audience: 'RESIDENTS', channel: 'IN_APP', subject: 'Welcome to Hostelzzz My Stay', body: 'Your digital stay dashboard is live. View your bed details, rent schedule, meal RSVP, and house rules.' },
  { _id: 'tpl-offers', name: 'Seasonal marketplace offer', audience: 'CUSTOMERS', channel: 'IN_APP', subject: 'Save on verified hostels & PGs', body: 'Explore verified stays near tech parks and colleges with instant bed holds.' },
];

export async function upsertPlatformSetting({ key, value, category = 'GENERAL', description = '', actorId }) {
  const upper = String(category || 'GENERAL').toUpperCase();
  const safeCategory = VALID_SETTING_CATEGORIES.includes(upper)
    ? upper
    : upper === 'SUBSCRIPTION' || upper === 'BILLING'
      ? 'PAYMENT'
      : 'GENERAL';
  return PlatformSetting.findOneAndUpdate(
    { key },
    { $set: { value, category: safeCategory, description, updatedBy: actorId } },
    { upsert: true, new: true }
  );
}

export async function updateAdminTeamMember(memberId, payload, actorId, req) {
  const target = await User.findById(memberId);
  if (!target) throw notFound('Team member not found');

  const actorIsSuper = Boolean(req?.user?.roles?.includes(ROLES.SUPER_ADMIN));
  if (
    !actorIsSuper &&
    (target.roles?.includes(ROLES.SUPER_ADMIN) ||
      (Array.isArray(payload.roles) && payload.roles.includes(ROLES.SUPER_ADMIN)))
  ) {
    throw forbidden('Only a Super Admin can modify or assign the Super Admin role');
  }

  if (payload.status === 'SUSPENDED' && target.roles?.includes(ROLES.SUPER_ADMIN)) {
    const activeSuperAdmins = await User.countDocuments({ roles: ROLES.SUPER_ADMIN, status: 'ACTIVE' });
    if (activeSuperAdmins <= 1) {
      throw badRequest('At least one active Super Admin is required');
    }
  }

  if (Array.isArray(payload.roles) && payload.roles.length > 0) {
    const valid = payload.roles.filter((r) => PLATFORM_ROLES.includes(r));
    if (valid.length === 0) throw badRequest('Invalid platform role');
    target.roles = valid;
  }
  if (payload.status) target.status = payload.status;
  await target.save();

  await recordAudit({
    req,
    actorId,
    action: 'ADMIN_UPDATE_TEAM_MEMBER',
    resourceType: 'User',
    resourceId: target._id,
    changes: { roles: target.roles, status: target.status },
  });

  return {
    _id: target._id,
    fullName: target.fullName,
    email: target.email,
    phone: target.phone,
    roles: target.roles,
    status: target.status,
    mfaEnabled: target.mfaEnabled,
  };
}

export async function listAdminModerationReports() {
  const [hostelReports, connectReports] = await Promise.all([
    MessageReport.find({})
      .populate({ path: 'message', select: 'body sender isHiddenByModeration createdAt', populate: { path: 'sender', select: 'fullName email status' } })
      .populate('property', 'name city')
      .populate('reportedBy', 'fullName email')
      .sort({ createdAt: -1 })
      .lean(),
    ConnectReport.find({})
      .populate('reportedUser', 'fullName email status')
      .populate('reportedBy', 'fullName email')
      .populate('conversation', 'title type')
      .sort({ createdAt: -1 })
      .lean(),
  ]);

  const normalizedHostel = hostelReports.map((r) => ({
    ...r,
    source: 'HOSTEL_CHANNEL',
    category: 'Community report',
    reportedUser: r.message?.sender?._id || null,
    reportedUserName: r.message?.sender?.fullName || 'Resident',
    reportedMessageBody: r.message?.body || '',
    propertyName: r.property?.name || 'Property',
    reporterName: r.reportedBy?.fullName || 'Resident',
  }));

  const normalizedConnect = connectReports.map((r) => ({
    ...r,
    source: 'CONNECT',
    category: `Connect ${String(r.targetType || 'USER').toLowerCase()} report`,
    reportedUser: r.reportedUser?._id || r.reportedUser || null,
    reportedUserName: r.reportedUser?.fullName || 'Connect user',
    reportedMessageBody: r.reportedExcerpt || '',
    propertyName: r.conversation?.title ? `Connect Group: ${r.conversation.title}` : 'Hostelzzz Connect',
    reporterName: r.reportedBy?.fullName || 'Member',
  }));

  return [...normalizedHostel, ...normalizedConnect].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

export async function decideAdminModerationReport(reportId, payload, actorId, req) {
  let rep = await MessageReport.findById(reportId).populate('message');
  let isConnect = false;
  if (!rep) {
    rep = await ConnectReport.findById(reportId);
    isConnect = Boolean(rep);
  }
  if (!rep) throw notFound('Moderation report not found');

  rep.status = payload.status || 'REVIEWED';
  rep.reviewedBy = actorId;
  rep.actionNotes = payload.actionNotes || '';
  await rep.save();

  const targetUserId = isConnect ? rep.reportedUser : rep.message?.sender;

  if (payload.removeMessage && rep.message) {
    if (isConnect) {
      await ConnectMessage.findByIdAndUpdate(rep.message, { $set: { isHiddenByModeration: true } });
    } else {
      await Message.findByIdAndUpdate(rep.message._id, { $set: { isHiddenByModeration: true } });
    }
  }

  if ((payload.warnUser || rep.status === 'REVIEWED') && targetUserId && !payload.suspendAccount) {
    await notifyUser({
      userId: targetUserId,
      propertyId: isConnect ? null : rep.property,
      type: 'COMMUNITY',
      title: 'Safety Warning from Hostelzzz',
      message:
        payload.actionNotes ||
        'A report regarding your community activity was reviewed. Please follow community guidelines.',
      actionUrl: isConnect ? '/connect' : '/my-stay/community',
    });
  }

  if (payload.suspendAccount && targetUserId) {
    await Promise.all([
      User.findByIdAndUpdate(targetUserId, { $set: { status: 'SUSPENDED' } }),
      Session.updateMany({ user: targetUserId, revokedAt: null }, { $set: { revokedAt: new Date() } }),
      ConnectProfile.findOneAndUpdate(
        { user: targetUserId },
        { $set: { discoveryEnabled: false } }
      ),
    ]);
  }

  await recordAudit({
    req,
    actorId,
    propertyId: isConnect ? null : rep.property,
    action: isConnect ? 'ADMIN_MODERATE_CONNECT' : 'ADMIN_MODERATE_COMMUNITY',
    resourceType: isConnect ? 'ConnectReport' : 'MessageReport',
    resourceId: rep._id,
    changes: payload,
  });

  return rep;
}

export async function listAdminLeads() {
  const [leads, team] = await Promise.all([
    OwnerLead.find({}).populate('assignedTo', 'fullName roles').sort({ createdAt: -1 }).lean(),
    listPlatformTeam(),
  ]);
  return { leads, team };
}

export async function createAdminLead(payload, actorId, req) {
  const statusList = ['NEW', 'CONTACTED', 'DEMO_SCHEDULED', 'ONBOARDED', 'LOST'];
  const requestedStatus = String(payload.status || payload.stage || 'NEW').toUpperCase();
  const lead = await OwnerLead.create({
    name: payload.name,
    email: String(payload.email || '').toLowerCase().trim(),
    phone: payload.phone,
    city: payload.city || 'Hyderabad',
    propertyName: payload.propertyName || payload.organizationName || '',
    propertyCount: Number(payload.propertyCount || 1),
    totalBedsEstimate: Number(payload.totalBedsEstimate || 20),
    status: statusList.includes(requestedStatus) ? requestedStatus : 'NEW',
    notes: payload.notes || '',
  });
  await recordAudit({
    req,
    actorId,
    action: 'ADMIN_CREATE_LEAD',
    resourceType: 'OwnerLead',
    resourceId: lead._id,
    changes: { city: lead.city, propertyName: lead.propertyName },
  });
  return lead;
}

export async function listAdminNotificationsHub() {
  const histDoc = await PlatformSetting.findOne({ key: 'broadcast_history' }).lean();
  const history = Array.isArray(histDoc?.value) ? histDoc.value : [];
  return { templates: DEFAULT_BROADCAST_TEMPLATES, history };
}

export async function sendAdminBroadcast(payload, actorId, req) {
  const audience = String(payload.audience || 'ALL').toUpperCase();
  const channel = String(payload.channel || 'IN_APP').toUpperCase();
  const query = { status: 'ACTIVE' };
  if (audience === 'CUSTOMERS') query.roles = ROLES.CUSTOMER;
  else if (audience === 'RESIDENTS') query.roles = ROLES.RESIDENT;
  else if (audience === 'OWNERS') query.roles = ROLES.OWNER;

  const recipients = await User.find(query).select('_id').limit(250).lean();
  if (recipients.length > 0) {
    await Notification.insertMany(
      recipients.map((u) => ({
        user: u._id,
        type: 'SYSTEM',
        title: payload.title || 'Announcement from Hostelzzz',
        message: payload.body || payload.message || '',
        actionUrl: '/',
        isRead: false,
      }))
    );
  }

  const entry = {
    _id: generateReference('BRD'),
    title: payload.title,
    body: payload.body || '',
    audience,
    channel,
    recipientCount: recipients.length,
    status: 'SENT',
    createdAt: new Date().toISOString(),
  };

  const histDoc = await PlatformSetting.findOne({ key: 'broadcast_history' }).lean();
  const history = Array.isArray(histDoc?.value) ? histDoc.value : [];
  await PlatformSetting.findOneAndUpdate(
    { key: 'broadcast_history' },
    { $set: { value: [entry, ...history].slice(0, 50), category: 'GENERAL', description: 'Admin broadcast dispatch log', updatedBy: actorId } },
    { upsert: true, new: true }
  );

  await recordAudit({
    req,
    actorId,
    action: 'ADMIN_SEND_BROADCAST',
    resourceType: 'Notification',
    resourceId: entry._id,
    changes: { audience, channel, recipientCount: recipients.length },
  });

  return entry;
}

function hydrateCmsPages(stored = []) {
  const defaultBySlug = new Map(DEFAULT_CMS_PAGES.map((p) => [p.slug, p]));
  const rawList = Array.isArray(stored) && stored.length > 0 ? stored : DEFAULT_CMS_PAGES;
  const filtered = rawList
    .filter((p) => p && p.slug !== 'cancellation-policy')
    .map((p) => {
      const def = defaultBySlug.get(p.slug);
      return {
        ...(def || {}),
        ...p,
        subtitle: p.subtitle !== undefined ? p.subtitle : def?.subtitle || '',
        isDraftForLegalReview:
          typeof p.isDraftForLegalReview === 'boolean'
            ? p.isDraftForLegalReview
            : Boolean(def?.isDraftForLegalReview),
        sections:
          Array.isArray(p.sections) && p.sections.length > 0
            ? p.sections
            : def?.sections || [],
      };
    });
  for (const def of DEFAULT_CMS_PAGES) {
    if (!filtered.some((p) => p.slug === def.slug)) {
      filtered.push(def);
    }
  }
  return filtered;
}

export async function listAdminContentPages() {
  const doc = await PlatformSetting.findOne({ key: 'cms_pages_registry' }).lean();
  const pages = hydrateCmsPages(doc?.value);
  return { pages };
}

export async function listPublicContentPages() {
  const doc = await PlatformSetting.findOne({ key: 'cms_pages_registry' }).lean();
  const pages = hydrateCmsPages(doc?.value).filter((p) => p.status === 'PUBLISHED');
  return { pages };
}

export async function getPublicContentPageBySlug(slug) {
  const cleanSlug = String(slug || '').trim().toLowerCase();
  if (!cleanSlug || cleanSlug === 'cancellation-policy' || cleanSlug === 'refund-policy') {
    throw notFound('Page not found');
  }
  const doc = await PlatformSetting.findOne({ key: 'cms_pages_registry' }).lean();
  const pages = hydrateCmsPages(doc?.value);
  const page = pages.find((p) => p.slug === cleanSlug);
  if (!page) throw notFound('Page not found');
  return page;
}

export async function updateAdminContentPage(pageId, payload, actorId, req) {
  const doc = await PlatformSetting.findOne({ key: 'cms_pages_registry' }).lean();
  const pages = hydrateCmsPages(doc?.value).map((p) => ({ ...p }));
  const idx = pages.findIndex((p) => p._id === pageId || p.slug === pageId);
  if (idx === -1) throw notFound('Content page not found');

  const cleanSections = Array.isArray(payload.sections)
    ? payload.sections
        .map((s) => ({
          heading: String(s?.heading || '').trim(),
          body: String(s?.body || '').trim(),
        }))
        .filter((s) => s.heading || s.body)
    : undefined;

  pages[idx] = {
    ...pages[idx],
    ...(payload.title !== undefined ? { title: String(payload.title).trim() } : {}),
    ...(payload.subtitle !== undefined ? { subtitle: String(payload.subtitle).trim() } : {}),
    ...(payload.summary !== undefined ? { summary: String(payload.summary).trim() } : {}),
    ...(payload.status !== undefined ? { status: payload.status } : {}),
    ...(payload.version !== undefined ? { version: payload.version } : {}),
    ...(typeof payload.isDraftForLegalReview === 'boolean'
      ? { isDraftForLegalReview: payload.isDraftForLegalReview }
      : {}),
    ...(cleanSections !== undefined ? { sections: cleanSections } : {}),
    updatedAt: new Date().toISOString(),
  };

  await PlatformSetting.findOneAndUpdate(
    { key: 'cms_pages_registry' },
    { $set: { value: pages, category: 'GENERAL', description: 'CMS pages and legal policy summaries', updatedBy: actorId } },
    { upsert: true, new: true }
  );

  await recordAudit({
    req,
    actorId,
    action: 'ADMIN_UPDATE_CMS_PAGE',
    resourceType: 'ContentPage',
    resourceId: pageId,
    changes: { status: pages[idx].status, title: pages[idx].title },
  });

  return pages[idx];
}

export async function listPlatformExpensesAndProfit({ month = '', category = '' } = {}) {
  const filter = {};
  if (category && PLATFORM_EXPENSE_CATEGORIES.includes(String(category).toUpperCase())) {
    filter.category = String(category).toUpperCase();
  }
  if (month && /^\d{4}-\d{2}$/.test(month)) {
    const start = new Date(`${month}-01T00:00:00.000Z`);
    const end = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 1));
    filter.expenseDate = { $gte: start, $lt: end };
  }

  const now = new Date();
  const thisMonthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

  const [expenses, allExpenses, paidSubInvoices, paidSubPayments] = await Promise.all([
    PlatformExpense.find(filter)
      .populate('createdBy', 'fullName')
      .sort({ expenseDate: -1, createdAt: -1 })
      .lean(),
    PlatformExpense.find({}).select('amountPaise expenseDate category').lean(),
    SubscriptionInvoice.find({ status: 'PAID' }).select('organization totalAmountPaise paidAt createdAt').lean(),
    Payment.find({ purpose: 'SUBSCRIPTION', status: PAYMENT_STATUS.PAID }).select('organization subscriptionInvoice amountPaise paidAt createdAt').lean(),
  ]);

  const revenueEvents = buildRealPlanCollections(paidSubInvoices, paidSubPayments);
  const planRevenueTotalPaise = revenueEvents.reduce((s, e) => s + e.amountPaise, 0);
  const planRevenueThisMonthPaise = revenueEvents
    .filter((e) => new Date(e.paidAt).toISOString().slice(0, 7) === thisMonthKey)
    .reduce((s, e) => s + e.amountPaise, 0);

  const expensesTotalPaise = allExpenses.reduce((s, e) => s + (e.amountPaise || 0), 0);
  const expensesThisMonthPaise = allExpenses
    .filter((e) => new Date(e.expenseDate).toISOString().slice(0, 7) === thisMonthKey)
    .reduce((s, e) => s + (e.amountPaise || 0), 0);

  const monthlySeries = [];
  for (let i = 5; i >= 0; i -= 1) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const label = d.toLocaleString('en-IN', { month: 'short', year: '2-digit' });
    const revPaise = revenueEvents
      .filter((e) => new Date(e.paidAt).toISOString().slice(0, 7) === key)
      .reduce((s, e) => s + e.amountPaise, 0);
    const expPaise = allExpenses
      .filter((e) => new Date(e.expenseDate).toISOString().slice(0, 7) === key)
      .reduce((s, e) => s + (e.amountPaise || 0), 0);
    monthlySeries.push({
      monthKey: key,
      month: label,
      planRevenuePaise: revPaise,
      expensesPaise: expPaise,
      profitPaise: revPaise - expPaise,
      planRevenueRupees: Math.round(revPaise / 100),
      expensesRupees: Math.round(expPaise / 100),
      profitRupees: Math.round((revPaise - expPaise) / 100),
    });
  }

  return {
    expenses,
    categories: PLATFORM_EXPENSE_CATEGORIES,
    summary: {
      planRevenueTotalPaise,
      planRevenueThisMonthPaise,
      expensesTotalPaise,
      expensesThisMonthPaise,
      profitTotalPaise: planRevenueTotalPaise - expensesTotalPaise,
      profitThisMonthPaise: planRevenueThisMonthPaise - expensesThisMonthPaise,
    },
    monthlySeries,
  };
}

export async function createPlatformExpense(payload = {}, actorId, req) {
  const title = String(payload.title || '').trim();
  if (!title) throw badRequest('Expense title is required');
  const amountPaise = Math.round(Number(payload.amountPaise || 0));
  if (!Number.isFinite(amountPaise) || amountPaise <= 0) {
    throw badRequest('Expense amount must be greater than zero');
  }
  const rawCat = String(payload.category || 'OTHER').toUpperCase();
  const category = PLATFORM_EXPENSE_CATEGORIES.includes(rawCat) ? rawCat : 'OTHER';
  const expenseDate = payload.expenseDate ? new Date(payload.expenseDate) : new Date();
  if (Number.isNaN(expenseDate.getTime())) throw badRequest('Invalid expense date');

  const expense = await PlatformExpense.create({
    title,
    category,
    amountPaise,
    expenseDate,
    note: String(payload.note || '').trim(),
    createdBy: actorId,
    updatedBy: actorId,
  });

  await recordAudit({
    req,
    actorId,
    action: 'ADMIN_CREATE_PLATFORM_EXPENSE',
    resourceType: 'PlatformExpense',
    resourceId: expense._id,
    changes: { title, category, amountPaise },
  });

  return expense;
}

export async function updatePlatformExpense(expenseId, payload = {}, actorId, req) {
  const expense = await PlatformExpense.findById(expenseId);
  if (!expense) throw notFound('Platform expense not found');

  if (payload.title !== undefined) {
    const t = String(payload.title).trim();
    if (!t) throw badRequest('Expense title cannot be empty');
    expense.title = t;
  }
  if (payload.category !== undefined) {
    const rawCat = String(payload.category).toUpperCase();
    if (!PLATFORM_EXPENSE_CATEGORIES.includes(rawCat)) throw badRequest('Invalid expense category');
    expense.category = rawCat;
  }
  if (payload.amountPaise !== undefined) {
    const amt = Math.round(Number(payload.amountPaise));
    if (!Number.isFinite(amt) || amt <= 0) throw badRequest('Expense amount must be greater than zero');
    expense.amountPaise = amt;
  }
  if (payload.expenseDate !== undefined) {
    const d = new Date(payload.expenseDate);
    if (Number.isNaN(d.getTime())) throw badRequest('Invalid expense date');
    expense.expenseDate = d;
  }
  if (payload.note !== undefined) expense.note = String(payload.note).trim();
  expense.updatedBy = actorId;
  await expense.save();

  await recordAudit({
    req,
    actorId,
    action: 'ADMIN_UPDATE_PLATFORM_EXPENSE',
    resourceType: 'PlatformExpense',
    resourceId: expense._id,
    changes: { title: expense.title, category: expense.category, amountPaise: expense.amountPaise },
  });

  return expense;
}

export async function deletePlatformExpense(expenseId, actorId, req) {
  const expense = await PlatformExpense.findByIdAndDelete(expenseId);
  if (!expense) throw notFound('Platform expense not found');

  await recordAudit({
    req,
    actorId,
    action: 'ADMIN_DELETE_PLATFORM_EXPENSE',
    resourceType: 'PlatformExpense',
    resourceId: expense._id,
    changes: { title: expense.title, amountPaise: expense.amountPaise },
  });

  return { deleted: true, _id: expense._id };
}

function buildDefaultAdminRoles(teamUsers = []) {
  const meta = {
    [ROLES.SUPER_ADMIN]: { label: 'Super admin', description: 'Full access to all modules, pricing, internal team & security.', isSystem: true, financialAccess: true, restrictResidentPii: false },
    [ROLES.PLATFORM_MANAGER]: { label: 'Platform manager', description: 'Cross-portal operations, owners, plans, reports & audit trail.', isSystem: true, financialAccess: true, restrictResidentPii: true },
    [ROLES.PLATFORM_ONBOARDING]: { label: 'Onboarding executive', description: 'Owner leads, KYC checks, and property verification setup.', isSystem: true, financialAccess: false, restrictResidentPii: true },
    [ROLES.PLATFORM_OPERATIONS]: { label: 'Verification & ops', description: 'Property verifications, bookings, reviews, and support.', isSystem: true, financialAccess: false, restrictResidentPii: true },
    [ROLES.PLATFORM_SUPPORT]: { label: 'Support executive', description: 'Support tickets, bookings, community moderation & refunds.', isSystem: true, financialAccess: false, restrictResidentPii: false },
    [ROLES.PLATFORM_FINANCE]: { label: 'Finance executive', description: 'Subscriptions, commissions, settlements & refund tracking.', isSystem: true, financialAccess: true, restrictResidentPii: true },
    [ROLES.PLATFORM_SALES]: { label: 'Sales executive', description: 'Owner leads pipeline, partner plans & outreach.', isSystem: true, financialAccess: false, restrictResidentPii: true },
  };
  return PLATFORM_ROLES.map((code) => {
    const info = meta[code] || { label: code, description: '', isSystem: true, financialAccess: false, restrictResidentPii: true };
    const perms = ROLE_PERMISSIONS[code] || [];
    const all = perms.includes('*');
    return {
      _id: `role-${code.toLowerCase()}`,
      code,
      label: info.label,
      description: info.description,
      isSystem: info.isSystem,
      activeUsersCount: teamUsers.filter((u) => (u.roles || []).includes(code)).length,
      financialAccess: info.financialAccess,
      restrictResidentPii: info.restrictResidentPii,
      permissions: {
        view: true,
        create: all || [ROLES.PLATFORM_MANAGER, ROLES.PLATFORM_SALES, ROLES.PLATFORM_FINANCE].includes(code),
        edit: all || code !== ROLES.PLATFORM_SALES,
        delete: all,
        approve: all || [ROLES.PLATFORM_MANAGER, ROLES.PLATFORM_ONBOARDING, ROLES.PLATFORM_OPERATIONS, ROLES.PLATFORM_FINANCE].includes(code),
      },
    };
  });
}

export async function listAdminRoles() {
  const [team, doc] = await Promise.all([
    listPlatformTeam(),
    PlatformSetting.findOne({ key: 'admin_roles_matrix' }).lean(),
  ]);
  const defaults = buildDefaultAdminRoles(team);
  if (!Array.isArray(doc?.value) || doc.value.length === 0) {
    return { roles: defaults };
  }
  const savedMap = new Map(doc.value.map((r) => [r.code || r._id, r]));
  const merged = defaults.map((def) => {
    const override = savedMap.get(def.code) || savedMap.get(def._id);
    if (!override || def.code === ROLES.SUPER_ADMIN) return def;
    return { ...def, ...override, activeUsersCount: def.activeUsersCount };
  });
  const customs = doc.value.filter((r) => !PLATFORM_ROLES.includes(r.code));
  return { roles: [...merged, ...customs] };
}

export async function upsertAdminRole(payload, actorId, req) {
  if (payload.code === ROLES.SUPER_ADMIN) {
    throw badRequest('Super admin permissions are locked and cannot be restricted');
  }
  const { roles } = await listAdminRoles();
  const next = [...roles];
  const idx = next.findIndex((r) => (payload._id && r._id === payload._id) || (payload.code && r.code === payload.code));
  let savedRole;
  if (idx >= 0) {
    savedRole = { ...next[idx], ...payload };
    next[idx] = savedRole;
  } else {
    savedRole = {
      _id: `role-custom-${Date.now()}`,
      code: String(payload.code || payload.label).toUpperCase().replace(/[^A-Z0-9_]/g, '_'),
      label: payload.label,
      description: payload.description || '',
      isSystem: false,
      activeUsersCount: 0,
      financialAccess: Boolean(payload.financialAccess),
      restrictResidentPii: payload.restrictResidentPii !== false,
      permissions: payload.permissions || { view: true, create: false, edit: false, delete: false, approve: false },
    };
    next.push(savedRole);
  }

  await PlatformSetting.findOneAndUpdate(
    { key: 'admin_roles_matrix' },
    { $set: { value: next, category: 'PRIVACY', description: 'Internal admin roles & permissions matrix', updatedBy: actorId } },
    { upsert: true, new: true }
  );

  await recordAudit({
    req,
    actorId,
    action: 'ADMIN_UPSERT_ROLE',
    resourceType: 'Role',
    resourceId: savedRole.code,
    changes: { label: savedRole.label, permissions: savedRole.permissions },
  });

  return savedRole;
}

export async function getAdminCustomerDetails(userId) {
  const user = await User.findById(userId).select('-passwordHash -mfaSecret').lean();
  if (!user) throw notFound('User not found');

  const [bookings, payments, tickets, stays] = await Promise.all([
    Booking.find({ customer: userId }).populate('property', 'name city locality').populate('bed', 'bedNumber').sort({ createdAt: -1 }).lean(),
    Payment.find({ user: userId }).sort({ createdAt: -1 }).lean(),
    SupportTicket.find({ user: userId }).sort({ createdAt: -1 }).lean(),
    Stay.find({ user: userId }).populate('property', 'name city locality').populate('bed', 'bedNumber').populate('resident', 'kycStatus myStayRestricted fullName').sort({ createdAt: -1 }).lean(),
  ]);

  return { user, bookings, payments, tickets, stays };
}

export async function getAdminOrganizationDetails(orgId) {
  const organization = await Organization.findById(orgId).populate('ownerUser', 'fullName email phone').lean();
  if (!organization) throw notFound('Organization not found');

  const [brands, properties, subscription, commissions] = await Promise.all([
    Brand.find({ organization: orgId }).sort({ createdAt: -1 }).lean(),
    Property.find({ organization: orgId }).sort({ createdAt: -1 }).lean(),
    Subscription.findOne({ organization: orgId }).populate('plan').sort({ createdAt: -1 }).lean(),
    Commission.find({ organization: orgId }).sort({ createdAt: -1 }).lean(),
  ]);

  return {
    organization,
    ownerUser: organization.ownerUser || null,
    brands,
    properties,
    subscription,
    plan: subscription?.plan || null,
    commissions,
  };
}

export async function updateAdminPropertyStatus({ propertyId, updates = {}, actorId, req }) {
  const property = await Property.findById(propertyId);
  if (!property) throw notFound('Property not found');

  const wantsPublish = updates.isPublished === true || updates.isVerified === true;
  const alreadyLive = Boolean(property.isVerified && property.isPublished);
  if (wantsPublish && !alreadyLive) {
    const [organization, bedsCount, latestVerification] = await Promise.all([
      Organization.findById(property.organization).select('verificationStatus').lean(),
      Bed.countDocuments({ property: property._id }),
      PropertyVerification.findOne({ property: property._id }).sort({ createdAt: -1 }).lean(),
    ]);
    const readiness = evaluatePropertyApprovalReadiness({
      property,
      organization,
      verification: latestVerification,
      bedsCount,
      requireChecklist: true,
    });
    if (!readiness.ready) {
      throw badRequest(
        `Cannot approve & publish yet: ${readiness.blockers.join('; ')}`,
        'APPROVAL_PREREQUISITES_FAILED'
      );
    }
  }

  if (updates.status) property.status = updates.status;
  if (typeof updates.isFeatured === 'boolean') property.isFeatured = updates.isFeatured;
  if (typeof updates.isPublished === 'boolean') property.isPublished = updates.isPublished;
  if (typeof updates.isVerified === 'boolean') property.isVerified = updates.isVerified;
  if (updates.verificationStatus) property.verificationStatus = updates.verificationStatus;
  await property.save();

  await recordAudit({
    req,
    actorId,
    organizationId: property.organization,
    propertyId: property._id,
    action: 'ADMIN_UPDATE_PROPERTY_STATUS',
    resourceType: 'Property',
    resourceId: property._id,
    changes: updates,
  });

  return property;
}

export async function auditLivePropertiesCompliance() {
  const liveProps = await Property.find({ isPublished: true, status: 'ACTIVE' })
    .populate('organization', 'name verificationStatus')
    .lean();
  const propIds = liveProps.map((p) => p._id);
  const beds = propIds.length
    ? await Bed.find({ property: { $in: propIds } }).select('property status').lean()
    : [];
  const bedsByProp = new Map();
  for (const b of beds) {
    const k = String(b.property);
    bedsByProp.set(k, (bedsByProp.get(k) || 0) + 1);
  }

  const failingProperties = [];
  for (const prop of liveProps) {
    const readiness = evaluatePropertyApprovalReadiness({
      property: prop,
      organization: prop.organization,
      bedsCount: bedsByProp.get(String(prop._id)) || 0,
      requireChecklist: false,
    });
    if (!readiness.ready) {
      failingProperties.push({
        propertyId: String(prop._id),
        name: prop.name,
        city: prop.city,
        locality: prop.locality,
        organizationName: prop.organization?.name || 'Organization',
        blockers: readiness.blockers,
        checks: readiness.checks,
      });
    }
  }

  return {
    totalLive: liveProps.length,
    compliantCount: liveProps.length - failingProperties.length,
    failingCount: failingProperties.length,
    failingProperties,
  };
}

export async function getAdminInventoryOverview({ propertyId = '', city = '' } = {}) {
  const propQuery = { status: { $ne: 'DELETED' } };
  if (propertyId) propQuery._id = propertyId;
  if (city) propQuery.city = new RegExp(`^${city.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i');

  const [properties, allPropsForCities] = await Promise.all([
    Property.find(propQuery).populate('organization', 'name').sort({ name: 1 }).lean(),
    Property.find({ status: { $ne: 'DELETED' } }).select('city').lean(),
  ]);
  const propIds = properties.map((p) => p._id);
  const subDocs = await Subscription.find({ organization: { $in: properties.map((p) => p.organization?._id || p.organization).filter(Boolean) } })
    .populate('plan', 'name code')
    .lean();
  const planByOrg = new Map(subDocs.map((s) => [String(s.organization), s.plan?.name || 'Free']));

  const [rooms, beds, activeStays, activeBookings, unallocatedRentPayments] = await Promise.all([
    Room.find({ property: { $in: propIds } }).sort({ roomNumber: 1 }).lean(),
    Bed.find({ property: { $in: propIds } }).populate('currentResident', 'fullName').sort({ bedNumber: 1 }).lean(),
    Stay.find({ property: { $in: propIds }, status: { $in: ['ACTIVE', 'NOTICE_PERIOD'] } }).populate('resident', 'fullName').lean(),
    Booking.find({ property: { $in: propIds }, status: { $in: [BOOKING_STATUS.HOLD, BOOKING_STATUS.PENDING_APPROVAL] } }).select('bed property status').lean(),
    Payment.find({ property: { $in: propIds }, purpose: 'RENT_INVOICE', status: PAYMENT_STATUS.PAID, rentInvoice: null }).populate('property', 'name organization').lean(),
  ]);

  const liveProps = properties.filter((p) => p.isPublished && p.isVerified && p.status === 'ACTIVE');
  const livePropIds = new Set(liveProps.map((p) => String(p._id)));
  const liveBeds = beds.filter((b) => livePropIds.has(String(b.property)));
  const excludedBedsCount = beds.length - liveBeds.length;
  const allPropBedMap = groupBedCountsByProperty(beds, properties);
  const liveBedMap = groupBedCountsByProperty(liveBeds, liveProps);
  const liveCounts = mergeBedCounts(Array.from(liveBedMap.values()));

  const summary = {
    totalLiveBeds: liveCounts.total,
    excludedBedsCount,
    occupied: liveCounts.occupied,
    noticePeriod: liveCounts.noticePeriod,
    vacant: liveCounts.vacant,
    booked: liveCounts.booked,
    onHold: liveCounts.onHold,
    blocked: liveCounts.blocked,
    bedCounts: liveCounts,
  };

  // 7 Automated data health checks
  const issues = [];
  const stayByResident = new Map();
  for (const s of activeStays) {
    const rid = String(s.resident?._id || s.resident);
    if (!stayByResident.has(rid)) stayByResident.set(rid, []);
    stayByResident.get(rid).push(s);
  }
  const dupResidents = Array.from(stayByResident.entries()).filter(([, list]) => list.length > 1);
  if (dupResidents.length > 0) {
    const sample = dupResidents[0][1];
    issues.push({
      id: 'dup-active-stays',
      title: 'Resident with 2 active stays',
      summary: `${sample[0].resident?.fullName || 'Resident'} · ${sample.length} active stay records`,
      affectedRecords: dupResidents.map(([rid, list]) => `${list[0].resident?.fullName || rid} (${list.map((x) => x.stayNumber).join(', ')})`),
      suggestedFix: 'Close the older stay record after confirming current room allocation with the owner.',
      propertyId: sample[0].property,
      organizationId: sample[0].organization,
    });
  }

  const bedMap = new Map(beds.map((b) => [String(b._id), b]));
  const propMap = new Map(properties.map((p) => [String(p._id), p]));
  const vacantMismatchStays = activeStays.filter((s) => bedMap.get(String(s.bed))?.status === BED_STATUS.AVAILABLE);
  if (vacantMismatchStays.length > 0) {
    const first = vacantMismatchStays[0];
    const prop = propMap.get(String(first.property));
    const bed = bedMap.get(String(first.bed));
    issues.push({
      id: 'vacant-active-stay',
      title: 'Active stay on a bed marked vacant',
      summary: `${prop?.name || 'Property'} · ${bed?.bedNumber || 'Bed'}`,
      affectedRecords: vacantMismatchStays.map((s) => `${propMap.get(String(s.property))?.name || 'Property'} · ${bedMap.get(String(s.bed))?.bedNumber || s.bed}`),
      suggestedFix: 'Sync bed status to OCCUPIED or check out the stay if the resident vacated.',
      propertyId: first.property,
      organizationId: first.organization,
    });
  }

  const roomsMissingSharing = rooms.filter((r) => !r.sharingType);
  if (roomsMissingSharing.length > 0) {
    issues.push({
      id: 'rooms-missing-sharing',
      title: 'Room missing sharing type',
      summary: `${roomsMissingSharing.length} room(s) across inventory`,
      affectedRecords: roomsMissingSharing.map((r) => `${propMap.get(String(r.property))?.name || 'Property'} · Room ${r.roomNumber}`),
      suggestedFix: 'Ask the owner to set SINGLE, DOUBLE, TRIPLE, QUAD, or MULTI sharing type.',
      propertyId: roomsMissingSharing[0].property,
      organizationId: roomsMissingSharing[0].organization,
    });
  }

  if (unallocatedRentPayments.length > 0) {
    const totalAmt = unallocatedRentPayments.reduce((sum, p) => sum + (p.amountPaise || 0), 0);
    issues.push({
      id: 'unallocated-payments',
      title: 'Payments not applied to invoices',
      summary: `${unallocatedRentPayments.length} payment(s) (${Math.round(totalAmt / 100)} INR)`,
      affectedRecords: unallocatedRentPayments.map((p) => `${p.paymentReference} · ${p.property?.name || 'Property'}`),
      suggestedFix: 'Reconcile each paid rent transaction to its corresponding monthly rent invoice.',
      propertyId: unallocatedRentPayments[0].property?._id || unallocatedRentPayments[0].property,
      organizationId: unallocatedRentPayments[0].property?.organization || unallocatedRentPayments[0].organization,
    });
  }

  const bedsByProp = new Map();
  for (const b of beds) {
    const key = String(b.property);
    bedsByProp.set(key, (bedsByProp.get(key) || 0) + 1);
  }
  const liveNoBeds = properties.filter((p) => livePropIds.has(String(p._id)) && (bedsByProp.get(String(p._id)) || 0) === 0);
  if (liveNoBeds.length > 0) {
    issues.push({
      id: 'live-no-beds',
      title: 'Live listing has no beds configured',
      summary: `${liveNoBeds.length} published listing(s) with 0 beds`,
      affectedRecords: liveNoBeds.map((p) => p.name),
      suggestedFix: 'Unpublish the listing or notify the owner to add rooms and beds.',
      propertyId: liveNoBeds[0]._id,
      organizationId: liveNoBeds[0].organization?._id || liveNoBeds[0].organization,
    });
  }

  const staleCountProps = properties.filter((p) => (p.totalBedsCount || 0) !== (bedsByProp.get(String(p._id)) || 0));
  if (staleCountProps.length > 0) {
    issues.push({
      id: 'bed-count-drift',
      title: 'Property bed count cache out of sync',
      summary: `${staleCountProps.length} property count(s) differ from bed records`,
      affectedRecords: staleCountProps.map((p) => `${p.name}: cached ${p.totalBedsCount || 0} vs actual ${bedsByProp.get(String(p._id)) || 0}`),
      suggestedFix: 'Run inventory recount for the listed properties.',
      propertyId: staleCountProps[0]._id,
      organizationId: staleCountProps[0].organization?._id || staleCountProps[0].organization,
    });
  }

  const activeHoldBedIds = new Set(activeBookings.map((bk) => String(bk.bed)));
  const orphanedHolds = beds.filter((b) => [BED_STATUS.HELD, 'HOLD'].includes(b.status) && !activeHoldBedIds.has(String(b._id)));
  if (orphanedHolds.length > 0) {
    issues.push({
      id: 'orphaned-holds',
      title: 'Orphaned bed hold without active booking',
      summary: `${orphanedHolds.length} bed(s) stuck in HELD status`,
      affectedRecords: orphanedHolds.map((b) => `${propMap.get(String(b.property))?.name || 'Property'} · ${b.bedNumber}`),
      suggestedFix: 'Notify the owner to release the expired hold back to AVAILABLE.',
      propertyId: orphanedHolds[0].property,
      organizationId: orphanedHolds[0].organization,
    });
  }

  const checks = [
    { key: 'dup-active-stays', label: 'One active stay per resident', count: dupResidents.length, passed: dupResidents.length === 0 },
    { key: 'vacant-active-stay', label: 'Bed status matches active stay', count: vacantMismatchStays.length, passed: vacantMismatchStays.length === 0 },
    { key: 'rooms-missing-sharing', label: 'Rooms have sharing type', count: roomsMissingSharing.length, passed: roomsMissingSharing.length === 0 },
    { key: 'unallocated-payments', label: 'Payments allocated to invoices', count: unallocatedRentPayments.length, passed: unallocatedRentPayments.length === 0 },
    { key: 'live-no-beds', label: 'Live listings have >= 1 bed', count: liveNoBeds.length, passed: liveNoBeds.length === 0 },
    { key: 'bed-count-drift', label: 'Property bed counts match records', count: staleCountProps.length, passed: staleCountProps.length === 0 },
    { key: 'orphaned-holds', label: 'No orphaned bed holds', count: orphanedHolds.length, passed: orphanedHolds.length === 0 },
  ];

  return {
    properties: properties.map((p) => {
      const bc = allPropBedMap.get(String(p._id)) || summarizeBedCounts([], p);
      return {
        ...p,
        bedCounts: bc,
        totalBeds: bc.total,
        occupiedBeds: bc.occupied,
        bookedBeds: bc.booked,
        onHoldBeds: bc.onHold,
        availableBeds: bc.vacant,
        blockedBeds: bc.blocked,
        planName: planByOrg.get(String(p.organization?._id || p.organization)) || 'Free',
        issueCount: issues.filter((iss) => String(iss.propertyId) === String(p._id)).length,
      };
    }),
    rooms,
    beds: beds.map((bd) => ({
      ...bd,
      residentName: bd.currentResident?.fullName || '',
    })),
    cities: Array.from(new Set(allPropsForCities.map((p) => p.city).filter(Boolean))).sort((a, b) => a.localeCompare(b)),
    summary,
    dataHealth: {
      checkedAt: new Date().toISOString(),
      issueCount: issues.length,
      issues,
      checks,
    },
  };
}

export async function updateAdminBrand(brandId, payload, actorId, req) {
  const brand = await Brand.findByIdAndUpdate(
    brandId,
    { $set: { ...(payload.status ? { status: payload.status } : {}) } },
    { new: true }
  );
  if (!brand) throw notFound('Brand not found');
  await recordAudit({
    req,
    actorId,
    organizationId: brand.organization,
    action: 'ADMIN_UPDATE_BRAND',
    resourceType: 'Brand',
    resourceId: brand._id,
    changes: payload,
  });
  return brand;
}

export async function updateAdminResidentAccess(id, payload, actorId, req) {
  let resident = await Resident.findById(id);
  if (!resident) {
    const stay = await Stay.findById(id).lean();
    if (stay?.resident) resident = await Resident.findById(stay.resident);
  }
  if (!resident) throw notFound('Resident not found');

  if (typeof payload.myStayRestricted === 'boolean') {
    resident.myStayRestricted = payload.myStayRestricted;
  }
  await resident.save();

  await recordAudit({
    req,
    actorId,
    organizationId: resident.organization,
    propertyId: resident.property,
    action: 'ADMIN_UPDATE_RESIDENT_ACCESS',
    resourceType: 'Resident',
    resourceId: resident._id,
    changes: { myStayRestricted: resident.myStayRestricted },
  });
  return resident;
}

export async function resetUserSessions(userId, actorId, req) {
  const result = await Session.updateMany(
    { user: userId, isRevoked: false },
    { $set: { isRevoked: true, revokedReason: 'ADMIN_RESET' } }
  );
  await recordAudit({
    req,
    actorId,
    action: 'ADMIN_RESET_USER_SESSIONS',
    resourceType: 'User',
    resourceId: userId,
    changes: { revokedCount: result.modifiedCount || 0 },
  });
  return { revokedCount: result.modifiedCount || 0 };
}

export async function sendAdminDirectNotice({ userId, organizationId, propertyId, title, message, type = 'SYSTEM' }, actorId, req) {
  let recipientId = userId || null;
  if (!recipientId && organizationId) {
    const org = await Organization.findById(organizationId).select('ownerUser').lean();
    recipientId = org?.ownerUser || null;
  }
  if (!recipientId) throw badRequest('A recipient user or organization with an owner is required');

  const notification = await notifyUser({
    userId: recipientId,
    organizationId: organizationId || null,
    propertyId: propertyId || null,
    type,
    title: title || 'Message from Hostelzzz Admin',
    message: message || 'Please review your Hostelzzz portal for an update.',
    actionUrl: organizationId ? '/owner/dashboard' : '/notifications',
  });

  await recordAudit({
    req,
    actorId,
    organizationId: organizationId || null,
    propertyId: propertyId || null,
    action: 'ADMIN_DIRECT_NOTICE',
    resourceType: 'Notification',
    resourceId: notification?._id || '',
    changes: { recipientId, title },
  });

  return notification;
}

export async function logAdminAuditAction({ action, resourceType = 'AdminAction', resourceId = '', description = '', metadata = {} }, actorId, req) {
  await recordAudit({
    req,
    actorId,
    action: action || 'ADMIN_ACTION',
    resourceType,
    resourceId: String(resourceId || ''),
    changes: { description, ...metadata },
  });
  return { logged: true };
}

export async function listAdminResource(resourceName, query = {}) {
  switch (resourceName) {
    case 'owners': {
      const [orgs, brands, props, subs, propertyLeads] = await Promise.all([
        Organization.find({}).populate('ownerUser', 'fullName email phone').populate('assignedExecutive', 'fullName roles').sort({ createdAt: -1 }).lean(),
        Brand.find({}).select('organization name').lean(),
        Property.find({}).select('organization isPublished isVerified status totalBedsCount city').lean(),
        Subscription.find({}).populate('plan', 'name code').sort({ createdAt: -1 }).lean(),
        PropertyLead.find({ createdAt: { $gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) } }).select('organization').lean(),
      ]);
      return orgs.map((org) => {
        const oid = String(org._id);
        const orgProps = props.filter((p) => String(p.organization) === oid);
        const orgBrands = brands.filter((b) => String(b.organization) === oid);
        const sub = subs.find((s) => String(s.organization) === oid);
        const leadsCount = propertyLeads.filter((lead) => String(lead.organization) === oid).length;
        return {
          ...org,
          city: org.address?.city || orgProps[0]?.city || 'India',
          propertiesCount: orgProps.length,
          livePropertiesCount: orgProps.filter((p) => p.isPublished && p.isVerified && p.status === 'ACTIVE').length,
          totalBeds: orgProps.reduce((s, p) => s + (p.totalBedsCount || 0), 0),
          brands: orgBrands.map((b) => b.name),
          planName: sub?.plan?.name || 'Trial',
          subscriptionStatus: sub?.status || 'NONE',
          autoRenew: sub?.autoRenew ?? false,
          leadsCount,
        };
      });
    }
    case 'brands': {
      const [brands, props, beds] = await Promise.all([
        Brand.find({}).populate('organization', 'name').sort({ createdAt: -1 }).lean(),
        Property.find({}).select('brand').lean(),
        Bed.find({}).select('property status').lean(),
      ]);
      const propIdsByBrand = new Map();
      for (const p of props) {
        if (!p.brand) continue;
        const k = String(p.brand);
        if (!propIdsByBrand.has(k)) propIdsByBrand.set(k, new Set());
        propIdsByBrand.get(k).add(String(p._id));
      }
      return brands.map((b) => {
        const pSet = propIdsByBrand.get(String(b._id)) || new Set();
        const bBeds = beds.filter((bd) => pSet.has(String(bd.property)));
        const occ = bBeds.filter((bd) => [BED_STATUS.OCCUPIED, BED_STATUS.NOTICE_PERIOD].includes(bd.status)).length;
        return {
          ...b,
          propertiesCount: pSet.size,
          occupancyPercent: bBeds.length ? Math.round((occ / bBeds.length) * 100) : 0,
        };
      });
    }
    case 'properties': {
      const [props, beds, subs, propertyLeads, verifications] = await Promise.all([
        Property.find({ status: { $ne: 'DELETED' } }).populate('organization', 'name verificationStatus').populate('brand', 'name').sort({ createdAt: -1 }).lean(),
        Bed.find({}).select('property status').lean(),
        Subscription.find({}).populate('plan', 'name code').lean(),
        PropertyLead.find({}).select('property').lean(),
        PropertyVerification.find({}).sort({ createdAt: -1 }).lean(),
      ]);
      const planByProp = new Map();
      const planByOrg = new Map();
      for (const s of subs) {
        if (s.property) planByProp.set(String(s.property), s.plan?.name || 'Start');
        else planByOrg.set(String(s.organization), s.plan?.name || 'Start');
      }
      const verByProp = new Map();
      for (const v of verifications) {
        const k = String(v.property);
        if (!verByProp.has(k)) verByProp.set(k, v);
      }
      const bedCountMap = groupBedCountsByProperty(beds, props);
      return props.map((p) => {
        const pid = String(p._id);
        const bc = bedCountMap.get(pid) || summarizeBedCounts([], p);
        const leadsCount = propertyLeads.filter((lead) => String(lead.property) === pid).length;
        const approvalReadiness = evaluatePropertyApprovalReadiness({
          property: p,
          organization: p.organization,
          verification: verByProp.get(pid) || null,
          bedsCount: beds.filter((b) => String(b.property) === pid).length,
          requireChecklist: true,
        });
        return {
          ...p,
          bedCounts: bc,
          totalBeds: bc.total,
          occupiedBeds: bc.occupied,
          bookedBeds: bc.booked,
          onHoldBeds: bc.onHold,
          availableBeds: bc.vacant,
          blockedBeds: bc.blocked,
          planName: planByProp.get(pid) || planByOrg.get(String(p.organization?._id || p.organization)) || 'Start',
          leadsCount,
          approvalReadiness,
        };
      });
    }
    case 'verifications': {
      const [verifications, beds] = await Promise.all([
        PropertyVerification.find({})
          .populate('property', 'name city locality propertyType addressLine images totalBedsCount availableBedsCount mobileVerified isVerified isPublished status')
          .populate('organization', 'name verificationStatus contactPhone')
          .populate('submittedBy', 'fullName email phone')
          .sort({ createdAt: -1 })
          .lean(),
        Bed.find({}).select('property status').lean(),
      ]);
      const bedCountByProp = new Map();
      for (const b of beds) {
        const k = String(b.property);
        bedCountByProp.set(k, (bedCountByProp.get(k) || 0) + 1);
      }
      return verifications.map((v) => ({
        ...v,
        approvalReadiness: evaluatePropertyApprovalReadiness({
          property: v.property,
          organization: v.organization,
          verification: v,
          bedsCount: bedCountByProp.get(String(v.property?._id || v.property)) || 0,
          requireChecklist: true,
        }),
      }));
    }
    case 'customers': {
      const [users, stays, reports] = await Promise.all([
        User.find({ roles: { $nin: PLATFORM_ROLES } }).select('-passwordHash -mfaSecret').sort({ createdAt: -1 }).limit(200).lean(),
        Stay.find({}).populate('property', 'name city').populate('bed', 'bedNumber').populate('resident', 'myStayRestricted fullName').sort({ createdAt: -1 }).lean(),
        MessageReport.find({}).populate('message', 'sender').lean(),
      ]);
      const staysByUser = new Map();
      for (const s of stays) {
        if (!s.user) continue;
        const k = String(s.user);
        if (!staysByUser.has(k)) staysByUser.set(k, s);
      }
      const reportCountByUser = new Map();
      for (const rep of reports) {
        const senderId = rep.message?.sender ? String(rep.message.sender) : null;
        if (senderId) reportCountByUser.set(senderId, (reportCountByUser.get(senderId) || 0) + 1);
      }
      return users.map((u) => {
        const st = staysByUser.get(String(u._id));
        return {
          ...u,
          reportsCount: reportCountByUser.get(String(u._id)) || 0,
          activeStay: st
            ? {
                stayId: st._id,
                stayNumber: st.stayNumber,
                propertyName: st.property?.name || 'Property',
                bedNumber: st.bed?.bedNumber || '',
                status: st.status,
                expectedCheckoutDate: st.expectedCheckoutDate,
                residentId: st.resident?._id || st.resident,
                myStayRestricted: Boolean(st.resident?.myStayRestricted),
              }
            : null,
        };
      });
    }
    case 'residents': {
      const stays = await Stay.find({})
        .populate('property', 'name city locality')
        .populate('resident', 'fullName phone email residentCode kycStatus myStayRestricted')
        .populate('bed', 'bedNumber')
        .populate('room', 'roomNumber')
        .populate('user', 'fullName email phone status preferredCity isPhoneVerified isEmailVerified roles createdAt')
        .sort({ createdAt: -1 })
        .limit(200)
        .lean();
      return stays.map((st) => ({
        ...st,
        myStayRestricted: Boolean(st.resident?.myStayRestricted),
      }));
    }
    case 'bookings':
      return Booking.find({})
        .populate('organization', 'name contactPhone')
        .populate('property', 'name city locality')
        .populate('room', 'roomNumber')
        .populate('bed', 'bedNumber')
        .populate('customer', 'fullName phone email')
        .sort({ createdAt: -1 })
        .limit(150)
        .lean();
    case 'plans': {
      const [plans, subs] = await Promise.all([
        SubscriptionPlan.find({}).sort({ displayOrder: 1 }).lean(),
        Subscription.find({ status: { $in: ['ACTIVE', 'TRIAL', 'GRACE_PERIOD'] } }).select('plan').lean(),
      ]);
      const counts = new Map();
      for (const s of subs) {
        const k = String(s.plan);
        counts.set(k, (counts.get(k) || 0) + 1);
      }
      return plans.map((p) => ({
        ...p,
        activeCount: counts.get(String(p._id)) || 0,
      }));
    }
    case 'subscriptions': {
      const [subs, props] = await Promise.all([
        Subscription.find({})
          .populate({ path: 'organization', select: 'name address contactPhone ownerUser', populate: { path: 'ownerUser', select: 'fullName phone email' } })
          .populate('plan', 'name code billingCycles')
          .sort({ createdAt: -1 })
          .lean(),
        Property.find({}).select('organization name city').lean(),
      ]);
      return subs.map((s) => {
        const orgProps = props.filter((p) => String(p.organization) === String(s.organization?._id || s.organization));
        return {
          ...s,
          ownerName: s.organization?.ownerUser?.fullName || '',
          ownerPhone: s.organization?.ownerUser?.phone || s.organization?.contactPhone || '',
          city: s.organization?.address?.city || orgProps[0]?.city || 'India',
          primaryPropertyName: orgProps[0]?.name || '',
          propertiesCount: orgProps.length,
        };
      });
    }
    case 'commissions':
      return Commission.find({}).populate('organization', 'name').populate('property', 'name').populate('booking', 'bookingNumber').sort({ createdAt: -1 }).lean();
    case 'settlements':
      return Settlement.find({}).populate('organization', 'name').sort({ createdAt: -1 }).lean();
    case 'transactions':
      return Payment.find({})
        .populate('organization', 'name')
        .populate('property', 'name city')
        .populate('user', 'fullName email')
        .populate('subscriptionInvoice', 'invoiceNumber')
        .sort({ createdAt: -1 })
        .limit(150)
        .lean();
    case 'refunds':
      return Refund.find({})
        .populate({ path: 'organization', select: 'name contactPhone ownerUser', populate: { path: 'ownerUser', select: 'fullName phone' } })
        .populate('property', 'name city')
        .populate('user', 'fullName email phone')
        .populate('booking', 'bookingNumber')
        .sort({ createdAt: -1 })
        .lean();
    case 'locations':
      return Location.find({}).sort({ displayOrder: 1 }).lean();
    case 'categories':
      return Category.find({}).sort({ displayOrder: 1 }).lean();
    case 'amenities':
      return Amenity.find({}).sort({ displayOrder: 1 }).lean();
    case 'banners':
      return Banner.find({}).sort({ displayOrder: 1 }).lean();
    case 'offers':
      return Promise.all([
        Offer.find({ scope: 'ORGANIZATION' }).sort({ createdAt: -1 }).lean(),
        Coupon.find({ scope: 'ORGANIZATION' }).sort({ createdAt: -1 }).lean(),
      ]).then(([offers, coupons]) => ({ offers, coupons }));
    case 'reviews':
      return Review.find({})
        .populate('property', 'name city')
        .populate('user', 'fullName')
        .populate('booking', 'bookingNumber')
        .sort({ createdAt: -1 })
        .lean();
    case 'support':
      return SupportTicket.find({})
        .populate('user', 'fullName email phone')
        .populate('assignedTo', 'fullName')
        .populate('booking', 'bookingNumber')
        .sort({ createdAt: -1 })
        .lean();
    case 'leads':
      return OwnerLead.find({}).populate('assignedTo', 'fullName').sort({ createdAt: -1 }).lean();
    case 'onboarding':
      return OnboardingTask.find({}).populate('organization', 'name').populate('property', 'name').sort({ createdAt: -1 }).lean();
    case 'audit-logs':
      return AuditLog.find({}).populate('actor', 'fullName email').sort({ createdAt: -1 }).limit(Number(query.limit || 200)).lean();
    case 'settings':
      return PlatformSetting.find({ key: { $nin: Array.from(DEPRECATED_SETTING_KEYS) } })
        .sort({ category: 1, key: 1 })
        .lean();
    default:
      throw badRequest(`Unknown admin resource: ${resourceName}`);
  }
}

const VALID_AMENITY_CATEGORIES = ['ESSENTIAL', 'FOOD', 'SAFETY', 'LIFESTYLE'];

export async function createCatalogItem(kind, payload, actorId) {
  const normalized = String(kind || '').toLowerCase();
  if (normalized === 'location' || normalized === 'locations') {
    const city = payload.city || payload.name;
    const localities = Array.isArray(payload.localities)
      ? payload.localities
      : payload.locality
        ? [{ name: payload.locality, pincode: '', isPopular: true }]
        : [];
    return Location.create({
      city,
      state: payload.state || 'India',
      slug: slugify(city),
      localities,
      isSupported: payload.isSupported !== false,
      isPopular: Boolean(payload.isPopular),
    });
  }
  if (normalized === 'category' || normalized === 'categories') {
    const name = payload.name || payload.title;
    return Category.create({
      name,
      slug: slugify(name),
      code: String(payload.code || name).toUpperCase().replace(/[^A-Z0-9_]/g, '_'),
      description: payload.description || payload.subtitle || '',
      isActive: payload.isActive !== false,
    });
  }
  if (normalized === 'amenity' || normalized === 'amenities') {
    const cat = String(payload.category || 'ESSENTIAL').toUpperCase();
    return Amenity.create({
      name: payload.name || payload.title,
      code: String(payload.code || payload.name || payload.title).toUpperCase().replace(/[^A-Z0-9_]/g, '_'),
      category: VALID_AMENITY_CATEGORIES.includes(cat) ? cat : 'ESSENTIAL',
      isActive: payload.isActive !== false,
    });
  }
  if (normalized === 'banner' || normalized === 'banners') {
    return Banner.create({
      placement: ['HOME_HERO', 'EXPLORE_HERO', 'OFFER_STRIP'].includes(payload.placement) ? payload.placement : 'HOME_HERO',
      title: payload.title || payload.name,
      highlightText: payload.highlightText || '',
      subtitle: payload.subtitle || '',
      ctaText: payload.ctaText || 'Explore Now',
      ctaUrl: payload.ctaUrl || '/explore',
      imageUrl: payload.imageUrl || '/images/room-colive.jpg',
      isActive: payload.isActive !== false,
      validFrom: payload.validFrom || null,
      validUntil: payload.validUntil || null,
    });
  }
  if (normalized === 'plan' || normalized === 'plans') {
    const monthly = Number(payload.monthlyPaise ?? payload.billingCycles?.monthlyPaise ?? 249900);
    return SubscriptionPlan.create({
      ...payload,
      code: String(payload.code || payload.name).toUpperCase().replace(/[^A-Z0-9_]/g, ''),
      billingCycles: payload.billingCycles || {
        monthlyPaise: monthly,
        quarterlyPaise: monthly * 3,
        annualPaise: monthly * 10,
      },
      limits: payload.limits || {
        maxProperties: 5,
        maxBeds: 300,
        maxStaff: 20,
      },
    });
  }
  if (normalized === 'offer' || normalized === 'offers') {
    return Offer.create({
      scope: payload.scope || 'PLATFORM',
      title: payload.title || payload.name,
      subtitle: payload.subtitle || '',
      badgeText: payload.badgeText || payload.code || 'NEW',
      discountType: ['FLAT_PAISE', 'PERCENT'].includes(payload.discountType) ? payload.discountType : 'FLAT_PAISE',
      discountValue: Math.max(1, Number(payload.discountValue || 50000)),
      maxDiscountPaise: Math.max(0, Number(payload.maxDiscountPaise || 0)),
      newUsersOnly: Boolean(payload.newUsersOnly),
      validFrom: payload.validFrom ? new Date(payload.validFrom) : new Date(),
      validUntil: payload.validUntil ? new Date(payload.validUntil) : new Date(Date.now() + 30 * 864e5),
      isActive: payload.isActive !== false,
      createdBy: actorId,
    });
  }
  if (normalized === 'coupon' || normalized === 'coupons') {
    return Coupon.create({ ...payload, code: String(payload.code || payload.name).toUpperCase() });
  }
  throw badRequest(`Unsupported catalog kind: ${kind}`);
}

export async function updateCatalogItem(kind, id, payload, actorId, req) {
  const normalized = String(kind || '').toLowerCase();
  let model = null;
  if (normalized === 'offer' || normalized === 'offers') model = Offer;
  else if (normalized === 'banner' || normalized === 'banners') model = Banner;
  else if (normalized === 'location' || normalized === 'locations') model = Location;
  else if (normalized === 'category' || normalized === 'categories') model = Category;
  else if (normalized === 'amenity' || normalized === 'amenities') model = Amenity;
  else if (normalized === 'coupon' || normalized === 'coupons') model = Coupon;
  else if (normalized === 'plan' || normalized === 'plans') model = SubscriptionPlan;
  if (!model) throw badRequest(`Unsupported catalog kind: ${kind}`);

  let item;
  if (model === Location && payload.addLocality) {
    item = await Location.findByIdAndUpdate(
      id,
      { $push: { localities: { name: payload.addLocality, pincode: payload.pincode || '', isPopular: false } } },
      { new: true }
    );
  } else {
    const patch = { ...payload };
    if (model === Location && typeof patch.isActive === 'boolean' && patch.isSupported === undefined) {
      patch.isSupported = patch.isActive;
    }
    item = await model.findByIdAndUpdate(id, { $set: patch }, { new: true, runValidators: true });
  }
  if (!item) throw notFound('Catalog item not found');

  await recordAudit({
    req,
    actorId,
    action: 'ADMIN_UPDATE_CATALOG',
    resourceType: normalized,
    resourceId: id,
    changes: payload,
  });
  return item;
}
