import { Router } from 'express';
import {
  addOwnerComplaintCommentCtrl,
  adjustRentInvoiceCtrl,
  bulkCreateRoomsCtrl,
  cancelOwnerHoldCtrl,
  cancelSubscriptionAutoPayCtrl,
  changeSubscriptionPlanCtrl,
  checkInBookingCtrl,
  completeCheckoutCtrl,
  confirmPropertyMobileOtpCtrl,
  createAnnouncementCtrl,
  createBrandCtrl,
  createBuildingCtrl,
  createExpenseCtrl,
  createFloorCtrl,
  createOwnerOfferCtrl,
  createPropertyCtrl,
  createRoomCtrl,
  createStaffCtrl,
  decideExtensionCtrl,
  decideOwnerBookingCtrl,
  decideOwnerCommunityReportCtrl,
  deleteAnnouncementCtrl,
  deleteOwnerPropertyCtrl,
  exportOwnerReportCtrl,
  extendOwnerHoldCtrl,
  generateRentInvoicesCtrl,
  getInventoryTreeCtrl,
  getOwnerComplaintDetailCtrl,
  getOwnerSettingsCtrl,
  listAnnouncementsCtrl,
  listBrandsCtrl,
  listDepositsCtrl,
  listExpensesCtrl,
  listOwnerBookingsCtrl,
  listOwnerComplaintsCtrl,
  listOwnerHoldsCtrl,
  listOwnerLeadsCtrl,
  listOwnerNotificationsCtrl,
  listOwnerOffersCtrl,
  listOwnerResidentsCtrl,
  listPropertiesCtrl,
  listRentAndCollectionsCtrl,
  listStaffCtrl,
  listStaffRolesCtrl,
  markAttendanceCtrl,
  markOwnerHoldJoinedCtrl,
  markOwnerNotificationReadCtrl,
  ownerCommunityCtrl,
  ownerDashboardCtrl,
  ownerFinanceCtrl,
  ownerFoodDashboardCtrl,
  ownerSubscriptionCtrl,
  ownerVacancyCtrl,
  postOwnerCommunityMessageCtrl,
  recordMealProductionCtrl,
  recordSalaryCtrl,
  remindRentInvoiceCtrl,
  removeOwnerCommunityMessageCtrl,
  requestPropertyMobileOtpCtrl,
  settleDepositRefundCtrl,
  submitVerificationCtrl,
  togglePinOwnerCommunityMessageCtrl,
  transferResidentCtrl,
  updateAnnouncementCtrl,
  updateBedCtrl,
  updateBrandCtrl,
  updateOwnerComplaintCtrl,
  updateOwnerLeadCtrl,
  updateOwnerOfferCtrl,
  updateOwnerSettingsCtrl,
  updatePropertyCtrl,
  updateRoomCtrl,
  updateServiceRequestCtrl,
  updateStaffCtrl,
  upsertFoodMenuCtrl,
  upsertStaffRoleCtrl,
  verifySubscriptionAutoPayCtrl,
  walkInResidentCtrl,
} from '../controllers/owner.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { requireTenantContext } from '../middleware/tenant.middleware.js';
import { requirePermission } from '../middleware/permission.middleware.js';
import {
  enforceSubscriptionLimit,
  requireSubscriptionEntitlement,
} from '../middleware/subscription.middleware.js';
import { validate } from '../middleware/validation.middleware.js';
import {
  bulkCreateRoomsSchema,
  createExpenseSchema,
  createFoodMenuSchema,
  createPropertySchema,
  createRoomSchema,
  createStaffSchema,
} from '../validators/schemas.js';

const router = Router();
const withTenant = [requireAuth, requireTenantContext];

router.get('/owner/dashboard', ...withTenant, requirePermission('owner:dashboard'), ownerDashboardCtrl);
router.get('/organizations/current', ...withTenant, (req, res) =>
  res.json({ success: true, message: 'Current organization context', data: req.tenant, meta: {} })
);

router.get('/brands', ...withTenant, requirePermission('owner:properties'), listBrandsCtrl);
router.post('/brands', ...withTenant, requirePermission('owner:properties'), createBrandCtrl);
router.patch('/brands/:brandId', ...withTenant, requirePermission('owner:properties'), updateBrandCtrl);

router.get('/owner/properties', ...withTenant, requirePermission('owner:properties'), listPropertiesCtrl);
router.post(
  '/owner/properties',
  ...withTenant,
  requirePermission('owner:properties'),
  enforceSubscriptionLimit('property'),
  validate({ body: createPropertySchema }),
  createPropertyCtrl
);
router.patch('/owner/properties/:propertyId', ...withTenant, requirePermission('owner:properties'), updatePropertyCtrl);
router.delete('/owner/properties/:propertyId', ...withTenant, requirePermission('owner:properties'), deleteOwnerPropertyCtrl);
router.post('/owner/properties/:propertyId/verify-mobile/request', ...withTenant, requirePermission('owner:properties'), requestPropertyMobileOtpCtrl);
router.post('/owner/properties/:propertyId/verify-mobile/confirm', ...withTenant, requirePermission('owner:properties'), confirmPropertyMobileOtpCtrl);
router.patch('/owner/properties/:propertyId/services', ...withTenant, requirePermission('owner:properties'), updatePropertyCtrl);
router.post('/owner/properties/:propertyId/verify', ...withTenant, requirePermission('owner:properties'), submitVerificationCtrl);
router.get('/owner/vacancy', ...withTenant, requirePermission('owner:inventory'), requireSubscriptionEntitlement('floorBedVacancy'), ownerVacancyCtrl);
router.get('/owner/leads', ...withTenant, requirePermission('owner:dashboard'), requireSubscriptionEntitlement('leads'), listOwnerLeadsCtrl);
router.patch('/owner/leads/:leadId', ...withTenant, requirePermission('owner:dashboard'), requireSubscriptionEntitlement('leads'), updateOwnerLeadCtrl);
router.get('/owner/notifications', ...withTenant, requirePermission('owner:dashboard'), listOwnerNotificationsCtrl);
router.patch('/owner/notifications/:id/read', ...withTenant, requirePermission('owner:dashboard'), markOwnerNotificationReadCtrl);

router.get('/owner/holds', ...withTenant, requirePermission('owner:bookings'), requireSubscriptionEntitlement('requestHold'), listOwnerHoldsCtrl);
router.post('/owner/holds/:holdId/cancel', ...withTenant, requirePermission('owner:bookings'), requireSubscriptionEntitlement('requestHold'), cancelOwnerHoldCtrl);
router.post('/owner/holds/:holdId/extend', ...withTenant, requirePermission('owner:bookings'), requireSubscriptionEntitlement('requestHold'), extendOwnerHoldCtrl);
router.post('/owner/holds/:holdId/mark-joined', ...withTenant, requirePermission('owner:bookings'), requireSubscriptionEntitlement('requestHold'), markOwnerHoldJoinedCtrl);

router.get('/owner/properties/:propertyId/inventory', ...withTenant, requirePermission('owner:inventory'), getInventoryTreeCtrl);
router.post('/buildings/:propertyId', ...withTenant, requirePermission('owner:inventory'), createBuildingCtrl);
router.post('/floors/:propertyId', ...withTenant, requirePermission('owner:inventory'), createFloorCtrl);
router.post(
  '/rooms/:propertyId',
  ...withTenant,
  requirePermission('owner:inventory'),
  enforceSubscriptionLimit('bed'),
  validate({ body: createRoomSchema }),
  createRoomCtrl
);
router.post(
  '/rooms/:propertyId/bulk',
  ...withTenant,
  requirePermission('owner:inventory'),
  requireSubscriptionEntitlement('floorBedVacancy'),
  enforceSubscriptionLimit('bed'),
  validate({ body: bulkCreateRoomsSchema }),
  bulkCreateRoomsCtrl
);
router.patch('/rooms/:roomId', ...withTenant, requirePermission('owner:inventory'), updateRoomCtrl);
router.patch('/beds/:bedId', ...withTenant, requirePermission('owner:inventory'), updateBedCtrl);

router.get('/owner/bookings', ...withTenant, requirePermission('owner:bookings'), listOwnerBookingsCtrl);
router.post('/owner/bookings/:bookingId/decide', ...withTenant, requirePermission('owner:bookings'), decideOwnerBookingCtrl);
router.post('/owner/bookings/:bookingId/check-in', ...withTenant, requirePermission('owner:bookings'), checkInBookingCtrl);

router.get('/residents', ...withTenant, requirePermission('owner:residents'), requireSubscriptionEntitlement('residents'), listOwnerResidentsCtrl);
router.post('/residents/walk-in', ...withTenant, requirePermission('owner:residents'), requireSubscriptionEntitlement('residents'), walkInResidentCtrl);
router.post('/residents/stays/:stayId/transfer', ...withTenant, requirePermission('owner:residents'), requireSubscriptionEntitlement('residents'), transferResidentCtrl);
router.post('/residents/extensions/:extensionId/decide', ...withTenant, requirePermission('owner:residents'), requireSubscriptionEntitlement('residents'), decideExtensionCtrl);
router.post('/residents/checkouts/:noticeId/complete', ...withTenant, requirePermission('owner:residents'), requireSubscriptionEntitlement('residents'), completeCheckoutCtrl);

router.get('/owner/rent', ...withTenant, requirePermission('owner:rent'), requireSubscriptionEntitlement('rent'), listRentAndCollectionsCtrl);
router.post(
  '/owner/rent/generate',
  ...withTenant,
  requirePermission('owner:rent'),
  requireSubscriptionEntitlement('rent'),
  generateRentInvoicesCtrl
);
router.patch('/owner/rent/:invoiceId', ...withTenant, requirePermission('owner:rent'), requireSubscriptionEntitlement('rent'), adjustRentInvoiceCtrl);
router.post('/owner/rent/:invoiceId/remind', ...withTenant, requirePermission('owner:rent'), requireSubscriptionEntitlement('rent'), remindRentInvoiceCtrl);
router.get('/owner/deposits', ...withTenant, requirePermission('owner:rent'), requireSubscriptionEntitlement('rent'), listDepositsCtrl);
router.post('/owner/deposits/:depositId/refund', ...withTenant, requirePermission('owner:rent'), requireSubscriptionEntitlement('rent'), settleDepositRefundCtrl);
router.get('/owner/finance', ...withTenant, requirePermission('owner:rent'), requireSubscriptionEntitlement('rent'), ownerFinanceCtrl);

router.get(
  '/owner/food',
  ...withTenant,
  requirePermission('owner:food'),
  requireSubscriptionEntitlement('food'),
  ownerFoodDashboardCtrl
);
router.post(
  '/owner/food/menu',
  ...withTenant,
  requirePermission('owner:food'),
  requireSubscriptionEntitlement('food'),
  validate({ body: createFoodMenuSchema }),
  upsertFoodMenuCtrl
);
router.post(
  '/owner/food/production/:menuId',
  ...withTenant,
  requirePermission('owner:food'),
  requireSubscriptionEntitlement('food'),
  recordMealProductionCtrl
);

router.get('/owner/complaints', ...withTenant, requirePermission('owner:complaints'), requireSubscriptionEntitlement('complaints'), listOwnerComplaintsCtrl);
router.get('/owner/complaints/:complaintId', ...withTenant, requirePermission('owner:complaints'), requireSubscriptionEntitlement('complaints'), getOwnerComplaintDetailCtrl);
router.patch('/owner/complaints/:complaintId', ...withTenant, requirePermission('owner:complaints'), requireSubscriptionEntitlement('complaints'), updateOwnerComplaintCtrl);
router.post('/owner/complaints/:complaintId/comments', ...withTenant, requirePermission('owner:complaints'), requireSubscriptionEntitlement('complaints'), addOwnerComplaintCommentCtrl);
router.patch('/owner/service-requests/:requestId', ...withTenant, requirePermission('owner:complaints'), requireSubscriptionEntitlement('complaints'), updateServiceRequestCtrl);

router.get(
  '/staff',
  ...withTenant,
  requirePermission('owner:staff'),
  requireSubscriptionEntitlement('staffManagement'),
  listStaffCtrl
);
router.post(
  '/staff',
  ...withTenant,
  requirePermission('owner:staff'),
  requireSubscriptionEntitlement('staffManagement'),
  enforceSubscriptionLimit('staff'),
  validate({ body: createStaffSchema }),
  createStaffCtrl
);
router.patch('/staff/:staffId', ...withTenant, requirePermission('owner:staff'), updateStaffCtrl);
router.post('/staff/attendance', ...withTenant, requirePermission('owner:staff'), markAttendanceCtrl);
router.post('/staff/salaries', ...withTenant, requirePermission('owner:staff'), recordSalaryCtrl);
router.get('/owner/roles', ...withTenant, requirePermission('owner:staff'), listStaffRolesCtrl);
router.post('/owner/roles', ...withTenant, requirePermission('owner:staff'), upsertStaffRoleCtrl);

router.get('/expenses', ...withTenant, requirePermission('owner:expenses'), requireSubscriptionEntitlement('expenses'), listExpensesCtrl);
router.post('/expenses', ...withTenant, requirePermission('owner:expenses'), requireSubscriptionEntitlement('expenses'), validate({ body: createExpenseSchema }), createExpenseCtrl);

router.get('/owner/offers', ...withTenant, requirePermission('owner:offers'), listOwnerOffersCtrl);
router.post(
  '/owner/offers',
  ...withTenant,
  requirePermission('owner:offers'),
  requireSubscriptionEntitlement('customOffers'),
  createOwnerOfferCtrl
);
router.patch('/owner/offers/:offerId', ...withTenant, requirePermission('owner:offers'), updateOwnerOfferCtrl);

router.get('/owner/announcements', ...withTenant, requirePermission('owner:announcements'), requireSubscriptionEntitlement('announcements'), listAnnouncementsCtrl);
router.post('/owner/announcements', ...withTenant, requirePermission('owner:announcements'), requireSubscriptionEntitlement('announcements'), createAnnouncementCtrl);
router.patch('/owner/announcements/:announcementId', ...withTenant, requirePermission('owner:announcements'), requireSubscriptionEntitlement('announcements'), updateAnnouncementCtrl);
router.delete('/owner/announcements/:announcementId', ...withTenant, requirePermission('owner:announcements'), requireSubscriptionEntitlement('announcements'), deleteAnnouncementCtrl);
router.get('/owner/settings', ...withTenant, requirePermission('owner:dashboard'), getOwnerSettingsCtrl);
router.patch('/owner/settings', ...withTenant, requirePermission('owner:properties'), updateOwnerSettingsCtrl);
router.get('/owner/community', ...withTenant, requirePermission('owner:announcements'), requireSubscriptionEntitlement('communityChannel'), ownerCommunityCtrl);
router.post('/owner/community/message', ...withTenant, requirePermission('owner:announcements'), requireSubscriptionEntitlement('communityChannel'), postOwnerCommunityMessageCtrl);
router.patch('/owner/community/messages/:messageId/pin', ...withTenant, requirePermission('owner:announcements'), requireSubscriptionEntitlement('communityChannel'), togglePinOwnerCommunityMessageCtrl);
router.delete('/owner/community/messages/:messageId', ...withTenant, requirePermission('owner:announcements'), requireSubscriptionEntitlement('communityChannel'), removeOwnerCommunityMessageCtrl);
router.patch('/owner/community/reports/:reportId', ...withTenant, requirePermission('owner:announcements'), requireSubscriptionEntitlement('communityChannel'), decideOwnerCommunityReportCtrl);

router.get('/subscriptions', ...withTenant, requirePermission('owner:subscription'), ownerSubscriptionCtrl);
router.post('/subscriptions/change', ...withTenant, requirePermission('owner:subscription'), changeSubscriptionPlanCtrl);
router.post('/subscriptions/:subscriptionId/verify-autopay', ...withTenant, requirePermission('owner:subscription'), verifySubscriptionAutoPayCtrl);
router.post('/subscriptions/:subscriptionId/cancel-autopay', ...withTenant, requirePermission('owner:subscription'), cancelSubscriptionAutoPayCtrl);
router.get('/commissions', ...withTenant, requirePermission('owner:commissions'), ownerSubscriptionCtrl);

router.get(
  '/reports/owner/:reportType',
  ...withTenant,
  requirePermission('owner:reports'),
  requireSubscriptionEntitlement('reports'),
  exportOwnerReportCtrl
);

export default router;
