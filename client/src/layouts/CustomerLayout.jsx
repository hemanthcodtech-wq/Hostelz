import { useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Bell,
  Building2,
  ChevronDown,
  Globe,
  Heart,
  LogIn,
  MapPin,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useAuthStore } from '../store/useAuthStore';
import { useAppStore } from '../store/useAppStore';
import { authService } from '../services/auth.service';
import HostelzzzLogo from '../components/common/HostelzzzLogo';
import BrandHeader from '../components/common/BrandHeader';
import {
  BuildingHeaderArt,
  CalendarHeaderArt,
  MyStayHeaderArt,
  ShieldCheckHeaderArt,
} from '../components/common/HeaderIllustrations';
import MobileBottomNav from '../components/navigation/MobileBottomNav';
import CustomerDrawer from '../components/navigation/CustomerDrawer';
import CityPickerModal from '../components/common/CityPickerModal';

function resolveMobileHeaderConfig(pathname, t) {
  if (pathname === '/') {
    return { compact: true };
  }
  if (pathname.startsWith('/explore') || pathname.startsWith('/search')) {
    return {
      title: t('exploreTitle'),
      subtitle: t('exploreSubtitle'),
      illustration: <BuildingHeaderArt />,
    };
  }
  if (pathname === '/bookings' || pathname.startsWith('/bookings/')) {
    return {
      title: t('myBookings'),
      subtitle: t('myBookingsSub'),
      illustration: <CalendarHeaderArt />,
    };
  }
  if (pathname.startsWith('/booking/')) {
    return {
      title: 'Book Your Bed',
      subtitle: 'Pick building, floor, room & exact bed number',
      illustration: <CalendarHeaderArt />,
    };
  }
  if (pathname.startsWith('/my-stay')) {
    return {
      title: t('myStay'),
      subtitle: t('myStaySub'),
      illustration: <MyStayHeaderArt />,
    };
  }
  if (pathname.startsWith('/properties/')) {
    return {
      title: 'Property Details',
      subtitle: 'Verified rooms, amenities & live bed availability',
      illustration: <BuildingHeaderArt />,
    };
  }
  if (pathname.startsWith('/profile')) {
    return {
      title: 'My Profile',
      subtitle: 'Manage account, saved addresses & security',
      illustration: <ShieldCheckHeaderArt />,
    };
  }
  if (pathname.startsWith('/saved-stays')) {
    return {
      title: 'Saved Stays',
      subtitle: 'Properties you shortlisted for your next move',
      illustration: <BuildingHeaderArt />,
    };
  }
  if (pathname.startsWith('/notifications')) {
    return {
      title: 'Notifications',
      subtitle: 'Real-time booking, rent & property alerts',
      illustration: <CalendarHeaderArt />,
    };
  }
  if (pathname.startsWith('/offers')) {
    return {
      title: 'Offers & Deals',
      subtitle: 'Exclusive discounts & promo codes on verified stays',
      illustration: <CalendarHeaderArt />,
    };
  }
  if (pathname.startsWith('/refer-earn')) {
    return {
      title: 'Refer & Earn',
      subtitle: 'Invite friends to Hostelzzz & earn stay credits',
      illustration: <ShieldCheckHeaderArt />,
    };
  }
  if (pathname.startsWith('/support') || pathname.startsWith('/help')) {
    return {
      title: 'Help & Support',
      subtitle: '24/7 resident assistance & ticket tracker',
      illustration: <ShieldCheckHeaderArt />,
    };
  }
  if (pathname.startsWith('/about')) {
    return {
      title: 'About Us',
      subtitle: 'Book • Stay • Manage — Shared living simplified',
      illustration: <BuildingHeaderArt />,
    };
  }
  if (pathname.startsWith('/terms')) {
    return {
      title: 'Terms & Conditions',
      subtitle: 'Platform usage, booking & residency terms',
      illustration: <ShieldCheckHeaderArt />,
    };
  }
  if (pathname.startsWith('/privacy')) {
    return {
      title: 'Privacy Policy',
      subtitle: 'How Hostelzzz secures your profile & KYC records',
      illustration: <ShieldCheckHeaderArt />,
    };
  }
  if (pathname.startsWith('/partner-with-us') || pathname.startsWith('/owner/plans')) {
    return {
      title: 'Partner With Us',
      subtitle: 'Digitize your hostel, PG or co-living business',
      illustration: <BuildingHeaderArt />,
    };
  }
  return {
    title: 'Hostelzzz Care',
    subtitle: 'Verified assistance, policies & resident support',
    illustration: <ShieldCheckHeaderArt />,
  };
}

export default function CustomerLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const { t, i18n } = useTranslation();
  const user = useAuthStore((s) => s.user);
  const { city, setCity } = useAppStore();
  const [cityModalOpen, setCityModalOpen] = useState(false);

  const notifQuery = useQuery({
    queryKey: ['notifications'],
    queryFn: authService.listNotifications,
    enabled: Boolean(user),
    staleTime: 30000,
  });

  const unreadCount = notifQuery.data?.unreadCount || 0;
  const hasOwnerRole = user?.roles?.some((r) =>
    ['OWNER', 'PROPERTY_MANAGER', 'WARDEN', 'ACCOUNTANT', 'KITCHEN_STAFF', 'HOUSEKEEPING_STAFF', 'MAINTENANCE_STAFF'].includes(r)
  );
  const hasAdminRole = user?.roles?.some((r) => r === 'SUPER_ADMIN' || r.startsWith('PLATFORM_'));

  const handleLangChange = (lang) => {
    i18n.changeLanguage(lang);
    localStorage.setItem('hz_lang', lang);
  };

  const handleUseGeo = () => {
    if ('geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          navigate(`/explore?lat=${pos.coords.latitude}&lng=${pos.coords.longitude}`);
        },
        () => {
          navigate('/explore');
        }
      );
    }
  };

  const headerCfg = resolveMobileHeaderConfig(location.pathname, t);

  return (
    <div className="min-h-dvh flex flex-col bg-[#F7FAFC]">
      {/* Mobile Branded Curved Header shown on ALL customer & resident screens */}
      <BrandHeader
        title={headerCfg.title}
        subtitle={headerCfg.subtitle}
        illustration={headerCfg.illustration}
        compact={Boolean(headerCfg.compact)}
        unreadCount={unreadCount}
      />

      {/* Desktop & Tablet Professional Sticky Top Navigation Bar */}
      <header
        className="hidden md:block sticky top-0 z-40 text-white shadow-md"
        style={{
          background: 'linear-gradient(135deg, #03262E 0%, #053E47 55%, #085E65 100%)',
        }}
      >
        <div className="max-w-[1440px] mx-auto px-5 lg:px-8 h-[72px] flex items-center justify-between gap-4">
          <div className="flex items-center gap-6">
            <Link to="/" className="shrink-0">
              <HostelzzzLogo theme="dark" size="sm" showTagline />
            </Link>

            <button
              type="button"
              onClick={() => setCityModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/15 text-xs font-semibold transition cursor-pointer"
            >
              <MapPin className="w-3.5 h-3.5 text-[#A3E635]" />
              <span>{city}</span>
              <ChevronDown className="w-3.5 h-3.5 opacity-80" />
            </button>

            <nav aria-label="Desktop Navigation" className="flex items-center gap-1 lg:gap-2">
              {[
                { to: '/', label: t('navHome'), exact: true },
                { to: '/explore', label: t('navExplore') },
                { to: '/bookings', label: t('navBookings') },
                { to: '/my-stay', label: t('navMyStay') },
                { to: '/partner-with-us', label: 'Partner With Us' },
              ].map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.exact}
                  className={({ isActive }) =>
                    `px-3 py-1.5 rounded-xl text-sm font-medium transition ${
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
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => navigate('/explore')}
              className="hidden lg:inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-xs text-white/90 transition cursor-pointer"
            >
              <Search className="w-3.5 h-3.5 text-[#00CFC1]" />
              <span>Quick search stays...</span>
            </button>

            <div className="relative inline-flex items-center">
              <Globe className="w-3.5 h-3.5 text-white/75 absolute left-2.5 pointer-events-none" />
              <select
                aria-label="Language"
                value={i18n.language}
                onChange={(e) => handleLangChange(e.target.value)}
                className="pl-7 pr-2 py-1.5 rounded-full bg-white/10 text-xs font-medium text-white border border-white/20 cursor-pointer [&>option]:text-[#101820]"
              >
                <option value="en">EN</option>
                <option value="hi">HI</option>
                <option value="te">TE</option>
              </select>
            </div>

            {hasOwnerRole && (
              <Link
                to="/owner/dashboard"
                className="hidden xl:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#19B84B] text-white text-xs font-bold hover:opacity-95 transition"
              >
                <Building2 className="w-3.5 h-3.5" />
                Owner SaaS
              </Link>
            )}
            {hasAdminRole && (
              <Link
                to="/admin/dashboard"
                className="hidden xl:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#00CFC1] text-[#052D3D] text-xs font-bold hover:opacity-95 transition"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                Super Admin
              </Link>
            )}

            {user && (
              <>
                <Link
                  to="/saved-stays"
                  aria-label="Saved Stays"
                  className="p-2 rounded-full hover:bg-white/10 transition"
                >
                  <Heart className="w-4 h-4 text-white" />
                </Link>
                <Link
                  to="/notifications"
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
              </>
            )}

            {user ? (
              <Link
                to="/profile"
                className="inline-flex items-center gap-2 pl-1.5 pr-3 py-1 rounded-full bg-white/15 hover:bg-white/25 transition"
              >
                <div className="w-7 h-7 rounded-full overflow-hidden bg-[#007F80] flex items-center justify-center text-xs font-bold border border-white/60">
                  {user.avatarUrl ? (
                    <img src={user.avatarUrl} alt={user.fullName} className="w-full h-full object-cover" />
                  ) : (
                    user.fullName?.slice(0, 2).toUpperCase()
                  )}
                </div>
                <span className="text-xs font-semibold max-w-[110px] truncate">{user.fullName}</span>
              </Link>
            ) : (
              <Link
                to="/login"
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

      {/* Main Content Container (padded on mobile so curved bottom nav never obscures content) */}
      <main className="flex-1 pb-28 md:pb-8">
        <Outlet context={{ openCityModal: () => setCityModalOpen(true), unreadCount }} />
      </main>

      {/* Desktop Branded Footer */}
      <footer
        className="hidden md:block relative text-white/85 pt-14 pb-10 mt-auto overflow-hidden"
        style={{
          background: 'linear-gradient(135deg, #03262E 0%, #053E47 60%, #075960 100%)',
        }}
      >
        <svg
          viewBox="0 0 1440 44"
          preserveAspectRatio="none"
          className="absolute top-0 left-0 right-0 w-full h-10 pointer-events-none"
        >
          <path d="M0 0 H1440 V20 C1080 46, 360 -4, 0 24 Z" fill="#F7FAFC" />
          <path d="M0 24 C360 -2, 1080 46, 1440 20 L1440 28 C1080 52, 360 4, 0 30 Z" fill="#19B84B" fillOpacity="0.65" />
        </svg>
        <div className="max-w-[1440px] mx-auto px-5 lg:px-8 grid grid-cols-1 md:grid-cols-4 gap-8 text-sm">
          <div>
            <HostelzzzLogo theme="dark" size="sm" />
            <p className="mt-3 text-xs text-white/70 leading-relaxed">
              Verified Hostels, PGs, Co-Living & Long Stays with bed-level booking, digital rent payments, and smart property management.
            </p>
          </div>
          <div>
            <h4 className="font-heading font-bold text-white mb-3">Marketplace</h4>
            <ul className="space-y-2 text-xs">
              <li><Link to="/explore?propertyType=HOSTEL" className="hover:text-[#00CFC1]">Hostels</Link></li>
              <li><Link to="/explore?propertyType=PG" className="hover:text-[#00CFC1]">Paying Guests (PGs)</Link></li>
              <li><Link to="/explore?propertyType=CO_LIVING" className="hover:text-[#00CFC1]">Co-Living Spaces</Link></li>
              <li><Link to="/explore?propertyType=LONG_STAY" className="hover:text-[#00CFC1]">Long Stays</Link></li>
            </ul>
          </div>
          <div>
            <h4 className="font-heading font-bold text-white mb-3">For Property Owners</h4>
            <ul className="space-y-2 text-xs">
              <li><Link to="/partner-with-us" className="hover:text-[#00CFC1]">Partner With Hostelzzz</Link></li>
              <li><Link to="/owner/plans" className="hover:text-[#00CFC1]">SaaS Subscription Plans</Link></li>
              <li><Link to="/owner/login" className="hover:text-[#00CFC1]">Owner Portal Login</Link></li>
              <li><Link to="/admin/login" className="hover:text-[#00CFC1]">Platform Operations Login</Link></li>
            </ul>
          </div>
          <div>
            <h4 className="font-heading font-bold text-white mb-3">Policies & Help</h4>
            <ul className="space-y-2 text-xs">
              <li><Link to="/about" className="hover:text-[#00CFC1]">About Us</Link></li>
              <li><Link to="/help" className="hover:text-[#00CFC1]">Help & FAQ</Link></li>
              <li><Link to="/cancellation-policy" className="hover:text-[#00CFC1]">Cancellation & Refund Policy</Link></li>
              <li><Link to="/terms" className="hover:text-[#00CFC1]">Terms & Privacy</Link></li>
            </ul>
          </div>
        </div>
      </footer>

      <MobileBottomNav />
      <CustomerDrawer unreadNotifications={unreadCount} />
      <CityPickerModal
        open={cityModalOpen}
        currentCity={city}
        onSelectCity={setCity}
        onUseCurrentLocation={handleUseGeo}
        onClose={() => setCityModalOpen(false)}
      />
    </div>
  );
}
