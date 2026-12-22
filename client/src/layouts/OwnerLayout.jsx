import { useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  BarChart3,
  BedDouble,
  Building2,
  CalendarCheck2,
  CreditCard,
  FileSpreadsheet,
  Headphones,
  Home,
  Landmark,
  Layers,
  LayoutDashboard,
  Lock,
  LogOut,
  Megaphone,
  MessageSquare,
  MessageSquareWarning,
  Receipt,
  ReceiptText,
  Settings,
  ShieldCheck,
  Sparkles,
  Tag,
  UserCheck,
  Users,
  Utensils,
  Wallet,
  Wifi,
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { appEnv } from '../config/env';
import { useAuthStore } from '../store/useAuthStore';
import { authService } from '../services/auth.service';
import { ownerService } from '../services/owner.service';
import BrandHeader from '../components/common/BrandHeader';
import PortalTopHeader from '../components/common/PortalTopHeader';
import PortalWaveFooter from '../components/common/PortalWaveFooter';
import {
  BuildingHeaderArt,
  CalendarHeaderArt,
  MyStayHeaderArt,
  ShieldCheckHeaderArt,
} from '../components/common/HeaderIllustrations';
import MobileBottomNav from '../components/navigation/MobileBottomNav';
import PortalDrawer from '../components/navigation/PortalDrawer';
import PortalSidebarPanel from '../components/navigation/PortalSidebarPanel';

const OWNER_SECTIONS = [
  {
    title: 'Portfolio & Inventory',
    items: [
      { to: '/owner/dashboard', label: 'Dashboard', icon: LayoutDashboard, color: 'text-[#006A62]', exact: true },
      { to: '/owner/brands', label: 'Brands', icon: Layers, color: 'text-indigo-500' },
      { to: '/owner/properties', label: 'Properties', icon: Building2, color: 'text-sky-600' },
      { to: '/owner/rooms', label: 'Floors & Rooms', icon: Building2, color: 'text-[#008B80]' },
      { to: '/owner/inventory', label: 'Bed Inventory', icon: BedDouble, color: 'text-[#06281F]' },
      { to: '/owner/vacancy', label: 'Vacancy Opportunities', icon: Sparkles, color: 'text-[#006A62]' },
    ],
  },
  {
    title: 'Bookings & Resident Lifecycle',
    items: [
      { to: '/owner/bookings', label: 'Booking Requests', icon: CalendarCheck2, color: 'text-[#008B80]' },
      { to: '/owner/check-ins', label: 'Check-In Desk', icon: UserCheck, color: 'text-[#006A62]' },
      { to: '/owner/residents', label: 'Active Residents', icon: Users, color: 'text-[#06281F]' },
      { to: '/owner/checkouts', label: 'Checkouts & Notices', icon: LogOut, color: 'text-amber-600' },
      { to: '/owner/property-services', label: 'Wi-Fi & Services', icon: Wifi, color: 'text-[#008B80]' },
      { to: '/owner/community', label: 'Community Chat', icon: MessageSquare, color: 'text-sky-600' },
    ],
  },
  {
    title: 'Rent, Finance & Kitchen',
    items: [
      { to: '/owner/finance', label: 'Finance Dashboard', icon: Landmark, color: 'text-[#006A62]' },
      { to: '/owner/rent', label: 'Rent Management', icon: Wallet, color: 'text-[#006A62]' },
      { to: '/owner/dues', label: 'Pending Dues', icon: AlertCircle, color: 'text-rose-500' },
      { to: '/owner/deposits', label: 'Security Deposits', icon: ShieldCheck, color: 'text-[#008B80]' },
      { to: '/owner/payments', label: 'Payments History', icon: ReceiptText, color: 'text-sky-600' },
      { to: '/owner/expenses', label: 'Expenses', icon: Receipt, color: 'text-orange-500' },
      { to: '/owner/food', label: 'Food Menu & RSVP', icon: Utensils, color: 'text-amber-500' },
    ],
  },
  {
    title: 'Team, Growth & Billing',
    items: [
      { to: '/owner/complaints', label: 'Complaints & Maint.', icon: MessageSquareWarning, color: 'text-rose-500' },
      { to: '/owner/announcements', label: 'Announcements', icon: Megaphone, color: 'text-[#008B80]' },
      { to: '/owner/staff', label: 'Staff & Attendance', icon: Users, color: 'text-[#008B80]' },
      { to: '/owner/roles', label: 'Staff Roles & Access', icon: Lock, color: 'text-[#06281F]' },
      { to: '/owner/offers', label: 'Offers & Promotions', icon: Tag, color: 'text-amber-500', pill: 'Growth' },
      { to: '/owner/reports', label: 'Reports & Downloads', icon: FileSpreadsheet, color: 'text-[#006A62]' },
      { to: '/owner/commissions', label: 'Commissions', icon: BarChart3, color: 'text-emerald-600' },
      { to: '/owner/subscription', label: 'Subscription Plans', icon: CreditCard, color: 'text-[#06281F]' },
      { to: '/owner/settings', label: 'Profile & Settings', icon: Settings, color: 'text-slate-600' },
    ],
  },
];

function resolveOwnerMobileHeader(pathname) {
  if (pathname.startsWith('/owner/properties') || pathname.startsWith('/owner/brands')) {
    return {
      title: 'Properties & Brands',
      subtitle: 'Manage listings, amenities, policies & verification',
      illustration: <BuildingHeaderArt />,
    };
  }
  if (pathname.startsWith('/owner/inventory') || pathname.startsWith('/owner/rooms') || pathname.startsWith('/owner/beds')) {
    return {
      title: 'Rooms & Beds',
      subtitle: 'Real-time bed inventory, block/unblock & monthly rent',
      illustration: <MyStayHeaderArt />,
    };
  }
  if (pathname.startsWith('/owner/bookings') || pathname.startsWith('/owner/residents')) {
    return {
      title: 'Bookings & Residents',
      subtitle: 'Approvals, walk-in KYC, bed transfers & checkouts',
      illustration: <CalendarHeaderArt />,
    };
  }
  if (pathname.startsWith('/owner/rent') || pathname.startsWith('/owner/expenses') || pathname.startsWith('/owner/subscription') || pathname.startsWith('/owner/commissions')) {
    return {
      title: 'Rent & Finance',
      subtitle: 'Collections, receipts, expenses & plan billing',
      illustration: <CalendarHeaderArt />,
    };
  }
  if (pathname.startsWith('/owner/food') || pathname.startsWith('/owner/complaints') || pathname.startsWith('/owner/staff')) {
    return {
      title: 'Daily Operations',
      subtitle: 'Food RSVP & costs, service tickets & staff payroll',
      illustration: <ShieldCheckHeaderArt />,
    };
  }
  if (pathname.startsWith('/owner/settings') || pathname.startsWith('/owner/offers') || pathname.startsWith('/owner/announcements') || pathname.startsWith('/owner/reports')) {
    return {
      title: 'Growth & Control',
      subtitle: 'Offers, announcements, CSV exports & preferences',
      illustration: <ShieldCheckHeaderArt />,
    };
  }
  return {
    title: 'Owner Dashboard',
    subtitle: 'Consolidated occupancy, rent & property metrics',
    illustration: <BuildingHeaderArt />,
  };
}

export default function OwnerLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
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

  const handleLogout = async () => {
    try {
      await authService.logout();
    } catch {
      // ignore
    }
    clearAuth();
    navigate('/owner/login');
  };

  const properties = propsQuery.data?.properties || [];
  const totalBeds = properties.reduce((acc, p) => acc + (p.totalBedsCount ?? p.totalBeds ?? 0), 0);
  const freeBeds = properties.reduce((acc, p) => acc + (p.availableBedsCount ?? p.availableBeds ?? 0), 0);
  const hasAdminAccess = appEnv.standaloneDemo || user?.roles?.some((r) => r === 'SUPER_ADMIN' || r.startsWith('PLATFORM_'));

  const mobileHeader = resolveOwnerMobileHeader(location.pathname);

  const ownerBottomItems = [
    { to: '/owner/dashboard', label: 'Home', icon: LayoutDashboard, exact: true },
    { to: '/owner/properties', label: 'Properties', icon: Building2 },
    { to: '/owner/inventory', label: 'Beds', icon: BedDouble, isCenter: true },
    { to: '/owner/residents', label: 'Residents', icon: UserCheck },
    { to: '/owner/finance', label: 'Finance', icon: Landmark },
  ];

  const portalSwitches = [
    { label: 'Customer Marketplace', to: '/', icon: Home, iconColor: 'text-[#006A62]' },
    ...(hasAdminAccess
      ? [{ label: 'Super Admin Portal', to: '/admin/dashboard', icon: ShieldCheck, iconColor: 'text-[#008B80]' }]
      : []),
  ];

  const renderContextSelectors = (variant = 'header') => {
    const isHeader = variant === 'header';
    const cls = isHeader
      ? 'px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/15 border border-white/20 text-white text-xs font-semibold cursor-pointer max-w-[140px] truncate [&>option]:text-[#06281F]'
      : 'flex-1 min-w-[130px] px-3 py-2 rounded-xl border border-[#D2E7DF] bg-[#F3FFF9] text-xs font-semibold text-[#06281F]';

    return (
      <div className={isHeader ? 'flex items-center gap-2' : 'flex flex-wrap gap-2'}>
        <select
          aria-label="Organization"
          value={activeOrganizationId || ''}
          onChange={(e) => setActiveOrganizationId(e.target.value)}
          className={cls}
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
          className={cls}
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
  };

  return (
    <div className="min-h-dvh flex flex-col bg-[#F4F8F6]">
      {/* Mobile Customer-Matched Sticky Header + Animated Wave Sub-Header */}
      <BrandHeader
        badgeText="Owner Portal"
        title={mobileHeader.title}
        subtitle={mobileHeader.subtitle}
        illustration={mobileHeader.illustration}
        onMenuClick={() => setMobileOpen(true)}
        logoTo="/owner/dashboard"
        notificationsTo="/owner/complaints"
        profileTo="/owner/settings"
      />

      {/* Desktop & Tablet Sticky Forest-Teal Header (Exact Customer Design) */}
      <PortalTopHeader
        logoTo="/owner/dashboard"
        onTabletDrawerOpen={() => setMobileOpen(true)}
        leftSlot={renderContextSelectors('header')}
        navVisibilityClass="hidden 2xl:flex"
        navItems={[
          { to: '/owner/dashboard', label: 'Dashboard', exact: true },
          { to: '/owner/properties', label: 'Properties' },
          { to: '/owner/inventory', label: 'Beds' },
          { to: '/owner/bookings', label: 'Bookings' },
          { to: '/owner/rent', label: 'Rent' },
        ]}
        rightSlot={(
          <>
            <Link
              to="/"
              className="hidden lg:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#16362C] border border-[#2D4D42] hover:bg-[#003732] text-xs font-semibold text-white transition"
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
        )}
        user={user}
        profileTo="/owner/settings"
        profileSublabel="Owner Portal"
        loginTo="/owner/login"
        notificationsTo="/owner/complaints"
      />

      {/* Centered Customer-Style Container with Collapsible Card Sidebar + Content */}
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
          portalSwitches={portalSwitches}
          sections={OWNER_SECTIONS}
          onLogout={handleLogout}
        />

        <main className="flex-1 min-w-0 pb-28 md:pb-6">
          {/* Compact Mobile Context Switcher Bar */}
          <div className="md:hidden bg-white border border-[#DEE5E1] rounded-2xl p-3 mb-4">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-[#006A62] mb-1.5">
              Active Organization &amp; Property
            </div>
            {renderContextSelectors('card')}
          </div>

          <Outlet />
        </main>
      </div>

      {/* Desktop Branded Wavy Forest-Teal Footer (Exact Customer Design) */}
      <PortalWaveFooter
        description="Multi-brand & multi-property hostel, PG and co-living management workspace integrated directly with Hostelzzz Marketplace inventory."
        columns={[
          {
            heading: 'Property Operations',
            links: [
              { to: '/owner/dashboard', label: 'Analytics Dashboard' },
              { to: '/owner/properties', label: 'Properties & Policies' },
              { to: '/owner/inventory', label: 'Rooms & Bed Inventory' },
              { to: '/owner/bookings', label: 'Bookings & Residents' },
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
              { to: '/owner/offers', label: 'Offers & Coupons' },
              { to: '/help', label: 'Owner Help & FAQ' },
              { to: '/terms', label: 'Terms & Privacy' },
            ],
          },
        ]}
      />

      {/* Customer-Style Slide-Out Drawer (Mobile & Tablet) */}
      <PortalDrawer
        open={mobileOpen}
        onClose={() => setMobileOpen(false)}
        user={user}
        onLogout={handleLogout}
        profilePath="/owner/settings"
        loginPath="/owner/login"
        welcomeTitle="Hostelzzz Owner Portal"
        welcomeSubtitle="Sign in to manage properties & residents"
        verifiedLabel="Owner Portal"
        headerControls={(
          <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-3 space-y-2">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#008B80]">
              Workspace Context
            </div>
            {renderContextSelectors('card')}
          </div>
        )}
        portalSwitches={portalSwitches}
        sections={OWNER_SECTIONS}
      />

      {/* Mobile Notched 5-Tab Bottom Navigation */}
      <MobileBottomNav items={ownerBottomItems} visibilityClass="md:hidden" layoutGroupId="ownerBottomGlow" />
    </div>
  );
}
