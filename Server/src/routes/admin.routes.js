import { Router } from 'express';
import {
  adminAuditActionCtrl,
  adminContentListCtrl,
  adminCreateCatalogCtrl,
  adminCreateLeadCtrl,
  adminCreatePlatformExpenseCtrl,
  adminCreateSettlementCtrl,
  adminCreateTeamCtrl,
  adminCustomerDetailsCtrl,
  adminDeletePlatformExpenseCtrl,
  adminDirectNoticeCtrl,
  adminExportReportCtrl,
  adminFinanceCtrl,
  adminGenerateCommissionInvoiceCtrl,
  adminInventoryCtrl,
  adminLeadsListCtrl,
  adminLiveComplianceAuditCtrl,
  adminModerateReviewCtrl,
  adminModerationDecideCtrl,
  adminModerationListCtrl,
  adminNotificationsListCtrl,
  adminOrganizationDetailsCtrl,
  adminOverviewCtrl,
  adminPlatformExpensesListCtrl,
  adminResetUserSessionsCtrl,
  adminResourceListCtrl,
  adminRolesListCtrl,
  adminSendBroadcastCtrl,
  adminSuspendUserCtrl,
  adminTeamListCtrl,
  adminUpdateBookingCtrl,
  adminUpdateBrandCtrl,
  adminUpdateCatalogCtrl,
  adminUpdateCommissionCtrl,
  adminUpdateContentCtrl,
  adminUpdateLeadCtrl,
  adminUpdateOrganizationStatusCtrl,
  adminUpdatePlanCtrl,
  adminUpdatePlatformExpenseCtrl,
  adminUpdatePropertyStatusCtrl,
  adminUpdateResidentAccessCtrl,
  adminUpdateSettlementCtrl,
  adminUpdateSubscriptionCtrl,
  adminUpdateTeamCtrl,
  adminUpdateTicketCtrl,
  adminUpdateTransactionCtrl,
  adminUpsertRoleCtrl,
  adminUpsertSettingCtrl,
  adminVerifyPropertyCtrl,
} from '../controllers/admin.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { requireRoles } from '../middleware/role.middleware.js';
import { PLATFORM_ROLES, ROLE_PERMISSIONS, ROLES } from '../constants/index.js';
import { forbidden } from '../utils/ApiError.js';

const router = Router();
const adminGuard = [requireAuth, requireRoles(...PLATFORM_ROLES)];

function requireAdminPerm(permission) {
  return (req, res, next) => {
    const roles = req.user?.roles || [];
    const allowed = roles.some((role) => {
      const perms = ROLE_PERMISSIONS[role] || [];
      return perms.includes('*') || perms.includes(permission);
    });
    if (!allowed) {
      return next(forbidden(`Missing permission: ${permission}`));
    }
    return next();
  };
}

router.get('/admin/overview', ...adminGuard, adminOverviewCtrl);
router.get('/admin/finance', ...adminGuard, adminFinanceCtrl);
router.get('/admin/platform-expenses', ...adminGuard, requireAdminPerm('admin:expenses'), adminPlatformExpensesListCtrl);
router.post('/admin/platform-expenses', ...adminGuard, requireAdminPerm('admin:expenses'), adminCreatePlatformExpenseCtrl);
router.patch('/admin/platform-expenses/:expenseId', ...adminGuard, requireAdminPerm('admin:expenses'), adminUpdatePlatformExpenseCtrl);
router.delete('/admin/platform-expenses/:expenseId', ...adminGuard, requireAdminPerm('admin:expenses'), adminDeletePlatformExpenseCtrl);
router.get('/admin/inventory', ...adminGuard, adminInventoryCtrl);
router.get('/admin/customers/:userId/details', ...adminGuard, adminCustomerDetailsCtrl);
router.get('/admin/organizations/:organizationId/details', ...adminGuard, adminOrganizationDetailsCtrl);
router.get('/admin/team', ...adminGuard, adminTeamListCtrl);
router.post('/admin/team', ...adminGuard, requireRoles(ROLES.SUPER_ADMIN, ROLES.PLATFORM_MANAGER), adminCreateTeamCtrl);
router.patch('/admin/team/:memberId', ...adminGuard, requireRoles(ROLES.SUPER_ADMIN, ROLES.PLATFORM_MANAGER), adminUpdateTeamCtrl);
router.get('/admin/roles', ...adminGuard, adminRolesListCtrl);
router.post('/admin/roles', ...adminGuard, requireRoles(ROLES.SUPER_ADMIN, ROLES.PLATFORM_MANAGER), adminUpsertRoleCtrl);
router.get('/admin/community-moderation', ...adminGuard, adminModerationListCtrl);
router.patch('/admin/community-moderation/:reportId', ...adminGuard, adminModerationDecideCtrl);
router.get('/admin/leads', ...adminGuard, adminLeadsListCtrl);
router.post('/admin/leads', ...adminGuard, adminCreateLeadCtrl);
router.get('/admin/notifications', ...adminGuard, adminNotificationsListCtrl);
router.post('/admin/notifications', ...adminGuard, adminSendBroadcastCtrl);
router.get('/admin/content', ...adminGuard, adminContentListCtrl);
router.patch('/admin/content/:pageId', ...adminGuard, adminUpdateContentCtrl);
router.get('/admin/resources/:resource', ...adminGuard, adminResourceListCtrl);
router.get('/admin/reports/:resource', ...adminGuard, adminExportReportCtrl);

router.post('/admin/verifications/:verificationId/decide', ...adminGuard, requireAdminPerm('admin:verifications'), adminVerifyPropertyCtrl);
router.patch('/admin/organizations/:organizationId', ...adminGuard, adminUpdateOrganizationStatusCtrl);
router.patch('/admin/brands/:brandId', ...adminGuard, adminUpdateBrandCtrl);
router.get('/admin/properties/compliance-audit', ...adminGuard, adminLiveComplianceAuditCtrl);
router.patch('/admin/properties/:propertyId', ...adminGuard, adminUpdatePropertyStatusCtrl);
router.patch('/admin/residents/:residentId/access', ...adminGuard, adminUpdateResidentAccessCtrl);
router.patch('/admin/users/:userId/status', ...adminGuard, adminSuspendUserCtrl);
router.post('/admin/users/:userId/reset-sessions', ...adminGuard, adminResetUserSessionsCtrl);
router.post('/admin/notify', ...adminGuard, adminDirectNoticeCtrl);
router.post('/admin/audit-action', ...adminGuard, adminAuditActionCtrl);
router.post('/admin/catalog/:kind', ...adminGuard, adminCreateCatalogCtrl);
router.patch('/admin/catalog/:kind/:id', ...adminGuard, adminUpdateCatalogCtrl);
router.patch('/admin/plans/:planId', ...adminGuard, requireAdminPerm('admin:plans'), adminUpdatePlanCtrl);
router.patch('/admin/bookings/:bookingId', ...adminGuard, adminUpdateBookingCtrl);
router.patch('/admin/subscriptions/:subscriptionId', ...adminGuard, requireAdminPerm('admin:subscriptions'), adminUpdateSubscriptionCtrl);
router.patch('/admin/commissions/:commissionId', ...adminGuard, adminUpdateCommissionCtrl);
router.patch('/admin/transactions/:transactionId', ...adminGuard, adminUpdateTransactionCtrl);
router.post('/admin/commissions/invoice', ...adminGuard, adminGenerateCommissionInvoiceCtrl);
router.post('/settlements', ...adminGuard, adminCreateSettlementCtrl);
router.patch('/settlements/:settlementId', ...adminGuard, adminUpdateSettlementCtrl);
router.patch('/admin/reviews/:reviewId', ...adminGuard, adminModerateReviewCtrl);
router.patch('/admin/support/:ticketId', ...adminGuard, adminUpdateTicketCtrl);
router.patch('/admin/leads/:leadId', ...adminGuard, adminUpdateLeadCtrl);
router.post('/admin/settings', ...adminGuard, requireRoles(ROLES.SUPER_ADMIN, ROLES.PLATFORM_MANAGER), adminUpsertSettingCtrl);

export default router;
