import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Activity,
  BadgeCheck,
  Building2,
  CreditCard,
  FileBarChart,
  Headphones,
  Image,
  Landmark,
  Layers,
  LayoutDashboard,
  ListChecks,
  LogOut,
  MapPin,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  ReceiptText,
  RefreshCcw,
  Settings,
  ShieldCheck,
  Star,
  Tag,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import { useAuthStore } from '../store/useAuthStore';
import { authService } from '../services/auth.service';
import HostelzzzLogo from '../components/common/HostelzzzLogo';

const ADMIN_NAV = [
  { to: '/admin/dashboard', label: 'Overview', icon: LayoutDashboard },
  { to: '/admin/owners', label: 'Owner Organizations', icon: Building2 },
  { to: '/admin/brands', label: 'Brands', icon: Layers },
  { to: '/admin/properties', label: 'Properties', icon: Building2 },
  { to: '/admin/verifications', label: 'Verification Requests', icon: BadgeCheck },
  { to: '/admin/customers', label: 'Customers', icon: Users },
  { to: '/admin/residents', label: 'Residents', icon: Users },
  { to: '/admin/bookings', label: 'Marketplace Bookings', icon: ListChecks },
  { to: '/admin/plans', label: 'Subscription Plans', icon: CreditCard },
  { to: '/admin/subscriptions', label: 'Subscriptions', icon: CreditCard },
  { to: '/admin/commissions', label: 'Commissions', icon: Landmark },
  { to: '/admin/settlements', label: 'Settlements', icon: Landmark },
  { to: '/admin/transactions', label: 'Transactions', icon: ReceiptText },
  { to: '/admin/refunds', label: 'Refunds', icon: RefreshCcw },
  { to: '/admin/locations', label: 'Locations', icon: MapPin },
  { to: '/admin/categories', label: 'Categories & Amenities', icon: Layers },
  { to: '/admin/banners', label: 'Banners & Offers', icon: Image },
  { to: '/admin/reviews', label: 'Reviews Moderation', icon: Star },
  { to: '/admin/support', label: 'Support & Leads', icon: Headphones },
  { to: '/admin/team', label: 'Internal Team', icon: UserCog },
  { to: '/admin/reports', label: 'Reports & Analytics', icon: FileBarChart },
  { to: '/admin/audit-logs', label: 'Audit Logs', icon: Activity },
  { to: '/admin/settings', label: 'Platform Settings', icon: Settings },
];

export default function SuperAdminLayout() {
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const { user, clearAuth } = useAuthStore();

  const handleLogout = async () => {
    try {
      await authService.logout();
    } catch {
      // ignore
    }
    clearAuth();
    navigate('/admin/login');
  };

  return (
    <div className="min-h-dvh bg-[#F7FAFC] flex">
      <aside
        className={`hidden lg:flex flex-col bg-[#04232F] text-white transition-all duration-200 shrink-0 sticky top-0 h-dvh ${
          collapsed ? 'w-20' : 'w-64'
        }`}
      >
        <div className="h-16 px-4 flex items-center justify-between border-b border-white/10">
          {!collapsed && <HostelzzzLogo theme="dark" size="sm" showTagline={false} />}
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-label="Toggle sidebar"
            className="p-2 rounded-xl hover:bg-white/10 cursor-pointer ml-auto"
          >
            {collapsed ? <PanelLeftOpen className="w-5 h-5" /> : <PanelLeftClose className="w-5 h-5" />}
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto p-3 space-y-1 no-scrollbar">
          {ADMIN_NAV.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2 rounded-xl text-sm transition ${
                    isActive
                      ? 'bg-[#007F80] text-white font-semibold'
                      : 'text-white/75 hover:bg-white/10 hover:text-white'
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
          <Link to="/" className="flex items-center gap-3 px-3 py-2 rounded-xl text-xs text-white/80 hover:bg-white/10">
            <Tag className="w-4 h-4 shrink-0" />
            {!collapsed && <span>Marketplace</span>}
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs text-rose-300 hover:bg-white/10 cursor-pointer"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            {!collapsed && <span>Logout</span>}
          </button>
        </div>
      </aside>

      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div className="fixed inset-0 bg-black/50" onClick={() => setMobileOpen(false)} />
          <aside className="relative z-10 w-72 max-w-[85vw] bg-[#04232F] text-white flex flex-col h-full">
            <div className="h-16 px-4 flex items-center justify-between border-b border-white/10">
              <HostelzzzLogo theme="dark" size="sm" showTagline={false} />
              <button type="button" onClick={() => setMobileOpen(false)} className="p-2 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto p-3 space-y-1">
              {ADMIN_NAV.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-3 px-3 py-2 rounded-xl text-sm ${
                        isActive ? 'bg-[#007F80] text-white font-semibold' : 'text-white/80'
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
              aria-label="Open admin menu"
              className="p-2 -ml-2 rounded-xl hover:bg-white/10 cursor-pointer"
            >
              <Menu className="w-6 h-6 text-white" />
            </button>
            <HostelzzzLogo theme="dark" size="sm" showTagline />
            <div className="w-8 h-8 rounded-full bg-white/15 text-white text-xs font-bold flex items-center justify-center border border-white/50">
              {user?.fullName?.slice(0, 2).toUpperCase()}
            </div>
          </div>
          <svg viewBox="0 0 390 26" preserveAspectRatio="none" className="absolute bottom-0 left-0 right-0 w-full h-5 pointer-events-none">
            <path d="M0 16 C115 26, 225 4, 390 12 L390 26 L0 26 Z" fill="#19B84B" fillOpacity="0.6" />
            <path d="M0 18 C125 28, 240 8, 390 16 L390 26 L0 26 Z" fill="#FFFFFF" />
          </svg>
        </div>

        <header className="sticky top-0 z-30 h-16 bg-white border-b border-slate-200 px-4 lg:px-6 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#EAF9F6] text-[#063B49] text-xs font-bold">
              <ShieldCheck className="w-4 h-4 text-[#19B84B]" />
              Hostelzzz Super Admin Governance
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="text-right hidden sm:block">
              <div className="text-xs font-bold text-[#101820]">{user?.fullName}</div>
              <div className="text-[10px] text-[#007F80] font-semibold">{user?.roles?.join(', ')}</div>
            </div>
            <div className="w-8 h-8 rounded-full bg-[#063B49] text-white text-xs font-bold flex items-center justify-center">
              {user?.fullName?.slice(0, 2).toUpperCase()}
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
