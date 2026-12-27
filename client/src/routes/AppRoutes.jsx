import { Suspense, lazy } from 'react';
import { Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import CustomerLayout from '../layouts/CustomerLayout';
import AuthLayout from '../layouts/AuthLayout';
import OwnerLayout from '../layouts/OwnerLayout';
import SuperAdminLayout from '../layouts/SuperAdminLayout';
import ProtectedRoute from './ProtectedRoute';
import RoleRoute from './RoleRoute';
import { PageSkeleton } from '../components/common/StateFeedback';
import SplashOnboarding from '../components/common/SplashOnboarding';
import { useAppStore } from '../store/useAppStore';

// Lazy-loaded pages across portals
const LoginPage = lazy(() => import('../pages/auth/LoginPage'));
const RegisterPage = lazy(() => import('../pages/auth/RegisterPage'));
const OwnerRegisterPage = lazy(() => import('../pages/auth/OwnerRegisterPage'));
const VerifyOtpPage = lazy(() => import('../pages/auth/VerifyOtpPage'));
const GoogleCallbackPage = lazy(() => import('../pages/auth/GoogleCallbackPage'));
const ForgotPasswordPage = lazy(() =>
  import('../pages/auth/ForgotResetPages').then((m) => ({ default: m.ForgotPasswordPage }))
);
const ResetPasswordPage = lazy(() =>
  import('../pages/auth/ForgotResetPages').then((m) => ({ default: m.ResetPasswordPage }))
);

const HomePage = lazy(() => import('../pages/public/HomePage'));
const ExplorePage = lazy(() => import('../pages/public/ExplorePage'));
const PropertyDetailsPage = lazy(() => import('../pages/public/PropertyDetailsPage'));
const StaticInfoPage = lazy(() =>
  import('../pages/public/InfoPages').then((m) => ({ default: m.StaticInfoPage }))
);
const PartnerWithUsPage = lazy(() =>
  import('../pages/public/InfoPages').then((m) => ({ default: m.PartnerWithUsPage }))
);

const BedBookingPage = lazy(() => import('../pages/customer/BedBookingPage'));
const MyBookingsPage = lazy(() => import('../pages/customer/MyBookingsPage'));
const BookingDetailPage = lazy(() => import('../pages/customer/BookingDetailPage'));
const ProfilePage = lazy(() =>
  import('../pages/customer/ProfilePages').then((m) => ({ default: m.ProfilePage }))
);
const SavedStaysPage = lazy(() =>
  import('../pages/customer/ProfilePages').then((m) => ({ default: m.SavedStaysPage }))
);
const NotificationsPage = lazy(() =>
  import('../pages/customer/ProfilePages').then((m) => ({ default: m.NotificationsPage }))
);
const SupportPage = lazy(() =>
  import('../pages/customer/ProfilePages').then((m) => ({ default: m.SupportPage }))
);
const OffersDealsPage = lazy(() =>
  import('../pages/customer/ProfileFeaturePages').then((m) => ({ default: m.OffersDealsPage }))
);
const ReferAndEarnPage = lazy(() =>
  import('../pages/customer/ProfileFeaturePages').then((m) => ({ default: m.ReferAndEarnPage }))
);

const MyStayPage = lazy(() => import('../pages/resident/MyStayPage'));
const ResidentPaymentsPage = lazy(() => import('../pages/resident/ResidentPaymentsPage'));
const FoodRsvpPage = lazy(() => import('../pages/resident/FoodRsvpPage'));
const ComplaintsPage = lazy(() =>
  import('../pages/resident/ComplaintsAndServicesPage').then((m) => ({ default: m.ComplaintsPage }))
);
const ServiceRequestPage = lazy(() =>
  import('../pages/resident/ComplaintsAndServicesPage').then((m) => ({ default: m.ServiceRequestPage }))
);
const CommunityPage = lazy(() => import('../pages/resident/CommunityPage'));
const ExtendStayPage = lazy(() =>
  import('../pages/resident/ExtendAndCheckoutPages').then((m) => ({ default: m.ExtendStayPage }))
);
const CheckoutNoticePage = lazy(() =>
  import('../pages/resident/ExtendAndCheckoutPages').then((m) => ({ default: m.CheckoutNoticePage }))
);
const AnnouncementsAndHistoryPage = lazy(() =>
  import('../pages/resident/ExtendAndCheckoutPages').then((m) => ({ default: m.AnnouncementsAndHistoryPage }))
);
const ResidentIdPage = lazy(() =>
  import('../pages/resident/ResidentLifecyclePages').then((m) => ({ default: m.ResidentIdPage }))
);
const MoveInPrepPage = lazy(() =>
  import('../pages/resident/ResidentLifecyclePages').then((m) => ({ default: m.MoveInPrepPage }))
);
const StayDocumentsPage = lazy(() =>
  import('../pages/resident/ResidentLifecyclePages').then((m) => ({ default: m.StayDocumentsPage }))
);
const LeaveAndVisitorsPage = lazy(() =>
  import('../pages/resident/ResidentLifecyclePages').then((m) => ({ default: m.LeaveAndVisitorsPage }))
);
const JoinPropertyPage = lazy(() =>
  import('../pages/resident/ResidentLifecyclePages').then((m) => ({ default: m.JoinPropertyPage }))
);

const OwnerDashboardPage = lazy(() => import('../pages/owner/OwnerDashboardPage'));
const OwnerBrandsPage = lazy(() =>
  import('../pages/owner/OwnerPropertiesPage').then((m) => ({ default: m.OwnerBrandsPage }))
);
const OwnerPropertiesPage = lazy(() =>
  import('../pages/owner/OwnerPropertiesPage').then((m) => ({ default: m.OwnerPropertiesPage }))
);
const OwnerInventoryPage = lazy(() => import('../pages/owner/OwnerInventoryPage'));
const OwnerBookingsPage = lazy(() =>
  import('../pages/owner/OwnerBookingsAndResidentsPage').then((m) => ({ default: m.OwnerBookingsPage }))
);
const OwnerResidentsPage = lazy(() =>
  import('../pages/owner/OwnerBookingsAndResidentsPage').then((m) => ({ default: m.OwnerResidentsPage }))
);
const OwnerRentPage = lazy(() =>
  import('../pages/owner/OwnerRentAndExpensesPage').then((m) => ({ default: m.OwnerRentPage }))
);
const OwnerExpensesPage = lazy(() =>
  import('../pages/owner/OwnerRentAndExpensesPage').then((m) => ({ default: m.OwnerExpensesPage }))
);
const OwnerFoodPage = lazy(() =>
  import('../pages/owner/OwnerOperationsPages').then((m) => ({ default: m.OwnerFoodPage }))
);
const OwnerComplaintsPage = lazy(() =>
  import('../pages/owner/OwnerOperationsPages').then((m) => ({ default: m.OwnerComplaintsPage }))
);
const OwnerStaffPage = lazy(() =>
  import('../pages/owner/OwnerOperationsPages').then((m) => ({ default: m.OwnerStaffPage }))
);
const OwnerSubscriptionPage = lazy(() =>
  import('../pages/owner/OwnerOperationsPages').then((m) => ({ default: m.OwnerSubscriptionPage }))
);
const OwnerReportsAndExtrasPage = lazy(() =>
  import('../pages/owner/OwnerOperationsPages').then((m) => ({ default: m.OwnerReportsAndExtrasPage }))
);
const OwnerSettingsPage = lazy(() =>
  import('../pages/owner/OwnerOperationsPages').then((m) => ({ default: m.OwnerSettingsPage }))
);
const OwnerCheckInsPage = lazy(() =>
  import('../pages/owner/OwnerOperationsHubPages').then((m) => ({ default: m.OwnerCheckInsPage }))
);
const OwnerPendingDuesPage = lazy(() =>
  import('../pages/owner/OwnerOperationsHubPages').then((m) => ({ default: m.OwnerPendingDuesPage }))
);
const OwnerDepositsPage = lazy(() =>
  import('../pages/owner/OwnerOperationsHubPages').then((m) => ({ default: m.OwnerDepositsPage }))
);
const OwnerCheckoutsPage = lazy(() =>
  import('../pages/owner/OwnerOperationsHubPages').then((m) => ({ default: m.OwnerCheckoutsPage }))
);
const OwnerPropertyServicesPage = lazy(() =>
  import('../pages/owner/OwnerGrowthAndServicesPages').then((m) => ({ default: m.OwnerPropertyServicesPage }))
);
const OwnerCommunityPage = lazy(() =>
  import('../pages/owner/OwnerGrowthAndServicesPages').then((m) => ({ default: m.OwnerCommunityPage }))
);
const OwnerVacancyPage = lazy(() =>
  import('../pages/owner/OwnerGrowthAndServicesPages').then((m) => ({ default: m.OwnerVacancyPage }))
);
const OwnerFinanceDashboardPage = lazy(() =>
  import('../pages/owner/OwnerGrowthAndServicesPages').then((m) => ({ default: m.OwnerFinanceDashboardPage }))
);
const OwnerPaymentsHistoryPage = lazy(() =>
  import('../pages/owner/OwnerGrowthAndServicesPages').then((m) => ({ default: m.OwnerPaymentsHistoryPage }))
);
const OwnerStaffRolesPage = lazy(() =>
  import('../pages/owner/OwnerGrowthAndServicesPages').then((m) => ({ default: m.OwnerStaffRolesPage }))
);

const AdminDashboardPage = lazy(() => import('../pages/superadmin/AdminDashboardPage'));
const AdminOwnersPage = lazy(() =>
  import('../pages/superadmin/AdminDirectoryPages').then((m) => ({ default: m.AdminOwnersPage }))
);
const AdminBrandsPage = lazy(() =>
  import('../pages/superadmin/AdminDirectoryPages').then((m) => ({ default: m.AdminBrandsPage }))
);
const AdminPropertiesPage = lazy(() =>
  import('../pages/superadmin/AdminDirectoryPages').then((m) => ({ default: m.AdminPropertiesPage }))
);
const AdminUsersDirectoryPage = lazy(() =>
  import('../pages/superadmin/AdminDirectoryPages').then((m) => ({ default: m.AdminUsersDirectoryPage }))
);
const AdminBookingsPage = lazy(() =>
  import('../pages/superadmin/AdminBillingAndBookingsPages').then((m) => ({ default: m.AdminBookingsPage }))
);
const AdminPlansPage = lazy(() =>
  import('../pages/superadmin/AdminBillingAndBookingsPages').then((m) => ({ default: m.AdminPlansPage }))
);
const AdminSubscriptionsPage = lazy(() =>
  import('../pages/superadmin/AdminBillingAndBookingsPages').then((m) => ({ default: m.AdminSubscriptionsPage }))
);
const AdminTransactionsPage = lazy(() =>
  import('../pages/superadmin/AdminBillingAndBookingsPages').then((m) => ({ default: m.AdminTransactionsPage }))
);
const AdminRefundsPage = lazy(() =>
  import('../pages/superadmin/AdminBillingAndBookingsPages').then((m) => ({ default: m.AdminRefundsPage }))
);
const AdminCommissionsPage = lazy(() =>
  import('../pages/superadmin/AdminBillingAndBookingsPages').then((m) => ({ default: m.AdminCommissionsPage }))
);
const AdminSettlementsPage = lazy(() =>
  import('../pages/superadmin/AdminBillingAndBookingsPages').then((m) => ({ default: m.AdminSettlementsPage }))
);
const AdminOffersPage = lazy(() =>
  import('../pages/superadmin/AdminGrowAndCatalogPages').then((m) => ({ default: m.AdminOffersPage }))
);
const AdminBannersPage = lazy(() =>
  import('../pages/superadmin/AdminGrowAndCatalogPages').then((m) => ({ default: m.AdminBannersPage }))
);
const AdminLocationsPage = lazy(() =>
  import('../pages/superadmin/AdminGrowAndCatalogPages').then((m) => ({ default: m.AdminLocationsPage }))
);
const AdminCatalogPage = lazy(() =>
  import('../pages/superadmin/AdminGrowAndCatalogPages').then((m) => ({ default: m.AdminCatalogPage }))
);
const AdminSupportPage = lazy(() =>
  import('../pages/superadmin/AdminGrowAndCatalogPages').then((m) => ({ default: m.AdminSupportPage }))
);
const AdminReviewsPage = lazy(() =>
  import('../pages/superadmin/AdminOperationsSuitePages').then((m) => ({ default: m.AdminReviewsPage }))
);
const AdminAuditLogsPage = lazy(() =>
  import('../pages/superadmin/AdminManagementPages').then((m) => ({ default: m.AdminAuditLogsPage }))
);
const AdminVerificationsPage = lazy(() =>
  import('../pages/superadmin/AdminManagementPages').then((m) => ({ default: m.AdminVerificationsPage }))
);
const AdminTeamPage = lazy(() =>
  import('../pages/superadmin/AdminManagementPages').then((m) => ({ default: m.AdminTeamPage }))
);
const AdminSettingsPage = lazy(() =>
  import('../pages/superadmin/AdminManagementPages').then((m) => ({ default: m.AdminSettingsPage }))
);
const AdminReportsPage = lazy(() => import('../pages/superadmin/AdminReportsPage'));
const AdminInventoryMonitorPage = lazy(() =>
  import('../pages/superadmin/AdminInventoryAndFinancePages').then((m) => ({ default: m.AdminInventoryMonitorPage }))
);
const AdminCommissionSettingsPage = lazy(() =>
  import('../pages/superadmin/AdminInventoryAndFinancePages').then((m) => ({ default: m.AdminCommissionSettingsPage }))
);
const AdminFinanceDashboardPage = lazy(() =>
  import('../pages/superadmin/AdminInventoryAndFinancePages').then((m) => ({ default: m.AdminFinanceDashboardPage }))
);
const AdminCommunityModerationPage = lazy(() =>
  import('../pages/superadmin/AdminOperationsSuitePages').then((m) => ({ default: m.AdminCommunityModerationPage }))
);
const AdminOwnerLeadsPage = lazy(() =>
  import('../pages/superadmin/AdminOperationsSuitePages').then((m) => ({ default: m.AdminOwnerLeadsPage }))
);
const AdminNotificationsPage = lazy(() =>
  import('../pages/superadmin/AdminOperationsSuitePages').then((m) => ({ default: m.AdminNotificationsPage }))
);
const AdminContentCmsPage = lazy(() =>
  import('../pages/superadmin/AdminOperationsSuitePages').then((m) => ({ default: m.AdminContentCmsPage }))
);
const AdminRolesPermissionsPage = lazy(() =>
  import('../pages/superadmin/AdminOperationsSuitePages').then((m) => ({ default: m.AdminRolesPermissionsPage }))
);

const ForbiddenPage = lazy(() =>
  import('../pages/errors/ErrorPages').then((m) => ({ default: m.ForbiddenPage }))
);
const NotFoundPage = lazy(() =>
  import('../pages/errors/ErrorPages').then((m) => ({ default: m.NotFoundPage }))
);

const OWNER_ROLES = [
  'OWNER',
  'PROPERTY_MANAGER',
  'WARDEN',
  'ACCOUNTANT',
  'KITCHEN_STAFF',
  'HOUSEKEEPING_STAFF',
  'MAINTENANCE_STAFF',
];

const ADMIN_ROLES = [
  'SUPER_ADMIN',
  'PLATFORM_MANAGER',
  'PLATFORM_SALES',
  'PLATFORM_ONBOARDING',
  'PLATFORM_OPERATIONS',
  'PLATFORM_SUPPORT',
  'PLATFORM_FINANCE',
];

function SplashRouteView() {
  const navigate = useNavigate();
  const completeOnboarding = useAppStore((s) => s.completeOnboarding);
  return (
    <SplashOnboarding
      onComplete={() => {
        completeOnboarding();
        navigate('/', { replace: true });
      }}
    />
  );
}

export default function AppRoutes() {
  return (
    <Suspense fallback={<div className="max-w-5xl mx-auto p-6"><PageSkeleton rows={4} /></div>}>
      <Routes>
        <Route path="/splash" element={<SplashRouteView />} />
        <Route path="/auth/google/callback" element={<GoogleCallbackPage />} />

        {/* Auth Routes */}
        <Route element={<AuthLayout />}>
          <Route path="/login" element={<LoginPage portal="CUSTOMER" />} />
          <Route path="/owner/login" element={<LoginPage portal="OWNER" />} />
          <Route path="/admin/login" element={<LoginPage portal="ADMIN" />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/owner/register" element={<OwnerRegisterPage />} />
          <Route path="/verify-otp" element={<VerifyOtpPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
        </Route>

        {/* Customer & Resident & Public Portal */}
        <Route element={<CustomerLayout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/explore" element={<ExplorePage />} />
          <Route path="/search" element={<ExplorePage />} />
          <Route path="/offers" element={<OffersDealsPage />} />
          <Route path="/refer-earn" element={<ReferAndEarnPage />} />
          <Route path="/properties/:slug" element={<PropertyDetailsPage />} />
          <Route path="/partner-with-us" element={<PartnerWithUsPage />} />
          <Route path="/owner/plans" element={<PartnerWithUsPage />} />
          <Route
            path="/about"
            element={
              <StaticInfoPage
                title="About Hostelzzz"
                subtitle="Book • Stay • Manage — Building India's trusted digital infrastructure for shared living."
                sections={[
                  { heading: 'Our Mission', body: 'Hostelzzz unites marketplace bed discovery, transparent digital payments, resident stay management, and property owner operations in one connected platform.' },
                  { heading: 'Verified Properties', body: 'Every verified Hostel, PG, and Co-Living space undergoes document review, safety verification, and maintains real-time bed-level inventory.' },
                  { heading: 'All-in-One Resident Experience', body: 'From digital rent invoices and meal RSVPs to instant maintenance tracking and resident communities, My Stay simplifies every day of shared living.' },
                ]}
              />
            }
          />
          <Route
            path="/contact"
            element={
              <StaticInfoPage
                title="Contact Hostelzzz"
                subtitle="24/7 Resident & Owner Support in Hyderabad, Bengaluru, Pune & Chennai."
                sections={[
                  { heading: 'Support Desk', body: 'Email: support@hostelzzz.in • Helpline: +91 40 4800 9900 (Mon–Sun, 8 AM – 10 PM IST).' },
                  { heading: 'Corporate Office', body: 'Deccan Tech Park, Plot 24, HITEC City, Hyderabad, Telangana 500081.' },
                ]}
              />
            }
          />
          <Route
            path="/help"
            element={
              <StaticInfoPage
                title="Help & FAQ"
                subtitle="Answers on bed holds, security deposits, meal RSVPs & checkout notices."
                sections={[
                  { heading: 'How does bed locking work?', body: 'When you select a bed and submit a booking request, the bed is held atomically so no other user can double-book it while awaiting confirmation.' },
                  { heading: 'When does My Stay activate?', body: 'My Stay unlocks automatically once the property owner checks you into your allocated bed.' },
                  { heading: 'How do Meal RSVPs and Rent Receipts work?', body: 'Respond Yes/No/Maybe before kitchen cutoff under Food Menu, and download verified digital receipts under My Payments.' },
                ]}
              />
            }
          />
          <Route
            path="/faq"
            element={<Navigate to="/help" replace />}
          />
          <Route
            path="/terms"
            element={
              <StaticInfoPage
                title="Terms & Conditions"
                subtitle="Platform terms governing bookings, residencies, and partner subscriptions."
                sections={[
                  { heading: 'Bookings & Verification', body: 'All bookings are subject to owner acceptance and configured property payment rules.' },
                  { heading: 'House Rules & Conduct', body: 'Residents agree to abide by the property biometric access hours, visitor policies, and shared community decorum.' },
                  { heading: 'Payments & Checkout Notice', body: 'Monthly rent invoices are due on configured billing dates; deposit refunds settle against verified checkout notice terms.' },
                ]}
              />
            }
          />
          <Route
            path="/privacy"
            element={
              <StaticInfoPage
                title="Privacy Policy"
                subtitle="How Hostelzzz protects resident identity documents and personal data."
                sections={[
                  { heading: 'Private Access Controls', body: 'Resident KYC files and property Wi-Fi credentials are strictly restricted to authorized active residents and property staff.' },
                  { heading: 'Payment Security', body: 'Hostelzzz never stores raw credit/debit card numbers or CVV values; online payments use tokenized checkout verification.' },
                  { heading: 'Data Deletion & Retention', body: 'Upon approved checkout, private property channels revoke automatically while tax/rent receipts remain safely accessible.' },
                ]}
              />
            }
          />
          <Route
            path="/cancellation-policy"
            element={
              <StaticInfoPage
                title="Cancellation & Refund Policy"
                subtitle="Clear, configurable advance refund timelines."
                sections={[
                  { heading: 'Standard Refund Window', body: 'Unless overridden by the property policy, advance cancellations made 72+ hours prior to move-in are eligible for full refund review.' },
                ]}
              />
            }
          />

          {/* Protected Customer Routes */}
          <Route path="/booking/:propertyId/select-bed" element={<ProtectedRoute><BedBookingPage /></ProtectedRoute>} />
          <Route path="/booking/:bookingId/checkout" element={<ProtectedRoute><BookingDetailPage /></ProtectedRoute>} />
          <Route path="/booking/:bookingId/success" element={<ProtectedRoute><BookingDetailPage /></ProtectedRoute>} />
          <Route path="/bookings" element={<ProtectedRoute><MyBookingsPage /></ProtectedRoute>} />
          <Route path="/bookings/:bookingId" element={<ProtectedRoute><BookingDetailPage /></ProtectedRoute>} />
          <Route path="/bookings/:bookingId/move-in" element={<ProtectedRoute><MoveInPrepPage /></ProtectedRoute>} />
          <Route path="/saved-stays" element={<ProtectedRoute><SavedStaysPage /></ProtectedRoute>} />
          <Route path="/notifications" element={<ProtectedRoute><NotificationsPage /></ProtectedRoute>} />
          <Route path="/support" element={<ProtectedRoute><SupportPage /></ProtectedRoute>} />
          <Route path="/profile" element={<ProtectedRoute><ProfilePage initialSection="overview" /></ProtectedRoute>} />
          <Route path="/profile/edit" element={<ProtectedRoute><ProfilePage initialSection="edit" /></ProtectedRoute>} />
          <Route path="/profile/addresses" element={<ProtectedRoute><ProfilePage initialSection="addresses" /></ProtectedRoute>} />
          <Route path="/profile/payment-methods" element={<ProtectedRoute><ProfilePage initialSection="payment-methods" /></ProtectedRoute>} />
          <Route path="/profile/settings" element={<ProtectedRoute><ProfilePage initialSection="settings" /></ProtectedRoute>} />
          <Route path="/profile/privacy" element={<ProtectedRoute><ProfilePage initialSection="privacy" /></ProtectedRoute>} />

          {/* Protected Resident My Stay Routes */}
          <Route path="/my-stay" element={<ProtectedRoute><MyStayPage /></ProtectedRoute>} />
          <Route path="/my-stay/details" element={<ProtectedRoute><MyStayPage /></ProtectedRoute>} />
          <Route path="/my-stay/rent" element={<ProtectedRoute><ResidentPaymentsPage /></ProtectedRoute>} />
          <Route path="/my-stay/payments" element={<ProtectedRoute><ResidentPaymentsPage /></ProtectedRoute>} />
          <Route path="/my-stay/food-menu" element={<ProtectedRoute><FoodRsvpPage /></ProtectedRoute>} />
          <Route path="/my-stay/meal-rsvp" element={<ProtectedRoute><FoodRsvpPage /></ProtectedRoute>} />
          <Route path="/my-stay/complaints" element={<ProtectedRoute><ComplaintsPage /></ProtectedRoute>} />
          <Route path="/my-stay/complaints/:id" element={<ProtectedRoute><ComplaintsPage /></ProtectedRoute>} />
          <Route path="/my-stay/laundry" element={<ProtectedRoute><ServiceRequestPage defaultType="LAUNDRY" pageTitle="Laundry Service" /></ProtectedRoute>} />
          <Route path="/my-stay/housekeeping" element={<ProtectedRoute><ServiceRequestPage defaultType="HOUSEKEEPING" pageTitle="Housekeeping Requests" /></ProtectedRoute>} />
          <Route path="/my-stay/maintenance" element={<ProtectedRoute><ServiceRequestPage defaultType="MAINTENANCE" pageTitle="Maintenance Requests" /></ProtectedRoute>} />
          <Route path="/my-stay/announcements" element={<ProtectedRoute><AnnouncementsAndHistoryPage mode="announcements" /></ProtectedRoute>} />
          <Route path="/my-stay/history" element={<ProtectedRoute><AnnouncementsAndHistoryPage mode="history" /></ProtectedRoute>} />
          <Route path="/my-stay/community" element={<ProtectedRoute><CommunityPage /></ProtectedRoute>} />
          <Route path="/my-stay/extend" element={<ProtectedRoute><ExtendStayPage /></ProtectedRoute>} />
          <Route path="/my-stay/checkout" element={<ProtectedRoute><CheckoutNoticePage /></ProtectedRoute>} />
          <Route path="/my-stay/resident-id" element={<ProtectedRoute><ResidentIdPage /></ProtectedRoute>} />
          <Route path="/my-stay/documents" element={<ProtectedRoute><StayDocumentsPage /></ProtectedRoute>} />
          <Route path="/my-stay/leave-visitors" element={<ProtectedRoute><LeaveAndVisitorsPage /></ProtectedRoute>} />
          <Route path="/my-stay/join" element={<ProtectedRoute><JoinPropertyPage /></ProtectedRoute>} />
        </Route>

        {/* Property Owner Portal */}
        <Route
          path="/owner"
          element={
            <ProtectedRoute loginPath="/owner/login">
              <RoleRoute allowedRoles={OWNER_ROLES}>
                <OwnerLayout />
              </RoleRoute>
            </ProtectedRoute>
          }
        >
          <Route index element={<Navigate to="/owner/dashboard" replace />} />
          <Route path="dashboard" element={<OwnerDashboardPage />} />
          <Route path="brands" element={<OwnerBrandsPage />} />
          <Route path="properties" element={<OwnerPropertiesPage />} />
          <Route path="properties/:id" element={<OwnerPropertiesPage />} />
          <Route path="inventory" element={<OwnerInventoryPage />} />
          <Route path="rooms" element={<OwnerInventoryPage />} />
          <Route path="beds" element={<OwnerInventoryPage />} />
          <Route path="bookings" element={<OwnerBookingsPage />} />
          <Route path="check-ins" element={<OwnerCheckInsPage />} />
          <Route path="residents" element={<OwnerResidentsPage />} />
          <Route path="residents/:id" element={<OwnerResidentsPage />} />
          <Route path="checkouts" element={<OwnerCheckoutsPage />} />
          <Route path="rent" element={<OwnerRentPage />} />
          <Route path="collections" element={<OwnerRentPage />} />
          <Route path="dues" element={<OwnerPendingDuesPage />} />
          <Route path="deposits" element={<OwnerDepositsPage />} />
          <Route path="payments" element={<OwnerPaymentsHistoryPage />} />
          <Route path="finance" element={<OwnerFinanceDashboardPage />} />
          <Route path="vacancy" element={<OwnerVacancyPage />} />
          <Route path="food" element={<OwnerFoodPage />} />
          <Route path="meal-rsvp" element={<OwnerFoodPage />} />
          <Route path="food-analytics" element={<OwnerFoodPage />} />
          <Route path="complaints" element={<OwnerComplaintsPage />} />
          <Route path="service-requests" element={<OwnerComplaintsPage />} />
          <Route path="property-services" element={<OwnerPropertyServicesPage />} />
          <Route path="staff" element={<OwnerStaffPage />} />
          <Route path="staff-attendance" element={<OwnerStaffPage />} />
          <Route path="roles" element={<OwnerStaffRolesPage />} />
          <Route path="expenses" element={<OwnerExpensesPage />} />
          <Route path="offers" element={<OwnerReportsAndExtrasPage mode="offers" />} />
          <Route path="announcements" element={<OwnerReportsAndExtrasPage mode="announcements" />} />
          <Route path="community" element={<OwnerCommunityPage />} />
          <Route path="reports" element={<OwnerReportsAndExtrasPage mode="reports" />} />
          <Route path="subscription" element={<OwnerSubscriptionPage />} />
          <Route path="commissions" element={<OwnerSubscriptionPage />} />
          <Route path="settings" element={<OwnerSettingsPage />} />
        </Route>

        {/* Hostelzzz Super Admin Portal */}
        <Route
          path="/admin"
          element={
            <ProtectedRoute loginPath="/admin/login">
              <RoleRoute allowedRoles={ADMIN_ROLES}>
                <SuperAdminLayout />
              </RoleRoute>
            </ProtectedRoute>
          }
        >
          <Route index element={<Navigate to="/admin/dashboard" replace />} />
          <Route path="dashboard" element={<AdminDashboardPage />} />
          <Route path="owners" element={<AdminOwnersPage />} />
          <Route path="brands" element={<AdminBrandsPage />} />
          <Route path="properties" element={<AdminPropertiesPage />} />
          <Route path="verifications" element={<AdminVerificationsPage />} />
          <Route path="inventory" element={<AdminInventoryMonitorPage />} />
          <Route path="customers" element={<AdminUsersDirectoryPage defaultTab="all" />} />
          <Route path="residents" element={<AdminUsersDirectoryPage defaultTab="residents" />} />
          <Route path="bookings" element={<AdminBookingsPage />} />
          <Route path="plans" element={<AdminPlansPage />} />
          <Route path="subscriptions" element={<AdminSubscriptionsPage />} />
          <Route path="commission-settings" element={<AdminCommissionSettingsPage />} />
          <Route path="commissions" element={<AdminCommissionsPage />} />
          <Route path="settlements" element={<AdminSettlementsPage />} />
          <Route path="finance" element={<AdminFinanceDashboardPage />} />
          <Route path="transactions" element={<AdminTransactionsPage />} />
          <Route path="refunds" element={<AdminRefundsPage />} />
          <Route path="locations" element={<AdminLocationsPage />} />
          <Route path="categories" element={<AdminCatalogPage defaultTab="categories" />} />
          <Route path="amenities" element={<AdminCatalogPage defaultTab="amenities" />} />
          <Route path="banners" element={<AdminBannersPage />} />
          <Route path="content" element={<AdminContentCmsPage />} />
          <Route path="offers" element={<AdminOffersPage />} />
          <Route path="reviews" element={<AdminReviewsPage />} />
          <Route path="support" element={<AdminSupportPage />} />
          <Route path="community-moderation" element={<AdminCommunityModerationPage />} />
          <Route path="leads" element={<AdminOwnerLeadsPage />} />
          <Route path="notifications" element={<AdminNotificationsPage />} />
          <Route path="team" element={<AdminTeamPage />} />
          <Route path="roles" element={<AdminRolesPermissionsPage />} />
          <Route path="reports" element={<AdminReportsPage />} />
          <Route path="audit-logs" element={<AdminAuditLogsPage />} />
          <Route path="settings" element={<AdminSettingsPage />} />
        </Route>

        <Route path="/403" element={<ForbiddenPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Suspense>
  );
}
