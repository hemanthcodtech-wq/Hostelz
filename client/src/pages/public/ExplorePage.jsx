import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useOutletContext, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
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
import { useTranslation } from 'react-i18next';
import { mapsService } from '../../services/maps.service';
import { propertyService } from '../../services/property.service';
import { formatINR } from '../../utils/format';
import { formatAccuracy, formatPlaceLocation } from '../../utils/geolocation';
import { useAppStore } from '../../store/useAppStore';
import { useAuthStore } from '../../store/useAuthStore';
import PropertyCard from '../../components/cards/PropertyCard';
import { EmptyState, ErrorState, PropertyCardSkeleton } from '../../components/common/StateFeedback';
import ExploreMapboxView from '../../components/maps/ExploreMapboxView';

const EXPLORE_TILES = [
  { key: 'ALL', label: 'All stays', icon: LayoutGrid },
  { key: 'HOSTEL', label: 'Hostels', icon: BedDouble },
  { key: 'PG', label: 'PGs', icon: Building2 },
  { key: 'CO_LIVING', label: 'Co-livings', icon: Users },
];

const BUDGET_HISTOGRAM = [28, 45, 72, 95, 82, 56, 38, 24];

function FilterControls({ filters, updateFilter, clearAllFilters }) {
  const { t } = useTranslation();
  return (
    <div className="space-y-5 text-sm">
      {/* Monthly Budget + Histogram (Stitch HZ-RES-011) */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-heading font-semibold text-sm text-[#06281F]">{t('explore.priceRange')}</h3>
            <p className="text-[11px] text-[#52655F]">{t('explore.chooseRentSub')}</p>
          </div>
          <button type="button" onClick={clearAllFilters} className="text-xs font-medium text-[#006A62] hover:underline cursor-pointer">
            {t('explore.clearFilters')}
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
            <label className="block text-[11px] font-medium text-[#52655F] mb-1">{t('explore.minRent')}</label>
            <input
              type="number"
              placeholder="₹ 2,000"
              value={filters.minRent}
              onChange={(e) => updateFilter('minRent', e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[#F3FFF9] border border-[#D2E7DF] text-sm text-[#06281F]"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-[#52655F] mb-1">{t('explore.maxRent')}</label>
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
        <span className="block font-heading font-semibold text-xs text-[#06281F]">{t('explore.accommodationType')}</span>
        <div className="grid grid-cols-3 gap-2">
          {[
            { key: 'HOSTEL', label: t('home.hostels'), icon: BedDouble },
            { key: 'PG', label: t('home.pgs'), icon: Building2 },
            { key: 'CO_LIVING', label: t('home.coLivings'), icon: Users },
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
        <span className="block font-heading font-semibold text-xs text-[#06281F]">{t('explore.whoIsStayFor')}</span>
        <div className="grid grid-cols-3 gap-2">
          {[
            { key: 'BOYS', label: t('explore.mens') },
            { key: 'GIRLS', label: t('explore.womens') },
            { key: 'UNISEX', label: t('explore.coed') },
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
        <span className="block font-heading font-semibold text-xs text-[#06281F]">{t('explore.roomSharing')}</span>
        <div className="grid grid-cols-2 gap-2">
          {[
            { key: 'SINGLE', label: t('home.privateRoom'), sub: t('home.oneBed') },
            { key: 'DOUBLE', label: t('home.twoSharing'), sub: t('home.twinBeds') },
            { key: 'TRIPLE', label: t('home.threeSharing'), sub: t('home.tripleBeds') },
            { key: 'QUAD', label: t('home.fourSharing'), sub: t('home.dormitory') },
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
        <span className="block font-heading font-semibold text-xs text-[#06281F]">{t('explore.preferencesAmenities')}</span>
        <div className="grid grid-cols-2 gap-2">
          {[
            { key: 'hasFood', label: t('explore.foodIncluded'), icon: Utensils },
            { key: 'hasAc', label: t('explore.ac'), icon: BedDouble },
            { key: 'hasWifi', label: t('explore.wifi'), icon: Wifi },
            { key: 'hasLaundry', label: t('explore.laundry'), icon: WashingMachine },
            { key: 'hasCctv', label: 'CCTV', icon: Cctv },
            { key: 'hasAttachedBath', label: t('explore.attachedBath'), icon: Building2 },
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
          <div className="text-xs font-semibold text-[#06281F]">{t('explore.verifiedOnly')}</div>
          <div className="text-[11px] text-[#52655F]">{t('explore.verifiedOnlySub')}</div>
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
  const { t } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const { openCityModal } = useOutletContext() || {};
  const defaultCity = useAppStore((s) => s.city);
  const storedLocation = useAppStore((s) => s.location);
  const user = useAuthStore((s) => s.user);

  const [filterDrawerOpen, setFilterDrawerOpen] = useState(false);
  const [viewMode, setViewMode] = useState('LIST'); // 'LIST' | 'MAP'
  const [selectedPinId, setSelectedPinId] = useState(null);
  const [userCoords, setUserCoords] = useState(null);
  const [approxDismissed, setApproxDismissed] = useState(false);
  const [searchDraft, setSearchDraft] = useState(() => searchParams.get('q') || '');
  const [compareItems, setCompareItems] = useState([]);
  const [compareOpen, setCompareOpen] = useState(false);
  const debounceRef = useRef(null);

  const toggleCompare = (property) => {
    setCompareItems((prev) => {
      const exists = prev.some((item) => item._id === property._id);
      if (exists) return prev.filter((item) => item._id !== property._id);
      if (prev.length >= 3) {
        toast.info('You can compare up to 3 hostels at a time.');
        return prev;
      }
      return [...prev, property];
    });
  };

  useEffect(() => () => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
  }, []);

  const handleSearchChange = (value) => {
    setSearchDraft(value);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      const next = new URLSearchParams(searchParams);
      if (!value) next.delete('q');
      else next.set('q', String(value));
      next.set('page', '1');
      setSearchParams(next, { replace: true });
    }, 300);
  };

  const hasGeoBounds = ['swLng', 'swLat', 'neLng', 'neLat'].every((k) => Boolean(searchParams.get(k)));
  const hasRadius = Boolean(searchParams.get('lat') && searchParams.get('lng'));
  const locLabel = searchParams.get('locLabel') || '';
  const locFull = searchParams.get('locFull') || '';
  const geoAccuracy = Number(searchParams.get('acc') || 0);
  const showApproxBanner = hasRadius && geoAccuracy > 500 && !approxDismissed;

  const effectiveUserCoords = useMemo(() => {
    if (userCoords) return userCoords;
    const rawLat = Number(searchParams.get('lat'));
    const rawLng = Number(searchParams.get('lng'));
    if (
      searchParams.get('lat') &&
      searchParams.get('lng') &&
      Number.isFinite(rawLat) &&
      Number.isFinite(rawLng)
    ) {
      return { lat: rawLat, lng: rawLng };
    }
    return null;
  }, [userCoords, searchParams]);

  const filters = useMemo(
    () => ({
      city: searchParams.get('city') || (hasGeoBounds || hasRadius ? '' : defaultCity),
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
      swLng: searchParams.get('swLng') || '',
      swLat: searchParams.get('swLat') || '',
      neLng: searchParams.get('neLng') || '',
      neLat: searchParams.get('neLat') || '',
    }),
    [searchParams, defaultCity, hasGeoBounds, hasRadius]
  );

  const handleSearchArea = ({ swLng, swLat, neLng, neLat }) => {
    const next = new URLSearchParams(searchParams);
    next.delete('city');
    next.delete('q');
    next.delete('lat');
    next.delete('lng');
    next.set('swLng', String(swLng));
    next.set('swLat', String(swLat));
    next.set('neLng', String(neLng));
    next.set('neLat', String(neLat));
    next.set('page', '1');
    setSearchParams(next);
  };

  const handleLocateMe = async ({ lat, lng, accuracyMeters, isApproximate }) => {
    setUserCoords({ lat, lng });
    setApproxDismissed(false);
    let place = null;
    try {
      place = await mapsService.reverseGeocode(lat, lng);
    } catch {
      // Keep coordinates even if reverse geocoding is unavailable
    }
    const formatted = formatPlaceLocation(place);
    const next = new URLSearchParams(searchParams);
    next.delete('city');
    next.delete('q');
    next.delete('swLng');
    next.delete('swLat');
    next.delete('neLng');
    next.delete('neLat');
    next.set('lat', String(lat));
    next.set('lng', String(lng));
    if (accuracyMeters) next.set('acc', String(accuracyMeters));
    else next.delete('acc');
    if (formatted) {
      useAppStore.getState().setDetectedLocation({
        ...formatted,
        lat,
        lng,
        accuracyMeters,
        source: 'gps',
      });
      next.set('locLabel', formatted.shortLabel);
      next.set('locFull', formatted.fullAddress);
      if (isApproximate) {
        toast.warning(
          `Approximate device location (${formatAccuracy(accuracyMeters)}): ${formatted.fullAddress}. Search your exact area if needed.`
        );
      } else {
        toast.success(
          `Showing stays near ${formatted.fullAddress}${accuracyMeters ? ` (${formatAccuracy(accuracyMeters)})` : ''}`
        );
      }
    } else {
      next.delete('locLabel');
      next.delete('locFull');
      toast.info('Showing stays near your detected coordinates.');
    }
    next.set('page', '1');
    setSearchParams(next);
  };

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
              <h1 className="font-heading text-lg font-semibold text-white truncate">{t('explore.title')}</h1>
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
              onClick={() => (openCityModal ? openCityModal() : navigate('/'))}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#16362C] border border-[#2D4D42] px-3.5 py-1.5 text-xs cursor-pointer max-w-full"
            >
              <MapPin className="w-3.5 h-3.5 text-[#02D8B4] shrink-0" />
              <span className="text-[#ABCEC0] shrink-0">Exploring in</span>
              <span className="font-heading font-semibold text-white truncate max-w-[180px]">
                {locLabel ||
                  (hasRadius
                    ? storedLocation?.shortLabel || defaultCity || 'Near You'
                    : filters.city || storedLocation?.shortLabel || (hasGeoBounds ? 'Map Area' : 'All Cities'))}
              </span>
              <ChevronDown className="w-3.5 h-3.5 text-[#ABCEC0] shrink-0" />
            </button>
          </div>

          {/* Universal White Search Bar */}
          <div className="min-h-[54px] rounded-xl bg-white px-3.5 flex items-center gap-2.5 border border-[#DEE5E1]">
            <Search className="w-5 h-5 text-[#52655F] shrink-0" />
            <input
              id="explore-mobile-search"
              type="search"
              value={searchDraft}
              onChange={(e) => handleSearchChange(e.target.value)}
              placeholder={t('searchPlaceholder')}
              className="w-full bg-transparent border-0 p-0 text-[#06281F] placeholder:text-[#52655F] text-sm focus:outline-none"
            />
            {searchDraft && (
              <button
                type="button"
                onClick={() => handleSearchChange('')}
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
      <div className="sticky top-0 md:top-[75px] z-30 bg-white border-b border-[#DEE5E1] px-4 md:px-6 lg:px-8 py-2.5 lg:hidden">
        <div className="grid grid-cols-3 gap-2 max-w-[1440px] mx-auto">
          <button
            type="button"
            onClick={() => setFilterDrawerOpen(true)}
            className="min-h-11 rounded-lg bg-white border border-[#DEE5E1] px-2 flex items-center justify-center gap-1.5 text-xs font-medium text-[#06281F] cursor-pointer"
          >
            <SlidersHorizontal className="w-4 h-4 text-[#006A62] shrink-0" />
            <span>{t('common.filters')}</span>
          </button>

          <label className="relative min-h-11 rounded-lg bg-white border border-[#DEE5E1] px-2 flex items-center justify-center gap-1 text-xs font-medium text-[#06281F] cursor-pointer">
            <ArrowUpDown className="w-4 h-4 text-[#006A62] shrink-0" />
            <select
              aria-label={t('common.sortBy')}
              value={filters.sort}
              onChange={(e) => updateFilter('sort', e.target.value)}
              className="w-full min-w-0 bg-transparent border-0 p-0 text-xs font-medium text-[#06281F] focus:outline-none cursor-pointer"
            >
              <option value="featured">{t('explore.sortRelevance')}</option>
              <option value="rent_asc">{t('explore.sortRentAsc')}</option>
              <option value="rent_desc">{t('explore.sortRentDesc')}</option>
              <option value="rating">{t('explore.sortRating')}</option>
              <option value="newest">{t('explore.sortNewest')}</option>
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
            <span className="whitespace-nowrap">{viewMode === 'LIST' ? t('explore.mapView') : t('explore.listView')}</span>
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
              value={searchDraft}
              onChange={(e) => handleSearchChange(e.target.value)}
              placeholder={t('searchPlaceholder')}
              className="w-full pl-11 pr-10 py-3 rounded-xl bg-[#F3FFF9] border border-[#D2E7DF] text-sm text-[#06281F] placeholder:text-[#81958E] focus:outline-none focus:border-[#006A62]"
            />
            {searchDraft && (
              <button
                type="button"
                onClick={() => handleSearchChange('')}
                aria-label="Clear search"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#52655F] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <select
            aria-label={t('common.sortBy')}
            value={filters.sort}
            onChange={(e) => updateFilter('sort', e.target.value)}
            className="px-4 py-3 rounded-xl bg-white border border-[#DEE5E1] text-xs font-medium text-[#06281F]"
          >
            <option value="featured">{t('explore.sortRelevance')}</option>
            <option value="rent_asc">{t('explore.sortRentAsc')}</option>
            <option value="rent_desc">{t('explore.sortRentDesc')}</option>
            <option value="rating">{t('explore.sortRating')}</option>
            <option value="newest">{t('explore.sortNewest')}</option>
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
            {viewMode === 'LIST' ? t('explore.mapView') : t('explore.listView')}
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
                <span className="whitespace-nowrap">
                  {tile.key === 'ALL'
                    ? t('home.allStays')
                    : tile.key === 'HOSTEL'
                    ? t('home.hostels')
                    : tile.key === 'PG'
                    ? t('home.pgs')
                    : tile.key === 'CO_LIVING'
                    ? t('home.coLivings')
                    : tile.label}
                </span>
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
                  {t('explore.discoverEyebrow')}
                </span>
                <h2 className="font-heading text-xl font-semibold text-[#06281F]">
                  {hasRadius
                    ? t('explore.staysNearLoc', {
                        location: locLabel || storedLocation?.shortLabel || defaultCity || 'India',
                      })
                    : hasGeoBounds
                      ? t('explore.staysInMapArea')
                      : t('explore.staysInCity', { city: filters.q || filters.city || 'India' })}
                </h2>
                {hasRadius && (locFull || storedLocation?.fullAddress) && (
                  <p className="text-xs text-[#52655F] flex items-center gap-1.5 mt-0.5">
                    <MapPin className="w-3.5 h-3.5 text-[#006A62] shrink-0" />
                    <span>{locFull || storedLocation?.fullAddress}</span>
                  </p>
                )}
                <p className="text-xs text-[#52655F] tabular-nums">
                  {meta.total === 1
                    ? t('explore.stayFound')
                    : t('explore.staysFound', { count: meta.total })}
                </p>
              </div>
              <button
                type="button"
                onClick={clearAllFilters}
                className="text-xs font-medium text-[#006A62] hover:underline cursor-pointer py-1 px-2"
              >
                {t('common.clearAll')}
              </button>
            </div>

            {showApproxBanner && (
              <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 flex flex-wrap items-start justify-between gap-3 text-xs text-amber-900">
                <div className="flex items-start gap-2.5 min-w-0">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold">
                      Approximate Wi-Fi/desktop location ({formatAccuracy(geoAccuracy)})
                    </p>
                    <p className="text-[11px] text-amber-800 mt-0.5">
                      Laptops lack hardware GPS, so the detected area{locLabel ? ` (${locLabel})` : ''} may be a few km off. Search your exact locality (e.g. BN Reddy Nagar) or use Map view.
                    </p>
                    <div className="flex flex-wrap items-center gap-3 mt-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          document.getElementById('explore-mobile-search')?.focus();
                          document.getElementById('explore-desktop-search')?.focus();
                        }}
                        className="font-semibold text-[#006A62] hover:underline cursor-pointer"
                      >
                        Focus search
                      </button>
                      <button
                        type="button"
                        onClick={() => setViewMode('MAP')}
                        className="font-semibold text-[#006A62] hover:underline cursor-pointer"
                      >
                        Open Map view
                      </button>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setApproxDismissed(true)}
                  aria-label="Dismiss location notice"
                  className="p-1 rounded-full hover:bg-amber-100 text-amber-700 cursor-pointer shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {searchQuery.isError && (
              <ErrorState
                message="Could not search properties."
                onRetry={() => searchQuery.refetch()}
              />
            )}

            {viewMode === 'MAP' && (
              <ExploreMapboxView
                properties={properties}
                selectedPinId={selectedPinId}
                onSelectPin={setSelectedPinId}
                onSearchArea={handleSearchArea}
                onLocateMe={handleLocateMe}
                userCoords={effectiveUserCoords}
              />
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
                    isCompared={compareItems.some((item) => item._id === p._id)}
                    onToggleCompare={toggleCompare}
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

      {/* Sticky Compare Bar (up to 3 hostels) */}
      {compareItems.length > 0 && (
        <div className="fixed bottom-20 lg:bottom-5 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-2rem)] max-w-2xl bg-[#06281F] text-white border border-[#2D4D42] rounded-2xl px-4 py-3 shadow-xl flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-white truncate">
              Compare ({compareItems.length}/3):{' '}
              <span className="text-[#ABCEC0] font-normal">
                {compareItems.map((i) => i.name).join(' · ')}
              </span>
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setCompareItems([])}
              className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#ABCEC0] hover:text-white cursor-pointer"
            >
              Clear
            </button>
            <button
              type="button"
              disabled={compareItems.length < 2}
              onClick={() => setCompareOpen(true)}
              className="px-4 py-1.5 rounded-xl bg-[#02D8B4] text-[#06281F] text-xs font-semibold disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              Compare
            </button>
          </div>
        </div>
      )}

      {/* Side-by-side Compare Modal */}
      {compareOpen && compareItems.length >= 2 && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Compare selected hostels"
          className="fixed inset-0 z-50 bg-[#06281F]/65 flex items-center justify-center p-4"
          onClick={() => setCompareOpen(false)}
        >
          <div
            className="w-full max-w-4xl max-h-[88dvh] overflow-y-auto bg-white rounded-3xl border border-[#DEE5E1] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sticky top-0 bg-[#06281F] text-white px-5 py-4 flex items-center justify-between gap-3 rounded-t-3xl">
              <div>
                <p className="text-[11px] font-medium uppercase tracking-wider text-[#02D8B4]">
                  Side-by-side comparison
                </p>
                <h2 className="font-heading text-lg font-semibold">
                  Comparing {compareItems.length} stays
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setCompareOpen(false)}
                aria-label="Close comparison"
                className="w-9 h-9 rounded-full bg-[#16362C] text-white flex items-center justify-center hover:bg-[#003732] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#DEE5E1] bg-[#F3FFF9]">
                    <th className="p-3.5 font-semibold text-[#52655F] w-36">Feature</th>
                    {compareItems.map((p) => (
                      <th key={p._id} className="p-3.5 font-heading text-sm font-semibold text-[#06281F] min-w-[180px]">
                        <div className="flex items-start justify-between gap-2">
                          <span>{p.name}</span>
                          <button
                            type="button"
                            onClick={() => toggleCompare(p)}
                            aria-label={`Remove ${p.name} from compare`}
                            className="text-[#52655F] hover:text-[#B42318] cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <div className="text-[11px] font-normal text-[#52655F] mt-0.5">
                          {p.locality}, {p.city}
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DEE5E1]">
                  <tr>
                    <td className="p-3.5 font-semibold text-[#52655F]">Starting rent</td>
                    {compareItems.map((p) => (
                      <td key={p._id} className="p-3.5 font-semibold text-[#06281F] tabular-nums">
                        {formatINR(p.startingRentPaise)}/mo
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-3.5 font-semibold text-[#52655F]">Deposit</td>
                    {compareItems.map((p) => (
                      <td key={p._id} className="p-3.5 text-[#06281F] tabular-nums">
                        {p.securityDepositPaise ? formatINR(p.securityDepositPaise) : 'Not listed'}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-3.5 font-semibold text-[#52655F]">Category</td>
                    {compareItems.map((p) => (
                      <td key={p._id} className="p-3.5 text-[#06281F]">
                        {p.propertyType === 'CO_LIVING' ? 'Co-living' : p.propertyType === 'HOSTEL' ? 'Hostel' : 'PG'}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-3.5 font-semibold text-[#52655F]">Food</td>
                    {compareItems.map((p) => (
                      <td key={p._id} className="p-3.5 text-[#06281F]">
                        {p.hasFood ? 'Included' : 'Not included'}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-3.5 font-semibold text-[#52655F]">AC / Wi-Fi / CCTV</td>
                    {compareItems.map((p) => (
                      <td key={p._id} className="p-3.5 text-[#06281F]">
                        {[p.hasAc ? 'AC' : null, p.hasWifi ? 'Wi-Fi' : null, p.hasCctv ? 'CCTV' : null]
                          .filter(Boolean)
                          .join(', ') || 'Not listed'}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-3.5 font-semibold text-[#52655F]">Free beds</td>
                    {compareItems.map((p) => (
                      <td key={p._id} className="p-3.5 text-[#06281F] tabular-nums">
                        {typeof p.availableBedsCount === 'number' ? p.availableBedsCount : '—'}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-3.5 font-semibold text-[#52655F]">Action</td>
                    {compareItems.map((p) => (
                      <td key={p._id} className="p-3.5">
                        <Link
                          to={`/properties/${p.slug || p._id}`}
                          className="inline-flex items-center justify-center px-3.5 py-2 rounded-xl bg-[#06281F] text-white font-medium hover:bg-[#006A62] transition"
                        >
                          View stay
                        </Link>
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
