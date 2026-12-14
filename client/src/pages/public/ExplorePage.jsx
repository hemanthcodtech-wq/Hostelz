import { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowRight,
  BedDouble,
  Building2,
  CalendarClock,
  Cctv,
  LayoutGrid,
  List,
  Map as MapIcon,
  MapPin,
  Search,
  SlidersHorizontal,
  Tag,
  Users,
  Utensils,
  WashingMachine,
  Wifi,
  X,
} from 'lucide-react';
import { Swiper, SwiperSlide } from 'swiper/react';
import { Autoplay, Pagination } from 'swiper/modules';
import 'swiper/css';
import 'swiper/css/pagination';
import { toast } from 'sonner';
import { propertyService } from '../../services/property.service';
import { useAppStore } from '../../store/useAppStore';
import { useAuthStore } from '../../store/useAuthStore';
import PropertyCard from '../../components/cards/PropertyCard';
import { EmptyState, ErrorState, PropertyCardSkeleton } from '../../components/common/StateFeedback';
import { formatINR } from '../../utils/format';

const EXPLORE_TILES = [
  { key: 'ALL', label: 'All', icon: LayoutGrid },
  { key: 'HOSTEL', label: 'Hostels', icon: BedDouble, color: 'text-[#2563EB]' },
  { key: 'PG', label: 'PGs', icon: Building2, color: 'text-[#19B84B]' },
  { key: 'CO_LIVING', label: 'Co-Living', icon: Users, color: 'text-[#007F80]' },
  { key: 'LONG_STAY', label: 'Long Stay', icon: CalendarClock, color: 'text-[#16A34A]' },
  { key: 'DEALS', label: 'Best Deals', icon: Tag, color: 'text-[#19B84B]' },
];

const AMENITY_STRIP = [
  { key: 'hasWifi', label: 'Wi-Fi', icon: Wifi, color: 'text-[#00A8E8]' },
  { key: 'hasFood', label: 'Food', icon: Utensils, color: 'text-[#19B84B]' },
  { key: 'hasCctv', label: 'CCTV', icon: Cctv, color: 'text-[#2563EB]' },
  { key: 'hasLaundry', label: 'Laundry', icon: WashingMachine, color: 'text-[#0284C7]' },
];

function FilterControls({ filters, updateFilter, clearAllFilters }) {
  return (
    <div className="space-y-4 text-sm">
      <div>
        <label className="block text-xs font-bold text-[#063B49] uppercase mb-1.5">City</label>
        <select
          value={filters.city}
          onChange={(e) => updateFilter('city', e.target.value)}
          className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-sm"
        >
          <option value="Hyderabad">Hyderabad</option>
          <option value="Bengaluru">Bengaluru</option>
          <option value="Pune">Pune</option>
          <option value="">All Cities</option>
        </select>
      </div>

      <div>
        <label className="block text-xs font-bold text-[#063B49] uppercase mb-1.5">Property Type</label>
        <select
          value={filters.propertyType}
          onChange={(e) => updateFilter('propertyType', e.target.value)}
          className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-sm"
        >
          <option value="">All Types</option>
          <option value="HOSTEL">Hostel</option>
          <option value="PG">PG</option>
          <option value="CO_LIVING">Co-Living</option>
          <option value="LONG_STAY">Long Stay</option>
        </select>
      </div>

      <div>
        <label className="block text-xs font-bold text-[#063B49] uppercase mb-1.5">Eligibility</label>
        <select
          value={filters.genderEligibility}
          onChange={(e) => updateFilter('genderEligibility', e.target.value)}
          className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-sm"
        >
          <option value="">Any</option>
          <option value="BOYS">Boys Only</option>
          <option value="GIRLS">Girls Only</option>
          <option value="UNISEX">Unisex / Co-Living</option>
        </select>
      </div>

      <div>
        <label className="block text-xs font-bold text-[#063B49] uppercase mb-1.5">Sharing Type</label>
        <select
          value={filters.sharingType}
          onChange={(e) => updateFilter('sharingType', e.target.value)}
          className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-sm"
        >
          <option value="">All Sharing Options</option>
          <option value="SINGLE">Single Room</option>
          <option value="DOUBLE">2 Sharing</option>
          <option value="TRIPLE">3 Sharing</option>
          <option value="QUAD">4+ Sharing</option>
        </select>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="block text-xs font-bold text-[#063B49] uppercase mb-1">Min Rent (₹)</label>
          <input
            type="number"
            placeholder="5000"
            value={filters.minRent}
            onChange={(e) => updateFilter('minRent', e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-bold text-[#063B49] uppercase mb-1">Max Rent (₹)</label>
          <input
            type="number"
            placeholder="15000"
            value={filters.maxRent}
            onChange={(e) => updateFilter('maxRent', e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
          />
        </div>
      </div>

      <div className="space-y-2 pt-1">
        <span className="block text-xs font-bold text-[#063B49] uppercase">Amenities & Safety</span>
        {[
          ['verifiedOnly', 'Verified Properties Only'],
          ['availableOnly', 'Available Beds Only'],
          ['hasFood', 'Food Included / Available'],
          ['hasWifi', 'High-Speed Wi-Fi'],
          ['hasAc', 'Air Conditioning (AC)'],
          ['hasLaundry', 'Laundry Service'],
          ['hasCctv', '24/7 CCTV'],
          ['hasParking', 'Parking'],
          ['hasAttachedBath', 'Attached Bathroom'],
        ].map(([k, lbl]) => (
          <label key={k} className="flex items-center gap-2.5 text-xs font-medium text-[#101820] cursor-pointer">
            <input
              type="checkbox"
              checked={filters[k] === 'true'}
              onChange={(e) => updateFilter(k, e.target.checked ? 'true' : '')}
              className="w-4 h-4 accent-[#007F80] rounded"
            />
            {lbl}
          </label>
        ))}
      </div>

      <button
        type="button"
        onClick={clearAllFilters}
        className="w-full py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-[#063B49] hover:bg-slate-50 cursor-pointer"
      >
        Reset All Filters
      </button>
    </div>
  );
}

export default function ExplorePage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const defaultCity = useAppStore((s) => s.city);
  const user = useAuthStore((s) => s.user);

  const [filterDrawerOpen, setFilterDrawerOpen] = useState(false);
  const [viewMode, setViewMode] = useState('LIST'); // 'LIST' | 'MAP'

  const filters = useMemo(
    () => ({
      city: searchParams.get('city') || defaultCity,
      q: searchParams.get('q') || '',
      propertyType: searchParams.get('propertyType') || '',
      genderEligibility: searchParams.get('genderEligibility') || '',
      sharingType: searchParams.get('sharingType') || '',
      minRent: searchParams.get('minRent') || '',
      maxRent: searchParams.get('maxRent') || '',
      hasAc: searchParams.get('hasAc') || '',
      hasFood: searchParams.get('hasFood') || '',
      hasWifi: searchParams.get('hasWifi') || '',
      hasLaundry: searchParams.get('hasLaundry') || '',
      hasCctv: searchParams.get('hasCctv') || '',
      hasParking: searchParams.get('hasParking') || '',
      hasAttachedBath: searchParams.get('hasAttachedBath') || '',
      verifiedOnly: searchParams.get('verifiedOnly') || '',
      availableOnly: searchParams.get('availableOnly') || '',
      sort: searchParams.get('sort') || 'featured',
      page: searchParams.get('page') || '1',
      lat: searchParams.get('lat') || '',
      lng: searchParams.get('lng') || '',
    }),
    [searchParams, defaultCity]
  );

  const updateFilter = (key, value) => {
    const next = new URLSearchParams(searchParams);
    if (value === '' || value === null || value === undefined) next.delete(key);
    else next.set(key, String(value));
    if (key !== 'page') next.set('page', '1');
    setSearchParams(next);
  };

  const clearAllFilters = () => {
    setSearchParams({ city: defaultCity });
  };

  const activeTile =
    filters.sort === 'rent_asc' && !filters.propertyType
      ? 'DEALS'
      : filters.propertyType || 'ALL';

  const handleTileSelect = (key) => {
    const next = new URLSearchParams(searchParams);
    if (key === 'ALL') {
      next.delete('propertyType');
      next.delete('sort');
    } else if (key === 'DEALS') {
      next.delete('propertyType');
      next.set('sort', 'rent_asc');
    } else {
      next.set('propertyType', key);
    }
    next.set('page', '1');
    setSearchParams(next);
  };

  const searchQuery = useQuery({
    queryKey: ['properties', 'explore', filters],
    queryFn: () => propertyService.search(filters),
  });

  const saveMutation = useMutation({
    mutationFn: (id) => propertyService.toggleSave(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['properties'] });
      queryClient.invalidateQueries({ queryKey: ['home'] });
    },
    onError: () => {
      toast.info('Login to save favorite properties');
      navigate('/login');
    },
  });

  const properties = searchQuery.data?.data?.properties || [];
  const meta = searchQuery.data?.meta || { page: 1, totalPages: 1, total: 0 };

  return (
    <div className="bg-[#F7FAFC]">
      <div className="max-w-[1440px] mx-auto px-4 md:px-6 lg:px-8 pt-2 md:pt-6 space-y-4">
        {/* Search Bar + Filter Button */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[230px]">
            <Search className="w-4 h-4 text-[#101820] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={filters.q}
              onChange={(e) => updateFilter('q', e.target.value)}
              placeholder="Search by city, locality or property"
              className="w-full pl-11 pr-14 py-3 rounded-[16px] bg-white border border-slate-200 shadow-xs text-sm"
            />
            <button
              type="button"
              onClick={() => setFilterDrawerOpen(true)}
              aria-label="Advanced Filters"
              className="lg:hidden absolute right-2 top-1/2 -translate-y-1/2 w-9 h-9 rounded-xl hz-header-gradient text-white flex items-center justify-center shadow-xs cursor-pointer"
            >
              <SlidersHorizontal className="w-4 h-4" />
            </button>
          </div>

          <select
            aria-label="Sort results"
            value={filters.sort}
            onChange={(e) => updateFilter('sort', e.target.value)}
            className="px-3.5 py-3 rounded-[14px] bg-white border border-slate-200 text-xs sm:text-sm font-semibold text-[#063B49]"
          >
            <option value="featured">Featured First</option>
            <option value="rent_asc">Rent: Low to High</option>
            <option value="rent_desc">Rent: High to Low</option>
            <option value="rating">Top Rated</option>
            <option value="newest">Newest Listings</option>
          </select>

          <div className="inline-flex rounded-[14px] bg-white border border-slate-200 p-1">
            <button
              type="button"
              onClick={() => setViewMode('LIST')}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1 cursor-pointer ${
                viewMode === 'LIST' ? 'bg-[#063B49] text-white' : 'text-[#64748B]'
              }`}
            >
              <List className="w-3.5 h-3.5" /> List
            </button>
            <button
              type="button"
              onClick={() => setViewMode('MAP')}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1 cursor-pointer ${
                viewMode === 'MAP' ? 'bg-[#063B49] text-white' : 'text-[#64748B]'
              }`}
            >
              <MapIcon className="w-3.5 h-3.5" /> Map
            </button>
          </div>
        </div>

        {/* Horizontal Filter Icon Tiles matching Reference Image 5 */}
        <div className="flex items-center gap-2.5 overflow-x-auto no-scrollbar pb-1">
          {EXPLORE_TILES.map((tile) => {
            const Icon = tile.icon;
            const active = activeTile === tile.key;
            return (
              <button
                key={tile.key}
                type="button"
                onClick={() => handleTileSelect(tile.key)}
                className={`min-w-[74px] sm:min-w-[92px] py-2.5 px-3 rounded-[16px] flex flex-col items-center justify-center gap-1.5 transition shrink-0 cursor-pointer ${
                  active
                    ? 'bg-gradient-to-br from-[#19B84B] to-[#007F80] text-white shadow-md'
                    : 'bg-white text-[#101820] border border-slate-100 shadow-2xs hover:border-[#00CFC1]/60'
                }`}
              >
                <Icon className={`w-5 h-5 ${active ? 'text-white' : tile.color}`} />
                <span className="text-[11px] sm:text-xs font-bold whitespace-nowrap">{tile.label}</span>
              </button>
            );
          })}
        </div>

        {/* Mobile Promo Banner matching Reference Image 5 */}
        <div className="md:hidden">
          <Swiper
            modules={[Autoplay, Pagination]}
            autoplay={{ delay: 5000 }}
            pagination={{ clickable: true }}
            className="rounded-[20px] overflow-hidden shadow-md"
          >
            <SwiperSlide>
              <div className="relative h-36 bg-[#052D3D]">
                <img
                  src="/images/room-lakeview.jpg"
                  alt="Premium Stays"
                  className="absolute right-0 inset-y-0 w-3/5 h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-r from-[#052D3D] via-[#052D3D]/90 to-transparent" />
                <div className="relative z-10 p-4 max-w-[60%] h-full flex flex-col justify-center">
                  <h2 className="font-heading text-base font-extrabold text-white leading-snug">
                    Premium Stays for{' '}
                    <span className="text-[#A3E635]">Students & Professionals</span>
                  </h2>
                  <button
                    type="button"
                    onClick={() => updateFilter('verifiedOnly', 'true')}
                    className="mt-2.5 w-fit px-3.5 py-1.5 rounded-full bg-white text-[#063B49] text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    Book Now <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
              </div>
            </SwiperSlide>
          </Swiper>
        </div>

        {/* Desktop Left Filter Sidebar + Right Results */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <aside className="hidden lg:block lg:col-span-3 hz-card p-5 sticky top-20">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-heading font-bold text-base text-[#063B49]">Filters</h2>
              <span className="text-xs text-[#64748B]">{meta.total} stays</span>
            </div>
            <FilterControls filters={filters} updateFilter={updateFilter} clearAllFilters={clearAllFilters} />
          </aside>

          <div className="lg:col-span-9 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-heading text-base sm:text-lg font-extrabold text-[#101820] flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-[#19B84B]" />
                {filters.city ? `Popular in ${filters.city}` : 'All Stays'} ({meta.total})
              </h2>
              <button
                type="button"
                onClick={clearAllFilters}
                className="text-xs font-bold text-[#007F80] hover:underline cursor-pointer"
              >
                Reset Filters
              </button>
            </div>

            {searchQuery.isError && (
              <ErrorState
                message="Could not search properties."
                onRetry={() => searchQuery.refetch()}
              />
            )}

            {viewMode === 'MAP' && (
              <div className="hz-card p-4 bg-gradient-to-br from-[#EAF9F6] to-white">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-bold text-[#063B49]">
                    Locality Pin Map ({properties.length} properties)
                  </span>
                  <span className="text-[11px] text-[#64748B]">Click a pin to view property</span>
                </div>
                <div className="relative h-64 rounded-2xl bg-[#DDF4EF] border border-[#00CFC1]/40 overflow-hidden grid grid-cols-2 sm:grid-cols-3 gap-3 p-4">
                  {properties.map((p) => (
                    <Link
                      key={p._id}
                      to={`/properties/${p.slug || p._id}`}
                      className="bg-white rounded-xl p-2.5 shadow-sm border border-emerald-200 hover:border-[#007F80] flex flex-col justify-between transition"
                    >
                      <div className="flex items-start justify-between gap-1">
                        <span className="text-xs font-bold text-[#101820] truncate">{p.name}</span>
                        <MapPin className="w-3.5 h-3.5 text-[#19B84B] shrink-0" />
                      </div>
                      <div className="text-[10px] text-[#64748B] truncate">{p.locality}</div>
                      <div className="text-xs font-extrabold text-[#19B84B] mt-1">
                        {formatINR(p.startingRentPaise)}/mo
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            )}

            {searchQuery.isLoading ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5">
                {[1, 2, 3, 4, 5, 6].map((i) => (
                  <PropertyCardSkeleton key={i} />
                ))}
              </div>
            ) : properties.length === 0 ? (
              <EmptyState
                icon={Building2}
                title="No stays match those filters"
                description="Try clearing a filter or exploring another locality in Hyderabad."
                actionLabel="Reset Filters"
                onAction={clearAllFilters}
              />
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5">
                {properties.map((p) => (
                  <PropertyCard
                    key={p._id}
                    property={p}
                    showBedsBadge
                    onToggleSave={(id) => {
                      if (!user) {
                        toast.info('Login to save favorite properties');
                        navigate('/login');
                        return;
                      }
                      saveMutation.mutate(id);
                    }}
                  />
                ))}
              </div>
            )}

            {/* Pagination */}
            {meta.totalPages > 1 && (
              <div className="flex items-center justify-center gap-2 pt-2">
                <button
                  type="button"
                  disabled={!meta.hasPrev}
                  onClick={() => updateFilter('page', meta.page - 1)}
                  className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold disabled:opacity-40 cursor-pointer"
                >
                  Previous
                </button>
                <span className="text-xs font-semibold text-[#64748B]">
                  Page {meta.page} of {meta.totalPages}
                </span>
                <button
                  type="button"
                  disabled={!meta.hasNext}
                  onClick={() => updateFilter('page', meta.page + 1)}
                  className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold disabled:opacity-40 cursor-pointer"
                >
                  Next
                </button>
              </div>
            )}

            {/* Quick Amenities Strip matching Reference Image 5 bottom */}
            <div className="rounded-[20px] bg-gradient-to-r from-[#EFF6FF] to-[#EAF9F6] border border-slate-200/70 p-3 grid grid-cols-5 gap-2">
              {AMENITY_STRIP.map((a) => {
                const Icon = a.icon;
                const active = filters[a.key] === 'true';
                return (
                  <button
                    key={a.key}
                    type="button"
                    onClick={() => updateFilter(a.key, active ? '' : 'true')}
                    className={`flex flex-col items-center justify-center py-2 rounded-xl transition cursor-pointer ${
                      active ? 'bg-white shadow-sm ring-1 ring-[#007F80]' : 'hover:bg-white/60'
                    }`}
                  >
                    <Icon className={`w-5 h-5 ${a.color}`} />
                    <span className="mt-1 text-[11px] font-semibold text-[#101820]">{a.label}</span>
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => setFilterDrawerOpen(true)}
                className="flex flex-col items-center justify-center py-2 rounded-xl hover:bg-white/60 cursor-pointer"
              >
                <LayoutGrid className="w-5 h-5 text-[#007F80]" />
                <span className="mt-1 text-[11px] font-semibold text-[#101820]">And More</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Mobile Filter Bottom Sheet */}
      {filterDrawerOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center lg:hidden">
          <div className="fixed inset-0 bg-black/50" onClick={() => setFilterDrawerOpen(false)} />
          <div className="relative z-10 w-full max-h-[85dvh] overflow-y-auto bg-white rounded-t-3xl p-5 shadow-2xl">
            <div className="flex items-center justify-between mb-4 sticky top-0 bg-white pb-2 border-b border-slate-100">
              <h3 className="font-heading font-bold text-lg text-[#101820]">Filter Stays</h3>
              <button
                type="button"
                onClick={() => setFilterDrawerOpen(false)}
                className="p-1.5 rounded-full hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <FilterControls filters={filters} updateFilter={updateFilter} clearAllFilters={clearAllFilters} />
            <button
              type="button"
              onClick={() => setFilterDrawerOpen(false)}
              className="mt-5 w-full py-3.5 rounded-2xl hz-primary-gradient text-white font-bold text-sm cursor-pointer"
            >
              Show {meta.total} Stays
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
