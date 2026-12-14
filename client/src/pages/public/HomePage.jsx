import { useState } from 'react';
import { Link, useNavigate, useOutletContext } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowRight,
  BedDouble,
  Building2,
  CalendarClock,
  ChevronDown,
  ChevronRight,
  Gift,
  IndianRupee,
  MapPin,
  Search,
  ShieldCheck,
  ShieldPlus,
  SlidersHorizontal,
  Users,
  Utensils,
  Wifi,
} from 'lucide-react';
import { Swiper, SwiperSlide } from 'swiper/react';
import { Autoplay, Pagination } from 'swiper/modules';
import 'swiper/css';
import 'swiper/css/pagination';
import { toast } from 'sonner';
import { useTranslation } from 'react-i18next';
import { propertyService } from '../../services/property.service';
import { useAppStore } from '../../store/useAppStore';
import { useAuthStore } from '../../store/useAuthStore';
import PropertyCard from '../../components/cards/PropertyCard';
import { ErrorState, PropertyCardSkeleton } from '../../components/common/StateFeedback';

const CATEGORY_CARDS = [
  { code: 'HOSTEL', label: 'Hostels', icon: BedDouble, bg: 'bg-[#F1EDFF]', color: 'text-[#2563EB]' },
  { code: 'PG', label: 'PGs', icon: Building2, bg: 'bg-[#ECFDF5]', color: 'text-[#19B84B]' },
  { code: 'CO_LIVING', label: 'Co-Living', icon: Users, bg: 'bg-[#ECFEFF]', color: 'text-[#00997B]' },
  { code: 'LONG_STAY', label: 'Long Stay', icon: CalendarClock, bg: 'bg-[#F0FDF4]', color: 'text-[#16A34A]' },
];

const FEATURE_CHIPS = [
  { label: 'Verified Properties', icon: ShieldCheck, color: 'text-[#19B84B]', bg: 'bg-[#ECFDF5]', query: 'verifiedOnly=true' },
  { label: 'Best Rent Deals', icon: IndianRupee, color: 'text-white', bg: 'bg-[#3B82F6]', query: 'sort=rent_asc' },
  { label: 'With Food', icon: Utensils, color: 'text-[#16A34A]', bg: 'bg-[#ECFDF5]', query: 'hasFood=true' },
  { label: 'Wi-Fi Ready', icon: Wifi, color: 'text-[#00A8E8]', bg: 'bg-[#E0F2FE]', query: 'hasWifi=true' },
  { label: 'Safe & Secure', icon: ShieldPlus, color: 'text-[#F59E0B]', bg: 'bg-[#FEF3C7]', query: 'hasCctv=true' },
];

export default function HomePage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { openCityModal } = useOutletContext() || {};
  const city = useAppStore((s) => s.city);
  const user = useAuthStore((s) => s.user);
  const [searchText, setSearchText] = useState('');

  const homeQuery = useQuery({
    queryKey: ['home', city],
    queryFn: () => propertyService.getHome(city),
  });

  const saveMutation = useMutation({
    mutationFn: (propertyId) => propertyService.toggleSave(propertyId),
    onSuccess: (res) => {
      toast.success(res.saved ? 'Saved to your stays' : 'Removed from saved stays');
      queryClient.invalidateQueries({ queryKey: ['home', city] });
      queryClient.invalidateQueries({ queryKey: ['properties'] });
    },
    onError: () => {
      toast.info('Please log in to save favorite properties');
      navigate('/login');
    },
  });

  const handleSearch = (e) => {
    e.preventDefault();
    navigate(`/explore?city=${encodeURIComponent(city)}&q=${encodeURIComponent(searchText)}`);
  };

  const handleSave = (propertyId) => {
    if (!user) {
      toast.info('Login to save favorite properties');
      navigate('/login');
      return;
    }
    saveMutation.mutate(propertyId);
  };

  const data = homeQuery.data;
  const popular = data?.popularProperties || [];
  const recommended = data?.recommendedProperties || [];
  const budget = data?.budgetProperties || [];
  const recentlyViewed = data?.recentlyViewed || [];
  const savedSet = new Set(data?.savedPropertyIds || []);
  const primaryOffer = data?.offers?.[0];
  const banners = data?.banners?.filter((b) => b.placement === 'HOME_HERO') || [
    {
      _id: 'default-hero',
      title: 'Find Your Next Stay with',
      highlightText: 'Hostelzzz',
      subtitle: 'Hostels • PGs • Co-Livings',
      imageUrl: '/images/room-lakeview.jpg',
      ctaUrl: '/explore',
    },
  ];

  const attachSaved = (list) =>
    list.map((p) => ({ ...p, isSaved: savedSet.has(p._id?.toString()) }));

  return (
    <div className="bg-[#F7FAFC]">
      <div className="max-w-[1440px] mx-auto px-4 md:px-6 lg:px-8 pt-2 md:pt-6 space-y-5">
        {/* Mobile Location Row + Search Bar */}
        <div className="md:hidden space-y-3">
          <button
            type="button"
            onClick={openCityModal}
            className="inline-flex items-center gap-1.5 text-sm font-bold text-[#101820] cursor-pointer"
          >
            <MapPin className="w-4 h-4 text-[#19B84B] fill-[#19B84B]/15" />
            <span>{city}</span>
            <ChevronDown className="w-4 h-4 text-[#64748B]" />
          </button>

          <form onSubmit={handleSearch} className="relative flex items-center">
            <Search className="w-4 h-4 text-[#101820] absolute left-4 pointer-events-none" />
            <input
              type="text"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder={t('searchPlaceholder')}
              className="w-full pl-11 pr-12 py-3 rounded-[16px] bg-white border border-slate-200/80 shadow-sm text-sm text-[#101820] placeholder:text-[#64748B]"
            />
            <button
              type="button"
              onClick={() => navigate('/explore')}
              aria-label="Open filters"
              className="absolute right-2.5 p-2 rounded-xl hover:bg-slate-100 text-[#063B49] cursor-pointer"
            >
              <SlidersHorizontal className="w-4 h-4" />
            </button>
          </form>
        </div>

        {/* Desktop Split Hero Search + Banner */}
        <section className="hidden md:grid md:grid-cols-12 gap-6 items-center bg-gradient-to-br from-[#052D3D] via-[#063B49] to-[#007F80] rounded-[28px] p-7 lg:p-10 text-white shadow-xl overflow-hidden relative">
          <div className="md:col-span-7 space-y-5 relative z-10">
            <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-white/10 text-xs font-semibold text-[#00CFC1]">
              <MapPin className="w-3.5 h-3.5 text-[#A3E635]" />
              Showing Verified Stays in {city}
              <button
                type="button"
                onClick={openCityModal}
                className="underline text-white ml-1 cursor-pointer"
              >
                Change
              </button>
            </div>

            <h1 className="font-heading text-3xl lg:text-4xl font-extrabold leading-tight">
              Find Your Next Stay with <span className="text-[#00CFC1]">Hostelzzz</span>
            </h1>
            <p className="text-sm lg:text-base text-white/85 max-w-xl">
              Discover verified Hostels, PGs & Co-Living spaces with live bed-level selection, zero brokerage, and transparent monthly living.
            </p>

            <form
              onSubmit={handleSearch}
              className="flex items-center gap-2 bg-white rounded-2xl p-2 shadow-lg max-w-xl"
            >
              <Search className="w-5 h-5 text-[#007F80] ml-2.5 shrink-0" />
              <input
                type="text"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder={t('searchPlaceholder')}
                className="flex-1 py-2 text-sm text-[#101820] bg-transparent focus:outline-none"
              />
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl hz-primary-gradient text-white text-sm font-bold hover:opacity-95 transition cursor-pointer"
              >
                Search Stays
              </button>
            </form>
          </div>

          <div className="md:col-span-5">
            <div className="rounded-2xl overflow-hidden border-2 border-white/20 shadow-2xl">
              <img
                src="/images/room-lakeview.jpg"
                alt="Hostelzzz Verified Room"
                className="w-full h-64 lg:h-72 object-cover"
              />
            </div>
          </div>
        </section>

        {/* Category Cards Row (Hostels | PGs | Co-Living | Long Stay) */}
        <section className="grid grid-cols-4 gap-2.5 sm:gap-4">
          {CATEGORY_CARDS.map((cat) => {
            const Icon = cat.icon;
            return (
              <Link
                key={cat.code}
                to={`/explore?propertyType=${cat.code}`}
                className="bg-white rounded-[18px] p-2.5 sm:p-4 shadow-xs border border-slate-100 hover:border-[#00CFC1]/60 hover:shadow-md transition flex flex-col items-center text-center group"
              >
                <div
                  className={`w-11 h-11 sm:w-14 sm:h-14 rounded-2xl ${cat.bg} ${cat.color} flex items-center justify-center group-hover:scale-105 transition-transform`}
                >
                  <Icon className="w-5 h-5 sm:w-6 sm:h-6" />
                </div>
                <span className="mt-2 font-heading font-bold text-[11px] sm:text-sm text-[#101820]">
                  {cat.label}
                </span>
              </Link>
            );
          })}
        </section>

        {/* Mobile Hero Promotional Carousel matching Reference Image 3 */}
        <section className="md:hidden">
          <Swiper
            modules={[Autoplay, Pagination]}
            autoplay={{ delay: 4500, disableOnInteraction: false }}
            pagination={{ clickable: true }}
            className="rounded-[20px] overflow-hidden shadow-md"
          >
            {banners.map((banner) => (
              <SwiperSlide key={banner._id}>
                <Link
                  to={banner.ctaUrl || '/explore'}
                  className="relative block h-36 bg-[#052D3D] overflow-hidden"
                >
                  <img
                    src={banner.imageUrl || '/images/room-lakeview.jpg'}
                    alt={banner.title}
                    className="absolute right-0 top-0 bottom-0 w-3/5 h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-r from-[#052D3D] via-[#052D3D]/90 to-transparent" />
                  <div className="relative z-10 p-4 max-w-[60%] h-full flex flex-col justify-center text-white">
                    <h2 className="font-heading font-bold text-base leading-snug">
                      {banner.title}{' '}
                      {banner.highlightText && (
                        <span className="block text-2xl font-extrabold text-[#00E5D1]">
                          {banner.highlightText}
                        </span>
                      )}
                    </h2>
                    <p className="text-[11px] text-white/85 mt-1">{banner.subtitle}</p>
                  </div>
                </Link>
              </SwiperSlide>
            ))}
          </Swiper>
        </section>

        {/* 5 Value-Prop / Quick Feature Chips */}
        <section className="grid grid-cols-5 gap-1.5 sm:gap-4 bg-white md:bg-transparent p-2.5 md:p-0 rounded-2xl shadow-2xs md:shadow-none">
          {FEATURE_CHIPS.map((chip) => {
            const Icon = chip.icon;
            return (
              <Link
                key={chip.label}
                to={`/explore?${chip.query}`}
                className="flex flex-col items-center text-center group py-1"
              >
                <div
                  className={`w-10 h-10 sm:w-12 sm:h-12 rounded-full ${chip.bg} ${chip.color} flex items-center justify-center shadow-xs group-hover:scale-105 transition-transform`}
                >
                  <Icon className="w-5 h-5" />
                </div>
                <span className="mt-1.5 text-[10px] sm:text-xs font-semibold text-[#101820] leading-tight">
                  {chip.label}
                </span>
              </Link>
            );
          })}
        </section>

        {/* New User Offer Strip */}
        <Link
          to="/explore?deals=true"
          className="flex items-center justify-between gap-3 px-4 py-3 rounded-[16px] bg-gradient-to-r from-[#ECFDF5] to-[#E6FACF] border border-[#19B84B]/20 hover:shadow-sm transition"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-rose-500 text-white flex items-center justify-center shrink-0 shadow-xs">
              <Gift className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="font-heading font-bold text-sm text-[#101820] truncate">
                {primaryOffer?.title || 'New User Offer'}
              </div>
              <div className="text-xs text-[#64748B] truncate">
                {primaryOffer?.subtitle || 'Get up to ₹1,000 OFF on your first booking • Use code WELCOME1000'}
              </div>
            </div>
          </div>
          <ChevronRight className="w-5 h-5 text-[#063B49] shrink-0" />
        </Link>

        {homeQuery.isError && (
          <ErrorState
            message="Could not fetch marketplace stays right now."
            onRetry={() => homeQuery.refetch()}
          />
        )}

        {/* Popular Stays in Selected City */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-heading text-lg sm:text-xl font-extrabold text-[#101820]">
              {t('popularStays')} {city}
            </h2>
            <Link
              to={`/explore?city=${encodeURIComponent(city)}`}
              className="inline-flex items-center gap-1 text-xs sm:text-sm font-bold text-[#007F80] hover:underline"
            >
              {t('viewAll')} <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {homeQuery.isLoading ? (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5">
              {[1, 2, 3, 4].map((i) => (
                <PropertyCardSkeleton key={i} />
              ))}
            </div>
          ) : (
            <div className="flex md:grid md:grid-cols-3 lg:grid-cols-4 gap-3.5 overflow-x-auto md:overflow-visible no-scrollbar pb-1">
              {attachSaved(popular).map((prop) => (
                <PropertyCard
                  key={prop._id}
                  property={prop}
                  onToggleSave={handleSave}
                  compact
                />
              ))}
            </div>
          )}
        </section>

        {/* Recommended & Budget Stays */}
        {recommended.length > 0 && (
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-heading text-lg sm:text-xl font-extrabold text-[#101820]">
                Recommended & Best Availability
              </h2>
              <Link to="/explore?availableOnly=true" className="text-xs sm:text-sm font-bold text-[#007F80] hover:underline">
                Explore Available →
              </Link>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
              {attachSaved(recommended.slice(0, 4)).map((prop) => (
                <PropertyCard
                  key={prop._id}
                  property={prop}
                  onToggleSave={handleSave}
                  showBedsBadge
                />
              ))}
            </div>
          </section>
        )}

        {budget.length > 0 && (
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-heading text-lg sm:text-xl font-extrabold text-[#101820]">
                Budget-Friendly Stays
              </h2>
              <Link to="/explore?sort=rent_asc" className="text-xs sm:text-sm font-bold text-[#007F80] hover:underline">
                Lowest Rent →
              </Link>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
              {attachSaved(budget.slice(0, 4)).map((prop) => (
                <PropertyCard
                  key={prop._id}
                  property={prop}
                  onToggleSave={handleSave}
                  showBedsBadge
                />
              ))}
            </div>
          </section>
        )}

        {recentlyViewed.length > 0 && (
          <section className="space-y-3">
            <h2 className="font-heading text-lg sm:text-xl font-extrabold text-[#101820]">
              Recently Viewed
            </h2>
            <div className="flex md:grid md:grid-cols-4 gap-3.5 overflow-x-auto no-scrollbar pb-1">
              {attachSaved(recentlyViewed).map((prop) => (
                <PropertyCard key={prop._id} property={prop} onToggleSave={handleSave} compact />
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
