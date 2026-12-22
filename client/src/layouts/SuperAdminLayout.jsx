import { useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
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
import { appEnv } from '../config/env';
import { useAuthStore } from '../store/useAuthStore';
import { authService } from '../services/auth.service';
import { adminService } from '../services/admin.service';
import BrandHeader from '../components/common/BrandHeader';
import PortalTopHeader from '../components/common/PortalTopHeader';
import PortalWaveFooter from '../components/common/PortalWaveFooter';
import {
  BuildingHeaderArt,
  CalendarHeaderArt,
  ShieldCheckHeaderArt,
} from '../components/common/HeaderIllustrations';
import MobileBottomNav from '../components/navigation/MobileBottomNav';
import PortalDrawer from '../components/navigation/PortalDrawer';
import PortalSidebarPanel from '../components/navigation/PortalSidebarPanel';

const ADMIN_SECTIONS = [
  {
    title: 'Users, Clients & Inventory',
    items: [
      { to: '/admin/dashboard', label: 'Dashboard Overview', icon: LayoutDashboard, color: 'text-[#006A62]', exact: true },
      { to: '/admin/customers', label: 'Customer Directory', icon: Users, color: 'text-[#008B80]' },
      { to: '/admin/residents', label: 'Resident Directory', icon: Users, color: 'text-[#06281F]' },
      { to: '/admin/owners', label: 'Property Owners (Clients)', icon: Building2, color: 'text-[#008B80]' },
      { to: '/admin/brands', label: 'Brands', icon: Layers, color: 'text-indigo-500' },
      { to: '/admin/properties', label: 'Properties', icon: Building2, color: 'text-sky-600' },
      { to: '/admin/verifications', label: 'Verification Queue', icon: BadgeCheck, color: 'text-[#006A62]' },
      { to: '/admin/inventory', label: 'Rooms & Bed Inventory', icon: BedDouble, color: 'text-[#008B80]' },
      { to: '/admin/bookings', label: 'Bookings', icon: ListChecks, color: 'text-amber-500' },
    ],
  },
  {
    title: 'Revenue, Plans & Finance',
    items: [
      { to: '/admin/finance', label: 'Revenue & Finance', icon: Landmark, color: 'text-[#006A62]' },
      { to: '/admin/plans', label: 'Subscription Plans', icon: CreditCard, color: 'text-[#008B80]' },
      { to: '/admin/subscriptions', label: 'Owner Subscriptions', icon: CreditCard, color: 'text-[#006A62]' },
      { to: '/admin/commission-settings', label: 'Commission Settings', icon: Calculator, color: 'text-[#06281F]' },
      { to: '/admin/commissions', label: 'Commissions', icon: Landmark, color: 'text-emerald-600' },
      { to: '/admin/settlements', label: 'Settlements', icon: Landmark, color: 'text-[#06281F]' },
      { to: '/admin/transactions', label: 'Transactions', icon: ReceiptText, color: 'text-sky-600' },
      { to: '/admin/refunds', label: 'Cancellations & Refunds', icon: RefreshCcw, color: 'text-rose-500' },
    ],
  },
  {
    title: 'Operations, Team & Content',
    items: [
      { to: '/admin/leads', label: 'Owner Leads & Onboarding', icon: UserPlus, color: 'text-[#006A62]' },
      { to: '/admin/offers', label: 'Offers & Promotions', icon: Tag, color: 'text-amber-500' },
      { to: '/admin/locations', label: 'Locations', icon: MapPin, color: 'text-[#006A62]' },
      { to: '/admin/categories', label: 'Categories', icon: Layers, color: 'text-[#008B80]' },
      { to: '/admin/amenities', label: 'Amenities', icon: Layers, color: 'text-sky-600' },
      { to: '/admin/banners', label: 'Banners', icon: Image, color: 'text-amber-500' },
      { to: '/admin/content', label: 'CMS FAQs & Policies', icon: FileText, color: 'text-[#06281F]' },
      { to: '/admin/notifications', label: 'Notifications Hub', icon: Bell, color: 'text-amber-500' },
      { to: '/admin/support', label: 'Complaints & Support', icon: Headphones, color: 'text-[#006A62]' },
      { to: '/admin/community-moderation', label: 'Community Moderation', icon: MessageSquareWarning, color: 'text-rose-500' },
      { to: '/admin/reviews', label: 'Reviews Moderation', icon: Star, color: 'text-amber-500' },
    ],
  },
  {
    title: 'Reports, Security & Settings',
    items: [
      { to: '/admin/reports', label: 'Reports & Analytics', icon: FileBarChart, color: 'text-[#006A62]' },
      { to: '/admin/team', label: 'Internal Team', icon: UserCog, color: 'text-[#008B80]' },
      { to: '/admin/roles', label: 'Roles & Permissions', icon: Lock, color: 'text-[#06281F]' },
      { to: '/admin/audit-logs', label: 'Audit Logs & Security', icon: Activity, color: 'text-rose-500' },
      { to: '/admin/settings', label: 'General Settings', icon: Settings, color: 'text-slate-600' },
    ],
  },
];

function resolveAdminMobileHeader(pathname) {
  if (pathname.startsWith('/admin/verifications')) {
    return {
      title: 'Verification Queue',
      subtitle: 'Approve or reject property compliance & KYC requests',
      illustration: <ShieldCheckHeaderArt />,
    };
  }
  if (pathname.startsWith('/admin/inventory')) {
    return {
      title: 'Bed Inventory',
      subtitle: 'Synchronized room & bed availability monitor',
      illustration: <BuildingHeaderArt />,
    };
  }
  if (pathname.startsWith('/admin/owners') || pathname.startsWith('/admin/properties') || pathname.startsWith('/admin/brands') || pathname.startsWith('/admin/leads')) {
    return {
      title: 'Clients & Listings',
      subtitle: 'Govern owner organizations, brands & live stays',
      illustration: <BuildingHeaderArt />,
    };
  }
  if (pathname.startsWith('/admin/finance') || pathname.startsWith('/admin/commissions') || pathname.startsWith('/admin/commission-settings') || pathname.startsWith('/admin/settlements') || pathname.startsWith('/admin/plans') || pathname.startsWith('/admin/subscriptions') || pathname.startsWith('/admin/transactions') || pathname.startsWith('/admin/refunds')) {
    return {
      title: 'Revenue & Finance',
      subtitle: 'Platform revenue, plans, commissions & settlements',
      illustration: <CalendarHeaderArt />,
    };
  }
  if (pathname.startsWith('/admin/settings') || pathname.startsWith('/admin/audit-logs') || pathname.startsWith('/admin/team') || pathname.startsWith('/admin/roles')) {
    return {
      title: 'Team & Security',
      subtitle: 'Internal roles, permissions & audit trail',
      illustration: <ShieldCheckHeaderArt />,
    };
  }
  return {
    title: 'Super Admin',
    subtitle: 'Central platform oversight, billing & marketplace health',
    illustration: <ShieldCheckHeaderArt />,
  };
}

export default function SuperAdminLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const { user, clearAuth } = useAuthStore();

  const overviewQuery = useQuery({
    queryKey: ['admin', 'overview'],
    queryFn: adminService.getOverview,
    staleTime: 60000,
  });

  const handleLogout = async () => {
    try {
      await authService.logout();
    } catch {
      // ignore
    }
    clearAuth();
    navigate('/admin/login');
  };

  const metrics = overviewQuery.data?.metrics || {};
  const hasOwnerAccess = appEnv.standaloneDemo || user?.roles?.some((r) =>
    ['OWNER', 'PROPERTY_MANAGER', 'WARDEN', 'ACCOUNTANT'].includes(r)
  );
  const mobileHeader = resolveAdminMobileHeader(location.pathname);

  const adminBottomItems = [
    { to: '/admin/dashboard', label: 'Overview', icon: LayoutDashboard, exact: true },
    { to: '/admin/properties', label: 'Properties', icon: Building2 },
    { to: '/admin/verifications', label: 'Verify', icon: BadgeCheck, isCenter: true },
    { to: '/admin/finance', label: 'Finance', icon: Landmark },
    { to: '/admin/settings', label: 'Settings', icon: Settings },
  ];

  const portalSwitches = [
    { label: 'Customer Marketplace', to: '/', icon: Home, iconColor: 'text-[#006A62]' },
    ...(hasOwnerAccess
      ? [{ label: 'Owner Portal', to: '/owner/dashboard', icon: Building2, iconColor: 'text-[#008B80]' }]
      : []),
  ];

  return (
    <div className="min-h-dvh flex flex-col bg-[#F4F8F6]">
      {/* Mobile Customer-Matched Sticky Header + Animated Wave Sub-Header */}
      <BrandHeader
        badgeText="Super Admin Governance"
        title={mobileHeader.title}
        subtitle={mobileHeader.subtitle}
        illustration={mobileHeader.illustration}
        onMenuClick={() => setMobileOpen(true)}
        logoTo="/admin/dashboard"
        notificationsTo="/admin/notifications"
        profileTo="/admin/settings"
      />

      {/* Desktop & Tablet Sticky Forest-Teal Header (Exact Customer Design) */}
      <PortalTopHeader
        logoTo="/admin/dashboard"
        onTabletDrawerOpen={() => setMobileOpen(true)}
        leftSlot={(
          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#16362C] border border-[#2D4D42] text-xs font-semibold text-[#02D8B4]">
            <ShieldCheck className="w-3.5 h-3.5 text-[#02D8B4]" />
            <span>Platform Control</span>
          </div>
        )}
        navVisibilityClass="hidden xl:flex"
        navItems={[
          { to: '/admin/dashboard', label: 'Overview', exact: true },
          { to: '/admin/properties', label: 'Properties' },
          { to: '/admin/verifications', label: 'Verifications' },
          { to: '/admin/finance', label: 'Finance' },
          { to: '/admin/reports', label: 'Reports' },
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
        )}
        user={user}
        profileTo="/admin/settings"
        profileSublabel="Super Admin"
        loginTo="/admin/login"
        notificationsTo="/admin/notifications"
      />

      {/* Centered Customer-Style Container with Collapsible Card Sidebar + Content */}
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
            { label: 'Pending', value: metrics.pendingVerifications ?? 0, color: 'text-amber-600' },
          ]}
          portalSwitches={portalSwitches}
          sections={ADMIN_SECTIONS}
          onLogout={handleLogout}
        />

        <main className="flex-1 min-w-0 pb-28 md:pb-6">
          <Outlet />
        </main>
      </div>

      {/* Desktop Branded Wavy Forest-Teal Footer (Exact Customer Design) */}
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

      {/* Customer-Style Slide-Out Drawer (Mobile & Tablet) */}
      <PortalDrawer
        open={mobileOpen}
        onClose={() => setMobileOpen(false)}
        user={user}
        onLogout={handleLogout}
        profilePath="/admin/settings"
        loginPath="/admin/login"
        welcomeTitle="Hostelzzz Super Admin"
        welcomeSubtitle="Central governance & platform control"
        verifiedLabel="Super Admin"
        portalSwitches={portalSwitches}
        sections={ADMIN_SECTIONS}
      />

      {/* Mobile Notched 5-Tab Bottom Navigation */}
      <MobileBottomNav items={adminBottomItems} visibilityClass="md:hidden" layoutGroupId="adminBottomGlow" />
    </div>
  );
}
