import { useState } from 'react';
import { Link, useNavigate, useOutletContext } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowRight,
  ArrowUpRight,
  BedDouble,
  Bell,
  Building2,
  ChevronDown,
  IndianRupee,
  LayoutGrid,
  LogIn,
  MapPin,
  Search,
  SlidersHorizontal,
  Sparkles,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { useTranslation } from 'react-i18next';
import { propertyService } from '../../services/property.service';
import { useAppStore } from '../../store/useAppStore';
import { useAuthStore } from '../../store/useAuthStore';
import { getInitials } from '../../utils/format';
import PropertyCard from '../../components/cards/PropertyCard';
import LanguageSwitcher from '../../components/common/LanguageSwitcher';
import { ErrorState, PropertyCardSkeleton } from '../../components/common/StateFeedback';

const QUICK_FILTER_CHIPS = [
  { label: 'Budget', query: 'sort=rent_asc' },
  { label: "Men's", query: 'genderEligibility=BOYS' },
  { label: "Women's", query: 'genderEligibility=GIRLS' },
  { label: 'Co-ed', query: 'genderEligibility=UNISEX' },
  { label: 'Sharing', query: 'sharingType=DOUBLE' },
  { label: 'Food included', query: 'hasFood=true' },
  { label: 'AC', query: 'hasAc=true' },
];

const ROOM_TYPES = [
  { label: 'Private room', sub: '1 bed', query: 'sharingType=SINGLE', icon: BedDouble },
  { label: '2 sharing', sub: 'Twin beds', query: 'sharingType=DOUBLE', icon: Users },
  { label: '3 sharing', sub: 'Triple beds', query: 'sharingType=TRIPLE', icon: Building2 },
  { label: '4+ sharing', sub: 'Dormitory', query: 'sharingType=QUAD', icon: LayoutGrid },
];

const BUDGET_BANDS = [
  { label: 'Under ₹5,000', query: 'maxRent=5000' },
  { label: '₹5k – ₹8k', query: 'minRent=5000&maxRent=8000' },
  { label: '₹8k – ₹12k', query: 'minRent=8000&maxRent=12000' },
  { label: '₹12,000+', query: 'minRent=12000' },
];

const POPULAR_AREAS_BY_CITY = {
  Hyderabad: ['HITEC City', 'Madhapur', 'Gachibowli', 'Kondapur'],
  Visakhapatnam: ['MVP Colony', 'Rushikonda', 'Dwaraka Nagar', 'Madhurawada'],
  Bengaluru: ['Koramangala', 'HSR Layout', 'Indiranagar', 'BTM Layout'],
  Pune: ['Hinjewadi', 'Baner', 'Viman Nagar', 'Kothrud'],
  Chennai: ['OMR', 'Velachery', 'Guindy', 'Adyar'],
};

export default function HomePage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { openCityModal } = useOutletContext() || {};
  const city = useAppStore((s) => s.city);
  const currentLocation = useAppStore((s) => s.location);
  const user = useAuthStore((s) => s.user);
  const [searchText, setSearchText] = useState('');
  const [activeCategory, setActiveCategory] = useState('ALL');
  const [budgetOpen, setBudgetOpen] = useState(false);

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
  const areas = POPULAR_AREAS_BY_CITY[city] || POPULAR_AREAS_BY_CITY.Visakhapatnam;

  const attachSaved = (list) =>
    list.map((p) => ({ ...p, isSaved: savedSet.has(p._id?.toString()) }));

  const firstName = user?.fullName?.split(' ')[0] || '';
  const userInitial = user ? getInitials(user.fullName, 'HZ') : '';
  const AREA_IMAGES = [
    '/images/room-lakeview.jpg',
    '/images/building-hero.jpg',
    '/images/room-colive.jpg',
    '/images/room-lakeview.jpg',
  ];

  const filterByCategory = (list) =>
    activeCategory === 'ALL' ? list : list.filter((p) => p.propertyType === activeCategory);

  return (
    <div className="bg-white min-h-full">
      {/* Stitch HZ-RES-008-V3 Mobile Deep Forest Header (No logo, no hamburger menu) */}
      <div className="md:hidden bg-[#06281F] text-white px-4 pt-3 pb-6 rounded-b-3xl space-y-3.5">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={openCityModal}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#ABCEC0] cursor-pointer min-w-0 max-w-full"
          >
            <MapPin className="w-3.5 h-3.5 text-[#02D8B4] shrink-0" />
            <span className="font-semibold text-white truncate max-w-[140px]">
              {currentLocation?.shortLabel || city}
            </span>
            <ChevronDown className="w-3.5 h-3.5 text-[#02D8B4] shrink-0" />
          </button>

          <div className="flex items-center gap-1.5 shrink-0">
            <LanguageSwitcher theme="dark" compact />
            <Link
              to="/notifications"
              aria-label={t('nav.notifications')}
              className="relative w-9 h-9 rounded-full bg-[#16362C] border border-[#2D4D42] flex items-center justify-center hover:border-[#02D8B4] transition"
            >
              <Bell className="w-4 h-4 text-white stroke-[1.8]" />
            </Link>
            <Link
              to={user ? '/profile' : '/login'}
              aria-label={user ? 'Profile' : 'Login'}
              className="w-9 h-9 rounded-full bg-[#006A62] border border-[#02D8B4]/50 flex items-center justify-center overflow-hidden text-xs font-heading font-semibold text-white"
            >
              {user?.avatarUrl ? (
                <img src={user.avatarUrl} alt={user.fullName} className="w-full h-full object-cover" />
              ) : user ? (
                <span>{userInitial}</span>
              ) : (
                <LogIn className="w-4 h-4 text-white" />
              )}
            </Link>
          </div>
        </div>

        <div>
          <p className="text-xs text-[#ABCEC0]">
            {firstName ? t('home.goodToSeeYou', { name: firstName }) : t('home.welcomeGuest')}
          </p>
          <h1 className="font-heading text-2xl font-semibold text-white leading-tight mt-0.5">
            {t('home.findYour')} <span className="text-[#02D8B4]">{t('home.nextHome')}</span>
          </h1>
        </div>

        <form onSubmit={handleSearch} className="relative flex items-center">
          <Search className="w-4 h-4 text-[#52655F] absolute left-4 pointer-events-none" />
          <input
            type="text"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder={t('searchPlaceholder') || 'Search area, college or property'}
            className="w-full pl-11 pr-12 py-3 rounded-xl bg-white text-sm text-[#06281F] placeholder:text-[#81958E] focus:outline-none"
          />
          <button
            type="button"
            onClick={() => navigate('/explore')}
            aria-label="Open filters"
            className="absolute right-2 p-2 rounded-lg bg-[#E6F7F2] text-[#006A62] cursor-pointer"
          >
            <SlidersHorizontal className="w-4 h-4" />
          </button>
        </form>
      </div>

      {/* 4 Category Cards Row (HZ-RES-008-V3: All stays selected by default) */}
      <div className="max-w-[1440px] mx-auto px-4 md:px-6 lg:px-8 pt-4 md:pt-6 space-y-5 pb-8">
        <section className="grid grid-cols-4 gap-2 sm:gap-4">
          {[
            { key: 'ALL', label: t('home.allStays'), icon: LayoutGrid },
            { key: 'HOSTEL', label: t('home.hostels'), icon: BedDouble },
            { key: 'PG', label: t('home.pgs'), icon: Building2 },
            { key: 'CO_LIVING', label: t('home.coLivings'), icon: Users },
          ].map((cat) => {
            const Icon = cat.icon;
            const selected = activeCategory === cat.key;
            return (
              <button
                key={cat.key}
                type="button"
                onClick={() => setActiveCategory(cat.key)}
                className={`relative rounded-2xl p-2.5 sm:p-4 flex flex-col items-center text-center transition cursor-pointer ${
                  selected
                    ? 'bg-white border-2 border-[#06281F] shadow-xs'
                    : 'bg-white border border-[#D2E7DF] hover:border-[#006A62]'
                }`}
              >
                <div
                  className={`w-9 h-9 sm:w-11 sm:h-11 rounded-xl flex items-center justify-center ${
                    selected ? 'bg-[#E6F7F2] text-[#06281F]' : 'bg-[#F3FFF9] text-[#52655F]'
                  }`}
                >
                  <Icon className="w-4 h-4 sm:w-5 sm:h-5" />
                </div>
                <span
                  className={`mt-1.5 font-heading text-[11px] sm:text-xs ${
                    selected ? 'font-semibold text-[#06281F]' : 'font-medium text-[#52655F]'
                  }`}
                >
                  {cat.label}
                </span>
                {selected && (
                  <span className="mt-1.5 w-8 h-0.5 rounded-full bg-[#06281F]" />
                )}
              </button>
            );
          })}
        </section>

        {/* Overlay Promo / Featured Banner (HZ-RES-008-V3 + Offer/Property Highlight) */}
        <section className="relative rounded-2xl overflow-hidden bg-[#06281F] text-white border border-[#16362C] min-h-[172px] md:min-h-[210px] flex items-center">
          <img
            src="/images/room-lakeview.jpg"
            alt="Hostelzzz Featured Stay"
            className="absolute inset-y-0 right-0 w-full md:w-3/5 h-full object-cover opacity-55 md:opacity-75"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#06281F] via-[#06281F]/90 to-[#06281F]/25" />

          <div className="relative z-10 p-5 sm:p-7 max-w-xl space-y-2.5">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#02D8B4]/15 border border-[#02D8B4]/40 text-[11px] font-medium text-[#8CF4E7]">
              <Sparkles className="w-3 h-3 text-[#02D8B4]" />
              {primaryOffer?.scope === 'ORGANIZATION' && primaryOffer?.title
                ? primaryOffer.title
                : 'Verified stays • Instant 3-hr hold'}
            </span>
            <h2 className="font-heading text-xl sm:text-2xl lg:text-3xl font-semibold leading-tight">
              {t('home.heroTitle')}
            </h2>
            <p className="text-xs sm:text-sm text-[#ABCEC0] max-w-md">
              {t('home.heroSubtitle')}
            </p>
            <div className="pt-1">
              <Link
                to={`/explore?city=${encodeURIComponent(city)}${activeCategory !== 'ALL' ? `&propertyType=${activeCategory}` : ''}`}
                className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#02D8B4] hover:underline"
              >
                <span>{t('home.exploreStays')}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </section>

        {/* Horizontal Quick-Filter Chips (Budget ▾ dropdown + Men's, Women's, Co-ed...) */}
        <section className="relative space-y-2">
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
            <button
              type="button"
              onClick={() => setBudgetOpen((v) => !v)}
              className={`px-3.5 py-2 rounded-full border text-xs font-medium whitespace-nowrap transition shrink-0 inline-flex items-center gap-1.5 cursor-pointer ${
                budgetOpen
                  ? 'bg-[#06281F] text-white border-[#06281F]'
                  : 'bg-white border-[#D2E7DF] text-[#06281F] hover:bg-[#E6F7F2]'
              }`}
            >
              <IndianRupee className={`w-3.5 h-3.5 ${budgetOpen ? 'text-[#02D8B4]' : 'text-[#006A62]'}`} />
              <span>{t('home.chipBudget')}</span>
              <ChevronDown className={`w-3.5 h-3.5 transition-transform ${budgetOpen ? 'rotate-180 text-[#02D8B4]' : 'text-[#52655F]'}`} />
            </button>

            {QUICK_FILTER_CHIPS.slice(1).map((chip) => {
              const chipLabelMap = {
                "Men's": t('home.chipMens'),
                "Women's": t('home.chipWomens'),
                'Co-ed': t('home.chipCoed'),
                Sharing: t('home.chipSharing'),
                'Food included': t('home.chipFood'),
                AC: t('home.chipAc'),
              };
              return (
              <Link
                key={chip.label}
                to={`/explore?city=${encodeURIComponent(city)}&${chip.query}`}
                className="px-3.5 py-2 rounded-full bg-white border border-[#D2E7DF] text-xs font-medium text-[#06281F] hover:bg-[#E6F7F2] hover:border-[#006A62] whitespace-nowrap transition shrink-0"
              >
                {chipLabelMap[chip.label] || chip.label}
              </Link>
              );
            })}
          </div>

          {budgetOpen && (
            <div className="p-3 rounded-2xl bg-white border border-[#D2E7DF] grid grid-cols-2 sm:grid-cols-4 gap-2">
              {BUDGET_BANDS.map((band) => (
                <Link
                  key={band.label}
                  to={`/explore?city=${encodeURIComponent(city)}&${band.query}`}
                  onClick={() => setBudgetOpen(false)}
                  className="px-3 py-2 rounded-xl bg-[#F3FFF9] border border-[#D2E7DF] hover:border-[#006A62] text-xs font-medium text-[#06281F] flex items-center justify-between"
                >
                  <span>{band.label}</span>
                  <ArrowRight className="w-3.5 h-3.5 text-[#006A62]" />
                </Link>
              ))}
            </div>
          )}
        </section>

        {homeQuery.isError && (
          <ErrorState
            message="Could not fetch marketplace stays right now."
            onRetry={() => homeQuery.refetch()}
          />
        )}

        {/* Explore Stays in Selected City */}
        <section className="space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="font-heading text-lg sm:text-xl font-semibold text-[#06281F]">
                {currentLocation
                  ? t('home.sectionExploreCity', { city: currentLocation.shortLabel })
                  : t('home.sectionExploreCity', { city })}
              </h2>
              {currentLocation?.fullAddress && (
                <p className="text-xs text-[#52655F] flex items-center gap-1.5 mt-0.5">
                  <MapPin className="w-3.5 h-3.5 text-[#006A62] shrink-0" />
                  <span className="truncate">{currentLocation.fullAddress}</span>
                  {openCityModal && (
                    <button
                      type="button"
                      onClick={openCityModal}
                      className="text-[#006A62] font-medium hover:underline shrink-0 cursor-pointer"
                    >
                      Change
                    </button>
                  )}
                </p>
              )}
            </div>
            <Link
              to={`/explore?city=${encodeURIComponent(city)}`}
              className="inline-flex items-center gap-1 text-xs sm:text-sm font-medium text-[#006A62] hover:underline shrink-0"
            >
              {t('viewAll') || 'View all'} <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {homeQuery.isLoading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[1, 2, 3, 4].map((i) => (
                <PropertyCardSkeleton key={i} />
              ))}
            </div>
          ) : (
            <div className="flex md:grid md:grid-cols-2 lg:grid-cols-4 gap-4 overflow-x-auto md:overflow-visible no-scrollbar snap-x pb-1">
              {attachSaved(filterByCategory(popular)).map((prop) => (
                <PropertyCard
                  key={prop._id}
                  property={prop}
                  onToggleSave={handleSave}
                  compact
                  showBedsBadge
                />
              ))}
            </div>
          )}
        </section>

        {/* Explore Popular Areas / Locations (Stitch Photo Cards) */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-heading text-lg sm:text-xl font-semibold text-[#06281F]">
                {t('home.sectionPopularAreas')}
              </h2>
              <p className="text-xs text-[#52655F]">Find your stay in the right neighbourhood.</p>
            </div>
            <Link
              to={`/explore?city=${encodeURIComponent(city)}`}
              className="inline-flex items-center gap-1 text-xs sm:text-sm font-medium text-[#006A62] hover:underline"
            >
              View all <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="flex md:grid md:grid-cols-4 gap-3.5 overflow-x-auto md:overflow-visible no-scrollbar snap-x pb-1">
            {areas.map((area, idx) => (
              <Link
                key={area}
                to={`/explore?city=${encodeURIComponent(city)}&q=${encodeURIComponent(area)}`}
                className="relative w-44 h-52 md:w-full md:h-48 rounded-2xl overflow-hidden shrink-0 snap-start group border border-[#D2E7DF]"
              >
                <img
                  src={AREA_IMAGES[idx % AREA_IMAGES.length]}
                  alt={area}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#06281F]/90 via-[#06281F]/30 to-transparent" />
                <span className="absolute top-3 left-3 w-7 h-7 rounded-full bg-white text-[#06281F] flex items-center justify-center">
                  <MapPin className="w-3.5 h-3.5" />
                </span>
                <div className="absolute bottom-3 left-3 right-3 flex items-end justify-between gap-2 text-white">
                  <div className="min-w-0">
                    <div className="font-heading font-semibold text-sm leading-tight truncate">{area}</div>
                    <div className="text-[11px] text-[#ABCEC0] truncate">{city}</div>
                  </div>
                  <span className="w-7 h-7 rounded-full bg-white text-[#06281F] flex items-center justify-center shrink-0">
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* Find Your Kind of Room (2x2 Grid) */}
        <section className="space-y-3">
          <h2 className="font-heading text-lg sm:text-xl font-semibold text-[#06281F]">
            {t('home.sectionRoomType')}
          </h2>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {ROOM_TYPES.map((rt) => {
              const Icon = rt.icon;
              return (
                <Link
                  key={rt.label}
                  to={`/explore?city=${encodeURIComponent(city)}&${rt.query}`}
                  className="p-3.5 rounded-2xl bg-white border border-[#D2E7DF] hover:border-[#006A62] transition flex items-center gap-3"
                >
                  <div className="w-10 h-10 rounded-xl bg-[#E6F7F2] text-[#006A62] flex items-center justify-center shrink-0">
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="font-heading font-semibold text-xs sm:text-sm text-[#06281F] truncate">{rt.label}</div>
                    <div className="text-[11px] text-[#52655F] truncate">{rt.sub}</div>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>

        {/* Stay Within Your Budget (2x2 Grid) */}
        <section className="space-y-3">
          <div>
            <h2 className="font-heading text-lg sm:text-xl font-semibold text-[#06281F]">
              {t('home.sectionBudget')}
            </h2>
            <p className="text-xs text-[#52655F]">Find a stay that works for you.</p>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {BUDGET_BANDS.map((band) => (
              <Link
                key={band.label}
                to={`/explore?city=${encodeURIComponent(city)}&${band.query}`}
                className="px-4 py-3 rounded-xl bg-white border border-[#D2E7DF] text-xs sm:text-sm font-medium text-[#06281F] hover:bg-[#E6F7F2] hover:border-[#006A62] transition flex items-center justify-between"
              >
                <span>{band.label}</span>
                <ArrowRight className="w-3.5 h-3.5 text-[#006A62]" />
              </Link>
            ))}
          </div>
        </section>

        {/* Recommended Stays */}
        {recommended.length > 0 && (
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-heading text-lg sm:text-xl font-semibold text-[#06281F]">
                Verified &amp; available now
              </h2>
              <Link to="/explore?availableOnly=true" className="text-xs sm:text-sm font-medium text-[#006A62] hover:underline">
                View all →
              </Link>
            </div>
            <div className="flex md:grid md:grid-cols-2 lg:grid-cols-4 gap-4 overflow-x-auto md:overflow-visible no-scrollbar snap-x pb-1">
              {attachSaved(recommended.slice(0, 4)).map((prop) => (
                <PropertyCard
                  key={prop._id}
                  property={prop}
                  onToggleSave={handleSave}
                  compact
                  showBedsBadge
                />
              ))}
            </div>
          </section>
        )}

        {/* Budget-Friendly Stays */}
        {budget.length > 0 && (
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-heading text-lg sm:text-xl font-semibold text-[#06281F]">
                Budget-friendly stays
              </h2>
              <Link to="/explore?sort=rent_asc" className="text-xs sm:text-sm font-medium text-[#006A62] hover:underline">
                Lowest rent →
              </Link>
            </div>
            <div className="flex md:grid md:grid-cols-2 lg:grid-cols-4 gap-4 overflow-x-auto md:overflow-visible no-scrollbar snap-x pb-1">
              {attachSaved(budget.slice(0, 4)).map((prop) => (
                <PropertyCard
                  key={prop._id}
                  property={prop}
                  onToggleSave={handleSave}
                  compact
                  showBedsBadge
                />
              ))}
            </div>
          </section>
        )}

        {recentlyViewed.length > 0 && (
          <section className="space-y-3">
              <h2 className="font-heading text-lg sm:text-xl font-semibold text-[#06281F]">
                {t('home.sectionRecent')}
              </h2>
            <div className="flex md:grid md:grid-cols-4 gap-4 overflow-x-auto md:overflow-visible no-scrollbar snap-x pb-1">
              {attachSaved(recentlyViewed).map((prop) => (
                <PropertyCard key={prop._id} property={prop} onToggleSave={handleSave} compact />
              ))}
            </div>
          </section>
        )}

        {/* Brand Philosophy Footer Card (Stitch Dark Forest HZ-RES-008-V3) */}
        <section className="rounded-2xl bg-[#06281F] border border-[#16362C] p-6 text-white">
          <p className="font-heading font-semibold text-lg leading-snug">
            A place to stay.
            <span className="block text-[#02D8B4]">A place to belong.</span>
          </p>
          <p className="text-xs text-[#ABCEC0] mt-2 tracking-wide">
            Book • Stay • Manage
          </p>
        </section>
      </div>
    </div>
  );
}
