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

const OwnerLeadsPage = lazy(() => import('../pages/owner/OwnerLeadsPage'));
const OwnerNotificationsPage = lazy(() => import('../pages/owner/OwnerNotificationsPage'));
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
const AdminExpensesAndProfitPage = lazy(() =>
  import('../pages/superadmin/AdminExpensesAndProfitPage')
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
          <Route path="/refer-earn" element={<Navigate to="/profile" replace />} />
          <Route path="/properties/:slug" element={<PropertyDetailsPage />} />
          <Route path="/partner-with-us" element={<PartnerWithUsPage />} />
          <Route path="/owner/plans" element={<PartnerWithUsPage />} />
          <Route
            path="/about"
            element={
              <StaticInfoPage
                slug="about"
                title="About Hostelzzz"
                subtitle="Draft — pending legal review. Book • Stay • Manage — simple, verified shared living."
                sections={[
                  { heading: 'Our Mission', body: 'Hostelzzz makes discovering and running hostels, PGs, and co-living spaces simple and transparent — starting with Visakhapatnam and growing across India.' },
                  { heading: 'Free 3-Hour Holds & Direct Settlements', body: 'Place instant, free 3-hour bed holds (8 AM–9 PM IST). Customers and hostel owners settle rent, advance, and security deposits directly.' },
                  { heading: 'Verified Hostels & Connect (18+)', body: 'Listings marked Verified pass owner KYC, real photo checks, mobile OTP verification, and admin checklists. Connect brings nearby adult users (18+) together safely.' },
                ]}
              />
            }
          />
          <Route
            path="/contact"
            element={
              <StaticInfoPage
                title="Contact Hostelzzz"
                subtitle="Resident & Owner Support — starting in Visakhapatnam, Hyderabad, Bengaluru, Pune & Chennai."
                sections={[
                  { heading: 'Support Desk', body: 'Email: support@hostelzzz.in (Mon–Sun, 8 AM – 10 PM IST).' },
                  { heading: 'Support Tickets', body: 'Reach our support team directly from the Help & Support page inside Hostelzzz.' },
                ]}
              />
            }
          />
          <Route
            path="/help"
            element={
              <StaticInfoPage
                slug="help"
                title="Help & FAQ"
                subtitle="Draft — pending legal review. Answers on free 3-hour bed holds, direct owner payments, leads & Connect."
                sections={[
                  { heading: 'How does the 3-hour bed hold work?', body: 'Pick a bed on a Pro or Elite hostel and tap Request for Hold. The bed is locked free for 3 hours counted between 8 AM and 9 PM IST.' },
                  { heading: 'Do I pay rent, advance, or deposit in the app?', body: 'No. Customers and hostel owners settle advance, security deposit, and monthly rent directly.' },
                  { heading: 'Why log in to view phone numbers or directions?', body: 'When a logged-in customer views a hostel phone number or directions, their name and mobile number are shared with that hostel owner as a lead.' },
                  { heading: 'Who can use Connect?', body: 'Connect is for all nearby adult users (18+) who turn discovery on — not restricted to one hostel.' },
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
                slug="terms"
                title="Terms & Conditions"
                subtitle="Draft — pending legal review. Terms covering free bed holds, direct owner payments, leads, and Connect."
                sections={[
                  { heading: 'Free 3-Hour Bed Holds', body: 'Holds are instant, last 3 hours counted between 8 AM and 9 PM IST, and are free.' },
                  { heading: 'Direct Rent & Deposit Settlement', body: 'Customers and owners settle rent, advance, and security deposits directly. Hostelzzz does not collect customer money.' },
                  { heading: 'Contact Reveal & Owner Leads', body: 'When a logged-in customer checks a hostel phone number or directions, their name and mobile go to that hostel owner as a lead.' },
                  { heading: 'Hostelzzz Connect (Adults 18+)', body: 'Connect is for all nearby adult users who opt into discovery, not limited to one hostel.' },
                ]}
              />
            }
          />
          <Route
            path="/privacy"
            element={
              <StaticInfoPage
                slug="privacy"
                title="Privacy Policy"
                subtitle="Draft — pending legal review. How Hostelzzz protects your phone, rough Connect area, and private documents."
                sections={[
                  { heading: 'Data Shared When Contacting a Hostel', body: 'Your name and mobile number are shared with a hostel owner only when you log in and tap Call or Directions.' },
                  { heading: 'Nearby Connect Privacy', body: 'Discovery is OFF until you switch it on and confirm you are 18+. Only rough areas and approximate distances are shown.' },
                  { heading: 'Account Deletion', body: 'Delete your account anytime from Profile → Manage or delete account.' },
                ]}
              />
            }
          />
          <Route
            path="/cancellation-policy"
            element={<Navigate to="/terms" replace />}
          />
          <Route
            path="/refund-policy"
            element={<Navigate to="/terms" replace />}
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
          <Route path="/support" element={<SupportPage />} />
          <Route path="/profile" element={<ProtectedRoute><ProfilePage initialSection="overview" /></ProtectedRoute>} />
          <Route path="/profile/edit" element={<ProtectedRoute><ProfilePage initialSection="edit" /></ProtectedRoute>} />
          <Route path="/profile/edit/mobile" element={<ProtectedRoute><ProfilePage initialSection="edit-mobile" /></ProtectedRoute>} />
          <Route path="/profile/edit/email" element={<ProtectedRoute><ProfilePage initialSection="edit-email" /></ProtectedRoute>} />
          <Route path="/profile/addresses" element={<Navigate to="/profile" replace />} />
          <Route path="/profile/payment-methods" element={<Navigate to="/profile" replace />} />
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
          <Route path="/connect" element={<ProtectedRoute><CommunityPage /></ProtectedRoute>} />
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
          <Route path="leads" element={<OwnerLeadsPage />} />
          <Route path="notifications" element={<OwnerNotificationsPage />} />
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
          <Route path="commissions" element={<Navigate to="/owner/subscription" replace />} />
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
          <Route path="expenses" element={<AdminExpensesAndProfitPage />} />
          <Route path="commission-settings" element={<Navigate to="/admin/finance" replace />} />
          <Route path="commissions" element={<Navigate to="/admin/finance" replace />} />
          <Route path="settlements" element={<Navigate to="/admin/finance" replace />} />
          <Route path="finance" element={<AdminFinanceDashboardPage />} />
          <Route path="transactions" element={<AdminTransactionsPage />} />
          <Route path="refunds" element={<Navigate to="/admin/dashboard" replace />} />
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
