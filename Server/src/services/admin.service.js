import User from '../models/User.js';
import Organization from '../models/Organization.js';
import Brand from '../models/Brand.js';
import Property from '../models/Property.js';
import PropertyVerification from '../models/PropertyVerification.js';
import Booking from '../models/Booking.js';
import Stay from '../models/Stay.js';
import Bed from '../models/Bed.js';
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
import OwnerLead from '../models/OwnerLead.js';
import OnboardingTask from '../models/OnboardingTask.js';
import { BED_STATUS, BOOKING_STATUS, PAYMENT_STATUS, PLATFORM_ROLES, ROLES } from '../constants/index.js';
import { badRequest, conflict, notFound } from '../utils/ApiError.js';
import { generateReference } from '../utils/security.js';
import { slugify } from '../utils/format.js';
import { notifyUser } from './notification.service.js';
import { recordAudit } from './audit.service.js';

export async function getSuperAdminOverview() {
  const [
    totalUsers,
    activeCustomers,
    activeResidents,
    totalOwners,
    activeSubscriptions,
    verifiedProperties,
    pendingVerifications,
    totalBookings,
    convertedBookings,
    beds,
    paidSubInvoices,
    commissions,
    refunds,
  ] = await Promise.all([
    User.countDocuments({ status: 'ACTIVE' }),
    User.countDocuments({ roles: ROLES.CUSTOMER, status: 'ACTIVE' }),
    Stay.countDocuments({ status: { $in: ['ACTIVE', 'NOTICE_PERIOD'] } }),
    Organization.countDocuments({ status: 'ACTIVE' }),
    Subscription.countDocuments({ status: { $in: ['ACTIVE', 'TRIAL', 'GRACE_PERIOD'] } }),
    Property.countDocuments({ isVerified: true, status: 'ACTIVE' }),
    PropertyVerification.countDocuments({ status: { $in: ['PENDING', 'IN_REVIEW'] } }),
    Booking.countDocuments({ source: 'MARKETPLACE' }),
    Booking.countDocuments({
      source: 'MARKETPLACE',
      status: { $in: [BOOKING_STATUS.CONFIRMED, BOOKING_STATUS.CHECKED_IN, BOOKING_STATUS.COMPLETED] },
    }),
    Bed.find({}).select('status').lean(),
    SubscriptionInvoice.find({ status: 'PAID' }).select('totalAmountPaise paidAt').lean(),
    Commission.find({}).select('netCommissionPaise status createdAt').lean(),
    Refund.find({ status: 'PROCESSED' }).select('amountPaise').lean(),
  ]);

  const totalBeds = beds.length;
  const occupiedBeds = beds.filter((b) => [BED_STATUS.OCCUPIED, BED_STATUS.NOTICE_PERIOD].includes(b.status)).length;
  const platformOccupancyPercent = totalBeds ? Math.round((occupiedBeds / totalBeds) * 1000) / 10 : 0;
  const bookingConversionRate = totalBookings ? Math.round((convertedBookings / totalBookings) * 1000) / 10 : 0;

  const subscriptionRevenuePaise = paidSubInvoices.reduce((s, i) => s + i.totalAmountPaise, 0);
  const commissionRevenuePaise = commissions
    .filter((c) => c.status !== 'REVERSED' && c.status !== 'WAIVED')
    .reduce((s, c) => s + c.netCommissionPaise, 0);
  const outstandingCommissionsPaise = commissions
    .filter((c) => ['PENDING', 'INVOICED'].includes(c.status))
    .reduce((s, c) => s + c.netCommissionPaise, 0);
  const refundsTotalPaise = refunds.reduce((s, r) => s + r.amountPaise, 0);
  const monthlyPlatformRevenuePaise = subscriptionRevenuePaise + commissionRevenuePaise;

  const now = new Date();
  const revenueSeries = [];
  for (let i = 5; i >= 0; i -= 1) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const label = d.toLocaleString('en-IN', { month: 'short' });
    const subRev = paidSubInvoices
      .filter((inv) => inv.paidAt && new Date(inv.paidAt).toISOString().slice(0, 7) === key)
      .reduce((s, inv) => s + inv.totalAmountPaise, 0);
    const commRev = commissions
      .filter((c) => c.status !== 'REVERSED' && new Date(c.createdAt).toISOString().slice(0, 7) === key)
      .reduce((s, c) => s + c.netCommissionPaise, 0);
    revenueSeries.push({
      month: label,
      subscriptionRupees: Math.round(subRev / 100),
      commissionRupees: Math.round(commRev / 100),
    });
  }

  return {
    metrics: {
      totalUsers,
      activeCustomers,
      activeResidents,
      totalOwners,
      activeSubscriptions,
      verifiedProperties,
      pendingVerifications,
      totalMarketplaceBookings: totalBookings,
      bookingConversionRate,
      platformOccupancyPercent,
      subscriptionRevenuePaise,
      commissionRevenuePaise,
      outstandingCommissionsPaise,
      refundsTotalPaise,
      monthlyPlatformRevenuePaise,
    },
    charts: { revenueSeries },
  };
}

export async function reviewPropertyVerification({ verificationId, decision, rejectionReason = '', actorId, req }) {
  const verification = await PropertyVerification.findById(verificationId);
  if (!verification) throw notFound('Verification request not found');

  const property = await Property.findById(verification.property);
  if (!property) throw notFound('Property not found');

  if (decision === 'APPROVE') {
    verification.status = 'APPROVED';
    verification.reviewedBy = actorId;
    verification.reviewedAt = new Date();
    property.isVerified = true;
    property.verificationStatus = 'APPROVED';
    property.isPublished = true;
  } else {
    verification.status = 'REJECTED';
    verification.reviewedBy = actorId;
    verification.reviewedAt = new Date();
    verification.rejectionReason = rejectionReason || 'Documents did not meet verification requirements';
    property.isVerified = false;
    property.verificationStatus = 'REJECTED';
  }

  await verification.save();
  await property.save();

  await notifyUser({
    userId: verification.submittedBy,
    organizationId: verification.organization,
    propertyId: property._id,
    type: 'VERIFICATION',
    title: decision === 'APPROVE' ? 'Property Verified & Published' : 'Verification Needs Attention',
    message:
      decision === 'APPROVE'
        ? `${property.name} is now verified and live on the Hostelzzz marketplace.`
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
  });

  return { verification, property };
}

export async function generateCommissionInvoiceForOrganization({ organizationId, billingMonth }) {
  const pendingComms = await Commission.find({
    organization: organizationId,
    status: 'PENDING',
  });
  if (pendingComms.length === 0) {
    throw badRequest('No pending marketplace commissions found for this organization');
  }

  const totalCommissionPaise = pendingComms.reduce((s, c) => s + c.netCommissionPaise, 0);
  const invoice = await CommissionInvoice.create({
    invoiceNumber: generateReference('CINV'),
    organization: organizationId,
    billingMonth,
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

export async function createSettlementRecord({ organizationId, direction, commissionIds = [], adjustmentsPaise = 0, utrReference = '', notes = '', actorId }) {
  const comms = await Commission.find({
    _id: { $in: commissionIds },
    organization: organizationId,
    status: { $in: ['PENDING', 'INVOICED'] },
  });

  const commissionDeductedPaise = comms.reduce((s, c) => s + c.netCommissionPaise, 0);
  const grossAmountPaise = comms.reduce((s, c) => s + c.baseAmountPaise, 0);
  const netAmountPaise = Math.max(0, commissionDeductedPaise + adjustmentsPaise);

  const settlement = await Settlement.create({
    settlementNumber: generateReference('SET'),
    organization: organizationId,
    direction,
    grossAmountPaise,
    commissionDeductedPaise,
    adjustmentsPaise,
    netAmountPaise,
    commissions: comms.map((c) => c._id),
    status: utrReference ? 'SETTLED' : 'PENDING',
    utrReference,
    settledAt: utrReference ? new Date() : null,
    processedBy: actorId,
    reconciliationNotes: notes,
  });

  if (utrReference && comms.length > 0) {
    await Commission.updateMany(
      { _id: { $in: comms.map((c) => c._id) } },
      { $set: { status: 'SETTLED', settlement: settlement._id } }
    );
  }

  return settlement;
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

export async function upsertPlatformSetting({ key, value, category = 'GENERAL', description = '', actorId }) {
  return PlatformSetting.findOneAndUpdate(
    { key },
    { $set: { value, category, description, updatedBy: actorId } },
    { upsert: true, new: true }
  );
}

export async function listAdminResource(resourceName, query = {}) {
  switch (resourceName) {
    case 'owners':
      return Organization.find({}).populate('ownerUser', 'fullName email phone').sort({ createdAt: -1 }).lean();
    case 'brands':
      return Brand.find({}).populate('organization', 'name').sort({ createdAt: -1 }).lean();
    case 'properties':
      return Property.find({}).populate('organization', 'name').populate('brand', 'name').sort({ createdAt: -1 }).lean();
    case 'verifications':
      return PropertyVerification.find({}).populate('property', 'name city locality').populate('organization', 'name').sort({ createdAt: -1 }).lean();
    case 'customers':
      return User.find({ roles: ROLES.CUSTOMER }).select('-passwordHash -mfaSecret').sort({ createdAt: -1 }).limit(150).lean();
    case 'residents':
      return Stay.find({}).populate('property', 'name city').populate('resident', 'fullName phone residentCode').populate('bed', 'bedNumber').sort({ createdAt: -1 }).limit(150).lean();
    case 'bookings':
      return Booking.find({}).populate('property', 'name city').populate('customer', 'fullName phone').populate('bed', 'bedNumber').sort({ createdAt: -1 }).limit(150).lean();
    case 'plans':
      return SubscriptionPlan.find({}).sort({ displayOrder: 1 }).lean();
    case 'subscriptions':
      return Subscription.find({}).populate('organization', 'name').populate('plan', 'name code').sort({ createdAt: -1 }).lean();
    case 'commissions':
      return Commission.find({}).populate('organization', 'name').populate('property', 'name').populate('booking', 'bookingNumber').sort({ createdAt: -1 }).lean();
    case 'settlements':
      return Settlement.find({}).populate('organization', 'name').sort({ createdAt: -1 }).lean();
    case 'transactions':
      return Payment.find({}).populate('organization', 'name').populate('property', 'name').populate('user', 'fullName').sort({ createdAt: -1 }).limit(150).lean();
    case 'refunds':
      return Refund.find({}).populate('organization', 'name').populate('user', 'fullName email').populate('booking', 'bookingNumber').sort({ createdAt: -1 }).lean();
    case 'locations':
      return Location.find({}).sort({ displayOrder: 1 }).lean();
    case 'categories':
      return Category.find({}).sort({ displayOrder: 1 }).lean();
    case 'amenities':
      return Amenity.find({}).sort({ displayOrder: 1 }).lean();
    case 'banners':
      return Banner.find({}).sort({ displayOrder: 1 }).lean();
    case 'offers':
      return Promise.all([Offer.find({}).sort({ createdAt: -1 }).lean(), Coupon.find({}).sort({ createdAt: -1 }).lean()]).then(([offers, coupons]) => ({ offers, coupons }));
    case 'reviews':
      return Review.find({}).populate('property', 'name').populate('user', 'fullName').sort({ createdAt: -1 }).lean();
    case 'support':
      return SupportTicket.find({}).populate('user', 'fullName email').sort({ createdAt: -1 }).lean();
    case 'leads':
      return OwnerLead.find({}).populate('assignedTo', 'fullName').sort({ createdAt: -1 }).lean();
    case 'onboarding':
      return OnboardingTask.find({}).populate('organization', 'name').populate('property', 'name').sort({ createdAt: -1 }).lean();
    case 'audit-logs':
      return AuditLog.find({}).populate('actor', 'fullName email').sort({ createdAt: -1 }).limit(Number(query.limit || 200)).lean();
    case 'settings':
      return PlatformSetting.find({}).sort({ category: 1, key: 1 }).lean();
    default:
      throw badRequest(`Unknown admin resource: ${resourceName}`);
  }
}

export async function createCatalogItem(kind, payload) {
  if (kind === 'location') {
    return Location.create({ ...payload, slug: slugify(payload.city) });
  }
  if (kind === 'category') {
    return Category.create({ ...payload, slug: slugify(payload.name), code: payload.code.toUpperCase() });
  }
  if (kind === 'amenity') {
    return Amenity.create({ ...payload, code: payload.code.toUpperCase() });
  }
  if (kind === 'banner') {
    return Banner.create(payload);
  }
  if (kind === 'plan') {
    return SubscriptionPlan.create({ ...payload, code: payload.code.toUpperCase() });
  }
  if (kind === 'offer') {
    return Offer.create(payload);
  }
  if (kind === 'coupon') {
    return Coupon.create({ ...payload, code: payload.code.toUpperCase() });
  }
  throw badRequest(`Unsupported catalog kind: ${kind}`);
}
