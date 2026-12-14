import { NavLink, useLocation } from 'react-router-dom';
import { Home, CalendarCheck2, Search, BedDouble, User } from 'lucide-react';
import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';

export default function MobileBottomNav({
  items,
  visibilityClass = 'md:hidden',
  layoutGroupId = 'mobileBottomActiveGlow',
}) {
  const { t } = useTranslation();
  const location = useLocation();

  const navItems = items || [
    { to: '/', label: t('navHome'), icon: Home, exact: true },
    { to: '/bookings', label: t('navBookings'), icon: CalendarCheck2 },
    { to: '/explore', label: t('navExplore'), icon: Search, isCenter: true },
    { to: '/my-stay', label: t('navMyStay'), icon: BedDouble },
    { to: '/profile', label: t('navProfile'), icon: User },
  ];

  return (
    <nav
      aria-label="Mobile Navigation"
      className={`${visibilityClass} fixed bottom-0 inset-x-0 z-40 pointer-events-none`}
    >
      <div className="relative w-full pointer-events-auto">
        {/* Flush White Notched Footer SVG — Zero gap below */}
        <svg
          viewBox="0 0 390 72"
          preserveAspectRatio="none"
          aria-hidden="true"
          className="w-full h-[72px] block drop-shadow-[0_-6px_22px_rgba(5,45,61,0.12)]"
        >
          <path
            d="M0 24 Q0 4 22 4 L142 4 C155 4 161 34 195 34 C229 34 235 4 248 4 L368 4 Q390 4 390 24 L390 72 L0 72 Z"
            fill="#FFFFFF"
          />
        </svg>

        {/* Solid white safe-area fill on notched iOS devices (0px on desktop/Android browsers) */}
        <div className="w-full bg-white" style={{ height: 'env(safe-area-inset-bottom, 0px)' }} />

        {/* 5 Primary Navigation Items */}
        <div
          className="absolute inset-x-0 top-0 h-[72px] grid grid-cols-5 items-end px-2 pb-2 pt-1 max-w-lg mx-auto"
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = item.exact
              ? location.pathname === item.to
              : location.pathname.startsWith(item.to);

            if (item.isCenter) {
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className="flex flex-col items-center justify-end -mt-8"
                >
                  <motion.div
                    whileTap={{ scale: 0.92 }}
                    className={`w-[58px] h-[58px] rounded-full flex items-center justify-center text-white transition-transform shadow-[0_8px_20px_rgba(5,59,73,0.32)] ring-4 ring-white/95 ${
                      isActive ? 'scale-105' : ''
                    }`}
                    style={{
                      background:
                        'linear-gradient(155deg, #4ADE80 0%, #19B84B 36%, #007F80 78%, #04323D 100%)',
                    }}
                  >
                    <Icon className="w-6 h-6 stroke-[2.2]" />
                  </motion.div>
                  <span
                    className={`text-[11px] mt-1 leading-none ${
                      isActive ? 'font-bold text-[#19B84B]' : 'font-semibold text-[#101820]'
                    }`}
                  >
                    {item.label}
                  </span>
                </NavLink>
              );
            }

            return (
              <NavLink
                key={item.to}
                to={item.to}
                className="relative flex flex-col items-center justify-center py-0.5 text-center"
              >
                {isActive && (
                  <motion.span
                    layoutId={layoutGroupId}
                    transition={{ duration: 0.2 }}
                    className="absolute inset-x-2 top-0 bottom-0 rounded-2xl bg-[radial-gradient(circle,rgba(25,184,75,0.22)_0%,transparent_72%)] pointer-events-none"
                  />
                )}
                <div
                  className={`relative z-10 p-1 rounded-xl transition-colors ${
                    isActive ? 'text-[#19B84B]' : 'text-[#334155]'
                  }`}
                >
                  <Icon
                    className="w-[22px] h-[22px]"
                    strokeWidth={isActive ? 2.2 : 1.75}
                    fill={isActive ? 'currentColor' : 'none'}
                    fillOpacity={isActive ? 0.2 : 0}
                  />
                </div>
                <span
                  className={`relative z-10 text-[11px] leading-tight mt-0.5 ${
                    isActive ? 'font-bold text-[#19B84B]' : 'font-medium text-[#1E293B]'
                  }`}
                >
                  {item.label}
                </span>
              </NavLink>
            );
          })}
        </div>
      </div>
    </nav>
  );
}
