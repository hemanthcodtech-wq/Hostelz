import { Router } from 'express';
import {
  addOwnerComplaintCommentCtrl,
  changeSubscriptionPlanCtrl,
  checkInBookingCtrl,
  completeCheckoutCtrl,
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
  exportOwnerReportCtrl,
  generateRentInvoicesCtrl,
  getInventoryTreeCtrl,
  getOwnerComplaintDetailCtrl,
  listAnnouncementsCtrl,
  listBrandsCtrl,
  listExpensesCtrl,
  listOwnerBookingsCtrl,
  listOwnerComplaintsCtrl,
  listOwnerOffersCtrl,
  listOwnerResidentsCtrl,
  listPropertiesCtrl,
  listRentAndCollectionsCtrl,
  listStaffCtrl,
  markAttendanceCtrl,
  ownerDashboardCtrl,
  ownerFoodDashboardCtrl,
  ownerSubscriptionCtrl,
  recordMealProductionCtrl,
  recordSalaryCtrl,
  submitVerificationCtrl,
  transferResidentCtrl,
  updateBedCtrl,
  updateOwnerComplaintCtrl,
  updatePropertyCtrl,
  updateServiceRequestCtrl,
  upsertFoodMenuCtrl,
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
router.post('/owner/properties/:propertyId/verify', ...withTenant, requirePermission('owner:properties'), submitVerificationCtrl);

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
router.patch('/beds/:bedId', ...withTenant, requirePermission('owner:inventory'), updateBedCtrl);

router.get('/owner/bookings', ...withTenant, requirePermission('owner:bookings'), listOwnerBookingsCtrl);
router.post('/owner/bookings/:bookingId/decide', ...withTenant, requirePermission('owner:bookings'), decideOwnerBookingCtrl);
router.post('/owner/bookings/:bookingId/check-in', ...withTenant, requirePermission('owner:bookings'), checkInBookingCtrl);

router.get('/residents', ...withTenant, requirePermission('owner:residents'), listOwnerResidentsCtrl);
router.post('/residents/walk-in', ...withTenant, requirePermission('owner:residents'), walkInResidentCtrl);
router.post('/residents/stays/:stayId/transfer', ...withTenant, requirePermission('owner:residents'), transferResidentCtrl);
router.post('/residents/extensions/:extensionId/decide', ...withTenant, requirePermission('owner:residents'), decideExtensionCtrl);
router.post('/residents/checkouts/:noticeId/complete', ...withTenant, requirePermission('owner:residents'), completeCheckoutCtrl);

router.get('/owner/rent', ...withTenant, requirePermission('owner:rent'), listRentAndCollectionsCtrl);
router.post(
  '/owner/rent/generate',
  ...withTenant,
  requirePermission('owner:rent'),
  requireSubscriptionEntitlement('automatedRent'),
  generateRentInvoicesCtrl
);

router.get(
  '/owner/food',
  ...withTenant,
  requirePermission('owner:food'),
  requireSubscriptionEntitlement('foodManagement'),
  ownerFoodDashboardCtrl
);
router.post(
  '/owner/food/menu',
  ...withTenant,
  requirePermission('owner:food'),
  requireSubscriptionEntitlement('foodManagement'),
  validate({ body: createFoodMenuSchema }),
  upsertFoodMenuCtrl
);
router.post(
  '/owner/food/production/:menuId',
  ...withTenant,
  requirePermission('owner:food'),
  requireSubscriptionEntitlement('foodManagement'),
  recordMealProductionCtrl
);

router.get('/owner/complaints', ...withTenant, requirePermission('owner:complaints'), listOwnerComplaintsCtrl);
router.get('/owner/complaints/:complaintId', ...withTenant, requirePermission('owner:complaints'), getOwnerComplaintDetailCtrl);
router.patch('/owner/complaints/:complaintId', ...withTenant, requirePermission('owner:complaints'), updateOwnerComplaintCtrl);
router.post('/owner/complaints/:complaintId/comments', ...withTenant, requirePermission('owner:complaints'), addOwnerComplaintCommentCtrl);
router.patch('/owner/service-requests/:requestId', ...withTenant, requirePermission('owner:complaints'), updateServiceRequestCtrl);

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
router.post('/staff/attendance', ...withTenant, requirePermission('owner:staff'), markAttendanceCtrl);
router.post('/staff/salaries', ...withTenant, requirePermission('owner:staff'), recordSalaryCtrl);

router.get('/expenses', ...withTenant, requirePermission('owner:expenses'), listExpensesCtrl);
router.post('/expenses', ...withTenant, requirePermission('owner:expenses'), validate({ body: createExpenseSchema }), createExpenseCtrl);

router.get('/owner/offers', ...withTenant, requirePermission('owner:offers'), listOwnerOffersCtrl);
router.post(
  '/owner/offers',
  ...withTenant,
  requirePermission('owner:offers'),
  requireSubscriptionEntitlement('customOffers'),
  createOwnerOfferCtrl
);

router.get('/owner/announcements', ...withTenant, requirePermission('owner:announcements'), listAnnouncementsCtrl);
router.post('/owner/announcements', ...withTenant, requirePermission('owner:announcements'), createAnnouncementCtrl);

router.get('/subscriptions', ...withTenant, requirePermission('owner:subscription'), ownerSubscriptionCtrl);
router.post('/subscriptions/change', ...withTenant, requirePermission('owner:subscription'), changeSubscriptionPlanCtrl);
router.get('/commissions', ...withTenant, requirePermission('owner:commissions'), ownerSubscriptionCtrl);

router.get(
  '/reports/owner/:reportType',
  ...withTenant,
  requirePermission('owner:reports'),
  requireSubscriptionEntitlement('reportsExport'),
  exportOwnerReportCtrl
);

export default router;
