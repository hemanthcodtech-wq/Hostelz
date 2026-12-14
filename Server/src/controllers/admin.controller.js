import Organization from '../models/Organization.js';
import Property from '../models/Property.js';
import User from '../models/User.js';
import Review from '../models/Review.js';
import SupportTicket from '../models/SupportTicket.js';
import SubscriptionPlan from '../models/SubscriptionPlan.js';
import OwnerLead from '../models/OwnerLead.js';
import {
  createCatalogItem,
  createInternalTeamMember,
  createSettlementRecord,
  generateCommissionInvoiceForOrganization,
  getSuperAdminOverview,
  listAdminResource,
  listPlatformTeam,
  reviewPropertyVerification,
  upsertPlatformSetting,
} from '../services/admin.service.js';
import { exportRowsToCsvBuffer, exportRowsToExcelBuffer } from '../services/report.service.js';
import { asyncHandler, sendResponse } from '../utils/http.js';
import { recordAudit } from '../services/audit.service.js';

export const adminOverviewCtrl = asyncHandler(async (req, res) => {
  const data = await getSuperAdminOverview();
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
    actorId: req.user._id,
    req,
  });
  return sendResponse(res, { message: `Verification ${req.body.decision.toLowerCase()}`, data });
});

export const adminUpdateOrganizationStatusCtrl = asyncHandler(async (req, res) => {
  const org = await Organization.findByIdAndUpdate(
    req.params.organizationId,
    { $set: { status: req.body.status, verificationStatus: req.body.verificationStatus } },
    { new: true }
  );
  await recordAudit({
    req,
    actorId: req.user._id,
    organizationId: req.params.organizationId,
    action: 'ADMIN_UPDATE_ORGANIZATION',
    resourceType: 'Organization',
    resourceId: req.params.organizationId,
    changes: req.body,
  });
  return sendResponse(res, { message: 'Organization updated', data: { organization: org } });
});

export const adminUpdatePropertyStatusCtrl = asyncHandler(async (req, res) => {
  const prop = await Property.findByIdAndUpdate(
    req.params.propertyId,
    {
      $set: {
        ...(req.body.status ? { status: req.body.status } : {}),
        ...(typeof req.body.isFeatured === 'boolean' ? { isFeatured: req.body.isFeatured } : {}),
        ...(typeof req.body.isPublished === 'boolean' ? { isPublished: req.body.isPublished } : {}),
        ...(typeof req.body.isVerified === 'boolean' ? { isVerified: req.body.isVerified } : {}),
      },
    },
    { new: true }
  );
  return sendResponse(res, { message: 'Property governance updated', data: { property: prop } });
});

export const adminSuspendUserCtrl = asyncHandler(async (req, res) => {
  const user = await User.findByIdAndUpdate(
    req.params.userId,
    { $set: { status: req.body.status } },
    { new: true }
  ).select('-passwordHash -mfaSecret');
  return sendResponse(res, { message: 'User account updated', data: { user } });
});

export const adminCreateCatalogCtrl = asyncHandler(async (req, res) => {
  const item = await createCatalogItem(req.params.kind, req.body);
  return sendResponse(res, { statusCode: 201, message: `${req.params.kind} created`, data: { item } });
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
  const review = await Review.findByIdAndUpdate(
    req.params.reviewId,
    { $set: { moderationStatus: req.body.moderationStatus } },
    { new: true }
  );
  return sendResponse(res, { message: 'Review moderation updated', data: { review } });
});

export const adminUpdateTicketCtrl = asyncHandler(async (req, res) => {
  const ticket = await SupportTicket.findByIdAndUpdate(
    req.params.ticketId,
    { $set: { status: req.body.status, assignedTo: req.body.assignedTo } },
    { new: true }
  );
  return sendResponse(res, { message: 'Ticket updated', data: { ticket } });
});

export const adminUpdateLeadCtrl = asyncHandler(async (req, res) => {
  const lead = await OwnerLead.findByIdAndUpdate(req.params.leadId, { $set: req.body }, { new: true });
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

export const adminExportReportCtrl = asyncHandler(async (req, res) => {
  const items = await listAdminResource(req.params.resource, req.query);
  const rows = (Array.isArray(items) ? items : []).map((row) => ({
    ID: row._id?.toString() || '',
    Summary: row.name || row.bookingNumber || row.settlementNumber || row.commissionNumber || row.email || '',
    Status: row.status || row.verificationStatus || '',
    CreatedAt: row.createdAt ? new Date(row.createdAt).toISOString().slice(0, 10) : '',
  }));
  const format = (req.query.format || 'csv').toLowerCase();
  if (format === 'xlsx') {
    const buffer = await exportRowsToExcelBuffer(rows, req.params.resource);
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="admin-${req.params.resource}.xlsx"`);
    return res.send(Buffer.from(buffer));
  }
  const csv = await exportRowsToCsvBuffer(rows);
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', `attachment; filename="admin-${req.params.resource}.csv"`);
  return res.send(csv);
});
