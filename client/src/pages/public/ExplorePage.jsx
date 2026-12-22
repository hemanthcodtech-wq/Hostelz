import { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  ArrowUpDown,
  BedDouble,
  Bell,
  Building2,
  Cctv,
  ChevronDown,
  Compass,
  LayoutGrid,
  List,
  Map as MapIcon,
  MapPin,
  Search,
  SlidersHorizontal,
  Users,
  Utensils,
  WashingMachine,
  Wifi,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { propertyService } from '../../services/property.service';
import { useAppStore } from '../../store/useAppStore';
import { useAuthStore } from '../../store/useAuthStore';
import PropertyCard from '../../components/cards/PropertyCard';
import { EmptyState, ErrorState, PropertyCardSkeleton } from '../../components/common/StateFeedback';
import { formatINR } from '../../utils/format';

const EXPLORE_TILES = [
  { key: 'ALL', label: 'All stays', icon: LayoutGrid },
  { key: 'HOSTEL', label: 'Hostels', icon: BedDouble },
  { key: 'PG', label: 'PGs', icon: Building2 },
  { key: 'CO_LIVING', label: 'Co-livings', icon: Users },
];

const BUDGET_HISTOGRAM = [28, 45, 72, 95, 82, 56, 38, 24];

function FilterControls({ filters, updateFilter, clearAllFilters }) {
  return (
    <div className="space-y-5 text-sm">
      {/* Monthly Budget + Histogram (Stitch HZ-RES-011) */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-heading font-semibold text-sm text-[#06281F]">Monthly budget</h3>
            <p className="text-[11px] text-[#52655F]">Choose your preferred monthly rent.</p>
          </div>
          <button type="button" onClick={clearAllFilters} className="text-xs font-medium text-[#006A62] hover:underline cursor-pointer">
            Reset all
          </button>
        </div>
        <div className="flex items-end gap-1.5 h-11 px-1">
          {BUDGET_HISTOGRAM.map((h, i) => (
            <div
              key={i}
              className={`flex-1 rounded-t-md ${i >= 1 && i <= 5 ? 'bg-[#006A62]' : 'bg-[#D2E7DF]'}`}
              style={{ height: `${h}%` }}
            />
          ))}
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="block text-[11px] font-medium text-[#52655F] mb-1">Minimum rent</label>
            <input
              type="number"
              placeholder="₹ 2,000"
              value={filters.minRent}
              onChange={(e) => updateFilter('minRent', e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[#F3FFF9] border border-[#D2E7DF] text-sm text-[#06281F]"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-[#52655F] mb-1">Maximum rent</label>
            <input
              type="number"
              placeholder="₹ 12,000"
              value={filters.maxRent}
              onChange={(e) => updateFilter('maxRent', e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[#F3FFF9] border border-[#D2E7DF] text-sm text-[#06281F]"
            />
          </div>
        </div>
      </div>

      {/* Accommodation Type */}
      <div className="space-y-2">
        <span className="block font-heading font-semibold text-xs text-[#06281F]">Accommodation type</span>
        <div className="grid grid-cols-3 gap-2">
          {[
            { key: 'HOSTEL', label: 'Hostels', icon: BedDouble },
            { key: 'PG', label: 'PGs', icon: Building2 },
            { key: 'CO_LIVING', label: 'Co-livings', icon: Users },
          ].map((item) => {
            const Icon = item.icon;
            const active = filters.propertyType === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => updateFilter('propertyType', active ? '' : item.key)}
                className={`p-2.5 rounded-xl border flex flex-col items-center gap-1 text-xs font-medium cursor-pointer transition ${
                  active ? 'border-[#006A62] bg-[#E6F7F2] text-[#06281F]' : 'border-[#D2E7DF] bg-white text-[#52655F]'
                }`}
              >
                <Icon className={`w-4 h-4 ${active ? 'text-[#006A62]' : 'text-[#52655F]'}`} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Who is the stay for? */}
      <div className="space-y-2">
        <span className="block font-heading font-semibold text-xs text-[#06281F]">Who is the stay for?</span>
        <div className="grid grid-cols-3 gap-2">
          {[
            { key: 'BOYS', label: "Men's" },
            { key: 'GIRLS', label: "Women's" },
            { key: 'UNISEX', label: 'Co-ed' },
          ].map((g) => {
            const active = filters.genderEligibility === g.key;
            return (
              <button
                key={g.key}
                type="button"
                onClick={() => updateFilter('genderEligibility', active ? '' : g.key)}
                className={`py-2 rounded-full border text-xs font-medium cursor-pointer transition ${
                  active ? 'border-[#006A62] bg-[#006A62] text-white' : 'border-[#D2E7DF] bg-white text-[#06281F]'
                }`}
              >
                {g.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Room Sharing (2x2 Grid) */}
      <div className="space-y-2">
        <span className="block font-heading font-semibold text-xs text-[#06281F]">Room sharing</span>
        <div className="grid grid-cols-2 gap-2">
          {[
            { key: 'SINGLE', label: 'Private room', sub: '1 bed' },
            { key: 'DOUBLE', label: '2 sharing', sub: 'Twin beds' },
            { key: 'TRIPLE', label: '3 sharing', sub: 'Triple beds' },
            { key: 'QUAD', label: '4+ sharing', sub: 'Shared stay' },
          ].map((s) => {
            const active = filters.sharingType === s.key;
            return (
              <button
                key={s.key}
                type="button"
                onClick={() => updateFilter('sharingType', active ? '' : s.key)}
                className={`p-2.5 rounded-xl border text-left cursor-pointer transition ${
                  active ? 'border-[#006A62] bg-[#E6F7F2]' : 'border-[#D2E7DF] bg-white'
                }`}
              >
                <div className="text-xs font-semibold text-[#06281F]">{s.label}</div>
                <div className="text-[11px] text-[#52655F]">{s.sub}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Food, AC, Bath & Amenities */}
      <div className="space-y-2">
        <span className="block font-heading font-semibold text-xs text-[#06281F]">Preferences &amp; amenities</span>
        <div className="grid grid-cols-2 gap-2">
          {[
            { key: 'hasFood', label: 'Food included', icon: Utensils },
            { key: 'hasAc', label: 'AC rooms', icon: BedDouble },
            { key: 'hasWifi', label: 'Wi-Fi', icon: Wifi },
            { key: 'hasLaundry', label: 'Laundry', icon: WashingMachine },
            { key: 'hasCctv', label: 'CCTV', icon: Cctv },
            { key: 'hasAttachedBath', label: 'Attached bath', icon: Building2 },
          ].map((a) => {
            const Icon = a.icon;
            const active = filters[a.key] === 'true';
            return (
              <button
                key={a.key}
                type="button"
                onClick={() => updateFilter(a.key, active ? '' : 'true')}
                className={`px-3 py-2 rounded-xl border text-xs font-medium inline-flex items-center gap-2 cursor-pointer transition ${
                  active ? 'border-[#006A62] bg-[#E6F7F2] text-[#06281F]' : 'border-[#D2E7DF] bg-white text-[#52655F]'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${active ? 'text-[#006A62]' : 'text-[#52655F]'}`} />
                <span className="truncate">{a.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Verified properties only toggle */}
      <label className="flex items-center justify-between p-3 rounded-xl bg-[#E6F7F2] border border-[#D2E7DF] cursor-pointer">
        <div>
          <div className="text-xs font-semibold text-[#06281F]">Verified properties only</div>
          <div className="text-[11px] text-[#52655F]">Show properties verified by Hostelzzz</div>
        </div>
        <input
          type="checkbox"
          checked={filters.verifiedOnly === 'true'}
          onChange={(e) => updateFilter('verifiedOnly', e.target.checked ? 'true' : '')}
          className="w-4 h-4 accent-[#006A62] rounded"
        />
      </label>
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
  const [selectedPinId, setSelectedPinId] = useState(null);
  const [showSearchAreaBtn, setShowSearchAreaBtn] = useState(false);
  const [showUserDot, setShowUserDot] = useState(false);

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
    <div className="bg-white min-h-full">
      {/* 1. Stitch HZ-RES-009-V5 Mobile Deep Forest Search Header */}
      <header className="md:hidden bg-[#06281F] text-white pt-4 pb-5 px-4 rounded-b-[28px]">
        <div className="flex flex-col gap-3.5">
          {/* Top Row: Back + Explore Stays + Notification */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => navigate('/')}
                aria-label="Go back to Explore"
                className="w-11 h-11 rounded-full bg-[#16362C] border border-[#2D4D42] flex items-center justify-center text-white shrink-0 cursor-pointer"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              <h1 className="font-heading text-lg font-semibold text-white truncate">Explore Stays</h1>
            </div>

            <Link
              to="/notifications"
              aria-label="Notifications"
              className="relative w-11 h-11 rounded-full bg-[#16362C] border border-[#2D4D42] flex items-center justify-center text-white shrink-0"
            >
              <Bell className="w-5 h-5" />
              <span className="absolute top-2.5 right-2.5 w-2 h-2 rounded-full bg-[#02D8B4]" aria-hidden="true" />
            </Link>
          </div>

          {/* Exploration Location Pill */}
          <div className="flex items-center">
            <button
              type="button"
              onClick={() => navigate('/')}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#16362C] border border-[#2D4D42] px-3.5 py-1.5 text-xs cursor-pointer"
            >
              <MapPin className="w-3.5 h-3.5 text-[#02D8B4]" />
              <span className="text-[#ABCEC0]">Exploring in</span>
              <span className="font-heading font-semibold text-white">{filters.city || 'All Cities'}</span>
              <ChevronDown className="w-3.5 h-3.5 text-[#ABCEC0]" />
            </button>
          </div>

          {/* Universal White Search Bar */}
          <div className="min-h-[54px] rounded-xl bg-white px-3.5 flex items-center gap-2.5 border border-[#DEE5E1]">
            <Search className="w-5 h-5 text-[#52655F] shrink-0" />
            <input
              id="explore-mobile-search"
              type="search"
              value={filters.q}
              onChange={(e) => updateFilter('q', e.target.value)}
              placeholder="Search city, area or landmark"
              className="w-full bg-transparent border-0 p-0 text-[#06281F] placeholder:text-[#52655F] text-sm focus:outline-none"
            />
            {filters.q && (
              <button
                type="button"
                onClick={() => updateFilter('q', '')}
                aria-label="Clear search"
                className="w-8 h-8 rounded-full bg-[#F3FFF9] text-[#52655F] flex items-center justify-center shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </header>

      {/* 2. Sticky 3-Button Search Control Toolbar (Filters | Sort | Map view) */}
      <div className="sticky top-0 z-30 bg-white border-b border-[#DEE5E1] px-4 md:px-6 lg:px-8 py-2.5 lg:hidden">
        <div className="grid grid-cols-3 gap-2 max-w-[1440px] mx-auto">
          <button
            type="button"
            onClick={() => setFilterDrawerOpen(true)}
            className="min-h-11 rounded-lg bg-white border border-[#DEE5E1] px-2 flex items-center justify-center gap-1.5 text-xs font-medium text-[#06281F] cursor-pointer"
          >
            <SlidersHorizontal className="w-4 h-4 text-[#006A62] shrink-0" />
            <span>Filters</span>
          </button>

          <label className="relative min-h-11 rounded-lg bg-white border border-[#DEE5E1] px-2 flex items-center justify-center gap-1 text-xs font-medium text-[#06281F] cursor-pointer">
            <ArrowUpDown className="w-4 h-4 text-[#006A62] shrink-0" />
            <select
              aria-label="Sort results"
              value={filters.sort}
              onChange={(e) => updateFilter('sort', e.target.value)}
              className="bg-transparent border-0 p-0 text-xs font-medium text-[#06281F] focus:outline-none truncate max-w-[82px] cursor-pointer"
            >
              <option value="featured">Recommended</option>
              <option value="rent_asc">Low to high</option>
              <option value="rent_desc">High to low</option>
              <option value="rating">Top rated</option>
              <option value="newest">Newest</option>
            </select>
          </label>

          <button
            type="button"
            onClick={() => setViewMode(viewMode === 'LIST' ? 'MAP' : 'LIST')}
            className={`min-h-11 rounded-lg border px-2 flex items-center justify-center gap-1.5 text-xs font-medium cursor-pointer transition ${
              viewMode === 'MAP'
                ? 'bg-[#06281F] border-[#06281F] text-white'
                : 'bg-[#E6F7F2] border-[#D2E7DF] text-[#06281F]'
            }`}
          >
            {viewMode === 'LIST' ? (
              <MapIcon className="w-4 h-4 text-[#006A62] shrink-0" />
            ) : (
              <List className="w-4 h-4 text-[#02D8B4] shrink-0" />
            )}
            <span className="whitespace-nowrap">{viewMode === 'LIST' ? 'Map view' : 'List view'}</span>
          </button>
        </div>
      </div>

      <div className="max-w-[1440px] mx-auto px-4 md:px-6 lg:px-8 pt-4 md:pt-6 space-y-4 pb-10">
        {/* Desktop Search + Sort + Map Toggle Bar */}
        <div className="hidden lg:flex items-center gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#52655F] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="explore-desktop-search"
              type="search"
              value={filters.q}
              onChange={(e) => updateFilter('q', e.target.value)}
              placeholder="Search city, area or landmark"
              className="w-full pl-11 pr-10 py-3 rounded-xl bg-[#F3FFF9] border border-[#D2E7DF] text-sm text-[#06281F] placeholder:text-[#81958E] focus:outline-none focus:border-[#006A62]"
            />
            {filters.q && (
              <button
                type="button"
                onClick={() => updateFilter('q', '')}
                aria-label="Clear search"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#52655F] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <select
            aria-label="Sort results"
            value={filters.sort}
            onChange={(e) => updateFilter('sort', e.target.value)}
            className="px-4 py-3 rounded-xl bg-white border border-[#DEE5E1] text-xs font-medium text-[#06281F]"
          >
            <option value="featured">Recommended</option>
            <option value="rent_asc">Price: Low to high</option>
            <option value="rent_desc">Price: High to low</option>
            <option value="rating">Top rated</option>
            <option value="newest">Recently listed</option>
          </select>

          <button
            type="button"
            onClick={() => setViewMode(viewMode === 'LIST' ? 'MAP' : 'LIST')}
            className={`px-4 py-3 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition ${
              viewMode === 'MAP'
                ? 'bg-[#06281F] border-[#06281F] text-white'
                : 'bg-[#E6F7F2] border-[#D2E7DF] text-[#06281F]'
            }`}
          >
            {viewMode === 'LIST' ? <MapIcon className="w-4 h-4 text-[#006A62]" /> : <List className="w-4 h-4 text-[#02D8B4]" />}
            {viewMode === 'LIST' ? 'Map view' : 'List view'}
          </button>
        </div>

        {/* 3. Category Pills (Stitch HZ-RES-009-V5) */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
          {EXPLORE_TILES.map((tile) => {
            const Icon = tile.icon;
            const active = activeTile === tile.key;
            return (
              <button
                key={tile.key}
                type="button"
                onClick={() => handleTileSelect(tile.key)}
                className={`min-h-11 px-4 py-2 rounded-full inline-flex items-center gap-1.5 transition shrink-0 cursor-pointer border text-xs font-medium ${
                  active
                    ? 'bg-[#06281F] text-white border-[#06281F]'
                    : 'bg-white text-[#06281F] border-[#DEE5E1] hover:bg-[#F3FFF9]'
                }`}
              >
                <Icon className={`w-4 h-4 ${active ? 'text-[#02D8B4]' : 'text-[#006A62]'}`} />
                <span className="whitespace-nowrap">{tile.label}</span>
              </button>
            );
          })}
        </div>

        {/* Desktop Left Filter Sidebar + Right Results */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <aside className="hidden lg:block lg:col-span-3 bg-white rounded-2xl border border-[#D2E7DF] p-5 sticky top-20">
            <FilterControls filters={filters} updateFilter={updateFilter} clearAllFilters={clearAllFilters} />
          </aside>

          <div className="lg:col-span-9 space-y-4">
            {/* 4. Search Results Summary */}
            <div className="flex items-end justify-between gap-2">
              <div>
                <span className="text-[11px] font-medium uppercase tracking-wider text-[#006A62] block">
                  DISCOVER YOUR NEXT HOME
                </span>
                <h2 className="font-heading text-xl font-semibold text-[#06281F]">
                  Stays in {filters.q || filters.city || 'India'}
                </h2>
                <p className="text-xs text-[#52655F] tabular-nums">
                  {meta.total === 1 ? '1 stay found' : `${meta.total} stays found`}
                </p>
              </div>
              <button
                type="button"
                onClick={clearAllFilters}
                className="text-xs font-medium text-[#006A62] hover:underline cursor-pointer py-1 px-2"
              >
                Reset all
              </button>
            </div>

            {searchQuery.isError && (
              <ErrorState
                message="Could not search properties."
                onRetry={() => searchQuery.refetch()}
              />
            )}

            {viewMode === 'MAP' && (
              <div className="relative h-[540px] w-full rounded-3xl border border-[#DEE5E1] overflow-hidden bg-[#F8FAF9] shadow-sm">
                {/* Interactive Muted West Hyderabad SVG Map */}
                <div
                  onClick={() => {
                    setSelectedPinId(null);
                    setShowSearchAreaBtn(true);
                  }}
                  className="absolute inset-0 select-none cursor-grab active:cursor-grabbing"
                >
                  <svg viewBox="0 0 390 600" preserveAspectRatio="xMidYMid slice" className="w-full h-full" aria-hidden="true">
                    <rect width="390" height="600" fill="#F8FAF9" />
                    <path d="M22,55 C45,42 88,48 96,74 C104,98 76,118 42,112 C18,108 10,72 22,55 Z" fill="#E6F7F2" />
                    <path d="M292,165 C318,154 358,168 366,198 C374,232 350,262 316,258 C286,254 274,220 278,194 C280,178 282,170 292,165 Z" fill="#E6F7F2" />
                    <path d="M30,275 C60,262 96,274 92,306 C88,334 46,338 26,318 C14,306 16,282 30,275 Z" fill="#E6F7F2" />
                    <path d="M168,340 C192,332 220,345 215,372 C210,395 178,396 160,382 C148,372 154,346 168,340 Z" fill="#E6F7F2" />
                    <g fill="none" stroke="#DEE5E1" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M-10,120 Q120,105 220,145 T400,130" strokeWidth="8" />
                      <path d="M-10,240 Q140,225 260,260 T405,245" strokeWidth="8" />
                      <path d="M115,-10 Q135,140 120,280 T145,610" strokeWidth="8" />
                      <path d="M250,-10 Q235,130 265,270 T240,610" strokeWidth="8" />
                    </g>
                    <g fill="none" stroke="#FFFFFF" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M-10,120 Q120,105 220,145 T400,130" strokeWidth="6" />
                      <path d="M-10,240 Q140,225 260,260 T405,245" strokeWidth="6" />
                      <path d="M115,-10 Q135,140 120,280 T145,610" strokeWidth="6" />
                      <path d="M250,-10 Q235,130 265,270 T240,610" strokeWidth="6" />
                    </g>
                    <g fill="none" stroke="#DEE5E1" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M-15,35 C85,95 165,165 185,295 C200,390 175,495 215,610" strokeWidth="12" />
                      <path d="M-15,205 C115,175 235,115 405,80" strokeWidth="10" />
                    </g>
                    <g fill="none" stroke="#FFFFFF" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M-15,35 C85,95 165,165 185,295 C200,390 175,495 215,610" strokeWidth="9" />
                      <path d="M-15,205 C115,175 235,115 405,80" strokeWidth="7.5" />
                    </g>
                    <g fill="#52655F" fontFamily="Inter, sans-serif" fontWeight="600" fontSize="11" letterSpacing="0.04em">
                      <text x="58" y="138">KONDAPUR</text>
                      <text x="166" y="222">HITEC CITY</text>
                      <text x="275" y="164">MADHAPUR</text>
                      <text x="52" y="314">GACHIBOWLI</text>
                    </g>
                  </svg>

                  {showUserDot && (
                    <div className="absolute left-[46%] top-[41%] -translate-x-1/2 -translate-y-1/2 pointer-events-none z-10">
                      <span className="w-9 h-9 rounded-full bg-[#E6F7F2]/80 flex items-center justify-center animate-pulse">
                        <span className="w-3.5 h-3.5 rounded-full bg-[#006A62] border-2 border-white shadow-sm" />
                      </span>
                    </div>
                  )}

                  {/* Price Pins */}
                  {properties.slice(0, 6).map((p, idx) => {
                    const coords = [
                      { left: '24%', top: '22%' },
                      { left: '52%', top: '36%' },
                      { left: '76%', top: '25%' },
                      { left: '31%', top: '48%' },
                      { left: '66%', top: '46%' },
                      { left: '42%', top: '24%' },
                    ][idx % 6];
                    const activeId = selectedPinId || properties[0]?._id;
                    const isSelected = p._id === activeId;
                    const kPrice = `₹${((p.startingRentPaise || 750000) / 100000).toFixed(1).replace(/\.0$/, '')}K`;
                    return (
                      <button
                        key={p._id}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedPinId(p._id);
                        }}
                        style={{ left: coords.left, top: coords.top }}
                        className={`absolute -translate-x-1/2 -translate-y-full flex flex-col items-center transition-transform cursor-pointer ${
                          isSelected ? 'scale-110 z-20' : 'z-10 hover:scale-105'
                        }`}
                      >
                        <span
                          className={`h-8 px-3 rounded-xl border shadow-md inline-flex items-center gap-1 font-semibold text-xs tabular-nums ${
                            isSelected
                              ? 'bg-[#06281F] text-[#02D8B4] border-[#06281F]'
                              : 'bg-white text-[#06281F] border-[#DEE5E1]'
                          }`}
                        >
                          <span>{kPrice}</span>
                        </span>
                        <span
                          className={`w-2.5 h-2.5 rotate-45 -mt-1.5 ${
                            isSelected
                              ? 'bg-[#06281F]'
                              : 'bg-white border-r border-b border-[#DEE5E1]'
                          }`}
                        />
                      </button>
                    );
                  })}
                </div>

                {/* Top-Left Count Chip */}
                <div className="absolute top-4 left-4 z-20 pointer-events-none">
                  <div className="bg-white border border-[#DEE5E1] rounded-full px-3.5 py-2 shadow-sm">
                    <span className="font-semibold text-xs text-[#06281F] tabular-nums">
                      {properties.length} {properties.length === 1 ? 'stay' : 'stays'} in this area
                    </span>
                  </div>
                </div>

                {/* Search This Area Pill */}
                {showSearchAreaBtn && (
                  <div className="absolute top-16 left-1/2 -translate-x-1/2 z-20">
                    <button
                      type="button"
                      onClick={() => {
                        setShowSearchAreaBtn(false);
                        toast.info('Updated stays for this map area');
                      }}
                      className="h-10 px-4 rounded-full bg-white border border-[#DEE5E1] shadow-md inline-flex items-center gap-1.5 text-xs font-medium text-[#006A62] hover:bg-[#E6F7F2] cursor-pointer"
                    >
                      <span>Search this area</span>
                    </button>
                  </div>
                )}

                {/* Near Me Button */}
                <div className="absolute top-4 right-4 z-20">
                  <button
                    type="button"
                    aria-label="Center map near me"
                    onClick={() => {
                      setShowUserDot(true);
                      toast.success('Centered near your location');
                    }}
                    className="w-11 h-11 rounded-full bg-white border border-[#DEE5E1] shadow-md flex items-center justify-center text-[#006A62] hover:bg-[#E6F7F2] cursor-pointer"
                  >
                    <MapPin className="w-5 h-5" />
                  </button>
                </div>

                {/* Bottom Horizontal Carousel */}
                {properties.length > 0 && (
                  <div className="absolute bottom-4 left-0 right-0 z-20 flex items-stretch gap-3 overflow-x-auto no-scrollbar snap-x snap-mandatory px-4 pb-1">
                    {properties.map((p) => {
                      const activeId = selectedPinId || properties[0]?._id;
                      const isSelected = p._id === activeId;
                      const img = p.images?.[0]?.url || '/images/room-lakeview.jpg';
                      return (
                        <article
                          key={p._id}
                          className={`w-[300px] shrink-0 snap-center bg-white rounded-3xl p-3 shadow-md flex gap-3 relative ${
                            isSelected ? 'border-2 border-[#06281F]' : 'border border-[#DEE5E1]'
                          }`}
                        >
                          <Link
                            to={`/properties/${p.slug || p._id}`}
                            className="w-24 h-24 rounded-2xl overflow-hidden bg-[#E6F7F2] shrink-0 block"
                          >
                            <img src={img} alt={p.name} className="w-full h-full object-cover" />
                          </Link>
                          <div className="flex-1 min-w-0 flex flex-col justify-between py-0.5">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="px-2 py-0.5 rounded-full bg-[#E6F7F2] text-[#006A62] text-[10px] font-medium">
                                {p.propertyType || 'Hostel'}
                              </span>
                              {p.isVerified && (
                                <span className="px-1.5 py-0.5 rounded-full bg-[#E6F7F2] text-[#006A62] text-[10px] font-medium">
                                  Verified
                                </span>
                              )}
                            </div>
                            <Link to={`/properties/${p.slug || p._id}`} className="block mt-1">
                              <h3 className="font-headline font-semibold text-sm text-[#06281F] truncate">
                                {p.name}
                              </h3>
                            </Link>
                            <p className="inline-flex items-center gap-1 text-xs text-[#52655F] truncate">
                              <MapPin className="w-3.5 h-3.5 shrink-0 text-[#006A62]" />
                              <span className="truncate">{p.locality}</span>
                            </p>
                            <p className="flex items-baseline gap-1">
                              <span className="font-bold text-sm text-[#06281F] tabular-nums">
                                {formatINR(p.startingRentPaise)}
                              </span>
                              <span className="text-[11px] text-[#52655F]">/month</span>
                            </p>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {searchQuery.isLoading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {[1, 2, 3, 4, 5, 6].map((i) => (
                  <PropertyCardSkeleton key={i} />
                ))}
              </div>
            ) : properties.length === 0 ? (
              <EmptyState
                icon={Building2}
                title="No stays match those filters"
                description="Try clearing a filter or exploring another locality."
                actionLabel="Reset Filters"
                onAction={clearAllFilters}
              />
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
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
                  className="px-4 py-2 rounded-full border border-[#D2E7DF] bg-white text-xs font-medium disabled:opacity-40 cursor-pointer"
                >
                  Previous
                </button>
                <span className="text-xs font-medium text-[#52655F]">
                  Page {meta.page} of {meta.totalPages}
                </span>
                <button
                  type="button"
                  disabled={!meta.hasNext}
                  onClick={() => updateFilter('page', meta.page + 1)}
                  className="px-4 py-2 rounded-full border border-[#D2E7DF] bg-white text-xs font-medium disabled:opacity-40 cursor-pointer"
                >
                  Next
                </button>
              </div>
            )}

            {/* 6. End-of-results component (Stitch HZ-RES-009-V5) */}
            {!searchQuery.isLoading && properties.length > 0 && (
              <div className="pt-4 pb-2 flex flex-col items-center text-center gap-1.5">
                <span className="w-10 h-10 rounded-full bg-[#E6F7F2] text-[#006A62] flex items-center justify-center">
                  <Compass className="w-5 h-5" />
                </span>
                <span className="font-heading text-sm font-semibold text-[#06281F]">
                  {meta.total === 1 ? "You've explored 1 stay." : `You've explored all ${meta.total} stays.`}
                </span>
                <p className="text-xs text-[#52655F] max-w-xs">
                  Try a different locality or adjust your filters to discover more options.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                    document.getElementById('explore-mobile-search')?.focus();
                    document.getElementById('explore-desktop-search')?.focus();
                  }}
                  className="mt-1 text-xs font-medium text-[#006A62] hover:underline cursor-pointer"
                >
                  Change search
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Mobile Filter Bottom Sheet (Stitch HZ-RES-011) */}
      {filterDrawerOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center lg:hidden">
          <div className="fixed inset-0 bg-[#06281F]/60" onClick={() => setFilterDrawerOpen(false)} />
          <div className="relative z-10 w-full max-h-[88dvh] overflow-y-auto bg-white rounded-t-3xl p-5 border-t border-[#D2E7DF]">
            <div className="flex items-center justify-between mb-4 sticky top-0 bg-white pb-2 border-b border-[#D2E7DF]">
              <div>
                <h3 className="font-heading font-semibold text-lg text-[#06281F]">Filters</h3>
                <p className="text-[11px] text-[#52655F]">Find a stay that fits you.</p>
              </div>
              <button
                type="button"
                onClick={() => setFilterDrawerOpen(false)}
                className="p-1.5 rounded-full hover:bg-[#E6F7F2] text-[#52655F] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <FilterControls filters={filters} updateFilter={updateFilter} clearAllFilters={clearAllFilters} />
            <button
              type="button"
              onClick={() => setFilterDrawerOpen(false)}
              className="mt-5 w-full py-3.5 rounded-full bg-[#06281F] hover:bg-[#006A62] text-white font-medium text-sm cursor-pointer transition"
            >
              Show {meta.total} stays →
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
