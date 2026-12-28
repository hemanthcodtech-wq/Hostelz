import { useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Building2,
  ChevronDown,
  Globe,
  MapPin,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { useAuthStore } from '../store/useAuthStore';
import { useAppStore } from '../store/useAppStore';
import { authService } from '../services/auth.service';
import { mapsService } from '../services/maps.service';
import { formatAccuracy, getAccurateCurrentPosition } from '../utils/geolocation';
import BrandHeader from '../components/common/BrandHeader';
import PortalTopHeader from '../components/common/PortalTopHeader';
import PortalWaveFooter from '../components/common/PortalWaveFooter';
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
  if (
    pathname === '/' ||
    pathname === '/my-stay' ||
    pathname === '/profile' ||
    pathname === '/profile/edit' ||
    pathname === '/my-stay/community' ||
    pathname === '/my-stay/food-menu' ||
    pathname === '/my-stay/complaints' ||
    pathname === '/my-stay/announcements' ||
    pathname === '/bookings' ||
    pathname === '/saved-stays' ||
    pathname === '/refer-earn' ||
    pathname === '/notifications' ||
    pathname === '/profile/addresses' ||
    pathname === '/profile/payment-methods' ||
    pathname === '/profile/settings' ||
    pathname === '/profile/privacy' ||
    pathname.startsWith('/offers') ||
    pathname.startsWith('/support') ||
    pathname.startsWith('/help') ||
    pathname.startsWith('/terms') ||
    pathname.startsWith('/privacy') ||
    pathname.startsWith('/about') ||
    pathname.startsWith('/properties/') ||
    pathname.startsWith('/booking/') ||
    pathname.startsWith('/explore') ||
    pathname.startsWith('/search')
  ) {
    return { compact: true };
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
  const [hideMobileNavOverride, setHideMobileNavOverride] = useState(false);

  const isTopLevelTab =
    location.pathname === '/' ||
    location.pathname === '/explore' ||
    location.pathname === '/search' ||
    location.pathname === '/saved-stays' ||
    location.pathname === '/my-stay' ||
    location.pathname === '/my-stay/community' ||
    location.pathname === '/bookings' ||
    location.pathname === '/profile';
  const showMobileNav = isTopLevelTab && !hideMobileNavOverride;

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

  const handleUseGeo = async () => {
    if (!('geolocation' in navigator)) {
      toast.error('Geolocation is not supported by your browser.');
      return;
    }
    const toastId = toast.loading('Detecting your current location...');
    try {
      const { lat, lng, accuracyMeters, isApproximate } = await getAccurateCurrentPosition();
      let place = null;
      try {
        place = await mapsService.reverseGeocode(lat, lng);
      } catch {
        // Keep GPS coordinates even if reverse geocoding is unavailable
      }
      const detectedCity = place?.city || place?.locality || '';
      if (detectedCity) setCity(detectedCity);
      const locLabel = place?.locality || detectedCity || '';
      const label =
        place?.locality && place?.city
          ? `${place.locality}, ${place.city}`
          : locLabel || 'your location';
      if (isApproximate) {
        toast.warning(
          `Approximate device location (${formatAccuracy(accuracyMeters)} — ${label}). Type your exact area in Search if needed.`,
          { id: toastId, duration: 7000 }
        );
      } else {
        toast.success(
          `Showing stays near ${label}${accuracyMeters ? ` (${formatAccuracy(accuracyMeters)})` : ''}`,
          { id: toastId }
        );
      }
      const qs = new URLSearchParams({ lat: String(lat), lng: String(lng) });
      if (locLabel) qs.set('locLabel', locLabel);
      if (accuracyMeters) qs.set('acc', String(accuracyMeters));
      navigate(`/explore?${qs.toString()}`);
    } catch {
      toast.error(
        'Location access denied or unavailable. Please allow location permission in your browser.',
        { id: toastId }
      );
    }
  };

  const headerCfg = resolveMobileHeaderConfig(location.pathname, t);

  return (
    <div className="min-h-dvh flex flex-col bg-[#F3FFF9]">
      {/* Mobile Stitch Header (no logo/hamburger on customer side) */}
      <BrandHeader
        title={headerCfg.title}
        subtitle={headerCfg.subtitle}
        illustration={headerCfg.illustration}
        compact={Boolean(headerCfg.compact)}
        customerMode
        unreadCount={unreadCount}
      />

      {/* Desktop & Tablet Professional Sticky Top Navigation Bar */}
      <PortalTopHeader
        logoTo="/"
        navVisibilityClass="hidden lg:flex"
        navItems={[
          { to: '/', label: 'Explore', exact: true, matchPaths: ['/', '/explore', '/search'] },
          { to: '/saved-stays', label: 'Saved' },
          { to: '/my-stay', label: t('navMyStay'), exact: true, matchPaths: ['/my-stay'], excludePaths: ['/my-stay/community'] },
          { to: '/my-stay/community', label: 'Connect', matchPaths: ['/my-stay/community'] },
          { to: '/bookings', label: t('navBookings') },
        ]}
        leftSlot={(
          <button
            type="button"
            onClick={() => setCityModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/15 text-xs font-semibold transition cursor-pointer"
          >
            <MapPin className="w-3.5 h-3.5 text-[#A3E635]" />
            <span>{city}</span>
            <ChevronDown className="w-3.5 h-3.5 opacity-80" />
          </button>
        )}
        rightSlot={(
          <>
            <button
              type="button"
              onClick={() => navigate('/explore')}
              className="hidden xl:inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-xs text-white/90 transition cursor-pointer"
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
                Owner Portal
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
          </>
        )}
        user={user}
        profileTo="/profile"
        loginTo="/login"
        savedTo="/saved-stays"
        notificationsTo="/notifications"
        unreadCount={unreadCount}
      />

      {/* Main Content Container (padded on mobile only when bottom nav is visible) */}
      <main className={showMobileNav ? 'flex-1 pb-28 md:pb-8' : 'flex-1 pb-0 md:pb-8'}>
        <Outlet context={{ openCityModal: () => setCityModalOpen(true), unreadCount, setHideMobileNav: setHideMobileNavOverride }} />
      </main>

      {/* Desktop Branded Footer */}
      <PortalWaveFooter
        columns={[
          {
            heading: 'Marketplace',
            links: [
              { to: '/explore?propertyType=HOSTEL', label: 'Hostels' },
              { to: '/explore?propertyType=PG', label: 'Paying Guests (PGs)' },
              { to: '/explore?propertyType=CO_LIVING', label: 'Co-Living Spaces' },
              { to: '/explore?propertyType=LONG_STAY', label: 'Long Stays' },
            ],
          },
          {
            heading: 'For Property Owners',
            links: [
              { to: '/partner-with-us', label: 'Partner With Hostelzzz' },
              { to: '/owner/plans', label: 'Partner Subscription Plans' },
              { to: '/owner/login', label: 'Owner Portal Login' },
              { to: '/admin/login', label: 'Platform Operations Login' },
            ],
          },
          {
            heading: 'Policies & Help',
            links: [
              { to: '/about', label: 'About Us' },
              { to: '/help', label: 'Help & FAQ' },
              { to: '/cancellation-policy', label: 'Cancellation & Refund Policy' },
              { to: '/terms', label: 'Terms & Privacy' },
            ],
          },
        ]}
      />

      {showMobileNav && <MobileBottomNav />}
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
