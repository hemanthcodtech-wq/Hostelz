import { useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, ChevronRight, LogIn, LogOut, X } from 'lucide-react';
import HostelzzzLogo from '../common/HostelzzzLogo';
import { getInitials } from '../../utils/format';

/**
 * Reusable Customer-style Slide-out Drawer used by Customer, Owner, and Super Admin portals.
 * Matches the Customer Drawer reference: Forest-Teal wavy user header, Portal Switcher card,
 * grouped white rounded cards with colored icons + chevrons, and soft Logout button.
 */
export default function PortalDrawer({
  open,
  onClose,
  user,
  onLogout,
  profilePath = '/profile',
  loginPath = '/login',
  welcomeTitle = 'Welcome to Hostelzzz',
  welcomeSubtitle = 'Sign in to manage bookings & stays',
  verifiedLabel = 'Verified',
  portalSwitches = [],
  sections = [],
  headerControls = null,
}) {
  const navigate = useNavigate();
  const location = useLocation();

  const goTo = (path) => {
    onClose?.();
    navigate(path);
  };

  const isRouteActive = (item) => {
    if (item.exact) return location.pathname === item.to;
    if (item.to === '/') return location.pathname === '/';
    return location.pathname === item.to || location.pathname.startsWith(`${item.to}/`);
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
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
                  onClick={onClose}
                  aria-label="Close menu"
                  className="p-1.5 rounded-full hover:bg-white/15 transition cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {user ? (
                <button
                  type="button"
                  onClick={() => goTo(profilePath)}
                  className="w-full flex items-center gap-3 text-left group cursor-pointer"
                >
                  <div className="w-16 h-16 rounded-full border-2 border-white/90 overflow-hidden bg-[#007F80] shrink-0 flex items-center justify-center shadow-md">
                    {user.avatarUrl ? (
                      <img src={user.avatarUrl} alt={user.fullName} className="w-full h-full object-cover" />
                    ) : (
                      <span className="font-heading text-xl font-bold text-white">
                        {getInitials(user.fullName, 'HZ')}
                      </span>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="font-heading font-bold text-lg text-white truncate">{user.fullName}</div>
                    <div className="text-xs text-white/85 truncate">{user.email}</div>
                    {user.phone && <div className="text-xs text-white/85 truncate">{user.phone}</div>}
                    {(user.isIdentityVerified || user.isEmailVerified) && (
                      <span className="mt-1.5 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white text-[#063B49] text-[11px] font-semibold">
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#19B84B]" />
                        {verifiedLabel}
                      </span>
                    )}
                  </div>
                  <ChevronRight className="w-5 h-5 text-white/75 group-hover:translate-x-0.5 transition-transform shrink-0" />
                </button>
              ) : (
                <div className="bg-white/10 rounded-2xl p-3 flex items-center justify-between gap-2">
                  <div>
                    <p className="font-heading font-bold text-sm">{welcomeTitle}</p>
                    <p className="text-xs text-white/80">{welcomeSubtitle}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => goTo(loginPath)}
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
                aria-hidden="true"
                className="absolute bottom-0 left-0 right-0 w-full h-6 pointer-events-none"
              >
                <path d="M0 16 C90 2, 210 26, 340 8 L340 28 L0 28 Z" fill="#19B84B" fillOpacity="0.45" />
                <path d="M0 20 C110 8, 220 28, 340 12 L340 28 L0 28 Z" fill="#F7FAFC" />
              </svg>
            </div>

            {/* Menu Cards */}
            <div className="p-3.5 space-y-3 flex-1">
              {headerControls}

              {portalSwitches.length > 0 && (
                <div className="bg-[#EAF9F6] border border-[#00CFC1]/40 rounded-2xl p-2 space-y-1">
                  {portalSwitches.map((sw) => {
                    const Icon = sw.icon;
                    return (
                      <button
                        key={sw.to}
                        type="button"
                        onClick={() => goTo(sw.to)}
                        className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-sm font-semibold text-[#063B49] hover:bg-white transition cursor-pointer"
                      >
                        <span className="flex items-center gap-2.5">
                          <Icon className={`w-4 h-4 ${sw.iconColor || 'text-[#007F80]'}`} />
                          {sw.label}
                        </span>
                        <ChevronRight className={`w-4 h-4 ${sw.iconColor || 'text-[#007F80]'}`} />
                      </button>
                    );
                  })}
                </div>
              )}

              {sections.map((section, idx) => (
                <div key={section.title || idx} className="space-y-1.5">
                  {section.title && (
                    <div className="px-2 text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                      {section.title}
                    </div>
                  )}
                  <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden divide-y divide-slate-100">
                    {section.items.map((item) => {
                      const Icon = item.icon;
                      const active = isRouteActive(item);
                      return (
                        <button
                          key={item.to}
                          type="button"
                          onClick={() => goTo(item.to)}
                          className={`w-full flex items-center justify-between px-4 py-3 text-left transition cursor-pointer ${
                            active
                              ? 'bg-[#D1FAE5]/55 text-[#063B49] font-semibold'
                              : 'hover:bg-slate-50 text-[#101820] font-medium'
                          }`}
                        >
                          <span className="flex items-center gap-3 text-sm">
                            <Icon className={`w-5 h-5 ${item.color || 'text-[#007F80]'}`} />
                            {item.label}
                          </span>
                          <span className="flex items-center gap-2">
                            {item.badgeCount > 0 && (
                              <span className="min-w-5 h-5 px-1.5 rounded-full bg-[#DC2626] text-white text-[11px] font-bold flex items-center justify-center">
                                {item.badgeCount}
                              </span>
                            )}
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
              ))}
            </div>

            {/* Bottom Logout */}
            {user && onLogout && (
              <div className="p-3.5 pt-0">
                <button
                  type="button"
                  onClick={() => {
                    onClose?.();
                    onLogout();
                  }}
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
