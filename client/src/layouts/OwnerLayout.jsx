import { useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeftRight,
  BedDouble,
  Bell,
  Building2,
  Calendar,
  CalendarCheck2,
  Check,
  ChevronDown,
  ChevronRight,
  CreditCard,
  FileSpreadsheet,
  Headphones,
  HelpCircle,
  Home,
  IndianRupee,
  Landmark,
  LayoutGrid,
  LogOut,
  Megaphone,
  Menu,
  MessageSquare,
  MessageSquareWarning,
  ReceiptText,
  Settings,
  ShieldCheck,
  Tag,
  TrendingUp,
  UserCheck,
  Users,
  Utensils,
  Wallet,
  Wifi,
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { appEnv } from '../config/env';
import { useAuthStore } from '../store/useAuthStore';
import { useAppStore } from '../store/useAppStore';
import { authService } from '../services/auth.service';
import { ownerService } from '../services/owner.service';
import PortalTopHeader from '../components/common/PortalTopHeader';
import PortalWaveFooter from '../components/common/PortalWaveFooter';
import PortalSidebarPanel from '../components/navigation/PortalSidebarPanel';
import LanguageSwitcher from '../components/common/LanguageSwitcher';
import OwnerStitchDrawer from '../components/navigation/OwnerStitchDrawer';
import { OwnerConfirmDialog, OwnerSheet } from '../components/owner/OwnerStitchUI';

const OWNER_SECTIONS = [
  {
    title: 'Stays',
    items: [
      { to: '/owner/dashboard', label: 'Home', icon: LayoutGrid, color: 'text-[#008B80]', exact: true },
      { to: '/owner/properties', label: 'Properties', icon: Building2, color: 'text-[#008B80]' },
      { to: '/owner/inventory', label: 'Rooms & beds', icon: BedDouble, color: 'text-[#008B80]' },
      {
        to: '/owner/bookings',
        label: 'Holds',
        icon: CalendarCheck2,
        color: 'text-[#008B80]',
        feature: 'requestHold',
        badgeKey: 'pendingBookings',
      },
      { to: '/owner/check-ins', label: 'Check-in desk', icon: UserCheck, color: 'text-[#008B80]', feature: 'requestHold' },
      { to: '/owner/residents', label: 'Active residents', icon: Users, color: 'text-[#008B80]', feature: 'residents' },
      {
        to: '/owner/checkouts',
        label: 'Checkout notices',
        icon: LogOut,
        color: 'text-[#008B80]',
        feature: 'residents',
        badgeKey: 'upcomingCheckouts',
      },
    ],
  },
  {
    title: 'Money',
    items: [
      { to: '/owner/finance', label: 'Finance overview', icon: Landmark, color: 'text-[#008B80]', feature: 'rent' },
      {
        to: '/owner/rent',
        label: 'Rent & dues',
        icon: Wallet,
        color: 'text-[#008B80]',
        feature: 'rent',
        badgeKey: 'overdueRent',
      },
      { to: '/owner/dues', label: 'Pending dues', icon: AlertCircle, color: 'text-[#008B80]', feature: 'rent' },
      { to: '/owner/deposits', label: 'Security deposits', icon: ShieldCheck, color: 'text-[#008B80]', feature: 'rent' },
      { to: '/owner/payments', label: 'Payments history', icon: ReceiptText, color: 'text-[#008B80]', feature: 'rent' },
      { to: '/owner/expenses', label: 'Expenses', icon: IndianRupee, color: 'text-[#008B80]', feature: 'expenses' },
    ],
  },
  {
    title: 'Resident experience',
    sectionPill: 'Elite',
    items: [
      { to: '/owner/food', label: 'Food menu & RSVP', icon: Utensils, color: 'text-[#008B80]', feature: 'food' },
      { to: '/owner/property-services', label: 'Wi-Fi & services', icon: Wifi, color: 'text-[#008B80]', feature: 'wifi' },
      { to: '/owner/announcements', label: 'Announcements', icon: Megaphone, color: 'text-[#008B80]', feature: 'announcements' },
      {
        to: '/owner/complaints',
        label: 'Complaints & maintenance',
        icon: MessageSquareWarning,
        color: 'text-[#008B80]',
        feature: 'complaints',
        badgeKey: 'openComplaints',
      },
      { to: '/owner/community', label: 'Community chat', icon: MessageSquare, color: 'text-[#008B80]', feature: 'communityChannel' },
    ],
  },
  {
    title: 'Grow your listing',
    items: [
      { to: '/owner/leads', label: 'Leads', icon: Users, color: 'text-[#008B80]', feature: 'leads' },
      { to: '/owner/vacancy', label: 'Vacant beds', icon: TrendingUp, color: 'text-[#008B80]', feature: 'floorBedVacancy' },
      { to: '/owner/offers', label: 'Offers & promotions', icon: Tag, color: 'text-[#008B80]' },
    ],
  },
  {
    title: 'Account',
    items: [
      { to: '/owner/notifications', label: 'Notifications', icon: Bell, color: 'text-[#008B80]' },
      { to: '/owner/subscription', label: 'Subscription plans', icon: CreditCard, color: 'text-[#008B80]' },
      { to: '/owner/reports', label: 'Reports & downloads', icon: FileSpreadsheet, color: 'text-[#008B80]', feature: 'reports' },
      { to: '/owner/settings', label: 'Settings', icon: Settings, color: 'text-[#008B80]' },
      { to: '/help', label: 'Help & support', icon: HelpCircle, color: 'text-[#008B80]' },
    ],
  },
];

function resolveOwnerMobileTitle(pathname) {
  if (pathname.startsWith('/owner/properties')) return 'Properties';
  if (pathname.startsWith('/owner/brands')) return 'Brands';
  if (
    pathname.startsWith('/owner/inventory') ||
    pathname.startsWith('/owner/rooms') ||
    pathname.startsWith('/owner/beds')
  ) {
    return 'Beds';
  }
  if (pathname.startsWith('/owner/leads')) return 'Leads';
  if (pathname.startsWith('/owner/notifications')) return 'Notifications';
  if (pathname.startsWith('/owner/bookings')) return 'Holds';
  if (pathname.startsWith('/owner/check-ins')) return 'Check-in desk';
  if (pathname.startsWith('/owner/checkouts')) return 'Checkouts';
  if (pathname.startsWith('/owner/residents')) return 'Residents';
  if (pathname.startsWith('/owner/vacancy')) return 'Vacant beds';
  if (pathname.startsWith('/owner/rent') || pathname.startsWith('/owner/collections')) return 'Rent & dues';
  if (pathname.startsWith('/owner/dues')) return 'Pending dues';
  if (pathname.startsWith('/owner/deposits')) return 'Deposits';
  if (pathname.startsWith('/owner/payments')) return 'Payments';
  if (pathname.startsWith('/owner/expenses')) return 'Expenses';
  if (pathname.startsWith('/owner/finance')) return 'Finance';
  if (pathname.startsWith('/owner/food') || pathname.startsWith('/owner/meal-rsvp')) return 'Food & RSVP';
  if (pathname.startsWith('/owner/property-services')) return 'Wi-Fi & info';
  if (pathname.startsWith('/owner/announcements')) return 'Announcements';
  if (pathname.startsWith('/owner/community')) return 'Community';
  if (pathname.startsWith('/owner/complaints') || pathname.startsWith('/owner/service-requests')) return 'Complaints';
  if (pathname.startsWith('/owner/staff')) return 'Staff';
  if (pathname.startsWith('/owner/roles')) return 'Roles & access';
  if (pathname.startsWith('/owner/offers')) return 'Offers';
  if (pathname.startsWith('/owner/reports')) return 'Reports';
  if (pathname.startsWith('/owner/subscription')) return 'Plans';
  if (pathname.startsWith('/owner/settings')) return 'Settings';
  return 'Home';
}

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function formatShortToday() {
  try {
    return new Intl.DateTimeFormat('en-IN', {
      weekday: 'short',
      day: '2-digit',
      month: 'short',
    }).format(new Date());
  } catch {
    return '';
  }
}

const OWNER_BOTTOM_TABS = [
  {
    to: '/owner/dashboard',
    label: 'Home',
    icon: LayoutGrid,
    match: (p) => p === '/owner' || p === '/owner/dashboard',
  },
  {
    to: '/owner/properties',
    label: 'Properties',
    icon: Building2,
    match: (p) => p.startsWith('/owner/properties') || p.startsWith('/owner/brands'),
  },
  {
    to: '/owner/inventory',
    label: 'Beds',
    icon: BedDouble,
    match: (p) =>
      p.startsWith('/owner/inventory') ||
      p.startsWith('/owner/rooms') ||
      p.startsWith('/owner/beds'),
  },
  {
    to: '/owner/residents',
    label: 'Residents',
    icon: UserCheck,
    match: (p) =>
      p.startsWith('/owner/residents') ||
      p.startsWith('/owner/bookings') ||
      p.startsWith('/owner/check-ins') ||
      p.startsWith('/owner/checkouts'),
  },
  {
    to: '/owner/finance',
    label: 'Finance',
    icon: Landmark,
    match: (p) =>
      p.startsWith('/owner/finance') ||
      p.startsWith('/owner/rent') ||
      p.startsWith('/owner/collections') ||
      p.startsWith('/owner/dues') ||
      p.startsWith('/owner/deposits') ||
      p.startsWith('/owner/payments') ||
      p.startsWith('/owner/expenses'),
  },
];

export default function OwnerLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [scopeSheetOpen, setScopeSheetOpen] = useState(false);
  const [desktopLogoutOpen, setDesktopLogoutOpen] = useState(false);

  const {
    user,
    memberships,
    activeOrganizationId,
    activePropertyId,
    setActiveOrganizationId,
    setActivePropertyId,
    clearAuth,
  } = useAuthStore();

  const propsQuery = useQuery({
    queryKey: ['owner', 'properties', activeOrganizationId],
    queryFn: ownerService.listProperties,
    enabled: Boolean(activeOrganizationId),
  });

  const dashQuery = useQuery({
    queryKey: ['owner', 'dashboard', activeOrganizationId, activePropertyId],
    queryFn: () =>
      ownerService.getDashboard(
        activePropertyId ? { propertyId: activePropertyId } : undefined
      ),
    enabled: Boolean(activeOrganizationId),
    staleTime: 30000,
    retry: false,
  });

  const subQuery = useQuery({
    queryKey: ['owner', 'subscription', activeOrganizationId, activePropertyId],
    queryFn: () => ownerService.getSubscriptionAndCommissions(activePropertyId),
    enabled: Boolean(activeOrganizationId),
    staleTime: 60000,
    retry: false,
  });

  const notifQuery = useQuery({
    queryKey: ['owner', 'notifications', activeOrganizationId, 'ALL'],
    queryFn: () => ownerService.listNotifications({ type: 'ALL' }),
    enabled: Boolean(activeOrganizationId),
    staleTime: 30000,
    retry: false,
  });

  const handleLogout = async () => {
    try {
      await authService.logout();
    } catch {
      // ignore
    }
    clearAuth();
    useAppStore.getState().resetOnboarding();
    navigate('/owner/login');
  };

  const properties = propsQuery.data?.properties || [];
  const totalBeds = properties.reduce((acc, p) => acc + (p.totalBedsCount ?? p.totalBeds ?? 0), 0);
  const freeBeds = properties.reduce((acc, p) => acc + (p.availableBedsCount ?? p.availableBeds ?? 0), 0);
  const hasAdminAccess =
    appEnv.standaloneDemo ||
    user?.roles?.some((r) => r === 'SUPER_ADMIN' || r.startsWith('PLATFORM_'));

  const summary = dashQuery.data?.summary || {};
  const unreadAlerts = notifQuery.data?.unreadCount ?? 0;

  const badges = {
    ...(summary.pendingBookings > 0
      ? { pendingBookings: { label: String(summary.pendingBookings), tone: 'mint' } }
      : {}),
    ...(summary.upcomingCheckouts > 0
      ? { upcomingCheckouts: { label: String(summary.upcomingCheckouts), tone: 'warning' } }
      : {}),
    ...(summary.outstandingRentPaise > 0
      ? { overdueRent: { label: 'Due', tone: 'error' } }
      : {}),
    ...(summary.openComplaints > 0
      ? { openComplaints: { label: String(summary.openComplaints), tone: 'warning' } }
      : {}),
  };

  const activeSub = subQuery.data?.currentSubscription;
  const activeEntitlements = activeSub?.plan?.entitlements || null;
  const nextPlanCode = activeSub?.nextPlanCode || null;
  const filteredOwnerSections = OWNER_SECTIONS.map((sec) => ({
    ...sec,
    items: sec.items.filter((item) => {
      if (!item.feature) return true;
      if (!activeEntitlements) return true;
      return Boolean(activeEntitlements[item.feature]);
    }),
  })).filter((sec) => sec.items.length > 0);

  const subscriptionPlanName = activeSub?.plan?.name
    ? `${activeSub.plan.name} plan`
    : 'Start plan';
  const subscriptionMeta = activeSub?.freePeriodEndsAt
    ? `Free until ${new Date(activeSub.freePeriodEndsAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}`
    : activeSub?.currentPeriodEnd
      ? `${activeSub.status === 'TRIAL' ? 'Trial until' : 'Active until'} ${new Date(
          activeSub.currentPeriodEnd
        ).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}`
      : 'Free forever · Upgrade anytime';

  const upgradeBanner = nextPlanCode ? (
    <Link
      to="/owner/subscription"
      className="block rounded-2xl bg-[#06281F] text-white p-3.5 hover:opacity-95 transition"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-[#02D8B4]">
            Unlock more tools
          </div>
          <div className="font-heading text-sm font-semibold truncate">
            Upgrade to {nextPlanCode.charAt(0) + nextPlanCode.slice(1).toLowerCase()}
          </div>
        </div>
        <ChevronRight className="w-4 h-4 text-[#02D8B4] shrink-0" />
      </div>
    </Link>
  ) : null;

  const activeOrgObj = memberships.find(
    (m) => (m.organization?._id || m.organization) === activeOrganizationId
  );
  const activeOrgName = activeOrgObj?.organization?.name || 'Workspace';
  const activePropObj = properties.find((p) => p._id === activePropertyId);
  const scopeText = activePropObj
    ? `${activePropObj.name}${activePropObj.locality ? ` · ${activePropObj.locality}` : ''}`
    : `${activeOrgName} · All properties (${properties.length})`;

  const isDashboard =
    location.pathname === '/owner' || location.pathname === '/owner/dashboard';
  const mobileTitle = resolveOwnerMobileTitle(location.pathname);
  const firstName = user?.fullName?.trim()?.split(/\s+/)[0] || 'Owner';

  const drawerPortalSwitches = [
    { label: 'Switch to customer app', to: '/', icon: ArrowLeftRight },
    ...(hasAdminAccess
      ? [{ label: 'Super Admin portal', to: '/admin/dashboard', icon: ShieldCheck }]
      : []),
  ];

  const desktopPortalSwitches = [
    { label: 'Customer Marketplace', to: '/', icon: Home, iconColor: 'text-[#006A62]' },
    ...(hasAdminAccess
      ? [{ label: 'Super Admin Portal', to: '/admin/dashboard', icon: ShieldCheck, iconColor: 'text-[#008B80]' }]
      : []),
  ];

  const renderDesktopSelectors = () => (
    <div className="flex items-center gap-2">
      <select
        aria-label="Organization"
        value={activeOrganizationId || ''}
        onChange={(e) => setActiveOrganizationId(e.target.value)}
        className="px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/15 border border-white/20 text-white text-xs font-semibold cursor-pointer max-w-[140px] truncate [&>option]:text-[#06281F]"
      >
        {memberships.map((m) => {
          const orgId = m.organization?._id || m.organization;
          const orgName = m.organization?.name || 'Organization';
          return (
            <option key={orgId} value={orgId}>
              {orgName} ({m.role})
            </option>
          );
        })}
      </select>

      <select
        aria-label="Property Filter"
        value={activePropertyId || ''}
        onChange={(e) => setActivePropertyId(e.target.value || null)}
        className="px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/15 border border-white/20 text-white text-xs font-semibold cursor-pointer max-w-[160px] truncate [&>option]:text-[#06281F]"
      >
        <option value="">All Properties ({properties.length})</option>
        {properties.map((p) => (
          <option key={p._id} value={p._id}>
            {p.name}
          </option>
        ))}
      </select>
    </div>
  );

  return (
    <div className="min-h-dvh flex flex-col bg-[#F8FAF9]">
      {/* Mobile Stitch Deep Forest Header (OW-DASH-01 / OW-PROP-01 / OW-BED-01 / OW-RES-01) */}
      <header className="md:hidden sticky top-0 z-30 bg-[#06281F] text-white px-5 pt-4 pb-4 rounded-b-xl flex flex-col gap-3">
        {/* Row 1: Menu + Title + Bell */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open navigation drawer"
              className="w-11 h-11 -ml-2.5 rounded-full inline-flex items-center justify-center text-white hover:bg-[#153D32] transition-colors cursor-pointer shrink-0"
            >
              <Menu className="w-6 h-6" strokeWidth={2} />
            </button>
            <h1 className="font-heading text-xl font-semibold text-white truncate">
              {mobileTitle}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <LanguageSwitcher theme="dark" compact />
            <Link
              to="/owner/notifications"
              aria-label={unreadAlerts > 0 ? 'Notifications, unread alerts available' : 'Notifications'}
              className="relative w-11 h-11 rounded-full bg-[#153D32] border border-[#31574B] inline-flex items-center justify-center text-white hover:opacity-90 transition-opacity shrink-0"
            >
              <Bell className="w-5 h-5" strokeWidth={2} />
              {unreadAlerts > 0 && (
                <span
                  className="absolute top-2.5 right-2.5 w-2 h-2 rounded-full bg-[#02D8B4]"
                  aria-hidden="true"
                />
              )}
            </Link>
          </div>
        </div>

        {/* Row 2: Greeting + Date pill (Dashboard only per OW-DASH-01) */}
        {isDashboard && (
          <div className="flex items-start justify-between gap-3 pt-0.5">
            <div className="flex flex-col gap-0.5 min-w-0">
              <p className="font-heading text-lg font-semibold text-white truncate">
                {getGreeting()}, {firstName}
              </p>
              <p className="text-xs text-[#ABCEC0]">Today&apos;s overview across your stays</p>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#153D32] border border-[#31574B] px-2.5 py-1 shrink-0">
              <Calendar className="w-3.5 h-3.5 text-[#02D8B4] shrink-0" />
              <span className="text-[11px] font-medium text-[#ABCEC0] tabular-nums">
                {formatShortToday()}
              </span>
            </span>
          </div>
        )}

        {/* Row 3: Workspace Scope Chip */}
        <button
          type="button"
          onClick={() => setScopeSheetOpen(true)}
          aria-label={`Switch property scope: ${scopeText}`}
          className={`w-full ${
            isDashboard ? 'min-h-[52px] rounded-xl' : 'min-h-[44px] rounded-lg'
          } bg-[#153D32] border border-[#31574B] px-3.5 py-2 flex items-center justify-between gap-3 text-left hover:opacity-95 transition-opacity cursor-pointer`}
        >
          <span className="flex items-center gap-2.5 min-w-0">
            <span
              className={`${
                isDashboard
                  ? 'w-8 h-8 rounded-lg bg-[#06281F] border border-[#31574B]'
                  : ''
              } text-[#02D8B4] inline-flex items-center justify-center shrink-0`}
            >
              <Building2 className="w-4 h-4" />
            </span>
            <span className="flex flex-col min-w-0">
              {isDashboard && (
                <span className="text-[11px] text-[#ABCEC0] leading-tight">Active workspace</span>
              )}
              <span className="text-xs font-medium text-white truncate tabular-nums">
                {scopeText}
              </span>
            </span>
          </span>
          <ChevronDown className="w-4 h-4 text-[#ABCEC0] shrink-0" />
        </button>
      </header>

      {/* Desktop & Tablet Sticky Forest-Teal Header */}
      <PortalTopHeader
        logoTo="/owner/dashboard"
        onTabletDrawerOpen={() => setDrawerOpen(true)}
        leftSlot={renderDesktopSelectors()}
        navVisibilityClass="hidden 2xl:flex"
        navVariant="mint"
        navItems={[
          { to: '/owner/dashboard', label: 'Dashboard', exact: true },
          { to: '/owner/properties', label: 'Properties' },
          { to: '/owner/inventory', label: 'Beds' },
          { to: '/owner/bookings', label: 'Holds' },
          { to: '/owner/leads', label: 'Leads' },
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
            {hasAdminAccess && (
              <Link
                to="/admin/dashboard"
                className="hidden xl:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#02D8B4] text-[#06281F] text-xs font-bold hover:opacity-95 transition"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                Super Admin
              </Link>
            )}
            <Link
              to="/help"
              aria-label="Help & Support"
              className="p-2 rounded-full hover:bg-white/10 transition"
            >
              <Headphones className="w-4 h-4 text-white" />
            </Link>
          </>
        }
        user={user}
        profileTo="/owner/settings"
        profileSublabel="Owner Portal"
        loginTo="/owner/login"
        notificationsTo="/owner/notifications"
        unreadCount={unreadAlerts}
      />

      {/* Main Content Container */}
      <div className="flex-1 w-full max-w-[1440px] mx-auto px-4 md:px-6 lg:px-8 py-4 md:py-7 flex items-start gap-6">
        <PortalSidebarPanel
          collapsed={collapsed}
          onToggleCollapse={() => setCollapsed((c) => !c)}
          user={user}
          portalRoleLabel="Owner Portal"
          profileTo="/owner/settings"
          stats={[
            { label: 'Properties', value: properties.length, color: 'text-[#06281F]' },
            { label: 'Vacant Beds', value: freeBeds, color: 'text-[#006A62]' },
            { label: 'Total Beds', value: totalBeds, color: 'text-[#008B80]' },
          ]}
          portalSwitches={desktopPortalSwitches}
          extraBanner={upgradeBanner}
          sections={filteredOwnerSections}
          onLogout={() => setDesktopLogoutOpen(true)}
        />

        <main className="flex-1 min-w-0 pb-28 md:pb-6">
          <Outlet />
        </main>
      </div>

      {/* Desktop Branded Footer */}
      <PortalWaveFooter
        description="Multi-brand & multi-property hostel, PG and co-living management workspace integrated directly with Hostelzzz Marketplace inventory."
        columns={[
          {
            heading: 'Property Operations',
            links: [
              { to: '/owner/dashboard', label: 'Analytics Dashboard' },
              { to: '/owner/properties', label: 'Properties & Policies' },
              { to: '/owner/inventory', label: 'Rooms & Bed Inventory' },
              { to: '/owner/bookings', label: 'Holds & Residents' },
            ],
          },
          {
            heading: 'Finance & Kitchen',
            links: [
              { to: '/owner/rent', label: 'Rent & Collections' },
              { to: '/owner/food', label: 'Food & Meal RSVP' },
              { to: '/owner/staff', label: 'Staff & Payroll' },
              { to: '/owner/subscription', label: 'Subscription Plan' },
            ],
          },
          {
            heading: 'Ecosystem & Support',
            links: [
              { to: '/', label: 'Customer Marketplace' },
              { to: '/owner/offers', label: 'Hostel Offers' },
              { to: '/help', label: 'Owner Help & FAQ' },
              { to: '/terms', label: 'Terms & Privacy' },
            ],
          },
        ]}
      />

      {/* Mobile & Tablet Stitch Owner Menu Drawer (OW-NAV-01) */}
      <OwnerStitchDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        user={user}
        memberships={memberships}
        activeOrganizationId={activeOrganizationId}
        activePropertyId={activePropertyId}
        properties={properties}
        onSelectOrganization={setActiveOrganizationId}
        onSelectProperty={setActivePropertyId}
        subscriptionPlanName={subscriptionPlanName}
        subscriptionMeta={subscriptionMeta}
        nextPlanCode={nextPlanCode}
        badges={badges}
        portalSwitches={drawerPortalSwitches}
        sections={filteredOwnerSections}
        onLogout={handleLogout}
      />

      {/* Mobile Workspace Scope Sheet */}
      <OwnerSheet
        open={scopeSheetOpen}
        onClose={() => setScopeSheetOpen(false)}
        title="Select property"
        subtitle="Filter dashboard metrics and lists by workspace"
        maxWidth="max-w-sm"
      >
        <div className="flex flex-col gap-3">
          {memberships.length > 1 && (
            <div className="flex flex-col gap-1.5 pb-2 border-b border-[#DEE5E1]">
              <label htmlFor="sheet-org-select" className="text-xs font-medium text-[#52655F]">
                Organisation
              </label>
              <select
                id="sheet-org-select"
                value={activeOrganizationId || ''}
                onChange={(e) => setActiveOrganizationId(e.target.value)}
                className="w-full min-h-[44px] rounded-lg bg-[#E6F7F2] border border-[#DEE5E1] px-3 text-sm font-medium text-[#06281F]"
              >
                {memberships.map((m) => {
                  const orgId = m.organization?._id || m.organization;
                  return (
                    <option key={orgId} value={orgId}>
                      {m.organization?.name || 'Organization'} ({m.role})
                    </option>
                  );
                })}
              </select>
            </div>
          )}

          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={() => {
                setActivePropertyId(null);
                setScopeSheetOpen(false);
              }}
              className={`w-full min-h-[48px] px-4 py-2.5 rounded-lg flex items-center justify-between gap-2 text-left transition-colors cursor-pointer ${
                !activePropertyId
                  ? 'bg-[#E6F7F2] border-2 border-[#008B80]'
                  : 'bg-white border border-[#DEE5E1] hover:bg-[#F8FAF9]'
              }`}
            >
              <span className="text-sm font-medium text-[#06281F] tabular-nums">
                {activeOrgName} · All properties ({properties.length})
              </span>
              {!activePropertyId && <Check className="w-4 h-4 text-[#006A62] shrink-0" />}
            </button>

            {properties.map((p) => {
              const selected = activePropertyId === p._id;
              return (
                <button
                  key={p._id}
                  type="button"
                  onClick={() => {
                    setActivePropertyId(p._id);
                    setScopeSheetOpen(false);
                  }}
                  className={`w-full min-h-[48px] px-4 py-2.5 rounded-lg flex items-center justify-between gap-2 text-left transition-colors cursor-pointer ${
                    selected
                      ? 'bg-[#E6F7F2] border-2 border-[#008B80]'
                      : 'bg-white border border-[#DEE5E1] hover:bg-[#F8FAF9]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[#06281F] truncate">{p.name}</div>
                    <div className="text-xs text-[#52655F] truncate">{p.locality || p.city}</div>
                  </div>
                  <span className="text-[11px] font-medium shrink-0 text-[#006A62]">
                    {p.isVerified && p.isPublished
                      ? 'Live'
                      : p.verificationStatus === 'PENDING'
                      ? 'Under review'
                      : 'Draft'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </OwnerSheet>

      {/* Desktop Sidebar Logout Confirmation */}
      <OwnerConfirmDialog
        open={desktopLogoutOpen}
        onClose={() => setDesktopLogoutOpen(false)}
        title="Log out of Hostelzzz?"
        message="You will need to sign in again to manage your properties and residents."
        confirmLabel="Log out"
        destructive
        onConfirm={() => {
          setDesktopLogoutOpen(false);
          handleLogout();
        }}
      />

      {/* Mobile Floating Owner Bottom Navigation Capsule (matches Customer MobileBottomNav) */}
      <nav
        aria-label="Owner navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 px-3 pointer-events-none"
        style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom, 0px))' }}
      >
        <div className="pointer-events-auto max-w-md mx-auto bg-[#06281F] border border-[#16362C] rounded-full px-1.5 py-1.5 shadow-lg flex items-center justify-between gap-0.5">
          {OWNER_BOTTOM_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = tab.match(location.pathname);

            if (active) {
              return (
                <NavLink
                  key={tab.to}
                  to={tab.to}
                  aria-current="page"
                  className="inline-flex items-center justify-center gap-1 px-3 py-2.5 rounded-full bg-[#02D8B4] text-[#06281F] font-heading font-semibold text-[11px] transition-all shrink-0 whitespace-nowrap"
                >
                  <Icon className="w-4 h-4 shrink-0" strokeWidth={2.2} />
                  <span className="leading-none">{tab.label}</span>
                </NavLink>
              );
            }

            return (
              <NavLink
                key={tab.to}
                to={tab.to}
                className="flex-1 flex flex-col items-center justify-center py-1 px-0.5 rounded-full text-white/85 hover:text-[#02D8B4] hover:bg-[#02D8B4]/10 transition-colors min-w-0"
              >
                <Icon className="w-[18px] h-[18px] shrink-0" strokeWidth={1.8} />
                <span className="text-[9.5px] font-medium leading-tight tracking-tight mt-0.5 whitespace-nowrap">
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
