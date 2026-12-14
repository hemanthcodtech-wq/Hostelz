import Announcement from '../models/Announcement.js';
import Offer from '../models/Offer.js';
import Coupon from '../models/Coupon.js';
import ServiceRequest from '../models/ServiceRequest.js';
import StaffAttendance from '../models/StaffAttendance.js';
import StaffSalary from '../models/StaffSalary.js';
import StayExtension from '../models/StayExtension.js';
import Stay from '../models/Stay.js';
import { checkInBookingToActiveStay, ownerDecisionOnBooking } from '../services/booking.service.js';
import {
  createBuilding,
  createFloor,
  createRoomWithBeds,
  getPropertyInventoryTree,
  updateBedDetails,
} from '../services/inventory.service.js';
import {
  approveAndCompleteCheckout,
  changeOwnerSubscriptionPlan,
  createOwnerBrand,
  createOwnerExpense,
  createOwnerProperty,
  createOwnerStaffMember,
  createWalkInResident,
  generateMonthlyRentInvoices,
  getOwnerDashboardAnalytics,
  getOwnerFoodDashboard,
  listOwnerBookings,
  listOwnerBrands,
  listOwnerComplaintsAndServices,
  listOwnerExpenses,
  listOwnerProperties,
  listOwnerRentAndCollections,
  listOwnerResidents,
  listOwnerStaff,
  listOwnerSubscriptionAndPlans,
  recordMealProductionStats,
  submitPropertyVerification,
  transferResidentBed,
  updateOwnerComplaint,
  updateOwnerProperty,
  upsertFoodMenu,
} from '../services/owner.service.js';
import { addComplaintComment, getComplaintWithComments } from '../services/resident.service.js';
import {
  exportRowsToCsvBuffer,
  exportRowsToExcelBuffer,
  getOwnerReportRows,
} from '../services/report.service.js';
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

export const listPropertiesCtrl = asyncHandler(async (req, res) => {
  const properties = await listOwnerProperties(req.tenant);
  return sendResponse(res, { data: { properties } });
});

export const createPropertyCtrl = asyncHandler(async (req, res) => {
  const property = await createOwnerProperty(req.tenant.organizationId, req.body);
  return sendResponse(res, { statusCode: 201, message: 'Property created', data: { property } });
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
  return sendResponse(res, { statusCode: 201, message: 'Resident checked in & My Stay activated', data });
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
  const stay = await transferResidentBed({
    organizationId: req.tenant.organizationId,
    stayId: req.params.stayId,
    targetBedId: req.body.targetBedId,
    actorId: req.user._id,
    reason: req.body.reason,
  });
  return sendResponse(res, { message: 'Resident transferred to new bed', data: { stay } });
});

export const decideExtensionCtrl = asyncHandler(async (req, res) => {
  const ext = await StayExtension.findOne({ _id: req.params.extensionId, organization: req.tenant.organizationId });
  if (!ext) return sendResponse(res, { statusCode: 404, message: 'Extension request not found' });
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
  const record = await StaffAttendance.findOneAndUpdate(
    { staff: req.body.staffId, date: req.body.date },
    {
      $set: {
        organization: req.tenant.organizationId,
        property: req.body.propertyId,
        status: req.body.status,
        notes: req.body.notes || '',
        markedBy: req.user._id,
      },
    },
    { upsert: true, new: true }
  );
  return sendResponse(res, { message: 'Attendance saved', data: { record } });
});

export const recordSalaryCtrl = asyncHandler(async (req, res) => {
  const netPayablePaise = Math.max(0, (req.body.baseSalaryPaise || 0) + (req.body.bonusPaise || 0) - (req.body.deductionsPaise || 0));
  const salary = await StaffSalary.findOneAndUpdate(
    { staff: req.body.staffId, month: req.body.month },
    {
      $set: {
        organization: req.tenant.organizationId,
        baseSalaryPaise: req.body.baseSalaryPaise,
        bonusPaise: req.body.bonusPaise || 0,
        deductionsPaise: req.body.deductionsPaise || 0,
        netPayablePaise,
        status: req.body.status || 'PAID',
        paidAt: req.body.status === 'PAID' ? new Date() : null,
        paymentMethod: req.body.paymentMethod || 'BANK_TRANSFER',
        reference: req.body.reference || '',
        processedBy: req.user._id,
      },
    },
    { upsert: true, new: true }
  );
  return sendResponse(res, { message: 'Salary record updated', data: { salary } });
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
  const [offers, coupons] = await Promise.all([
    Offer.find({ organization: req.tenant.organizationId }).sort({ createdAt: -1 }).lean(),
    Coupon.find({ organization: req.tenant.organizationId }).sort({ createdAt: -1 }).lean(),
  ]);
  return sendResponse(res, { data: { offers, coupons } });
});

export const createOwnerOfferCtrl = asyncHandler(async (req, res) => {
  const offer = await Offer.create({
    ...req.body,
    scope: 'ORGANIZATION',
    organization: req.tenant.organizationId,
    createdBy: req.user._id,
  });
  if (req.body.couponCode) {
    await Coupon.create({
      code: req.body.couponCode.toUpperCase(),
      offer: offer._id,
      scope: 'ORGANIZATION',
      organization: req.tenant.organizationId,
      property: req.body.property || null,
      discountType: offer.discountType,
      discountValue: offer.discountValue,
      maxDiscountPaise: offer.maxDiscountPaise,
      validFrom: offer.validFrom,
      validUntil: offer.validUntil,
    });
  }
  return sendResponse(res, { statusCode: 201, message: 'Offer created', data: { offer } });
});

export const listAnnouncementsCtrl = asyncHandler(async (req, res) => {
  const announcements = await Announcement.find({ organization: req.tenant.organizationId })
    .populate('property', 'name')
    .sort({ createdAt: -1 })
    .lean();
  return sendResponse(res, { data: { announcements } });
});

export const createAnnouncementCtrl = asyncHandler(async (req, res) => {
  const announcement = await Announcement.create({
    organization: req.tenant.organizationId,
    property: req.body.propertyId || null,
    title: req.body.title,
    body: req.body.body,
    priority: req.body.priority || 'NORMAL',
    audience: req.body.audience || 'RESIDENTS',
    isPinned: Boolean(req.body.isPinned),
    createdBy: req.user._id,
  });
  return sendResponse(res, { statusCode: 201, message: 'Announcement published', data: { announcement } });
});

export const ownerSubscriptionCtrl = asyncHandler(async (req, res) => {
  const data = await listOwnerSubscriptionAndPlans(req.tenant.organizationId);
  return sendResponse(res, { data });
});

export const changeSubscriptionPlanCtrl = asyncHandler(async (req, res) => {
  const data = await changeOwnerSubscriptionPlan({
    organizationId: req.tenant.organizationId,
    planId: req.body.planId,
    billingCycle: req.body.billingCycle,
  });
  return sendResponse(res, { statusCode: 201, message: 'Subscription updated', data });
});

export const exportOwnerReportCtrl = asyncHandler(async (req, res) => {
  const format = (req.query.format || 'csv').toLowerCase();
  const rows = await getOwnerReportRows(req.tenant, req.params.reportType);
  if (format === 'xlsx') {
    const buffer = await exportRowsToExcelBuffer(rows, req.params.reportType);
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="hostelzzz-${req.params.reportType}.xlsx"`);
    return res.send(Buffer.from(buffer));
  }
  const csv = await exportRowsToCsvBuffer(rows);
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', `attachment; filename="hostelzzz-${req.params.reportType}.csv"`);
  return res.send(csv);
});
