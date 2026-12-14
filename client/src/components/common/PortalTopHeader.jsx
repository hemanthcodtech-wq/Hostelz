import { Link, NavLink } from 'react-router-dom';
import { Bell, Heart, LogIn, Menu } from 'lucide-react';
import HostelzzzLogo from './HostelzzzLogo';

/**
 * Shared Customer-style Desktop & Tablet Sticky Top Navigation Bar
 * used across Customer Marketplace, Owner Portal, and Super Admin portals.
 */
export default function PortalTopHeader({
  logoTo = '/',
  navItems = [],
  navVisibilityClass = 'flex',
  leftSlot = null,
  rightSlot = null,
  onTabletDrawerOpen = null,
  user = null,
  profileTo = '/profile',
  profileSublabel = '',
  loginTo = '/login',
  savedTo = null,
  notificationsTo = '/notifications',
  unreadCount = 0,
}) {
  return (
    <header
      className="hidden md:block sticky top-0 z-40 text-white shadow-md"
      style={{
        background: 'linear-gradient(135deg, #03262E 0%, #053E47 55%, #085E65 100%)',
      }}
    >
      <div className="max-w-[1440px] mx-auto px-5 lg:px-8 h-[72px] flex items-center justify-between gap-4">
        <div className="flex items-center gap-4 lg:gap-6 min-w-0">
          {onTabletDrawerOpen && (
            <button
              type="button"
              onClick={onTabletDrawerOpen}
              aria-label="Open portal navigation drawer"
              className="lg:hidden p-2 -ml-2 rounded-xl hover:bg-white/10 transition cursor-pointer shrink-0"
            >
              <Menu className="w-5 h-5 text-white" />
            </button>
          )}

          <Link to={logoTo} className="shrink-0">
            <HostelzzzLogo theme="dark" size="sm" showTagline />
          </Link>

          {leftSlot}

          {navItems.length > 0 && (
            <nav aria-label="Desktop Navigation" className={`${navVisibilityClass} items-center gap-1 lg:gap-1.5`}>
              {navItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.exact}
                  className={({ isActive }) =>
                    `px-3 py-1.5 rounded-xl text-sm font-medium transition whitespace-nowrap ${
                      isActive
                        ? 'bg-white/20 text-white font-semibold'
                        : 'text-white/85 hover:text-white hover:bg-white/10'
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              ))}
            </nav>
          )}
        </div>

        <div className="flex items-center gap-2 lg:gap-2.5 shrink-0">
          {rightSlot}

          {user && savedTo && (
            <Link
              to={savedTo}
              aria-label="Saved Stays"
              className="p-2 rounded-full hover:bg-white/10 transition"
            >
              <Heart className="w-4 h-4 text-white" />
            </Link>
          )}

          {user && notificationsTo && (
            <Link
              to={notificationsTo}
              aria-label="Notifications"
              className="relative p-2 rounded-full hover:bg-white/10 transition"
            >
              <Bell className="w-4 h-4 text-white" />
              {unreadCount > 0 && (
                <span className="absolute top-1 right-1 min-w-4 h-4 px-1 rounded-full bg-[#DC2626] text-[10px] font-bold flex items-center justify-center">
                  {unreadCount}
                </span>
              )}
            </Link>
          )}

          {user ? (
            <Link
              to={profileTo}
              className="inline-flex items-center gap-2 pl-1.5 pr-3 py-1 rounded-full bg-white/15 hover:bg-white/25 transition"
            >
              <div className="w-7 h-7 rounded-full overflow-hidden bg-[#007F80] flex items-center justify-center text-xs font-bold border border-white/60 shrink-0">
                {user.avatarUrl ? (
                  <img src={user.avatarUrl} alt={user.fullName} className="w-full h-full object-cover" />
                ) : (
                  user.fullName?.slice(0, 2).toUpperCase()
                )}
              </div>
              <div className="text-left leading-tight">
                <div className="text-xs font-semibold max-w-[115px] truncate">{user.fullName}</div>
                {profileSublabel && (
                  <div className="text-[10px] text-[#A7F3D0] font-medium leading-none">{profileSublabel}</div>
                )}
              </div>
            </Link>
          ) : (
            <Link
              to={loginTo}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-white text-[#063B49] text-xs font-bold hover:bg-[#EAF9F6] transition"
            >
              <LogIn className="w-3.5 h-3.5" />
              Login
            </Link>
          )}
        </div>
      </div>
      <div className="h-[3px] w-full bg-gradient-to-r from-[#19B84B] via-[#00CFC1] to-[#19B84B]" />
    </header>
  );
}
