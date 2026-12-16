import { NavLink, useLocation } from 'react-router-dom';
import { Compass, Heart, CalendarCheck2, BedDouble, User } from 'lucide-react';
import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';

export default function MobileBottomNav({
  items,
  visibilityClass = 'md:hidden',
  layoutGroupId = 'mobileBottomActiveGlow',
}) {
  const { t } = useTranslation();
  const location = useLocation();

  // Stitch HZ-RES-008-V3 5-tab Customer Bottom Nav: Explore, Saved, Bookings, My Stay, Profile
  const navItems = items || [
    { to: '/', label: t('navExplore') || 'Explore', icon: Compass, exact: true, matchPaths: ['/', '/explore', '/search'] },
    { to: '/saved-stays', label: 'Saved', icon: Heart },
    { to: '/bookings', label: t('navBookings') || 'Bookings', icon: CalendarCheck2 },
    { to: '/my-stay', label: t('navMyStay') || 'My Stay', icon: BedDouble },
    { to: '/profile', label: t('navProfile') || 'Profile', icon: User },
  ];

  return (
    <nav
      aria-label="Mobile Navigation"
      className={`${visibilityClass} fixed bottom-0 inset-x-0 z-40 bg-white border-t border-[#D2E7DF]`}
      style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
    >
      <div className="h-[64px] grid grid-cols-5 items-center px-1 max-w-lg mx-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = item.matchPaths
            ? item.matchPaths.some((p) => (p === '/' ? location.pathname === '/' : location.pathname.startsWith(p)))
            : item.exact
            ? location.pathname === item.to
            : location.pathname.startsWith(item.to);

          return (
            <NavLink
              key={item.to}
              to={item.to}
              className="relative flex flex-col items-center justify-center py-1 text-center"
            >
              <div
                className={`relative flex items-center justify-center w-12 h-7 rounded-full transition-colors duration-150 ${
                  isActive ? 'bg-[#E6F7F2] text-[#006A62]' : 'text-[#52655F]'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId={layoutGroupId}
                    transition={{ duration: 0.16 }}
                    className="absolute inset-0 rounded-full bg-[#E6F7F2]"
                  />
                )}
                <Icon
                  className="relative z-10 w-[20px] h-[20px]"
                  strokeWidth={isActive ? 2.2 : 1.75}
                />
              </div>
              <span
                className={`text-[11px] leading-tight mt-0.5 ${
                  isActive ? 'font-semibold text-[#006A62]' : 'font-medium text-[#52655F]'
                }`}
              >
                {item.label}
              </span>
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
}
