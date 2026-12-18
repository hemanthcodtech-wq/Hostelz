import { Link } from 'react-router-dom';
import { Bell, Menu } from 'lucide-react';
import { appEnv } from '../../config/env';
import { useAppStore } from '../../store/useAppStore';
import { useAuthStore } from '../../store/useAuthStore';
import HostelzzzLogo from './HostelzzzLogo';

export default function BrandHeader({
  title,
  subtitle,
  badgeText,
  unreadCount = 0,
  compact = false,
  customerMode = false,
  onMenuClick,
  logoTo = '/',
  notificationsTo = '/notifications',
  profileTo,
}) {
  const setDrawerOpen = useAppStore((s) => s.setDrawerOpen);
  const user = useAuthStore((s) => s.user);
  const resolvedProfileTo = profileTo || (user || appEnv.standaloneDemo ? '/profile' : '/login');
  const userInitial = user?.fullName?.trim()?.[0]?.toUpperCase() || 'A';

  // On customer HomePage (compact + customerMode), HomePage renders the unified Stitch HZ-RES-008-V3 header
  if (compact && customerMode) {
    return null;
  }

  return (
    <>
      {/* Sticky Mobile Top Bar — Stitch Deep Forest (#06281F) */}
      <div className="md:hidden sticky top-0 z-40 bg-[#06281F] text-white border-b border-[#16362C]">
        <div className="relative flex items-center justify-between px-4 py-2.5">
          {customerMode ? (
            <div className="min-w-0 pr-2">
              {badgeText && (
                <span className="text-[10px] font-medium uppercase tracking-wider text-[#02D8B4] block">
                  {badgeText}
                </span>
              )}
              <h1 className="font-heading text-lg font-semibold text-white truncate">
                {title || 'Hostelzzz'}
              </h1>
            </div>
          ) : (
            <>
              <button
                type="button"
                onClick={() => (onMenuClick ? onMenuClick() : setDrawerOpen(true))}
                aria-label="Open menu"
                className="p-2 -ml-2 rounded-xl hover:bg-white/10 active:scale-95 transition cursor-pointer"
              >
                <Menu className="w-5 h-5 text-white stroke-[1.9]" />
              </button>

              <Link to={logoTo} aria-label="Hostelzzz Home">
                <HostelzzzLogo theme="dark" size="sm" showTagline />
              </Link>
            </>
          )}

          <div className="flex items-center gap-2 shrink-0">
            <Link
              to={notificationsTo}
              aria-label="Notifications"
              className="relative w-9 h-9 rounded-full bg-[#16362C] border border-[#2D4D42] flex items-center justify-center hover:border-[#02D8B4] transition"
            >
              <Bell className="w-4 h-4 text-white stroke-[1.8]" />
              {unreadCount > 0 && (
                <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#02D8B4] ring-2 ring-[#06281F]" />
              )}
            </Link>
            <Link
              to={resolvedProfileTo}
              aria-label="Profile"
              className="w-9 h-9 rounded-full bg-[#006A62] border border-[#02D8B4]/50 flex items-center justify-center overflow-hidden text-xs font-heading font-semibold text-white"
            >
              {user?.avatarUrl ? (
                <img
                  src={user.avatarUrl}
                  alt={user.fullName}
                  className="w-full h-full object-cover"
                />
              ) : (
                <span>{userInitial}</span>
              )}
            </Link>
          </div>
        </div>
      </div>

      {/* Sub-header Subtitle Banner (non-customer or when subtitle present) */}
      {!compact && title && !customerMode && (
        <header className="md:hidden bg-[#06281F] text-white px-5 pt-3 pb-5 border-b border-[#16362C]">
          {badgeText && (
            <span className="inline-flex items-center px-2.5 py-0.5 mb-1.5 rounded-full bg-[#16362C] border border-[#2D4D42] text-[10px] font-medium uppercase tracking-wider text-[#02D8B4]">
              {badgeText}
            </span>
          )}
          <h1 className="font-heading text-[22px] font-semibold text-white leading-tight">
            {title}
          </h1>
          {subtitle && (
            <p className="text-[13px] text-[#ABCEC0] mt-1 leading-snug">{subtitle}</p>
          )}
        </header>
      )}
    </>
  );
}
