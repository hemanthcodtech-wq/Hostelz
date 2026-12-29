import { useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  BadgeCheck,
  BedDouble,
  Bell,
  Building2,
  Calculator,
  CreditCard,
  FileBarChart,
  FileText,
  Headphones,
  Home,
  Image,
  Landmark,
  Layers,
  LayoutDashboard,
  ListChecks,
  Lock,
  MapPin,
  Menu,
  MessageSquareWarning,
  ReceiptText,
  RefreshCcw,
  Settings,
  ShieldCheck,
  Star,
  Tag,
  UserCog,
  UserPlus,
  Users,
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { appEnv } from '../config/env';
import { useAuthStore } from '../store/useAuthStore';
import { useAppStore } from '../store/useAppStore';
import { authService } from '../services/auth.service';
import { adminService } from '../services/admin.service';
import PortalTopHeader from '../components/common/PortalTopHeader';
import PortalWaveFooter from '../components/common/PortalWaveFooter';
import PortalSidebarPanel from '../components/navigation/PortalSidebarPanel';
import SuperAdminStitchDrawer from '../components/navigation/SuperAdminStitchDrawer';
import {
  AdminConfirmDialog,
  AdminSheet,
} from '../components/superadmin/SuperAdminStitchUI';

const ADMIN_SECTIONS = [
  {
    title: 'Grow',
    items: [
      { to: '/admin/dashboard', label: 'Overview', icon: LayoutDashboard, color: 'text-[#008B80]', exact: true },
      { to: '/admin/leads', label: 'Owner leads & onboarding', icon: UserPlus, color: 'text-[#008B80]', badgeKey: 'openLeads' },
      { to: '/admin/offers', label: 'Platform offers & promotions', icon: Tag, color: 'text-[#008B80]' },
      { to: '/admin/banners', label: 'Banners & featured listings', icon: Image, color: 'text-[#008B80]' },
    ],
  },
  {
    title: 'People',
    items: [
      { to: '/admin/owners', label: 'Owners', icon: Building2, color: 'text-[#008B80]', badgeKey: 'ownerKycPending' },
      { to: '/admin/customers', label: 'Customers & residents', icon: Users, color: 'text-[#008B80]' },
      { to: '/admin/residents', label: 'Active residents', icon: Users, color: 'text-[#008B80]' },
      { to: '/admin/brands', label: 'Brands', icon: Layers, color: 'text-[#008B80]' },
    ],
  },
  {
    title: 'Marketplace',
    items: [
      { to: '/admin/properties', label: 'All properties', icon: Building2, color: 'text-[#008B80]' },
      { to: '/admin/verifications', label: 'Verification queue', icon: BadgeCheck, color: 'text-[#008B80]', badgeKey: 'propertiesToVerify' },
      { to: '/admin/bookings', label: 'Bookings & holds', icon: ListChecks, color: 'text-[#008B80]' },
      { to: '/admin/inventory', label: 'Bed inventory', icon: BedDouble, color: 'text-[#008B80]' },
      { to: '/admin/refunds', label: 'Refund tracking', icon: RefreshCcw, color: 'text-[#008B80]', badgeKey: 'pendingRefunds' },
    ],
  },
  {
    title: 'Billing',
    items: [
      { to: '/admin/finance', label: 'Platform finance', icon: Landmark, color: 'text-[#008B80]' },
      { to: '/admin/subscriptions', label: 'Owner subscriptions', icon: CreditCard, color: 'text-[#008B80]', badgeKey: 'autopayFailed' },
      { to: '/admin/transactions', label: 'Subscription payments', icon: ReceiptText, color: 'text-[#008B80]' },
      { to: '/admin/plans', label: 'Plans & pricing', icon: CreditCard, color: 'text-[#008B80]' },
      { to: '/admin/commission-settings', label: 'Commission settings', icon: Calculator, color: 'text-[#008B80]' },
      { to: '/admin/commissions', label: 'Commissions', icon: Landmark, color: 'text-[#008B80]' },
      { to: '/admin/settlements', label: 'Settlements', icon: Landmark, color: 'text-[#008B80]' },
    ],
  },
  {
    title: 'Trust & safety',
    items: [
      { to: '/admin/support', label: 'Support tickets', icon: Headphones, color: 'text-[#008B80]', badgeKey: 'supportTicketsOpen' },
      { to: '/admin/community-moderation', label: 'Community moderation', icon: MessageSquareWarning, color: 'text-[#008B80]', badgeKey: 'escalatedReports' },
      { to: '/admin/reviews', label: 'Reviews moderation', icon: Star, color: 'text-[#008B80]', badgeKey: 'flaggedReviews' },
    ],
  },
  {
    title: 'Content',
    items: [
      { to: '/admin/locations', label: 'Locations', icon: MapPin, color: 'text-[#008B80]' },
      { to: '/admin/categories', label: 'Categories', icon: Layers, color: 'text-[#008B80]' },
      { to: '/admin/amenities', label: 'Amenities', icon: Layers, color: 'text-[#008B80]' },
      { to: '/admin/content', label: 'Pages, FAQs & policies', icon: FileText, color: 'text-[#008B80]' },
      { to: '/admin/notifications', label: 'Notification broadcasts', icon: Bell, color: 'text-[#008B80]' },
    ],
  },
  {
    title: 'Admin & security',
    items: [
      { to: '/admin/reports', label: 'Reports & analytics', icon: FileBarChart, color: 'text-[#008B80]' },
      { to: '/admin/team', label: 'Internal team', icon: UserCog, color: 'text-[#008B80]' },
      { to: '/admin/roles', label: 'Roles & permissions', icon: Lock, color: 'text-[#008B80]' },
      { to: '/admin/audit-logs', label: 'Audit log', icon: Activity, color: 'text-[#008B80]' },
      { to: '/admin/settings', label: 'Settings', icon: Settings, color: 'text-[#008B80]' },
    ],
  },
];

function resolveAdminMobileTitle(pathname) {
  if (pathname.startsWith('/admin/verifications')) return 'Verify';
  if (pathname.startsWith('/admin/owners')) return 'Owners';
  if (pathname.startsWith('/admin/brands')) return 'Brands';
  if (pathname.startsWith('/admin/properties')) return 'Properties';
  if (pathname.startsWith('/admin/inventory')) return 'Bed inventory';
  if (pathname.startsWith('/admin/customers') || pathname.startsWith('/admin/residents')) return 'Customers & residents';
  if (pathname.startsWith('/admin/bookings')) return 'Bookings';
  if (pathname.startsWith('/admin/finance')) return 'Finance';
  if (pathname.startsWith('/admin/plans')) return 'Plans & pricing';
  if (pathname.startsWith('/admin/subscriptions')) return 'Subscriptions';
  if (pathname.startsWith('/admin/commission-settings')) return 'Commission rules';
  if (pathname.startsWith('/admin/commissions')) return 'Commissions';
  if (pathname.startsWith('/admin/settlements')) return 'Settlements';
  if (pathname.startsWith('/admin/transactions')) return 'Payments';
  if (pathname.startsWith('/admin/refunds')) return 'Refunds';
  if (pathname.startsWith('/admin/leads')) return 'Owner leads';
  if (pathname.startsWith('/admin/offers')) return 'Offers';
  if (pathname.startsWith('/admin/banners')) return 'Banners';
  if (pathname.startsWith('/admin/locations')) return 'Locations';
  if (pathname.startsWith('/admin/categories')) return 'Categories';
  if (pathname.startsWith('/admin/amenities')) return 'Amenities';
  if (pathname.startsWith('/admin/content')) return 'Pages & policies';
  if (pathname.startsWith('/admin/notifications')) return 'Broadcasts';
  if (pathname.startsWith('/admin/support')) return 'Support';
  if (pathname.startsWith('/admin/community-moderation')) return 'Moderation';
  if (pathname.startsWith('/admin/reviews')) return 'Reviews';
  if (pathname.startsWith('/admin/reports')) return 'Reports';
  if (pathname.startsWith('/admin/team')) return 'Internal team';
  if (pathname.startsWith('/admin/roles')) return 'Roles';
  if (pathname.startsWith('/admin/audit-logs')) return 'Audit log';
  if (pathname.startsWith('/admin/settings')) return 'Settings';
  return 'Overview';
}

const ADMIN_BOTTOM_TABS = [
  {
    to: '/admin/dashboard',
    label: 'Overview',
    icon: LayoutDashboard,
    match: (p) => p === '/admin' || p === '/admin/dashboard',
  },
  {
    to: '/admin/properties',
    label: 'Properties',
    icon: Building2,
    match: (p) => p.startsWith('/admin/properties') || p.startsWith('/admin/brands') || p.startsWith('/admin/inventory'),
  },
  {
    to: '/admin/verifications',
    label: 'Verify',
    icon: BadgeCheck,
    showPendingBadge: true,
    match: (p) => p.startsWith('/admin/verifications'),
  },
  {
    to: '/admin/finance',
    label: 'Finance',
    icon: Landmark,
    match: (p) =>
      p.startsWith('/admin/finance') ||
      p.startsWith('/admin/plans') ||
      p.startsWith('/admin/subscriptions') ||
      p.startsWith('/admin/commission') ||
      p.startsWith('/admin/settlements') ||
      p.startsWith('/admin/transactions') ||
      p.startsWith('/admin/refunds'),
  },
  {
    to: '/admin/settings',
    label: 'Settings',
    icon: Settings,
    match: (p) =>
      p.startsWith('/admin/settings') ||
      p.startsWith('/admin/team') ||
      p.startsWith('/admin/roles') ||
      p.startsWith('/admin/audit-logs'),
  },
];

export default function SuperAdminLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [alertsSheetOpen, setAlertsSheetOpen] = useState(false);
  const [alertsRead, setAlertsRead] = useState(false);
  const [desktopLogoutOpen, setDesktopLogoutOpen] = useState(false);
  const { user, clearAuth } = useAuthStore();

  const overviewQuery = useQuery({
    queryKey: ['admin', 'overview'],
    queryFn: () => adminService.getOverview(),
    staleTime: 60000,
  });

  const ownersQuery = useQuery({
    queryKey: ['admin', 'resource', 'owners'],
    queryFn: () => adminService.listResource('owners'),
    staleTime: 60000,
  });

  const handleLogout = async () => {
    try {
      await authService.logout();
    } catch {
      // ignore
    }
    clearAuth();
    useAppStore.getState().resetOnboarding();
    navigate('/admin/login');
  };

  const metrics = overviewQuery.data?.metrics || {};
  const triage = overviewQuery.data?.triage || {};
  const triagePreviews = overviewQuery.data?.triagePreviews || {};
  const owners = ownersQuery.data?.items || [];

  const hasOwnerAccess =
    appEnv.standaloneDemo ||
    user?.roles?.some((r) => ['OWNER', 'PROPERTY_MANAGER', 'WARDEN', 'ACCOUNTANT'].includes(r));

  const mobileTitle = resolveAdminMobileTitle(location.pathname);

  const pendingVerifyCount = triage.propertiesToVerify ?? metrics.pendingVerifications ?? 0;
  const totalAlertCount =
    pendingVerifyCount +
    (triage.supportTicketsOpen ?? 0) +
    (triage.autopayFailed ?? 0) +
    (triage.escalatedReports ?? 0);

  const badges = {
    ...(pendingVerifyCount > 0
      ? { propertiesToVerify: { label: String(pendingVerifyCount), tone: 'warning' } }
      : {}),
    ...(triage.ownerKycPending > 0
      ? { ownerKycPending: { label: String(triage.ownerKycPending), tone: 'warning' } }
      : {}),
    ...(triage.openLeads > 0
      ? { openLeads: { label: `${triage.openLeads} new`, tone: 'mint' } }
      : {}),
    ...(metrics.pendingRefundsCount > 0
      ? { pendingRefunds: { label: `${metrics.pendingRefundsCount} open`, tone: 'error' } }
      : {}),
    ...(triage.autopayFailed > 0
      ? { autopayFailed: { label: `${triage.autopayFailed} failed`, tone: 'error' } }
      : {}),
    ...(triage.supportTicketsOpen > 0
      ? { supportTicketsOpen: { label: String(triage.supportTicketsOpen), tone: 'warning' } }
      : {}),
    ...(triage.escalatedReports > 0
      ? { escalatedReports: { label: String(triage.escalatedReports), tone: 'error' } }
      : {}),
    ...(triage.flaggedReviews > 0
      ? { flaggedReviews: { label: String(triage.flaggedReviews), tone: 'warning' } }
      : {}),
  };

  const portalSwitches = [
    { label: 'Customer Marketplace', to: '/', icon: Home, iconColor: 'text-[#006A62]' },
    ...(hasOwnerAccess
      ? [{ label: 'Owner Portal', to: '/owner/dashboard', icon: Building2, iconColor: 'text-[#008B80]' }]
      : []),
  ];

  const alertRows = [
    pendingVerifyCount > 0 && {
      key: 'verify',
      title: `${pendingVerifyCount} propert${pendingVerifyCount === 1 ? 'y' : 'ies'} awaiting verification`,
      meta: triagePreviews.verify?.title || 'Open the verification queue to review documents',
      action: 'Review →',
      to: '/admin/verifications',
      tone: 'warning',
    },
    (triage.supportTicketsOpen ?? 0) > 0 && {
      key: 'tickets',
      title: `${triage.supportTicketsOpen} support ticket${triage.supportTicketsOpen === 1 ? '' : 's'} open`,
      meta: triagePreviews.tickets?.title || 'Check urgent SLA tickets',
      action: 'Open →',
      to: '/admin/support',
      tone: 'warning',
    },
    (triage.autopayFailed ?? 0) > 0 && {
      key: 'autopay',
      title: `${triage.autopayFailed} AutoPay mandate${triage.autopayFailed === 1 ? '' : 's'} need attention`,
      meta: triagePreviews.autopay?.title || 'Follow up on failed subscription renewals',
      action: 'View →',
      to: '/admin/subscriptions',
      tone: 'error',
    },
    (triage.escalatedReports ?? 0) > 0 && {
      key: 'moderation',
      title: `${triage.escalatedReports} escalated community report${triage.escalatedReports === 1 ? '' : 's'}`,
      meta: triagePreviews.moderation?.title || 'Inspect reported messages in moderation queue',
      action: 'Review →',
      to: '/admin/community-moderation',
      tone: 'error',
    },
  ].filter(Boolean);

  return (
    <div className="min-h-dvh flex flex-col bg-[#F8FAF9]">
      {/* Mobile Stitch Solid Deep Forest Header (SA-NAV-01 / SA-DASH-01) */}
      <header className="md:hidden sticky top-0 z-30 bg-[#06281F] text-white px-5 py-3.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Open admin menu"
            className="w-11 h-11 -ml-2 rounded-full inline-flex items-center justify-center text-white hover:bg-[#153D32] transition-colors cursor-pointer shrink-0"
          >
            <Menu className="w-6 h-6" strokeWidth={2} />
          </button>
          <h1 className="font-heading text-xl font-semibold text-white truncate">
            {mobileTitle}
          </h1>
          <span className="h-6 px-2.5 inline-flex items-center rounded-full border border-[#02D8B4] text-[#02D8B4] text-[11px] font-medium shrink-0">
            Admin
          </span>
        </div>

        <button
          type="button"
          onClick={() => setAlertsSheetOpen(true)}
          aria-label="Admin notifications"
          className="relative w-11 h-11 rounded-full bg-[#153D32] border border-[#31574B] inline-flex items-center justify-center text-white hover:border-[#02D8B4] transition-colors cursor-pointer shrink-0"
        >
          <Bell className="w-5 h-5" strokeWidth={1.9} />
          {!alertsRead && totalAlertCount > 0 && (
            <span
              className="absolute top-2.5 right-2.5 w-2 h-2 rounded-full bg-[#02D8B4]"
              aria-hidden="true"
            />
          )}
        </button>
      </header>

      {/* Desktop & Tablet Sticky Forest-Teal Header */}
      <PortalTopHeader
        logoTo="/admin/dashboard"
        onTabletDrawerOpen={() => setMobileOpen(true)}
        leftSlot={
          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#153D32] border border-[#31574B] text-xs font-semibold text-[#02D8B4]">
            <ShieldCheck className="w-3.5 h-3.5 text-[#02D8B4]" />
            <span>Platform Control</span>
          </div>
        }
        navVisibilityClass="hidden xl:flex"
        navVariant="mint"
        navItems={[
          { to: '/admin/dashboard', label: 'Overview', exact: true },
          { to: '/admin/properties', label: 'Properties' },
          { to: '/admin/verifications', label: 'Verifications' },
          { to: '/admin/finance', label: 'Finance' },
          { to: '/admin/reports', label: 'Reports' },
        ]}
        rightSlot={
          <>
            <Link
              to="/"
              className="hidden lg:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#153D32] border border-[#31574B] hover:bg-[#003732] text-xs font-semibold text-white transition"
            >
              <Home className="w-3.5 h-3.5 text-[#02D8B4]" />
              Marketplace
            </Link>
            {hasOwnerAccess && (
              <Link
                to="/owner/dashboard"
                className="hidden xl:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#006A62] text-white text-xs font-bold hover:opacity-95 transition"
              >
                <Building2 className="w-3.5 h-3.5" />
                Owner Portal
              </Link>
            )}
          </>
        }
        user={user}
        profileTo="/admin/settings"
        profileSublabel="Super Admin"
        loginTo="/admin/login"
        notificationsTo="/admin/notifications"
        unreadCount={!alertsRead ? totalAlertCount : 0}
      />

      {/* Centered Desktop Container with Collapsible Card Sidebar + Content */}
      <div className="flex-1 w-full max-w-[1440px] mx-auto px-4 md:px-6 lg:px-8 py-4 md:py-7 flex items-start gap-6">
        <PortalSidebarPanel
          collapsed={collapsed}
          onToggleCollapse={() => setCollapsed((c) => !c)}
          user={user}
          portalRoleLabel="Super Admin"
          profileTo="/admin/settings"
          stats={[
            { label: 'Owners', value: metrics.totalOwners ?? 0, color: 'text-[#06281F]' },
            { label: 'Verified', value: metrics.verifiedProperties ?? 0, color: 'text-[#006A62]' },
            { label: 'Pending', value: pendingVerifyCount, color: 'text-[#B45309]' },
          ]}
          portalSwitches={portalSwitches}
          sections={ADMIN_SECTIONS}
          onLogout={() => setDesktopLogoutOpen(true)}
        />

        <main className="flex-1 min-w-0 pb-28 md:pb-6">
          <Outlet />
        </main>
      </div>

      {/* Desktop Branded Wavy Forest-Teal Footer */}
      <PortalWaveFooter
        description="Hostelzzz Central Platform Administration for marketplace governance, subscription plan enforcement, first-month commissions & audit telemetry."
        columns={[
          {
            heading: 'Marketplace Governance',
            links: [
              { to: '/admin/dashboard', label: 'Executive Overview' },
              { to: '/admin/owners', label: 'Owner Organizations' },
              { to: '/admin/properties', label: 'All Properties' },
              { to: '/admin/verifications', label: 'Verification Queue' },
            ],
          },
          {
            heading: 'Plans & Commissions',
            links: [
              { to: '/admin/plans', label: 'Subscription Plans' },
              { to: '/admin/commissions', label: 'Commission Ledger' },
              { to: '/admin/settlements', label: 'Owner Settlements' },
              { to: '/admin/refunds', label: 'Refund Moderation' },
            ],
          },
          {
            heading: 'Ecosystem & Logs',
            links: [
              { to: '/', label: 'Customer Marketplace' },
              { to: '/owner/dashboard', label: 'Owner Portal' },
              { to: '/admin/team', label: 'Internal Team' },
              { to: '/admin/audit-logs', label: 'Audit Logs' },
            ],
          },
        ]}
      />

      {/* Mobile & Tablet Stitch Super Admin Drawer (SA-NAV-01) */}
      <SuperAdminStitchDrawer
        open={mobileOpen}
        onClose={() => setMobileOpen(false)}
        user={user}
        owners={owners}
        badges={badges}
        sections={ADMIN_SECTIONS}
        onLogout={handleLogout}
      />

      {/* Admin Alerts Sheet (mobile bell) */}
      <AdminSheet
        open={alertsSheetOpen}
        onClose={() => setAlertsSheetOpen(false)}
        title="Admin alerts"
        subtitle={
          alertRows.length > 0
            ? `${totalAlertCount} open governance items`
            : 'All queues are caught up'
        }
        maxWidth="max-w-md"
      >
        <div className="flex flex-col gap-3">
          {alertRows.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setAlertsRead(true);
                setAlertsSheetOpen(false);
                toast.success('All admin alerts marked as read');
              }}
              className="self-end text-xs font-medium text-[#006A62] hover:underline cursor-pointer"
            >
              Mark all read
            </button>
          )}
          {alertRows.length === 0 ? (
            <div className="p-4 rounded-xl bg-[#F8FAF9] border border-[#DEE5E1] text-sm text-[#52655F] text-center">
              No pending alerts right now.
            </div>
          ) : (
            alertRows.map((row) => (
              <Link
                key={row.key}
                to={row.to}
                onClick={() => setAlertsSheetOpen(false)}
                className={`p-3.5 rounded-xl border flex items-center justify-between gap-3 ${
                  row.tone === 'error'
                    ? 'bg-[#FCEDEA] border-[#FCEDEA]'
                    : 'bg-[#FFF4DB] border-[#FFF4DB]'
                }`}
              >
                <div className="min-w-0">
                  <div
                    className={`text-sm font-semibold ${
                      row.tone === 'error' ? 'text-[#B42318]' : 'text-[#79510E]'
                    }`}
                  >
                    {row.title}
                  </div>
                  <div className="text-xs text-[#52655F] truncate mt-0.5">{row.meta}</div>
                </div>
                <span
                  className={`text-xs font-semibold shrink-0 ${
                    row.tone === 'error' ? 'text-[#B42318]' : 'text-[#79510E]'
                  }`}
                >
                  {row.action}
                </span>
              </Link>
            ))
          )}
          <Link
            to="/admin/notifications"
            onClick={() => setAlertsSheetOpen(false)}
            className="min-h-[44px] rounded-lg border border-[#DEE5E1] bg-white text-[#06281F] text-sm font-medium inline-flex items-center justify-center hover:bg-[#F8FAF9]"
          >
            Open Notifications Hub
          </Link>
        </div>
      </AdminSheet>

      {/* Desktop Sidebar Logout Confirm */}
      <AdminConfirmDialog
        open={desktopLogoutOpen}
        onClose={() => setDesktopLogoutOpen(false)}
        title="Log out of Hostelzzz admin?"
        message="Your current admin session will be revoked and you will need to sign back in."
        confirmLabel="Log out"
        destructive
        onConfirm={() => {
          setDesktopLogoutOpen(false);
          handleLogout();
        }}
      />

      {/* Mobile Floating Deep Forest 5-Tab Bottom Navigation Capsule (matches Customer MobileBottomNav) */}
      <nav
        aria-label="Admin navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 px-3 pointer-events-none"
        style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom, 0px))' }}
      >
        <div className="pointer-events-auto max-w-md mx-auto bg-[#06281F] border border-[#16362C] rounded-full px-2 py-1.5 shadow-lg flex items-center justify-between gap-1">
          {ADMIN_BOTTOM_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = tab.match(location.pathname);

            if (active) {
              return (
                <NavLink
                  key={tab.to}
                  to={tab.to}
                  aria-current="page"
                  className="inline-flex items-center justify-center gap-1.5 min-w-[92px] px-3.5 py-2.5 rounded-full bg-[#02D8B4] text-[#06281F] font-heading font-semibold text-xs transition-all shrink-0"
                >
                  <Icon className="w-4 h-4 shrink-0" strokeWidth={2.2} />
                  <span className="leading-none">{tab.label}</span>
                  {tab.showPendingBadge && pendingVerifyCount > 0 && (
                    <span className="min-w-[16px] h-4 px-1 rounded-full bg-[#06281F] text-[#02D8B4] text-[10px] font-bold inline-flex items-center justify-center tabular-nums">
                      {pendingVerifyCount}
                    </span>
                  )}
                </NavLink>
              );
            }

            return (
              <NavLink
                key={tab.to}
                to={tab.to}
                className="relative flex-1 flex flex-col items-center justify-center py-1 px-1 rounded-full text-white/85 hover:text-[#02D8B4] hover:bg-[#02D8B4]/10 transition-colors min-w-0"
              >
                <span className="relative inline-flex items-center justify-center">
                  <Icon className="w-[18px] h-[18px] shrink-0" strokeWidth={1.8} />
                  {tab.showPendingBadge && pendingVerifyCount > 0 && (
                    <span className="absolute -top-1 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-[#02D8B4] text-[#06281F] text-[10px] font-bold inline-flex items-center justify-center tabular-nums">
                      {pendingVerifyCount}
                    </span>
                  )}
                </span>
                <span className="text-[10px] font-medium leading-tight mt-0.5 truncate max-w-full">
                  {tab.label}
                </span>
              </NavLink>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
