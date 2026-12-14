import { Router } from 'express';
import {
  adminCreateCatalogCtrl,
  adminCreateSettlementCtrl,
  adminCreateTeamCtrl,
  adminExportReportCtrl,
  adminGenerateCommissionInvoiceCtrl,
  adminModerateReviewCtrl,
  adminOverviewCtrl,
  adminResourceListCtrl,
  adminSuspendUserCtrl,
  adminTeamListCtrl,
  adminUpdateLeadCtrl,
  adminUpdateOrganizationStatusCtrl,
  adminUpdatePlanCtrl,
  adminUpdatePropertyStatusCtrl,
  adminUpdateTicketCtrl,
  adminUpsertSettingCtrl,
  adminVerifyPropertyCtrl,
} from '../controllers/admin.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { requireRoles } from '../middleware/role.middleware.js';
import { PLATFORM_ROLES, ROLES } from '../constants/index.js';

const router = Router();
const adminGuard = [requireAuth, requireRoles(...PLATFORM_ROLES)];

router.get('/admin/overview', ...adminGuard, adminOverviewCtrl);
router.get('/admin/team', ...adminGuard, adminTeamListCtrl);
router.post('/admin/team', ...adminGuard, requireRoles(ROLES.SUPER_ADMIN, ROLES.PLATFORM_MANAGER), adminCreateTeamCtrl);
router.get('/admin/resources/:resource', ...adminGuard, adminResourceListCtrl);
router.get('/admin/reports/:resource', ...adminGuard, adminExportReportCtrl);

router.post('/admin/verifications/:verificationId/decide', ...adminGuard, adminVerifyPropertyCtrl);
router.patch('/admin/organizations/:organizationId', ...adminGuard, adminUpdateOrganizationStatusCtrl);
router.patch('/admin/properties/:propertyId', ...adminGuard, adminUpdatePropertyStatusCtrl);
router.patch('/admin/users/:userId/status', ...adminGuard, adminSuspendUserCtrl);
router.post('/admin/catalog/:kind', ...adminGuard, adminCreateCatalogCtrl);
router.patch('/admin/plans/:planId', ...adminGuard, adminUpdatePlanCtrl);
router.post('/admin/commissions/invoice', ...adminGuard, adminGenerateCommissionInvoiceCtrl);
router.post('/settlements', ...adminGuard, adminCreateSettlementCtrl);
router.patch('/admin/reviews/:reviewId', ...adminGuard, adminModerateReviewCtrl);
router.patch('/admin/support/:ticketId', ...adminGuard, adminUpdateTicketCtrl);
router.patch('/admin/leads/:leadId', ...adminGuard, adminUpdateLeadCtrl);
router.post('/admin/settings', ...adminGuard, requireRoles(ROLES.SUPER_ADMIN, ROLES.PLATFORM_MANAGER), adminUpsertSettingCtrl);

export default router;
