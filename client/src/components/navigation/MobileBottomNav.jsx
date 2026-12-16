import { NavLink, useLocation } from 'react-router-dom';
import { Compass, Heart, CalendarCheck2, Home, User } from 'lucide-react';
import { useTranslation } from 'react-i18next';

export default function MobileBottomNav({
  items,
  visibilityClass = 'md:hidden',
}) {
  const { t } = useTranslation();
  const location = useLocation();

  // Stitch Floating Dark-Forest Pill Bottom Nav: Explore, Saved, Bookings, My Stay, Profile
  const navItems = items || [
    { to: '/', label: t('navExplore') || 'Explore', icon: Compass, exact: true, matchPaths: ['/', '/explore', '/search'] },
    { to: '/saved-stays', label: 'Saved', icon: Heart },
    { to: '/bookings', label: t('navBookings') || 'Bookings', icon: CalendarCheck2 },
    { to: '/my-stay', label: t('navMyStay') || 'My Stay', icon: Home },
    { to: '/profile', label: t('navProfile') || 'Profile', icon: User },
  ];

  return (
    <nav
      aria-label="Mobile Navigation"
      className={`${visibilityClass} fixed bottom-0 inset-x-0 z-40 px-3 pointer-events-none`}
      style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom, 0px))' }}
    >
      <div className="pointer-events-auto max-w-md mx-auto bg-[#06281F] border border-[#16362C] rounded-full px-2 py-1.5 shadow-lg flex items-center justify-between gap-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = item.matchPaths
            ? item.matchPaths.some((p) => (p === '/' ? location.pathname === '/' : location.pathname.startsWith(p)))
            : item.exact
            ? location.pathname === item.to
            : location.pathname.startsWith(item.to);

          if (isActive) {
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-full bg-[#02D8B4] text-[#06281F] font-heading font-semibold text-xs transition-all shrink-0"
              >
                <Icon className="w-4 h-4 stroke-[2.2]" />
                <span>{item.label}</span>
              </NavLink>
            );
          }

          return (
            <NavLink
              key={item.to}
              to={item.to}
              className="flex-1 flex flex-col items-center justify-center py-1 text-white/85 hover:text-[#02D8B4] transition-colors min-w-0"
            >
              <Icon className="w-[18px] h-[18px]" strokeWidth={1.8} />
              <span className="text-[10px] font-medium leading-tight mt-0.5 truncate max-w-full">
                {item.label}
              </span>
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
}
