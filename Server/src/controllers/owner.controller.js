import Announcement from '../models/Announcement.js';
import Offer from '../models/Offer.js';
import Coupon from '../models/Coupon.js';
import Property from '../models/Property.js';
import ServiceRequest from '../models/ServiceRequest.js';
import Staff from '../models/Staff.js';
import StaffAttendance from '../models/StaffAttendance.js';
import StaffSalary from '../models/StaffSalary.js';
import StayExtension from '../models/StayExtension.js';
import Stay from '../models/Stay.js';
import { checkInBookingToActiveStay, ownerDecisionOnBooking } from '../services/booking.service.js';
import {
  listOwnerHolds,
  ownerCancelHold,
  ownerExtendHold,
  ownerMarkHoldJoined,
} from '../services/hold.service.js';
import {
  bulkCreateRoomsWithBeds,
  createBuilding,
  createFloor,
  createRoomWithBeds,
  getPropertyInventoryTree,
  updateBedDetails,
  updateRoomDetails,
} from '../services/inventory.service.js';
import {
  adjustOwnerRentInvoice,
  approveAndCompleteCheckout,
  cancelOwnerSubscriptionAutoPay,
  changeOwnerSubscriptionPlan,
  confirmPropertyMobileOtp,
  createOwnerBrand,
  createOwnerExpense,
  createOwnerProperty,
  createOwnerStaffMember,
  createWalkInResident,
  decideOwnerCommunityReport,
  deleteOwnerProperty,
  generateMonthlyRentInvoices,
  getOwnerCommunityOverview,
  getOwnerDashboardAnalytics,
  getOwnerFinanceOverview,
  getOwnerFoodDashboard,
  getOwnerSettings,
  getOwnerVacancyOverview,
  listOwnerBookings,
  listOwnerBrands,
  listOwnerComplaintsAndServices,
  listOwnerDeposits,
  listOwnerExpenses,
  listOwnerLeads,
  listOwnerNotifications,
  listOwnerProperties,
  listOwnerRentAndCollections,
  listOwnerResidents,
  listOwnerStaff,
  listOwnerStaffRoles,
  listOwnerSubscriptionAndPlans,
  markOwnerNotificationRead,
  postOwnerCommunityMessage,
  removeOwnerCommunityMessage,
  togglePinOwnerCommunityMessage,
  recordMealProductionStats,
  remindOwnerRentInvoice,
  requestPropertyMobileOtp,
  settleOwnerDepositRefund,
  submitPropertyVerification,
  transferResidentBed,
  updateOwnerBrand,
  updateOwnerComplaint,
  updateOwnerLeadStatus,
  updateOwnerProperty,
  updateOwnerSettings,
  updateOwnerStaffMember,
  upsertFoodMenu,
  upsertOwnerStaffRole,
  verifyOwnerSubscriptionAutoPay,
} from '../services/owner.service.js';
import { addComplaintComment, getComplaintWithComments } from '../services/resident.service.js';
import {
  exportRowsToCsvBuffer,
  exportRowsToExcelBuffer,
  getOwnerReportRows,
} from '../services/report.service.js';
import { badRequest, notFound } from '../utils/ApiError.js';
import { asyncHandler, sendResponse } from '../utils/http.js';

export const ownerDashboardCtrl = asyncHandler(async (req, res) => {
  const data = await getOwnerDashboardAnalytics(req.tenant, req.query);
  return sendResponse(res, { data });
});

export const listBrandsCtrl = asyncHandler(async (req, res) => {
  const brands = await listOwnerBrands(req.tenant.organizationId);
  return sendResponse(res, { data: { brands } });
});

export const createBrandCtrl = asyncHandler(async (req, res) => {
  const brand = await createOwnerBrand(req.tenant.organizationId, req.body);
  return sendResponse(res, { statusCode: 201, message: 'Brand created', data: { brand } });
});

export const updateBrandCtrl = asyncHandler(async (req, res) => {
  const brand = await updateOwnerBrand(req.tenant.organizationId, req.params.brandId, req.body);
  return sendResponse(res, { message: 'Brand updated', data: { brand } });
});

export const listPropertiesCtrl = asyncHandler(async (req, res) => {
  const properties = await listOwnerProperties(req.tenant);
  return sendResponse(res, { data: { properties } });
});

export const createPropertyCtrl = asyncHandler(async (req, res) => {
  const property = await createOwnerProperty(req.tenant.organizationId, req.body, req.user._id);
  return sendResponse(res, { statusCode: 201, message: 'Property created', data: { property } });
});

export const deleteOwnerPropertyCtrl = asyncHandler(async (req, res) => {
  const data = await deleteOwnerProperty({
    organizationId: req.tenant.organizationId,
    propertyId: req.params.propertyId,
    actorId: req.user._id,
    req,
  });
  return sendResponse(res, { message: 'Property deleted', data });
});

export const requestPropertyMobileOtpCtrl = asyncHandler(async (req, res) => {
  const data = await requestPropertyMobileOtp({
    organizationId: req.tenant.organizationId,
    propertyId: req.params.propertyId,
    phone: req.body.phone,
    userId: req.user._id,
  });
  return sendResponse(res, { message: 'Verification OTP sent to hostel mobile', data });
});

export const confirmPropertyMobileOtpCtrl = asyncHandler(async (req, res) => {
  const data = await confirmPropertyMobileOtp({
    organizationId: req.tenant.organizationId,
    propertyId: req.params.propertyId,
    phone: req.body.phone,
    code: req.body.code,
  });
  return sendResponse(res, { message: 'Hostel mobile verified', data });
});

export const bulkCreateRoomsCtrl = asyncHandler(async (req, res) => {
  const data = await bulkCreateRoomsWithBeds(req.tenant.organizationId, req.params.propertyId, req.body);
  return sendResponse(res, {
    statusCode: 201,
    message: `Created ${data.createdRoomsCount} rooms and ${data.createdBedsCount} beds`,
    data,
  });
});

export const updatePropertyCtrl = asyncHandler(async (req, res) => {
  const property = await updateOwnerProperty(req.tenant.organizationId, req.params.propertyId, req.body);
  return sendResponse(res, { message: 'Property updated', data: { property } });
});

export const submitVerificationCtrl = asyncHandler(async (req, res) => {
  const verification = await submitPropertyVerification(
    req.tenant.organizationId,
    req.params.propertyId,
    req.user._id,
    req.body
  );
  return sendResponse(res, { statusCode: 201, message: 'Verification request submitted', data: { verification } });
});

export const getInventoryTreeCtrl = asyncHandler(async (req, res) => {
  const data = await getPropertyInventoryTree(req.tenant.organizationId, req.params.propertyId);
  return sendResponse(res, { data });
});

export const createBuildingCtrl = asyncHandler(async (req, res) => {
  const building = await createBuilding(req.tenant.organizationId, req.params.propertyId, req.body);
  return sendResponse(res, { statusCode: 201, message: 'Building created', data: { building } });
});

export const createFloorCtrl = asyncHandler(async (req, res) => {
  const floor = await createFloor(req.tenant.organizationId, req.params.propertyId, req.body);
  return sendResponse(res, { statusCode: 201, message: 'Floor created', data: { floor } });
});

export const createRoomCtrl = asyncHandler(async (req, res) => {
  const data = await createRoomWithBeds(req.tenant.organizationId, req.params.propertyId, req.body);
  return sendResponse(res, { statusCode: 201, message: 'Room and beds generated', data });
});

export const updateRoomCtrl = asyncHandler(async (req, res) => {
  const data = await updateRoomDetails(req.tenant.organizationId, req.params.roomId, req.body);
  return sendResponse(res, { message: 'Room updated', data });
});

export const updateBedCtrl = asyncHandler(async (req, res) => {
  const bed = await updateBedDetails(req.tenant.organizationId, req.params.bedId, req.body);
  return sendResponse(res, { message: 'Bed updated', data: { bed } });
});

export const listOwnerBookingsCtrl = asyncHandler(async (req, res) => {
  const bookings = await listOwnerBookings(req.tenant, req.query);
  return sendResponse(res, { data: { bookings } });
});

export const decideOwnerBookingCtrl = asyncHandler(async (req, res) => {
  const booking = await ownerDecisionOnBooking({
    organizationId: req.tenant.organizationId,
    bookingId: req.params.bookingId,
    decision: req.body.decision,
    reason: req.body.reason,
    actorId: req.user._id,
    req,
  });
  return sendResponse(res, { message: `Booking ${booking.status.toLowerCase()}`, data: { booking } });
});

export const checkInBookingCtrl = asyncHandler(async (req, res) => {
  const data = await checkInBookingToActiveStay({
    organizationId: req.tenant.organizationId,
    bookingId: req.params.bookingId,
    actorId: req.user._id,
    expectedCheckoutDate: req.body.expectedCheckoutDate,
    req,
  });
  return sendResponse(res, {
    statusCode: 201,
    message: data.myStayActivated
      ? 'Resident checked in & My Stay activated'
      : 'Resident checked in (My Stay requires Elite plan)',
    data,
  });
});

export const listOwnerResidentsCtrl = asyncHandler(async (req, res) => {
  const data = await listOwnerResidents(req.tenant, req.query);
  return sendResponse(res, { data });
});

export const walkInResidentCtrl = asyncHandler(async (req, res) => {
  const data = await createWalkInResident({
    organizationId: req.tenant.organizationId,
    propertyId: req.body.propertyId,
    actorId: req.user._id,
    payload: req.body,
  });
  return sendResponse(res, { statusCode: 201, message: 'Walk-in resident allocated and stay activated', data });
});

export const transferResidentCtrl = asyncHandler(async (req, res) => {
  const targetBedId = req.body.targetBedId || req.body.newBedId;
  if (!targetBedId) throw badRequest('Target bed ID is required');
  const stay = await transferResidentBed({
    organizationId: req.tenant.organizationId,
    stayId: req.params.stayId,
    targetBedId,
    actorId: req.user._id,
    reason: req.body.reason,
  });
  return sendResponse(res, { message: 'Resident transferred to new bed', data: { stay } });
});

export const decideExtensionCtrl = asyncHandler(async (req, res) => {
  const ext = await StayExtension.findOne({ _id: req.params.extensionId, organization: req.tenant.organizationId });
  if (!ext) throw notFound('Extension request not found');
  ext.status = req.body.decision === 'APPROVE' ? 'APPROVED' : 'REJECTED';
  ext.reviewedBy = req.user._id;
  ext.reviewedAt = new Date();
  await ext.save();
  if (ext.status === 'APPROVED') {
    await Stay.findByIdAndUpdate(ext.stay, { $set: { expectedCheckoutDate: ext.requestedCheckoutDate } });
  }
  return sendResponse(res, { message: `Stay extension ${ext.status.toLowerCase()}`, data: { extension: ext } });
});

export const completeCheckoutCtrl = asyncHandler(async (req, res) => {
  const notice = await approveAndCompleteCheckout({
    organizationId: req.tenant.organizationId,
    noticeId: req.params.noticeId,
    actorId: req.user._id,
    deductionsPaise: req.body.deductionsPaise || 0,
    deductionNotes: req.body.deductionNotes || '',
  });
  return sendResponse(res, { message: 'Checkout settled and bed released', data: { notice } });
});

export const listRentAndCollectionsCtrl = asyncHandler(async (req, res) => {
  const data = await listOwnerRentAndCollections(req.tenant, req.query);
  return sendResponse(res, { data });
});

export const generateRentInvoicesCtrl = asyncHandler(async (req, res) => {
  const data = await generateMonthlyRentInvoices({
    organizationId: req.tenant.organizationId,
    propertyId: req.body.propertyId || req.tenant.propertyId,
    billingMonth: req.body.billingMonth,
  });
  return sendResponse(res, { statusCode: 201, message: 'Monthly rent invoices generated', data });
});

export const ownerFoodDashboardCtrl = asyncHandler(async (req, res) => {
  const data = await getOwnerFoodDashboard(req.tenant, req.query.date);
  return sendResponse(res, { data });
});

export const upsertFoodMenuCtrl = asyncHandler(async (req, res) => {
  const menu = await upsertFoodMenu({
    organizationId: req.tenant.organizationId,
    propertyId: req.body.propertyId,
    actorId: req.user._id,
    payload: req.body,
  });
  return sendResponse(res, { statusCode: 201, message: 'Food menu saved', data: { menu } });
});

export const recordMealProductionCtrl = asyncHandler(async (req, res) => {
  const production = await recordMealProductionStats({
    organizationId: req.tenant.organizationId,
    foodMenuId: req.params.menuId,
    actorId: req.user._id,
    payload: req.body,
  });
  return sendResponse(res, { message: 'Meal production metrics recorded', data: { production } });
});

export const listOwnerComplaintsCtrl = asyncHandler(async (req, res) => {
  const data = await listOwnerComplaintsAndServices(req.tenant);
  return sendResponse(res, { data });
});

export const getOwnerComplaintDetailCtrl = asyncHandler(async (req, res) => {
  const data = await getComplaintWithComments(req.params.complaintId, req.user._id, true, req.tenant.organizationId);
  return sendResponse(res, { data });
});

export const updateOwnerComplaintCtrl = asyncHandler(async (req, res) => {
  const complaint = await updateOwnerComplaint({
    organizationId: req.tenant.organizationId,
    complaintId: req.params.complaintId,
    actorId: req.user._id,
    updates: req.body,
  });
  return sendResponse(res, { message: 'Complaint updated', data: { complaint } });
});

export const addOwnerComplaintCommentCtrl = asyncHandler(async (req, res) => {
  const comment = await addComplaintComment({
    complaintId: req.params.complaintId,
    userId: req.user._id,
    authorRole: req.tenant.role,
    message: req.body.message,
    isInternalNote: Boolean(req.body.isInternalNote),
    organizationId: req.tenant.organizationId,
  });
  return sendResponse(res, { statusCode: 201, data: { comment } });
});

export const updateServiceRequestCtrl = asyncHandler(async (req, res) => {
  const request = await ServiceRequest.findOneAndUpdate(
    { _id: req.params.requestId, organization: req.tenant.organizationId },
    {
      $set: {
        status: req.body.status,
        assignedTo: req.body.assignedTo,
        completedAt: req.body.status === 'COMPLETED' ? new Date() : undefined,
      },
    },
    { new: true }
  );
  return sendResponse(res, { message: 'Service request updated', data: { request } });
});

export const listStaffCtrl = asyncHandler(async (req, res) => {
  const data = await listOwnerStaff(req.tenant.organizationId);
  return sendResponse(res, { data });
});

export const createStaffCtrl = asyncHandler(async (req, res) => {
  const staff = await createOwnerStaffMember({
    organizationId: req.tenant.organizationId,
    actorId: req.user._id,
    payload: req.body,
  });
  return sendResponse(res, { statusCode: 201, message: 'Staff member added', data: { staff } });
});

export const markAttendanceCtrl = asyncHandler(async (req, res) => {
  if (!req.body.staffId || !req.body.date || !req.body.status) {
    throw badRequest('staffId, date, and status are required');
  }
  const staffDoc = await Staff.findOne({
    _id: req.body.staffId,
    organization: req.tenant.organizationId,
  })
    .select('_id assignedProperties')
    .lean();
  if (!staffDoc) throw notFound('Staff member not found');

  let propertyId = req.body.propertyId || req.tenant.propertyId || staffDoc.assignedProperties?.[0] || null;
  if (!propertyId) {
    const firstProp = await Property.findOne({ organization: req.tenant.organizationId })
      .select('_id')
      .lean();
    propertyId = firstProp?._id || null;
  }
  if (!propertyId) {
    throw badRequest('Assign a property before marking attendance');
  }

  const record = await StaffAttendance.findOneAndUpdate(
    { staff: staffDoc._id, organization: req.tenant.organizationId, date: req.body.date },
    {
      $set: {
        organization: req.tenant.organizationId,
        property: propertyId,
        status: req.body.status,
        checkInAt: req.body.status === 'PRESENT' ? new Date() : null,
        notes: req.body.notes || '',
        markedBy: req.user._id,
      },
    },
    { upsert: true, new: true }
  );
  return sendResponse(res, { message: 'Attendance saved', data: { record } });
});

export const recordSalaryCtrl = asyncHandler(async (req, res) => {
  if (!req.body.staffId || !req.body.month) {
    throw badRequest('staffId and month are required');
  }
  const staffDoc = await Staff.findOne({
    _id: req.body.staffId,
    organization: req.tenant.organizationId,
  })
    .select('_id assignedProperties')
    .lean();
  if (!staffDoc) throw notFound('Staff member not found');

  const baseSalaryPaise = Math.max(
    0,
    Math.round(Number(req.body.baseSalaryPaise ?? req.body.amountPaise ?? 0))
  );
  const bonusPaise = Math.max(0, Math.round(Number(req.body.bonusPaise || 0)));
  const deductionsPaise = Math.max(0, Math.round(Number(req.body.deductionsPaise || 0)));
  const netPayablePaise = Math.max(0, baseSalaryPaise + bonusPaise - deductionsPaise);
  const salary = await StaffSalary.findOneAndUpdate(
    { staff: staffDoc._id, organization: req.tenant.organizationId, month: req.body.month },
    {
      $set: {
        organization: req.tenant.organizationId,
        property: req.body.propertyId || req.tenant.propertyId || staffDoc.assignedProperties?.[0] || null,
        baseSalaryPaise,
        bonusPaise,
        deductionsPaise,
        netPayablePaise,
        status: req.body.status || 'PAID',
        paidAt: (req.body.status || 'PAID') === 'PAID' ? new Date() : null,
        paymentMethod: req.body.paymentMethod || 'BANK_TRANSFER',
        reference: req.body.reference || '',
        processedBy: req.user._id,
      },
    },
    { upsert: true, new: true }
  );
  return sendResponse(res, { message: 'Salary record updated', data: { salary } });
});

export const updateStaffCtrl = asyncHandler(async (req, res) => {
  const staff = await updateOwnerStaffMember({
    organizationId: req.tenant.organizationId,
    staffId: req.params.staffId,
    updates: req.body,
  });
  return sendResponse(res, { message: 'Staff member updated', data: { staff } });
});

export const listStaffRolesCtrl = asyncHandler(async (req, res) => {
  const data = await listOwnerStaffRoles(req.tenant.organizationId);
  return sendResponse(res, { data });
});

export const upsertStaffRoleCtrl = asyncHandler(async (req, res) => {
  const data = await upsertOwnerStaffRole({
    organizationId: req.tenant.organizationId,
    payload: req.body,
  });
  return sendResponse(res, { message: 'Staff role saved', data });
});

export const listExpensesCtrl = asyncHandler(async (req, res) => {
  const expenses = await listOwnerExpenses(req.tenant);
  return sendResponse(res, { data: { expenses } });
});

export const createExpenseCtrl = asyncHandler(async (req, res) => {
  const expense = await createOwnerExpense({
    organizationId: req.tenant.organizationId,
    propertyId: req.body.propertyId,
    actorId: req.user._id,
    payload: req.body,
  });
  return sendResponse(res, { statusCode: 201, message: 'Expense recorded', data: { expense } });
});

export const listOwnerOffersCtrl = asyncHandler(async (req, res) => {
  const [offers, coupons, platformOffers] = await Promise.all([
    Offer.find({ organization: req.tenant.organizationId }).sort({ createdAt: -1 }).lean(),
    Coupon.find({ organization: req.tenant.organizationId }).sort({ createdAt: -1 }).lean(),
    Offer.find({ scope: 'PLATFORM', isActive: true }).sort({ createdAt: -1 }).lean(),
  ]);
  return sendResponse(res, { data: { offers, coupons, platformOffers } });
});

export const createOwnerOfferCtrl = asyncHandler(async (req, res) => {
  const validFrom = req.body.validFrom ? new Date(req.body.validFrom) : new Date();
  const validUntil = req.body.validUntil
    ? new Date(req.body.validUntil)
    : new Date(Date.now() + 60 * 24 * 60 * 60 * 1000);
  const couponCode = String(req.body.couponCode || req.body.badgeText || '').trim().toUpperCase();

  const offer = await Offer.create({
    title: req.body.title,
    subtitle: req.body.subtitle || '',
    badgeText: couponCode || req.body.badgeText || 'Offer',
    discountType: req.body.discountType || 'FLAT_PAISE',
    discountValue: Math.max(1, Number(req.body.discountValue || 50000)),
    maxDiscountPaise: Math.max(0, Number(req.body.maxDiscountPaise || 0)),
    newUsersOnly: Boolean(req.body.newUsersOnly),
    property: req.body.property || req.body.propertyId || null,
    validFrom,
    validUntil,
    isActive: req.body.isActive !== false,
    scope: 'ORGANIZATION',
    organization: req.tenant.organizationId,
    createdBy: req.user._id,
  });

  if (couponCode) {
    const existingCode = await Coupon.findOne({ code: couponCode }).lean();
    if (!existingCode) {
      await Coupon.create({
        code: couponCode,
        offer: offer._id,
        scope: 'ORGANIZATION',
        organization: req.tenant.organizationId,
        property: offer.property || null,
        discountType: offer.discountType,
        discountValue: offer.discountValue,
        maxDiscountPaise: offer.maxDiscountPaise,
        minBookingAmountPaise: Math.max(0, Number(req.body.minRentPaise || 0)),
        validFrom: offer.validFrom,
        validUntil: offer.validUntil,
      });
    }
  }
  return sendResponse(res, { statusCode: 201, message: 'Offer created', data: { offer } });
});

export const updateOwnerOfferCtrl = asyncHandler(async (req, res) => {
  const offer = await Offer.findOne({
    _id: req.params.offerId,
    organization: req.tenant.organizationId,
  });
  if (!offer) {
    throw notFound('Offer not found');
  }
  const allowed = [
    'title',
    'subtitle',
    'badgeText',
    'discountType',
    'discountValue',
    'maxDiscountPaise',
    'validFrom',
    'validUntil',
    'property',
    'isActive',
  ];
  for (const field of allowed) {
    if (req.body[field] !== undefined) offer[field] = req.body[field];
  }
  await offer.save();
  await Coupon.updateMany({ offer: offer._id }, { $set: { isActive: offer.isActive } });
  return sendResponse(res, { message: 'Offer updated', data: { offer } });
});

export const listAnnouncementsCtrl = asyncHandler(async (req, res) => {
  const announcements = await Announcement.find({ organization: req.tenant.organizationId })
    .populate('property', 'name')
    .sort({ isPinned: -1, createdAt: -1 })
    .lean();
  return sendResponse(res, { data: { announcements } });
});

export const createAnnouncementCtrl = asyncHandler(async (req, res) => {
  const status = ['SENT', 'SCHEDULED', 'DRAFT'].includes(req.body.status)
    ? req.body.status
    : 'SENT';
  const announcement = await Announcement.create({
    organization: req.tenant.organizationId,
    property: req.body.propertyId || null,
    title: req.body.title,
    body: req.body.body,
    priority: req.body.priority || 'NORMAL',
    category: req.body.category || 'GENERAL',
    status,
    scheduledFor: req.body.scheduledFor ? new Date(req.body.scheduledFor) : null,
    audience: req.body.audience || 'RESIDENTS',
    isPinned: Boolean(req.body.isPinned),
    createdBy: req.user._id,
  });
  return sendResponse(res, { statusCode: 201, message: 'Announcement saved', data: { announcement } });
});

export const updateAnnouncementCtrl = asyncHandler(async (req, res) => {
  const allowed = {};
  for (const field of ['title', 'body', 'priority', 'category', 'status', 'scheduledFor', 'isPinned']) {
    if (req.body[field] !== undefined) allowed[field] = req.body[field];
  }
  const announcement = await Announcement.findOneAndUpdate(
    { _id: req.params.announcementId, organization: req.tenant.organizationId },
    { $set: allowed },
    { new: true }
  );
  if (!announcement) {
    throw notFound('Announcement not found');
  }
  return sendResponse(res, { message: 'Announcement updated', data: { announcement } });
});

export const deleteAnnouncementCtrl = asyncHandler(async (req, res) => {
  const deleted = await Announcement.findOneAndDelete({
    _id: req.params.announcementId,
    organization: req.tenant.organizationId,
  });
  if (!deleted) {
    throw notFound('Announcement not found');
  }
  return sendResponse(res, { message: 'Announcement deleted', data: { deleted: true } });
});

export const getOwnerSettingsCtrl = asyncHandler(async (req, res) => {
  const propertyId = req.query.propertyId || null;
  const data = await getOwnerSettings({
    organizationId: req.tenant.organizationId,
    propertyId,
  });
  return sendResponse(res, { data });
});

export const updateOwnerSettingsCtrl = asyncHandler(async (req, res) => {
  const propertyId = req.body.propertyId || null;
  const data = await updateOwnerSettings({
    organizationId: req.tenant.organizationId,
    propertyId,
    payload: req.body,
  });
  return sendResponse(res, { message: 'Settings saved', data });
});

export const ownerSubscriptionCtrl = asyncHandler(async (req, res) => {
  const data = await listOwnerSubscriptionAndPlans(
    req.tenant.organizationId,
    req.query.propertyId || req.tenant.propertyId || null
  );
  return sendResponse(res, { data });
});

export const changeSubscriptionPlanCtrl = asyncHandler(async (req, res) => {
  const data = await changeOwnerSubscriptionPlan({
    organizationId: req.tenant.organizationId,
    propertyId: req.body.propertyId || req.tenant.propertyId || null,
    planId: req.body.planId,
    billingCycle: req.body.billingCycle,
    actorId: req.user._id,
  });
  return sendResponse(res, {
    statusCode: 201,
    message: data.requiresAutoPay ? 'Complete AutoPay approval to activate plan' : 'Subscription updated',
    data,
  });
});

export const verifySubscriptionAutoPayCtrl = asyncHandler(async (req, res) => {
  const data = await verifyOwnerSubscriptionAutoPay({
    organizationId: req.tenant.organizationId,
    subscriptionId: req.params.subscriptionId,
    razorpaySubscriptionId: req.body.razorpaySubscriptionId,
    razorpayPaymentId: req.body.razorpayPaymentId,
    razorpaySignature: req.body.razorpaySignature,
    actorId: req.user._id,
  });
  return sendResponse(res, { message: 'AutoPay confirmed and activated', data });
});

export const cancelSubscriptionAutoPayCtrl = asyncHandler(async (req, res) => {
  const data = await cancelOwnerSubscriptionAutoPay({
    organizationId: req.tenant.organizationId,
    subscriptionId: req.params.subscriptionId,
    actorId: req.user._id,
  });
  return sendResponse(res, { message: 'AutoPay cancelled', data });
});

export const listOwnerLeadsCtrl = asyncHandler(async (req, res) => {
  const data = await listOwnerLeads(req.tenant, req.query, req.entitledPropertyIds);
  return sendResponse(res, { data });
});

export const updateOwnerLeadCtrl = asyncHandler(async (req, res) => {
  const data = await updateOwnerLeadStatus({
    organizationId: req.tenant.organizationId,
    leadId: req.params.leadId,
    status: req.body.status,
    notes: req.body.notes,
    entitledPropertyIds: req.entitledPropertyIds,
  });
  return sendResponse(res, { message: 'Lead updated', data });
});

export const listOwnerNotificationsCtrl = asyncHandler(async (req, res) => {
  const data = await listOwnerNotifications(req.user._id, req.tenant.organizationId, req.query);
  return sendResponse(res, { data });
});

export const markOwnerNotificationReadCtrl = asyncHandler(async (req, res) => {
  const data = await markOwnerNotificationRead(req.user._id, req.params.id);
  return sendResponse(res, { message: 'Notification updated', data });
});

export const listOwnerHoldsCtrl = asyncHandler(async (req, res) => {
  const data = await listOwnerHolds(req.tenant, req.query, req.entitledPropertyIds);
  return sendResponse(res, { data });
});

export const cancelOwnerHoldCtrl = asyncHandler(async (req, res) => {
  const data = await ownerCancelHold({
    organizationId: req.tenant.organizationId,
    holdId: req.params.holdId,
    reasonCode: req.body.reasonCode,
    reasonText: req.body.reasonText,
    actorId: req.user._id,
    req,
  });
  return sendResponse(res, { message: 'Hold cancelled and bed released', data });
});

export const extendOwnerHoldCtrl = asyncHandler(async (req, res) => {
  const data = await ownerExtendHold({
    organizationId: req.tenant.organizationId,
    holdId: req.params.holdId,
    extendHours: req.body.extendHours,
    actorId: req.user._id,
    req,
  });
  return sendResponse(res, { message: 'Hold extended', data });
});

export const markOwnerHoldJoinedCtrl = asyncHandler(async (req, res) => {
  const data = await ownerMarkHoldJoined({
    organizationId: req.tenant.organizationId,
    holdId: req.params.holdId,
    actorId: req.user._id,
    req,
  });
  return sendResponse(res, { statusCode: 201, message: 'Resident checked in from hold', data });
});

export const exportOwnerReportCtrl = asyncHandler(async (req, res) => {
  const format = (req.query.format || 'csv').toLowerCase();
  const safeReportName = String(req.params.reportType || 'report').replace(/[^a-zA-Z0-9_-]/g, '');
  const rows = await getOwnerReportRows(req.tenant, req.params.reportType, {
    includePhones: req.query.includePhones !== 'false',
  });
  if (format === 'xlsx') {
    const buffer = await exportRowsToExcelBuffer(rows, safeReportName || 'Report');
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="hostelzzz-${safeReportName || 'report'}.xlsx"`);
    return res.send(Buffer.from(buffer));
  }
  const csv = await exportRowsToCsvBuffer(rows);
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', `attachment; filename="hostelzzz-${safeReportName || 'report'}.csv"`);
  return res.send(csv);
});

export const ownerVacancyCtrl = asyncHandler(async (req, res) => {
  const data = await getOwnerVacancyOverview(req.tenant);
  return sendResponse(res, { data });
});

export const ownerCommunityCtrl = asyncHandler(async (req, res) => {
  const data = await getOwnerCommunityOverview(req.tenant);
  return sendResponse(res, { data });
});

export const postOwnerCommunityMessageCtrl = asyncHandler(async (req, res) => {
  const data = await postOwnerCommunityMessage({
    organizationId: req.tenant.organizationId,
    propertyId: req.body.propertyId,
    actorId: req.user._id,
    text: req.body.text,
  });
  return sendResponse(res, { statusCode: 201, message: 'Host message posted', data });
});

export const decideOwnerCommunityReportCtrl = asyncHandler(async (req, res) => {
  const data = await decideOwnerCommunityReport({
    organizationId: req.tenant.organizationId,
    reportId: req.params.reportId,
    actorId: req.user._id,
    action: req.body.action,
    reason: req.body.reason,
  });
  return sendResponse(res, { message: 'Moderation action recorded', data });
});

export const togglePinOwnerCommunityMessageCtrl = asyncHandler(async (req, res) => {
  const message = await togglePinOwnerCommunityMessage({
    organizationId: req.tenant.organizationId,
    messageId: req.params.messageId,
    actorId: req.user._id,
    isPinned: req.body?.isPinned,
  });
  return sendResponse(res, {
    message: message.isPinned ? 'Post pinned' : 'Post unpinned',
    data: { message },
  });
});

export const removeOwnerCommunityMessageCtrl = asyncHandler(async (req, res) => {
  const data = await removeOwnerCommunityMessage({
    organizationId: req.tenant.organizationId,
    messageId: req.params.messageId,
  });
  return sendResponse(res, { message: 'Post removed from channel', data });
});

export const adjustRentInvoiceCtrl = asyncHandler(async (req, res) => {
  const invoice = await adjustOwnerRentInvoice({
    organizationId: req.tenant.organizationId,
    invoiceId: req.params.invoiceId,
    adjustmentPaise: req.body.adjustmentPaise,
    label: req.body.label || req.body.note || '',
    type: req.body.type || 'OTHER',
  });
  return sendResponse(res, { message: 'Rent invoice adjusted', data: { invoice } });
});

export const remindRentInvoiceCtrl = asyncHandler(async (req, res) => {
  const invoice = await remindOwnerRentInvoice({
    organizationId: req.tenant.organizationId,
    invoiceId: req.params.invoiceId,
  });
  return sendResponse(res, { message: 'Rent reminder sent', data: { invoice } });
});

export const listDepositsCtrl = asyncHandler(async (req, res) => {
  const data = await listOwnerDeposits(req.tenant);
  return sendResponse(res, { data });
});

export const settleDepositRefundCtrl = asyncHandler(async (req, res) => {
  const deposit = await settleOwnerDepositRefund({
    organizationId: req.tenant.organizationId,
    depositId: req.params.depositId,
    actorId: req.user._id,
    deductionsPaise: req.body.deductionsPaise,
    reference: req.body.reference,
    notes: req.body.notes,
  });
  return sendResponse(res, { message: 'Deposit refund settled', data: { deposit } });
});

export const ownerFinanceCtrl = asyncHandler(async (req, res) => {
  const data = await getOwnerFinanceOverview(req.tenant, req.query);
  return sendResponse(res, { data });
});
