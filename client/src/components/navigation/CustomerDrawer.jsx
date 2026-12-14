import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Bell,
  BedDouble,
  Building2,
  CalendarCheck2,
  CheckCircle2,
  ChevronRight,
  FileText,
  Headphones,
  Heart,
  Home,
  Info,
  LogIn,
  LogOut,
  ShieldCheck,
  Tag,
  Users,
  X,
} from 'lucide-react';
import { useAuthStore } from '../../store/useAuthStore';
import { appEnv } from '../../config/env';
import { useAppStore } from '../../store/useAppStore';
import { authService } from '../../services/auth.service';
import HostelzzzLogo from '../common/HostelzzzLogo';

export default function CustomerDrawer({ unreadNotifications = 0 }) {
  const navigate = useNavigate();
  const drawerOpen = useAppStore((s) => s.drawerOpen);
  const setDrawerOpen = useAppStore((s) => s.setDrawerOpen);
  const { user, clearAuth } = useAuthStore();

  const goTo = (path) => {
    setDrawerOpen(false);
    navigate(path);
  };

  const handleLogout = async () => {
    try {
      await authService.logout();
    } catch {
      // Clear local auth even if server session already expired
    }
    clearAuth();
    setDrawerOpen(false);
    navigate('/login');
  };

  const hasOwnerRole = appEnv.standaloneDemo || user?.roles?.some((r) =>
    ['OWNER', 'PROPERTY_MANAGER', 'WARDEN', 'ACCOUNTANT', 'KITCHEN_STAFF', 'HOUSEKEEPING_STAFF', 'MAINTENANCE_STAFF'].includes(r)
  );
  const hasAdminRole = appEnv.standaloneDemo || user?.roles?.some((r) => r === 'SUPER_ADMIN' || r.startsWith('PLATFORM_'));

  const primaryMenu = [
    { label: 'Home', path: '/', icon: Home, color: 'text-[#19B84B]', activeHighlight: true },
    { label: 'My Bookings', path: '/bookings', icon: CalendarCheck2, color: 'text-[#007F80]' },
    { label: 'My Stay', path: '/my-stay', icon: BedDouble, color: 'text-[#007F80]' },
    { label: 'Saved Stays', path: '/saved-stays', icon: Heart, color: 'text-rose-500' },
    {
      label: 'Notifications',
      path: '/notifications',
      icon: Bell,
      color: 'text-amber-500',
      badgeCount: unreadNotifications,
    },
  ];

  const secondaryMenu = [
    { label: 'Offers & Deals', path: '/offers', icon: Tag, color: 'text-amber-500', pill: 'New' },
    { label: 'Refer & Earn', path: '/refer-earn', icon: Users, color: 'text-[#007F80]' },
    { label: 'Partner With Us', path: '/partner-with-us', icon: Building2, color: 'text-[#063B49]' },
    { label: 'Help & Support', path: '/support', icon: Headphones, color: 'text-[#19B84B]' },
    { label: 'About Us', path: '/about', icon: Info, color: 'text-sky-600' },
    { label: 'Terms & Conditions', path: '/terms', icon: FileText, color: 'text-[#007F80]' },
    { label: 'Privacy Policy', path: '/privacy', icon: ShieldCheck, color: 'text-[#19B84B]' },
  ];

  return (
    <AnimatePresence>
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => setDrawerOpen(false)}
            className="fixed inset-0 bg-[#052D3D]/55 backdrop-blur-[2px]"
          />

          <motion.aside
            initial={{ x: '-100%' }}
            animate={{ x: 0 }}
            exit={{ x: '-100%' }}
            transition={{ type: 'spring', damping: 28, stiffness: 300 }}
            className="relative z-10 w-[85%] max-w-[330px] h-full bg-[#F7FAFC] flex flex-col shadow-2xl overflow-y-auto"
          >
            {/* Branded Teal Header + Curved Wave */}
            <div className="hz-header-gradient text-white px-4 pt-4 pb-6 relative overflow-hidden shrink-0">
              <div className="flex items-center justify-between mb-4">
                <HostelzzzLogo theme="dark" size="sm" />
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Close menu"
                  className="p-1.5 rounded-full hover:bg-white/15 transition cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {user ? (
                <button
                  type="button"
                  onClick={() => goTo('/profile')}
                  className="w-full flex items-center gap-3 text-left group cursor-pointer"
                >
                  <div className="w-16 h-16 rounded-full border-2 border-white/90 overflow-hidden bg-[#007F80] shrink-0 flex items-center justify-center shadow-md">
                    {user.avatarUrl ? (
                      <img src={user.avatarUrl} alt={user.fullName} className="w-full h-full object-cover" />
                    ) : (
                      <span className="font-heading text-xl font-bold text-white">
                        {user.fullName?.slice(0, 2).toUpperCase()}
                      </span>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="font-heading font-bold text-lg text-white truncate">{user.fullName}</div>
                    <div className="text-xs text-white/85 truncate">{user.email}</div>
                    <div className="text-xs text-white/85 truncate">{user.phone}</div>
                    {(user.isIdentityVerified || user.isEmailVerified) && (
                      <span className="mt-1.5 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white text-[#063B49] text-[11px] font-semibold">
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#19B84B]" />
                        Verified
                      </span>
                    )}
                  </div>
                  <ChevronRight className="w-5 h-5 text-white/75 group-hover:translate-x-0.5 transition-transform shrink-0" />
                </button>
              ) : (
                <div className="bg-white/10 rounded-2xl p-3 flex items-center justify-between gap-2">
                  <div>
                    <p className="font-heading font-bold text-sm">Welcome to Hostelzzz</p>
                    <p className="text-xs text-white/80">Sign in to manage bookings & stays</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => goTo('/login')}
                    className="px-3.5 py-2 rounded-xl bg-white text-[#063B49] text-xs font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer"
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    Login
                  </button>
                </div>
              )}

              {/* Green-to-Teal Decorative Wave */}
              <svg
                viewBox="0 0 340 28"
                preserveAspectRatio="none"
                className="absolute bottom-0 left-0 right-0 w-full h-6 pointer-events-none"
              >
                <path d="M0 16 C90 2, 210 26, 340 8 L340 28 L0 28 Z" fill="#19B84B" fillOpacity="0.45" />
                <path d="M0 20 C110 8, 220 28, 340 12 L340 28 L0 28 Z" fill="#F7FAFC" />
              </svg>
            </div>

            {/* Menu Cards */}
            <div className="p-3.5 space-y-3 flex-1">
              {(hasOwnerRole || hasAdminRole) && (
                <div className="bg-[#EAF9F6] border border-[#00CFC1]/40 rounded-2xl p-2 space-y-1">
                  {hasOwnerRole && (
                    <button
                      type="button"
                      onClick={() => goTo('/owner/dashboard')}
                      className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-sm font-semibold text-[#063B49] hover:bg-white transition cursor-pointer"
                    >
                      <span className="flex items-center gap-2.5">
                        <Building2 className="w-4 h-4 text-[#007F80]" />
                        Switch to Owner SaaS Portal
                      </span>
                      <ChevronRight className="w-4 h-4 text-[#007F80]" />
                    </button>
                  )}
                  {hasAdminRole && (
                    <button
                      type="button"
                      onClick={() => goTo('/admin/dashboard')}
                      className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-sm font-semibold text-[#063B49] hover:bg-white transition cursor-pointer"
                    >
                      <span className="flex items-center gap-2.5">
                        <ShieldCheck className="w-4 h-4 text-[#19B84B]" />
                        Switch to Super Admin Portal
                      </span>
                      <ChevronRight className="w-4 h-4 text-[#19B84B]" />
                    </button>
                  )}
                </div>
              )}

              <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden divide-y divide-slate-100">
                {primaryMenu.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.path}
                      type="button"
                      onClick={() => goTo(item.path)}
                      className={`w-full flex items-center justify-between px-4 py-3 text-left transition cursor-pointer ${
                        item.activeHighlight
                          ? 'bg-[#D1FAE5]/55 text-[#063B49] font-semibold'
                          : 'hover:bg-slate-50 text-[#101820] font-medium'
                      }`}
                    >
                      <span className="flex items-center gap-3 text-sm">
                        <Icon className={`w-5 h-5 ${item.color}`} />
                        {item.label}
                      </span>
                      <span className="flex items-center gap-2">
                        {item.badgeCount > 0 && (
                          <span className="min-w-5 h-5 px-1.5 rounded-full bg-[#DC2626] text-white text-[11px] font-bold flex items-center justify-center">
                            {item.badgeCount}
                          </span>
                        )}
                        <ChevronRight className="w-4 h-4 text-slate-400" />
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden divide-y divide-slate-100">
                {secondaryMenu.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.path}
                      type="button"
                      onClick={() => goTo(item.path)}
                      className="w-full flex items-center justify-between px-4 py-3 text-left hover:bg-slate-50 text-[#101820] font-medium transition cursor-pointer"
                    >
                      <span className="flex items-center gap-3 text-sm">
                        <Icon className={`w-5 h-5 ${item.color}`} />
                        {item.label}
                      </span>
                      <span className="flex items-center gap-2">
                        {item.pill && (
                          <span className="px-2 py-0.5 rounded-full bg-[#DCFCE7] text-[#15803D] text-[11px] font-bold">
                            {item.pill}
                          </span>
                        )}
                        <ChevronRight className="w-4 h-4 text-slate-400" />
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Bottom Logout */}
            {user && (
              <div className="p-3.5 pt-0">
                <button
                  type="button"
                  onClick={handleLogout}
                  className="w-full py-3 rounded-2xl bg-[#EAF9F6] hover:bg-red-50 text-[#DC2626] font-semibold text-sm flex items-center justify-center gap-2 border border-emerald-100 transition cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  Logout
                </button>
              </div>
            )}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
