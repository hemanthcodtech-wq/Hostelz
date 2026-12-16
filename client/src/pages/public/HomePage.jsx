import { useState } from 'react';
import { Link, useNavigate, useOutletContext } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowRight,
  BedDouble,
  Building2,
  ChevronDown,
  ChevronRight,
  Gift,
  LayoutGrid,
  MapPin,
  Search,
  SlidersHorizontal,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { useTranslation } from 'react-i18next';
import { propertyService } from '../../services/property.service';
import { useAppStore } from '../../store/useAppStore';
import { useAuthStore } from '../../store/useAuthStore';
import PropertyCard from '../../components/cards/PropertyCard';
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
  { label: 'Private room', sub: 'Solo comfort & quiet focus', query: 'sharingType=SINGLE', icon: BedDouble },
  { label: '2 sharing', sub: 'Balanced space & value', query: 'sharingType=DOUBLE', icon: Users },
  { label: '3+ sharing', sub: 'Community-first & budget friendly', query: 'sharingType=TRIPLE', icon: Building2 },
];

const BUDGET_BANDS = [
  { label: 'Under ₹6,000', query: 'maxRent=6000' },
  { label: '₹6,000 – ₹9,000', query: 'minRent=6000&maxRent=9000' },
  { label: '₹9,000+', query: 'minRent=9000' },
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
  const areas = POPULAR_AREAS_BY_CITY[city] || POPULAR_AREAS_BY_CITY.Hyderabad;

  const attachSaved = (list) =>
    list.map((p) => ({ ...p, isSaved: savedSet.has(p._id?.toString()) }));

  const firstName = user?.fullName?.split(' ')[0] || 'Guest';

  return (
    <div className="bg-[#F3FFF9]">
      {/* Stitch HZ-RES-008-V3 Mobile Deep Forest Header */}
      <div className="md:hidden bg-[#06281F] text-white px-4 pt-2 pb-6 rounded-b-3xl space-y-3.5">
        <button
          type="button"
          onClick={openCityModal}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#ABCEC0] cursor-pointer"
        >
          <MapPin className="w-3.5 h-3.5 text-[#02D8B4]" />
          <span>Exploring in</span>
          <span className="font-semibold text-white">{city}</span>
          <ChevronDown className="w-3.5 h-3.5 text-[#02D8B4]" />
        </button>

        <div>
          <p className="text-xs text-[#ABCEC0]">Good to see you, {firstName}</p>
          <h1 className="font-heading text-2xl font-semibold text-white leading-tight mt-0.5">
            Find your <span className="text-[#02D8B4]">next home.</span>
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

      {/* 4 Category Cards Row (HZ-RES-008-V3: All stays | Hostels | PGs | Co-livings) */}
      <div className="max-w-[1440px] mx-auto px-4 md:px-6 lg:px-8 pt-4 md:pt-6 space-y-6 pb-8">
        <section className="grid grid-cols-4 gap-2 sm:gap-4">
          {[
            { label: 'All stays', icon: LayoutGrid, to: `/explore?city=${encodeURIComponent(city)}` },
            { label: 'Hostels', icon: BedDouble, to: `/explore?city=${encodeURIComponent(city)}&propertyType=HOSTEL` },
            { label: 'PGs', icon: Building2, to: `/explore?city=${encodeURIComponent(city)}&propertyType=PG` },
            { label: 'Co-livings', icon: Users, to: `/explore?city=${encodeURIComponent(city)}&propertyType=CO_LIVING` },
          ].map((cat) => {
            const Icon = cat.icon;
            return (
              <Link
                key={cat.label}
                to={cat.to}
                className="bg-white rounded-2xl border border-[#D2E7DF] p-2.5 sm:p-4 flex flex-col items-center text-center hover:border-[#006A62] transition"
              >
                <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl bg-[#E6F7F2] text-[#006A62] flex items-center justify-center">
                  <Icon className="w-4 h-4 sm:w-5 sm:h-5" />
                </div>
                <span className="mt-1.5 font-heading font-medium text-[11px] sm:text-xs text-[#06281F]">
                  {cat.label}
                </span>
              </Link>
            );
          })}
        </section>
        {/* Editorial Hero Card (HZ-RES-008-V3) */}
        <section className="grid md:grid-cols-12 gap-5 items-center bg-[#06281F] rounded-2xl p-6 lg:p-9 text-white border border-[#16362C]">
          <div className="md:col-span-7 space-y-4">
            <button
              type="button"
              onClick={openCityModal}
              className="hidden md:inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#16362C] border border-[#2D4D42] text-xs font-medium text-[#8CF4E7] cursor-pointer"
            >
              <MapPin className="w-3.5 h-3.5 text-[#02D8B4]" />
              Showing stays in {city} • Change
            </button>

            <h1 className="font-heading text-2xl sm:text-3xl lg:text-4xl font-semibold leading-tight">
              Find a space that fits your life.
            </h1>
            <p className="text-sm text-[#ABCEC0] max-w-xl leading-relaxed">
              Verified hostels, PGs &amp; co-living spaces with transparent move-in pricing, exact bed selection, and digital stay management.
            </p>

            <form
              onSubmit={handleSearch}
              className="hidden md:flex items-center gap-2 bg-white rounded-full p-1.5 max-w-xl"
            >
              <Search className="w-4 h-4 text-[#52655F] ml-3.5 shrink-0" />
              <input
                type="text"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder={t('searchPlaceholder') || 'Search locality, college or landmark'}
                className="flex-1 py-2 text-sm text-[#06281F] bg-transparent focus:outline-none"
              />
              <button
                type="submit"
                className="px-5 py-2.5 rounded-full bg-[#006A62] hover:bg-[#005049] text-white text-sm font-medium transition cursor-pointer"
              >
                Explore stays
              </button>
            </form>

            <div className="md:hidden pt-1">
              <Link
                to={`/explore?city=${encodeURIComponent(city)}`}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#02D8B4] text-[#06281F] font-medium text-sm"
              >
                Explore stays
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>

          <div className="md:col-span-5">
            <div className="rounded-xl overflow-hidden border border-[#2D4D42]">
              <img
                src="/images/room-lakeview.jpg"
                alt="Hostelzzz Verified Room"
                className="w-full h-44 sm:h-56 lg:h-64 object-cover"
              />
            </div>
          </div>
        </section>

        {/* Horizontal Quick-Filter Chips (HZ-RES-008-V3) */}
        <section className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          {QUICK_FILTER_CHIPS.map((chip) => (
            <Link
              key={chip.label}
              to={`/explore?city=${encodeURIComponent(city)}&${chip.query}`}
              className="px-4 py-2 rounded-full bg-white border border-[#D2E7DF] text-xs font-medium text-[#06281F] hover:bg-[#E6F7F2] hover:border-[#006A62] whitespace-nowrap transition shrink-0"
            >
              {chip.label}
            </Link>
          ))}
        </section>

        {/* Offer Strip */}
        {primaryOffer && (
          <Link
            to="/offers"
            className="flex items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-[#E6F7F2] border border-[#D2E7DF] hover:border-[#006A62] transition"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-[#006A62] text-white flex items-center justify-center shrink-0">
                <Gift className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="font-heading font-semibold text-sm text-[#06281F] truncate">
                  {primaryOffer.title || 'New Resident Offer'}
                </div>
                <div className="text-xs text-[#52655F] truncate">
                  {primaryOffer.subtitle || 'Save on your first booking with verified offers'}
                </div>
              </div>
            </div>
            <ChevronRight className="w-5 h-5 text-[#006A62] shrink-0" />
          </Link>
        )}

        {homeQuery.isError && (
          <ErrorState
            message="Could not fetch marketplace stays right now."
            onRetry={() => homeQuery.refetch()}
          />
        )}

        {/* Explore Stays in Selected City */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-heading text-lg sm:text-xl font-semibold text-[#06281F]">
              Explore stays in {city}
            </h2>
            <Link
              to={`/explore?city=${encodeURIComponent(city)}`}
              className="inline-flex items-center gap-1 text-xs sm:text-sm font-medium text-[#006A62] hover:underline"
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
            <div className="flex md:grid md:grid-cols-2 lg:grid-cols-4 gap-3.5 overflow-x-auto md:overflow-visible no-scrollbar pb-1">
              {attachSaved(popular).map((prop) => (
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

        {/* Explore Popular Areas */}
        <section className="space-y-3">
          <h2 className="font-heading text-lg sm:text-xl font-semibold text-[#06281F]">
            Explore popular areas
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {areas.map((area) => (
              <Link
                key={area}
                to={`/explore?city=${encodeURIComponent(city)}&q=${encodeURIComponent(area)}`}
                className="p-3.5 rounded-xl bg-white border border-[#D2E7DF] hover:border-[#006A62] transition flex items-center justify-between"
              >
                <div className="min-w-0">
                  <div className="font-heading font-semibold text-sm text-[#06281F] truncate">{area}</div>
                  <div className="text-xs text-[#52655F]">{city}</div>
                </div>
                <MapPin className="w-4 h-4 text-[#008B80] shrink-0" />
              </Link>
            ))}
          </div>
        </section>

        {/* Find Your Kind of Room */}
        <section className="space-y-3">
          <h2 className="font-heading text-lg sm:text-xl font-semibold text-[#06281F]">
            Find your kind of room
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {ROOM_TYPES.map((rt) => {
              const Icon = rt.icon;
              return (
                <Link
                  key={rt.label}
                  to={`/explore?city=${encodeURIComponent(city)}&${rt.query}`}
                  className="p-4 rounded-2xl bg-white border border-[#D2E7DF] hover:border-[#006A62] transition flex items-center gap-3.5"
                >
                  <div className="w-10 h-10 rounded-xl bg-[#E6F7F2] text-[#006A62] flex items-center justify-center shrink-0">
                    <Icon className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="font-heading font-semibold text-sm text-[#06281F]">{rt.label}</div>
                    <div className="text-xs text-[#52655F]">{rt.sub}</div>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>

        {/* Stay Within Your Budget */}
        <section className="space-y-3">
          <h2 className="font-heading text-lg sm:text-xl font-semibold text-[#06281F]">
            Stay within your budget
          </h2>
          <div className="flex flex-wrap gap-2.5">
            {BUDGET_BANDS.map((band) => (
              <Link
                key={band.label}
                to={`/explore?city=${encodeURIComponent(city)}&${band.query}`}
                className="px-4 py-2.5 rounded-full bg-white border border-[#D2E7DF] text-xs sm:text-sm font-medium text-[#06281F] hover:bg-[#E6F7F2] hover:border-[#006A62] transition"
              >
                {band.label}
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
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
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
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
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
            <h2 className="font-heading text-lg sm:text-xl font-semibold text-[#06281F]">
              Recently viewed
            </h2>
            <div className="flex md:grid md:grid-cols-4 gap-3.5 overflow-x-auto no-scrollbar pb-1">
              {attachSaved(recentlyViewed).map((prop) => (
                <PropertyCard key={prop._id} property={prop} onToggleSave={handleSave} compact />
              ))}
            </div>
          </section>
        )}

        {/* Brand Philosophy Footer (HZ-RES-008-V3) */}
        <section className="rounded-2xl bg-[#E6F7F2] border border-[#D2E7DF] p-6 text-center">
          <p className="font-heading font-semibold text-base text-[#06281F]">
            A place to stay. A place to belong.
          </p>
          <p className="text-xs text-[#52655F] mt-1">
            Every property on Hostelzzz is verified for safety, transparent pricing, and comfortable living.
          </p>
        </section>
      </div>
    </div>
  );
}
