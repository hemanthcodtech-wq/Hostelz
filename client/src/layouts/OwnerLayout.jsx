import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  BedDouble,
  Building2,
  CalendarCheck2,
  CreditCard,
  FileSpreadsheet,
  Headphones,
  Layers,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  MessageSquareWarning,
  PanelLeftClose,
  PanelLeftOpen,
  Receipt,
  Settings,
  Tag,
  UserCheck,
  Users,
  Utensils,
  Wallet,
  Wrench,
  X,
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { useAuthStore } from '../store/useAuthStore';
import { authService } from '../services/auth.service';
import { ownerService } from '../services/owner.service';
import HostelzzzLogo from '../components/common/HostelzzzLogo';

const OWNER_NAV = [
  { to: '/owner/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/owner/brands', label: 'Brands', icon: Layers },
  { to: '/owner/properties', label: 'Properties', icon: Building2 },
  { to: '/owner/inventory', label: 'Rooms & Beds', icon: BedDouble },
  { to: '/owner/bookings', label: 'Bookings', icon: CalendarCheck2 },
  { to: '/owner/residents', label: 'Residents', icon: UserCheck },
  { to: '/owner/rent', label: 'Rent & Collections', icon: Wallet },
  { to: '/owner/food', label: 'Food & Meal RSVP', icon: Utensils },
  { to: '/owner/complaints', label: 'Complaints & Services', icon: MessageSquareWarning },
  { to: '/owner/staff', label: 'Staff Management', icon: Users },
  { to: '/owner/expenses', label: 'Expenses', icon: Receipt },
  { to: '/owner/offers', label: 'Offers & Coupons', icon: Tag },
  { to: '/owner/announcements', label: 'Announcements', icon: Megaphone },
  { to: '/owner/reports', label: 'Reports & Exports', icon: FileSpreadsheet },
  { to: '/owner/subscription', label: 'Subscription & Billing', icon: CreditCard },
  { to: '/owner/commissions', label: 'Commissions & Settlements', icon: BarChart3 },
  { to: '/owner/settings', label: 'Settings', icon: Settings },
];

export default function OwnerLayout() {
  const navigate = useNavigate();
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

  return (
    <div className="min-h-dvh bg-[#F7FAFC] flex">
      {/* Desktop Collapsible Sidebar */}
      <aside
        className={`hidden lg:flex flex-col hz-header-gradient text-white transition-all duration-200 shrink-0 sticky top-0 h-dvh ${
          collapsed ? 'w-20' : 'w-64'
        }`}
      >
        <div className="h-16 px-4 flex items-center justify-between border-b border-white/10">
          {!collapsed && <HostelzzzLogo theme="dark" size="sm" showTagline={false} />}
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-label="Toggle sidebar"
            className="p-2 rounded-xl hover:bg-white/10 transition cursor-pointer ml-auto"
          >
            {collapsed ? <PanelLeftOpen className="w-5 h-5" /> : <PanelLeftClose className="w-5 h-5" />}
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto p-3 space-y-1 no-scrollbar">
          {OWNER_NAV.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition ${
                    isActive
                      ? 'bg-[#19B84B] text-white font-semibold shadow-sm'
                      : 'text-white/80 hover:bg-white/10 hover:text-white'
                  }`
                }
                title={collapsed ? item.label : undefined}
              >
                <Icon className="w-4 h-4 shrink-0" />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </NavLink>
            );
          })}
        </nav>

        <div className="p-3 border-t border-white/10 space-y-1">
          <Link
            to="/"
            className="flex items-center gap-3 px-3 py-2 rounded-xl text-xs text-white/80 hover:bg-white/10"
          >
            <Wrench className="w-4 h-4 shrink-0" />
            {!collapsed && <span>Customer Marketplace</span>}
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs text-rose-200 hover:bg-white/10 cursor-pointer"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            {!collapsed && <span>Logout</span>}
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div className="fixed inset-0 bg-black/50" onClick={() => setMobileOpen(false)} />
          <aside className="relative z-10 w-72 max-w-[85vw] hz-header-gradient text-white flex flex-col h-full">
            <div className="h-16 px-4 flex items-center justify-between border-b border-white/10">
              <HostelzzzLogo theme="dark" size="sm" showTagline={false} />
              <button type="button" onClick={() => setMobileOpen(false)} className="p-2 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto p-3 space-y-1">
              {OWNER_NAV.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm ${
                        isActive ? 'bg-[#19B84B] text-white font-semibold' : 'text-white/85'
                      }`
                    }
                  >
                    <Icon className="w-4 h-4" />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Mobile Branded Header Strip */}
        <div
          className="lg:hidden sticky top-0 z-40 text-white px-4 pt-3 pb-6"
          style={{ background: 'linear-gradient(135deg, #03262E 0%, #053E47 55%, #085E65 100%)' }}
        >
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open owner menu"
              className="p-2 -ml-2 rounded-xl hover:bg-white/10 cursor-pointer"
            >
              <Menu className="w-6 h-6 text-white" />
            </button>
            <HostelzzzLogo theme="dark" size="sm" showTagline />
            <div className="w-8 h-8 rounded-full bg-white/15 text-white font-bold text-xs flex items-center justify-center border border-white/50">
              {user?.fullName?.slice(0, 2).toUpperCase()}
            </div>
          </div>
          <svg viewBox="0 0 390 26" preserveAspectRatio="none" className="absolute bottom-0 left-0 right-0 w-full h-5 pointer-events-none">
            <path d="M0 16 C115 26, 225 4, 390 12 L390 26 L0 26 Z" fill="#19B84B" fillOpacity="0.6" />
            <path d="M0 18 C125 28, 240 8, 390 16 L390 26 L0 26 Z" fill="#FFFFFF" />
          </svg>
        </div>

        <header className="sticky top-0 z-30 h-16 bg-white border-b border-slate-200 px-4 lg:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <select
                aria-label="Organization"
                value={activeOrganizationId || ''}
                onChange={(e) => setActiveOrganizationId(e.target.value)}
                className="px-3 py-1.5 rounded-xl border border-slate-200 bg-[#F7FAFC] text-xs font-semibold text-[#063B49] max-w-[180px]"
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
                className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-medium text-[#101820] max-w-[200px]"
              >
                <option value="">All Properties ({properties.length})</option>
                {properties.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Link
              to="/help"
              className="hidden sm:inline-flex items-center gap-1.5 text-xs font-medium text-[#64748B] hover:text-[#007F80]"
            >
              <Headphones className="w-4 h-4" />
              Support
            </Link>
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-full bg-[#EAF9F6] text-[#007F80] font-bold text-xs flex items-center justify-center">
                {user?.fullName?.slice(0, 2).toUpperCase()}
              </div>
              <div className="hidden sm:block text-left">
                <div className="text-xs font-bold text-[#101820]">{user?.fullName}</div>
                <div className="text-[10px] text-[#64748B]">Owner SaaS Portal</div>
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-6 max-w-[1600px] w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
