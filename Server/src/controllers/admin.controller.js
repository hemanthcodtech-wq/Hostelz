import Organization from '../models/Organization.js';
import Property from '../models/Property.js';
import User from '../models/User.js';
import Session from '../models/Session.js';
import Review from '../models/Review.js';
import { ROLES } from '../constants/index.js';
import { badRequest, forbidden, notFound } from '../utils/ApiError.js';
import SupportTicket from '../models/SupportTicket.js';
import SubscriptionPlan from '../models/SubscriptionPlan.js';
import OwnerLead from '../models/OwnerLead.js';
import {
  auditLivePropertiesCompliance,
  createAdminLead,
  createCatalogItem,
  createInternalTeamMember,
  createPlatformExpense,
  createSettlementRecord,
  decideAdminModerationReport,
  deletePlatformExpense,
  generateCommissionInvoiceForOrganization,
  getAdminCustomerDetails,
  getAdminFinanceOverview,
  getAdminInventoryOverview,
  getAdminOrganizationDetails,
  getSuperAdminOverview,
  listAdminContentPages,
  listAdminLeads,
  listAdminModerationReports,
  listAdminNotificationsHub,
  listAdminResource,
  listAdminRoles,
  listPlatformExpensesAndProfit,
  listPlatformTeam,
  logAdminAuditAction,
  resetUserSessions,
  reviewPropertyVerification,
  sendAdminBroadcast,
  sendAdminDirectNotice,
  updateAdminBooking,
  updateAdminBrand,
  updateAdminCommission,
  updateAdminContentPage,
  updateAdminPropertyStatus,
  updateAdminResidentAccess,
  updateAdminSettlement,
  updateAdminSubscription,
  updateAdminTeamMember,
  updateAdminTransaction,
  updateCatalogItem,
  updatePlatformExpense,
  upsertAdminRole,
  upsertPlatformSetting,
} from '../services/admin.service.js';
import { exportRowsToCsvBuffer, exportRowsToExcelBuffer } from '../services/report.service.js';
import { asyncHandler, sendResponse } from '../utils/http.js';
import { recordAudit } from '../services/audit.service.js';

export const adminOverviewCtrl = asyncHandler(async (req, res) => {
  const data = await getSuperAdminOverview(req.query);
  return sendResponse(res, { data });
});

export const adminCustomerDetailsCtrl = asyncHandler(async (req, res) => {
  const data = await getAdminCustomerDetails(req.params.userId);
  return sendResponse(res, { data });
});

export const adminOrganizationDetailsCtrl = asyncHandler(async (req, res) => {
  const data = await getAdminOrganizationDetails(req.params.organizationId);
  return sendResponse(res, { data });
});

export const adminInventoryCtrl = asyncHandler(async (req, res) => {
  const data = await getAdminInventoryOverview(req.query);
  return sendResponse(res, { data });
});

export const adminFinanceCtrl = asyncHandler(async (req, res) => {
  const data = await getAdminFinanceOverview(req.query);
  return sendResponse(res, { data });
});

export const adminUpdateBookingCtrl = asyncHandler(async (req, res) => {
  const booking = await updateAdminBooking(req.params.bookingId, req.body, req.user._id, req);
  return sendResponse(res, { message: 'Booking updated', data: { booking } });
});

export const adminUpdateSubscriptionCtrl = asyncHandler(async (req, res) => {
  const subscription = await updateAdminSubscription(req.params.subscriptionId, req.body, req.user._id, req);
  return sendResponse(res, { message: 'Subscription updated', data: { subscription } });
});

export const adminUpdateCommissionCtrl = asyncHandler(async (req, res) => {
  const commission = await updateAdminCommission(req.params.commissionId, req.body, req.user._id, req);
  return sendResponse(res, { message: 'Commission updated', data: { commission } });
});

export const adminUpdateSettlementCtrl = asyncHandler(async (req, res) => {
  const settlement = await updateAdminSettlement(req.params.settlementId, req.body, req.user._id, req);
  return sendResponse(res, { message: 'Settlement updated', data: { settlement } });
});

export const adminUpdateTransactionCtrl = asyncHandler(async (req, res) => {
  const transaction = await updateAdminTransaction(req.params.transactionId, req.body, req.user._id, req);
  return sendResponse(res, { message: 'Transaction updated', data: { transaction } });
});

export const adminUpdateBrandCtrl = asyncHandler(async (req, res) => {
  const brand = await updateAdminBrand(req.params.brandId, req.body, req.user._id, req);
  return sendResponse(res, { message: 'Brand updated', data: { brand } });
});

export const adminUpdateResidentAccessCtrl = asyncHandler(async (req, res) => {
  const resident = await updateAdminResidentAccess(req.params.residentId, req.body, req.user._id, req);
  return sendResponse(res, { message: 'Resident access updated', data: { resident } });
});

export const adminResetUserSessionsCtrl = asyncHandler(async (req, res) => {
  const data = await resetUserSessions(req.params.userId, req.user._id, req);
  return sendResponse(res, { message: 'User login sessions revoked', data });
});

export const adminDirectNoticeCtrl = asyncHandler(async (req, res) => {
  const notification = await sendAdminDirectNotice(req.body, req.user._id, req);
  return sendResponse(res, { statusCode: 201, message: 'Notification sent', data: { notification } });
});

export const adminAuditActionCtrl = asyncHandler(async (req, res) => {
  const data = await logAdminAuditAction(req.body, req.user._id, req);
  return sendResponse(res, { data });
});

export const adminResourceListCtrl = asyncHandler(async (req, res) => {
  const data = await listAdminResource(req.params.resource, req.query);
  return sendResponse(res, { data: { items: data } });
});

export const adminVerifyPropertyCtrl = asyncHandler(async (req, res) => {
  const data = await reviewPropertyVerification({
    verificationId: req.params.verificationId,
    decision: req.body.decision,
    rejectionReason: req.body.rejectionReason,
    reason: req.body.reason,
    message: req.body.message,
    checklist: req.body.checklist,
    visitInspectorName: req.body.visitInspectorName,
    visitDate: req.body.visitDate,
    visitPhotos: req.body.visitPhotos,
    actorId: req.user._id,
    req,
  });
  return sendResponse(res, { message: `Verification ${String(req.body.decision || '').toLowerCase()}`, data });
});

export const adminUpdateOrganizationStatusCtrl = asyncHandler(async (req, res) => {
  const patch = {};
  if (req.body.status !== undefined) patch.status = req.body.status;
  if (req.body.verificationStatus !== undefined) patch.verificationStatus = req.body.verificationStatus;
  if (req.body.assignedExecutive !== undefined) patch.assignedExecutive = req.body.assignedExecutive || null;
  const org = await Organization.findByIdAndUpdate(
    req.params.organizationId,
    { $set: patch },
    { new: true }
  );
  await recordAudit({
    req,
    actorId: req.user._id,
    organizationId: req.params.organizationId,
    action: 'ADMIN_UPDATE_ORGANIZATION',
    resourceType: 'Organization',
    resourceId: req.params.organizationId,
    changes: patch,
  });
  return sendResponse(res, { message: 'Organization updated', data: { organization: org } });
});

export const adminUpdatePropertyStatusCtrl = asyncHandler(async (req, res) => {
  const prop = await updateAdminPropertyStatus({
    propertyId: req.params.propertyId,
    updates: req.body,
    actorId: req.user._id,
    req,
  });
  return sendResponse(res, { message: 'Property governance updated', data: { property: prop } });
});

export const adminLiveComplianceAuditCtrl = asyncHandler(async (req, res) => {
  const data = await auditLivePropertiesCompliance();
  return sendResponse(res, { data });
});

export const adminSuspendUserCtrl = asyncHandler(async (req, res) => {
  const target = await User.findById(req.params.userId);
  if (!target) throw notFound('User not found');

  const nextStatus = String(req.body.status || '').toUpperCase();
  if (!['ACTIVE', 'SUSPENDED'].includes(nextStatus)) {
    throw badRequest('Invalid user status');
  }
  if (nextStatus === 'SUSPENDED') {
    if (target._id.toString() === req.user._id.toString()) {
      throw badRequest('You cannot suspend your own account');
    }
    if (target.roles?.includes(ROLES.SUPER_ADMIN) && !req.user.roles?.includes(ROLES.SUPER_ADMIN)) {
      throw forbidden('Only a Super Admin can suspend a Super Admin account');
    }
    if (target.roles?.includes(ROLES.SUPER_ADMIN)) {
      const activeSupers = await User.countDocuments({ roles: ROLES.SUPER_ADMIN, status: 'ACTIVE' });
      if (activeSupers <= 1) {
        throw badRequest('At least one active Super Admin is required');
      }
    }
  }

  target.status = nextStatus;
  await target.save();

  if (nextStatus === 'SUSPENDED') {
    await Session.updateMany(
      { user: target._id, revokedAt: null },
      { $set: { revokedAt: new Date(), revokedReason: 'USER_SUSPENDED' } }
    );
  }

  await recordAudit({
    req,
    actorId: req.user._id,
    actorRoles: req.user.roles,
    action: 'ADMIN_UPDATE_USER_STATUS',
    resourceType: 'User',
    resourceId: target._id,
    changes: { status: nextStatus },
  });

  const user = await User.findById(target._id).select('-passwordHash -mfaSecret').lean();
  return sendResponse(res, { message: 'User account updated', data: { user } });
});

export const adminCreateCatalogCtrl = asyncHandler(async (req, res) => {
  const item = await createCatalogItem(req.params.kind, req.body, req.user._id);
  return sendResponse(res, { statusCode: 201, message: `${req.params.kind} created`, data: { item } });
});

export const adminUpdateCatalogCtrl = asyncHandler(async (req, res) => {
  const item = await updateCatalogItem(req.params.kind, req.params.id, req.body, req.user._id, req);
  return sendResponse(res, { message: `${req.params.kind} updated`, data: { item } });
});

export const adminModerationListCtrl = asyncHandler(async (req, res) => {
  const reports = await listAdminModerationReports();
  return sendResponse(res, { data: { reports } });
});

export const adminModerationDecideCtrl = asyncHandler(async (req, res) => {
  const report = await decideAdminModerationReport(req.params.reportId, req.body, req.user._id, req);
  return sendResponse(res, { message: 'Moderation decision applied', data: { report } });
});

export const adminLeadsListCtrl = asyncHandler(async (req, res) => {
  const data = await listAdminLeads();
  return sendResponse(res, { data });
});

export const adminCreateLeadCtrl = asyncHandler(async (req, res) => {
  const lead = await createAdminLead(req.body, req.user._id, req);
  return sendResponse(res, { statusCode: 201, message: 'Lead created', data: { lead } });
});

export const adminNotificationsListCtrl = asyncHandler(async (req, res) => {
  const data = await listAdminNotificationsHub();
  return sendResponse(res, { data });
});

export const adminSendBroadcastCtrl = asyncHandler(async (req, res) => {
  const notification = await sendAdminBroadcast(req.body, req.user._id, req);
  return sendResponse(res, { statusCode: 201, message: 'Broadcast dispatched', data: { notification } });
});

export const adminContentListCtrl = asyncHandler(async (req, res) => {
  const data = await listAdminContentPages();
  return sendResponse(res, { data });
});

export const adminUpdateContentCtrl = asyncHandler(async (req, res) => {
  const page = await updateAdminContentPage(req.params.pageId, req.body, req.user._id, req);
  return sendResponse(res, { message: 'Content page updated', data: { page } });
});

export const adminRolesListCtrl = asyncHandler(async (req, res) => {
  const data = await listAdminRoles();
  return sendResponse(res, { data });
});

export const adminUpsertRoleCtrl = asyncHandler(async (req, res) => {
  const role = await upsertAdminRole(req.body, req.user._id, req);
  return sendResponse(res, { message: 'Role permissions saved', data: { role } });
});

export const adminUpdateTeamCtrl = asyncHandler(async (req, res) => {
  const member = await updateAdminTeamMember(req.params.memberId, req.body, req.user._id, req);
  return sendResponse(res, { message: 'Team member updated', data: { member } });
});

export const adminUpdatePlanCtrl = asyncHandler(async (req, res) => {
  const plan = await SubscriptionPlan.findByIdAndUpdate(req.params.planId, { $set: req.body }, { new: true });
  return sendResponse(res, { message: 'Subscription plan updated', data: { plan } });
});

export const adminGenerateCommissionInvoiceCtrl = asyncHandler(async (req, res) => {
  const invoice = await generateCommissionInvoiceForOrganization(req.body);
  return sendResponse(res, { statusCode: 201, message: 'Commission invoice generated', data: { invoice } });
});

export const adminCreateSettlementCtrl = asyncHandler(async (req, res) => {
  const settlement = await createSettlementRecord({
    ...req.body,
    actorId: req.user._id,
  });
  return sendResponse(res, { statusCode: 201, message: 'Settlement processed', data: { settlement } });
});

export const adminModerateReviewCtrl = asyncHandler(async (req, res) => {
  const statusMap = { APPROVED: 'PUBLISHED', PUBLISHED: 'PUBLISHED', FLAGGED: 'FLAGGED', HIDDEN: 'HIDDEN', REMOVED: 'HIDDEN' };
  const patch = {};
  if (req.body.moderationStatus) {
    patch.moderationStatus = statusMap[String(req.body.moderationStatus).toUpperCase()] || 'PUBLISHED';
  }
  if (req.body.comment !== undefined) patch.comment = req.body.comment;
  const review = await Review.findByIdAndUpdate(
    req.params.reviewId,
    { $set: patch },
    { new: true }
  );
  if (review?.property) {
    const stats = await Review.aggregate([
      { $match: { property: review.property, moderationStatus: 'PUBLISHED' } },
      { $group: { _id: '$property', avg: { $avg: '$rating' }, count: { $sum: 1 } } },
    ]);
    await Property.findByIdAndUpdate(review.property, {
      $set: {
        ratingAvg: stats.length > 0 ? Math.round(stats[0].avg * 10) / 10 : 0,
        reviewsCount: stats.length > 0 ? stats[0].count : 0,
      },
    });
  }
  return sendResponse(res, { message: 'Review moderation updated', data: { review } });
});

export const adminUpdateTicketCtrl = asyncHandler(async (req, res) => {
  const patch = {};
  if (req.body.status !== undefined) patch.status = req.body.status;
  if (req.body.priority !== undefined) patch.priority = req.body.priority;
  if (req.body.assignedTo !== undefined) patch.assignedTo = req.body.assignedTo || null;
  const update = Object.keys(patch).length ? { $set: patch } : {};
  if (req.body.replyMessage) {
    update.$push = { replies: { author: req.user._id, message: req.body.replyMessage, createdAt: new Date() } };
  }
  const ticket = await SupportTicket.findByIdAndUpdate(
    req.params.ticketId,
    update,
    { new: true }
  );
  return sendResponse(res, { message: 'Ticket updated', data: { ticket } });
});

export const adminUpdateLeadCtrl = asyncHandler(async (req, res) => {
  const patch = {};
  if (req.body.status !== undefined) patch.status = req.body.status;
  if (req.body.stage !== undefined && patch.status === undefined) patch.status = req.body.stage;
  if (req.body.assignedTo !== undefined) patch.assignedTo = req.body.assignedTo || null;
  if (req.body.notes !== undefined) patch.notes = req.body.notes;
  const lead = await OwnerLead.findByIdAndUpdate(req.params.leadId, { $set: patch }, { new: true });
  return sendResponse(res, { message: 'Lead updated', data: { lead } });
});

export const adminTeamListCtrl = asyncHandler(async (req, res) => {
  const team = await listPlatformTeam();
  return sendResponse(res, { data: { team } });
});

export const adminCreateTeamCtrl = asyncHandler(async (req, res) => {
  const member = await createInternalTeamMember(req.body, req.user._id, req);
  return sendResponse(res, { statusCode: 201, message: 'Team member created', data: { member } });
});

export const adminUpsertSettingCtrl = asyncHandler(async (req, res) => {
  const setting = await upsertPlatformSetting({ ...req.body, actorId: req.user._id });
  return sendResponse(res, { message: 'Platform setting saved', data: { setting } });
});

export const adminPlatformExpensesListCtrl = asyncHandler(async (req, res) => {
  const data = await listPlatformExpensesAndProfit(req.query);
  return sendResponse(res, { data });
});

export const adminCreatePlatformExpenseCtrl = asyncHandler(async (req, res) => {
  const expense = await createPlatformExpense(req.body, req.user._id, req);
  return sendResponse(res, { statusCode: 201, message: 'Platform expense recorded', data: { expense } });
});

export const adminUpdatePlatformExpenseCtrl = asyncHandler(async (req, res) => {
  const expense = await updatePlatformExpense(req.params.expenseId, req.body, req.user._id, req);
  return sendResponse(res, { message: 'Platform expense updated', data: { expense } });
});

export const adminDeletePlatformExpenseCtrl = asyncHandler(async (req, res) => {
  const data = await deletePlatformExpense(req.params.expenseId, req.user._id, req);
  return sendResponse(res, { message: 'Platform expense deleted', data });
});

function maskEmailValue(email) {
  const str = String(email || '');
  const idx = str.indexOf('@');
  if (idx <= 0) return str;
  const local = str.slice(0, idx);
  return `${local.slice(0, Math.min(2, local.length))}***${str.slice(idx)}`;
}

export const adminExportReportCtrl = asyncHandler(async (req, res) => {
  const rawResource = String(req.params.resource || 'report');
  const safeResource = rawResource.replace(/[^a-zA-Z0-9_-]/g, '') || 'report';
  if (['commissions', 'refunds', 'settlements'].includes(safeResource.toLowerCase())) {
    throw badRequest('This report has been retired.', 'REPORT_DEPRECATED');
  }
  const items = await listAdminResource(req.params.resource, req.query);
  const list = Array.isArray(items)
    ? items
    : rawResource === 'offers' && Array.isArray(items?.offers)
      ? items.offers
      : [];
  const rows = list.map((row) => {
    const rawSummary = row.name || row.title || row.bookingNumber || row.email || '';
    const maskedSummary = rawSummary.includes('@') ? maskEmailValue(rawSummary) : rawSummary;
    return {
      ID: row._id?.toString() || '',
      Summary: maskedSummary,
      Status: row.status || row.verificationStatus || (typeof row.isActive === 'boolean' ? (row.isActive ? 'ACTIVE' : 'INACTIVE') : ''),
      CreatedAt: row.createdAt ? new Date(row.createdAt).toISOString().slice(0, 10) : '',
    };
  });
  await recordAudit({
    req,
    actorId: req.user._id,
    actorRoles: req.user.roles,
    action: 'ADMIN_EXPORT_REPORT',
    resourceType: 'Report',
    resourceId: safeResource,
    changes: { format: req.query.format || 'csv', rowCount: rows.length },
  });
  const format = (req.query.format || 'csv').toLowerCase();
  if (format === 'xlsx') {
    const buffer = await exportRowsToExcelBuffer(rows, safeResource);
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="admin-${safeResource}.xlsx"`);
    return res.send(Buffer.from(buffer));
  }
  const csv = await exportRowsToCsvBuffer(rows);
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', `attachment; filename="admin-${safeResource}.csv"`);
  return res.send(csv);
});
