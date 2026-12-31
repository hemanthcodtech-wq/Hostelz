import { useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  ArrowLeft,
  ArrowRight,
  Bath,
  BedDouble,
  BookOpen,
  CalendarSync,
  CheckCircle2,
  ChevronDown,
  Fingerprint,
  Heart,
  HeartHandshake,
  Images,
  Info,
  LayoutGrid,
  ListChecks,
  MapPin,
  Navigation,
  Phone,
  Share2,
  ShieldCheck,
  Star,
  Ticket,
  Utensils,
  Wallet,
  Wifi,
  X,
} from 'lucide-react';
import { Swiper, SwiperSlide } from 'swiper/react';
import { Navigation as SwiperNav, Pagination } from 'swiper/modules';
import 'swiper/css';
import 'swiper/css/navigation';
import 'swiper/css/pagination';
import { toast } from 'sonner';
import { propertyService } from '../../services/property.service';
import { useAuthStore } from '../../store/useAuthStore';
import { ErrorState, PageSkeleton } from '../../components/common/StateFeedback';
import { formatINR, getErrorMessage, getInitials, isRealPropertyPhoto, resolveMediaUrl } from '../../utils/format';
import PropertyLocationMap from '../../components/maps/PropertyLocationMap';

export default function PropertyDetailsPage() {
  const { t } = useTranslation();
  const { slug } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const [lightboxUrl, setLightboxUrl] = useState(null);
  const [contactLoading, setContactLoading] = useState('');

  const detailQuery = useQuery({
    queryKey: ['property', slug],
    queryFn: () => propertyService.getDetails(slug),
  });

  const saveMutation = useMutation({
    mutationFn: (id) => propertyService.toggleSave(id),
    onSuccess: (res) => {
      toast.success(res.saved ? 'Property saved' : 'Removed from saved');
      queryClient.invalidateQueries({ queryKey: ['property', slug] });
    },
  });

  if (detailQuery.isLoading) {
    return (
      <div className="max-w-5xl mx-auto p-4">
        <PageSkeleton rows={5} />
      </div>
    );
  }

  if (detailQuery.isError || !detailQuery.data?.property) {
    const status = detailQuery.error?.response?.status;
    const isNotFound = status === 404 || (!detailQuery.isError && !detailQuery.data?.property);
    if (isNotFound) {
      return (
        <div className="max-w-3xl mx-auto p-6">
          <div className="bg-white border border-[#DEE5E1] rounded-2xl p-8 text-center space-y-4">
              <h1 className="font-heading text-xl font-semibold text-[#06281F]">
                {t('property.unavailableTitle')}
              </h1>
              <p className="text-sm text-[#52655F] max-w-md mx-auto">
                {t('property.unavailableDesc')}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                <Link
                  to="/explore"
                  className="min-h-11 px-5 rounded-full bg-[#06281F] text-white text-sm font-medium inline-flex items-center justify-center hover:bg-[#16362C] transition"
                >
                  {t('home.exploreStays')}
                </Link>
                <Link
                  to="/"
                  className="min-h-11 px-5 rounded-full border border-[#D2E7DF] text-[#06281F] text-sm font-medium inline-flex items-center justify-center hover:bg-[#F3FFF9] transition"
                >
                  {t('common.goHome')}
                </Link>
              </div>
          </div>
        </div>
      );
    }
    return (
      <div className="max-w-3xl mx-auto p-6">
        <ErrorState
          title="Could not load property"
          message={getErrorMessage(detailQuery.error, 'Please try again in a moment.')}
          onRetry={() => detailQuery.refetch()}
        />
      </div>
    );
  }

  const { property, inventory, reviews, offers } = detailQuery.data;
  const beds = inventory?.beds || [];
  const rooms = inventory?.rooms || [];
  const availableBeds = beds.filter((b) => b.status === 'AVAILABLE');
  const rawImages = Array.isArray(property.images)
    ? property.images.filter((img) => isRealPropertyPhoto(img?.url))
    : [];
  const images = rawImages.map((img) => ({ ...img, url: resolveMediaUrl(img.url, '') }));
  const lowestRoom = rooms.length
    ? rooms.slice().sort((a, b) => (a.baseRentPaise || 0) - (b.baseRentPaise || 0))[0]
    : null;
  const lowestRoomFreeCount = lowestRoom
    ? beds.filter((b) => b.room === lowestRoom._id && b.status === 'AVAILABLE').length
    : 0;
  const moveInTotal = (property.startingRentPaise || 0) + (property.securityDepositPaise || 0);
  const bedVizTotal = Math.min(beds.length, 8);
  const bedVizFree = Math.min(availableBeds.length, bedVizTotal);
  const reviewCount = property.reviewsCount ?? reviews.length ?? 0;

  const handleShare = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast.success('Property link copied to clipboard!');
    } catch {
      toast.info('Copy URL from your browser bar to share.');
    }
  };

  const holdEnabled = Boolean(property.planCapabilities?.holdEnabled);

  const handleContactAction = async (action) => {
    if (!user) {
      navigate('/login', { state: { from: location, pendingContactAction: action } });
      return;
    }
    setContactLoading(action);
    try {
      const res = await propertyService.revealContact(property._id, action);
      if (action === 'CALL') {
        if (!res.phone) {
          toast.info('Hostel phone number is not listed yet.');
        } else {
          window.location.href = `tel:${res.phone}`;
        }
      } else if (action === 'WHATSAPP') {
        const rawWa = String(res.whatsappPhone || res.phone || '').replace(/\D/g, '');
        if (!rawWa) {
          toast.info('WhatsApp number is not listed yet.');
        } else {
          const waDigits = rawWa.length === 10 ? `91${rawWa}` : rawWa;
          const msg = encodeURIComponent(`Hi, I found ${property.name} on Hostelzzz and would like details.`);
          window.open(`https://wa.me/${waDigits}?text=${msg}`, '_blank', 'noopener,noreferrer');
        }
      } else if (action === 'DIRECTIONS') {
        if (res.mapsUrl) {
          window.open(res.mapsUrl, '_blank', 'noopener,noreferrer');
        } else {
          toast.info('Directions link is unavailable for this hostel.');
        }
      }
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not fetch hostel contact details.'));
    } finally {
      setContactLoading('');
    }
  };

  const formatPropType = (t) =>
    t === 'CO_LIVING' ? 'Co-living' : t === 'HOSTEL' ? 'Hostel' : 'PG';

  const formatGender = (g) =>
    g === 'BOYS' ? "Men's" : g === 'GIRLS' ? "Women's" : 'Co-ed';

  const amenities = [
    { label: 'High-speed Wi-Fi', ok: Boolean(property.hasWifi), icon: Wifi },
    { label: 'Food available', ok: Boolean(property.hasFood), icon: Utensils },
    { label: '24/7 CCTV', ok: Boolean(property.hasCctv), icon: ShieldCheck },
    { label: 'Attached bath', ok: Boolean(property.hasAttachedBath), icon: Bath },
    { label: 'Air conditioning', ok: Boolean(property.hasAc), icon: BookOpen },
    { label: 'Laundry', ok: Boolean(property.hasLaundry), icon: Fingerprint },
  ].filter((a) => a.ok);

  return (
    <div className="bg-white md:bg-[#F3FFF9] min-h-full">
      {/* 1. SIGNATURE DEEP FOREST PROPERTY HEADER */}
      <header className="relative overflow-hidden bg-[#06281F] text-white pt-4 pb-6 md:pt-7 md:pb-8 rounded-b-[28px] md:rounded-b-none">
        <div
          className="pointer-events-none absolute -top-14 -right-10 w-44 h-44 md:w-72 md:h-72 rounded-full border border-dashed border-[#2D4D42]/60"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute bottom-0 left-6 w-20 h-16 border-t border-l border-r border-[#2D4D42]/30 rounded-t-sm"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute bottom-3 inset-x-0 border-t border-dashed border-[#2D4D42]/40"
          aria-hidden="true"
        />

        <div className="relative z-10 max-w-[1280px] mx-auto px-4 md:px-6 lg:px-8 flex flex-col gap-5">
          {/* Top Navigation & Actions Row */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => navigate(-1)}
                aria-label="Go back"
                className="w-11 h-11 rounded-full bg-[#16362C] border border-[#2D4D42] flex items-center justify-center text-white shrink-0 hover:bg-[#003732] transition cursor-pointer"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              <div className="min-w-0">
                <h1 className="font-headline text-lg font-semibold text-white leading-tight">Property details</h1>
                <p className="text-xs text-[#ABCEC0]">Find your place to belong.</p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleShare}
                aria-label={`Share ${property.name}`}
                className="w-11 h-11 rounded-full bg-[#16362C] border border-[#2D4D42] flex items-center justify-center text-white shrink-0 hover:bg-[#003732] transition cursor-pointer"
              >
                <Share2 className="w-5 h-5" />
              </button>

              <button
                type="button"
                onClick={() => {
                  if (!user) return navigate('/login');
                  saveMutation.mutate(property._id);
                }}
                aria-pressed={Boolean(property.isSaved)}
                aria-label={property.isSaved ? `Remove ${property.name} from Saved stays` : `Save ${property.name}`}
                className="w-11 h-11 rounded-full bg-[#16362C] border border-[#2D4D42] flex items-center justify-center text-white shrink-0 hover:bg-[#003732] transition cursor-pointer"
              >
                <Heart className={`w-5 h-5 ${property.isSaved ? 'fill-[#EF4444] text-[#EF4444]' : 'text-white'}`} />
              </button>
            </div>
          </div>

          {/* Hero Property Identity */}
          <div className="space-y-2">
            <div>
              <span className="text-[11px] font-medium uppercase tracking-wider text-[#ABCEC0]">
                Discover your next home
              </span>
              <p className="font-headline text-2xl sm:text-3xl md:text-4xl font-semibold text-white mt-1 leading-tight">
                {property.name}
              </p>
            </div>

            <div className="flex items-center justify-between gap-3">
              <div className="flex items-start gap-1.5 min-w-0">
                <MapPin className="w-4 h-4 text-[#02D8B4] shrink-0 mt-0.5" />
                <p className="text-xs sm:text-sm text-[#ABCEC0]">
                  {user
                    ? property.addressLine || `${property.locality}, ${property.city}`
                    : `${property.locality}, ${property.city}`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleContactAction('DIRECTIONS')}
                aria-label={`Get directions to ${property.name}`}
                className="w-10 h-10 rounded-full bg-[#16362C] border border-[#2D4D42] flex items-center justify-center text-[#02D8B4] shrink-0 hover:bg-[#003732] transition cursor-pointer"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M12 2L22 12L12 22L2 12Z" />
                  <path d="M9 14v-3a1 1 0 0 1 1-1h5" />
                  <path d="M13 8l2 2-2 2" />
                </svg>
              </button>
            </div>

            {property.reviewsEnabled && (
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-sm">
                  <Star className="w-4 h-4 fill-[#02D8B4] text-[#02D8B4]" />
                  {reviewCount > 0 ? (
                    <>
                      <span className="font-headline font-semibold text-white tabular-nums">
                        {Number(property.ratingAvg || 0).toFixed(1)}
                      </span>
                      <span className="text-xs text-[#ABCEC0] tabular-nums">
                        · {reviewCount} {reviewCount === 1 ? 'review' : 'reviews'}
                      </span>
                    </>
                  ) : (
                    <span className="font-headline font-semibold text-[#02D8B4] text-xs px-2 py-0.5 rounded-full bg-[#16362C] border border-[#2D4D42]">
                      New
                    </span>
                  )}
                </div>
                <a href="#reviews-section" className="text-xs font-medium text-[#02D8B4] hover:underline whitespace-nowrap">
                  View reviews
                </a>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* MAIN CONTENT */}
      <main className="max-w-[1280px] mx-auto px-4 md:px-6 lg:px-8 pt-5 pb-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* LEFT / MAIN COLUMN */}
          <div className="lg:col-span-7 xl:col-span-8 flex flex-col gap-6">
            {/* 2. Immersive Property Photography */}
            <section aria-label="Property photography">
              <div className="relative rounded-2xl overflow-hidden bg-[#F3FFF9] border border-[#DEE5E1] h-64 sm:h-80 lg:h-[400px]">
                {images.length > 0 ? (
                  <>
                    <Swiper
                      modules={[SwiperNav, Pagination]}
                      navigation
                      pagination={{ clickable: true }}
                      className="hz-property-swiper h-full w-full"
                    >
                      {images.map((img, idx) => (
                        <SwiperSlide key={idx}>
                          <button
                            type="button"
                            onClick={() => setLightboxUrl(img.url)}
                            className="w-full h-full block relative cursor-zoom-in"
                          >
                            <img
                              src={img.url}
                              alt={img.caption || property.name}
                              className="w-full h-full object-cover"
                            />
                          </button>
                        </SwiperSlide>
                      ))}
                    </Swiper>

                    <button
                      type="button"
                      onClick={() => setLightboxUrl(images[0]?.url)}
                      className="absolute bottom-3 right-3 z-10 rounded-full bg-[#06281F] text-white px-3 py-1.5 inline-flex items-center gap-1.5 border border-[#2D4D42] text-xs font-medium hover:opacity-90 transition cursor-pointer"
                    >
                      <Images className="w-4 h-4 text-[#02D8B4]" />
                      <span>View photos ({images.length})</span>
                    </button>
                  </>
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-[#52655F]">
                    <Images className="w-10 h-10 text-[#81958E]" />
                    <span className="text-sm font-medium">No photo yet</span>
                    <span className="text-xs text-[#81958E]">The owner hasn&apos;t uploaded property photos yet.</span>
                  </div>
                )}
              </div>
            </section>

            {/* 3. Trust & Category Badges */}
            <section aria-label="Property highlights" className="flex items-center gap-1.5 flex-wrap">
              {property.isVerified && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#E6F7F2] border border-[#D2E7DF] px-2.5 py-1 text-xs font-medium text-[#006A62]">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Verified Property
                </span>
              )}
              <span className="rounded-full bg-[#F3FFF9] border border-[#DEE5E1] px-2.5 py-1 text-xs font-medium text-[#06281F]">
                {formatPropType(property.propertyType)} · {formatGender(property.genderEligibility)}
              </span>
              {property.isDemoListing && (
                <span className="rounded-full bg-[#F3FFF9] border border-[#DEE5E1] px-2.5 py-1 text-xs font-medium text-[#52655F]">
                  Demo Listing
                </span>
              )}
            </section>

            {/* 4. Mobile Pricing at a Glance (also shown on desktop sidebar) */}
            <section aria-label="Pricing at a glance" className="lg:hidden">
              <div className="bg-white border border-[#DEE5E1] rounded-2xl p-4 space-y-3">
                <div className="flex items-end justify-between gap-2">
                  <div>
                    <span className="block text-xs text-[#52655F]">Listed rent from</span>
                    <div className="flex items-baseline gap-1">
                      <span className="font-headline text-2xl font-semibold text-[#06281F] tabular-nums">
                        {formatINR(property.startingRentPaise)}
                      </span>
                      <span className="text-xs text-[#52655F]">/ person / month</span>
                    </div>
                  </div>
                  <a href="#rooms-section" className="min-h-10 inline-flex items-center gap-1 text-[#006A62] text-xs font-medium hover:underline shrink-0">
                    Explore rooms <ArrowRight className="w-3.5 h-3.5" />
                  </a>
                </div>

                {lowestRoom && lowestRoomFreeCount === 0 && (
                  <div className="bg-[#F3FFF9] border border-[#DEE5E1] rounded-xl px-3 py-2 flex items-center gap-2 text-xs text-[#B45309]">
                    <Info className="w-4 h-4 shrink-0" />
                    <span>Lowest-priced room currently unavailable.</span>
                  </div>
                )}
              </div>
            </section>

            {/* 5. Editorial Property Description */}
            <section aria-labelledby="description-heading" className="space-y-1.5">
              <h2 id="description-heading" className="font-headline text-xl font-semibold text-[#06281F]">
                A place that feels like home.
              </h2>
              <p className="text-sm text-[#52655F] leading-relaxed">{property.description}</p>
            </section>

            {/* 6. Amenities & Facilities */}
            <section aria-labelledby="amenities-heading" className="space-y-3">
              <div>
                <span className="text-[11px] font-medium uppercase tracking-wider text-[#006A62] block">
                  MADE FOR EVERYDAY LIVING
                </span>
                <h2 id="amenities-heading" className="font-headline text-xl font-semibold text-[#06281F]">
                  Amenities &amp; facilities
                </h2>
              </div>

              <div className="grid grid-cols-3 gap-2.5 sm:gap-3 items-stretch">
                {amenities.map((item) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.label}
                      className={`bg-white border border-[#DEE5E1] rounded-2xl p-3 flex flex-col items-center text-center gap-2 ${
                        item.ok ? '' : 'opacity-50'
                      }`}
                    >
                      <span className="w-10 h-10 rounded-xl bg-[#E6F7F2] text-[#006A62] flex items-center justify-center">
                        <Icon className="w-5 h-5" />
                      </span>
                      <span className="text-xs font-medium text-[#06281F] leading-tight">{item.label}</span>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* 7. Food & Dining */}
            {property.hasFood && (
              <section aria-label="Food and dining">
                <div className="bg-[#E6F7F2] border border-[#D2E7DF] rounded-2xl p-4 flex items-start gap-3">
                  <span className="w-11 h-11 rounded-xl bg-white border border-[#D2E7DF] text-[#006A62] flex items-center justify-center shrink-0">
                    <Utensils className="w-5 h-5" />
                  </span>
                  <div className="min-w-0 space-y-0.5">
                    <h3 className="font-headline text-base font-semibold text-[#06281F]">Food included</h3>
                    {property.foodDetails?.description && (
                      <p className="text-xs sm:text-sm text-[#52655F]">
                        {property.foodDetails.description}
                      </p>
                    )}
                  </div>
                </div>
              </section>
            )}

            {/* 8. Room & Bed Availability Section */}
            <section id="rooms-section" aria-labelledby="rooms-heading" className="space-y-4">
              <div>
                <h2 id="rooms-heading" className="font-headline text-xl font-semibold text-[#06281F]">
                  Find your kind of room
                </h2>
                <p className="text-xs text-[#52655F]">Choose a space that suits your lifestyle.</p>
              </div>

              {/* Dark Forest Bed Availability Card */}
              <div className="bg-[#06281F] text-white rounded-2xl p-4 sm:p-5 space-y-4">
                <div className="flex items-start justify-between gap-3 flex-wrap">
                  <div className="space-y-1 min-w-0">
                    <span className="text-xs text-[#ABCEC0] block">Reported bed availability</span>
                    <span className="font-headline text-3xl font-semibold text-[#02D8B4] tabular-nums block">
                      {availableBeds.length} / {beds.length}
                    </span>
                    <span className="text-xs text-[#ABCEC0] block">
                      Live inventory · Availability requires confirmation.
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 pt-1 shrink-0" aria-label={`${availableBeds.length} of ${beds.length} beds available`}>
                    {Array.from({ length: bedVizTotal }).map((_, idx) => {
                      const isFree = idx < bedVizFree;
                      return (
                        <span
                          key={idx}
                          className={`w-6 h-8 rounded-md flex items-center justify-center ${
                            isFree
                              ? 'bg-[#02D8B4] text-[#06281F]'
                              : 'bg-[#16362C] border border-[#2D4D42] text-[#ABCEC0]'
                          }`}
                        >
                          <BedDouble className="w-3.5 h-3.5" />
                        </span>
                      );
                    })}
                  </div>
                </div>

                {holdEnabled ? (
                  <Link
                    to={`/booking/${property._id}/select-bed`}
                    className="w-full min-h-12 rounded-xl bg-[#02D8B4] text-[#06281F] px-4 flex items-center justify-center gap-2 text-sm font-semibold hover:opacity-90 transition"
                  >
                    <LayoutGrid className="w-4 h-4" />
                    <span>Select bed &amp; Request for Hold</span>
                  </Link>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleContactAction('CALL')}
                    className="w-full min-h-12 rounded-xl bg-[#02D8B4] text-[#06281F] px-4 flex items-center justify-center gap-2 text-sm font-semibold hover:opacity-90 transition cursor-pointer"
                  >
                    <Phone className="w-4 h-4" />
                    <span>Call hostel to check beds</span>
                  </button>
                )}
              </div>

              {/* Room Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {rooms.map((r) => {
                  const rBeds = beds.filter((b) => b.room === r._id);
                  const freeCount = rBeds.filter((b) => b.status === 'AVAILABLE').length;
                  const unavailable = freeCount === 0;
                  return (
                    <article
                      key={r._id}
                      className="bg-white border border-[#DEE5E1] rounded-2xl p-4 flex flex-col justify-between gap-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="w-10 h-10 rounded-xl bg-[#E6F7F2] text-[#006A62] flex items-center justify-center shrink-0">
                            <BedDouble className="w-5 h-5" />
                          </span>
                          <div className="min-w-0">
                            <h3 className="font-headline text-sm sm:text-base font-semibold text-[#06281F] truncate">
                              {r.sharingType || 'Room'}
                            </h3>
                            <span className="block text-xs text-[#52655F] truncate">
                              Room {r.roomNumber} · {r.isAc ? 'AC' : 'Non-AC'} · {r.hasAttachedBath ? 'Attached' : 'Shared'}
                            </span>
                          </div>
                        </div>

                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-medium whitespace-nowrap shrink-0 border ${
                            unavailable
                              ? 'bg-[#F3FFF9] border-[#DEE5E1] text-[#52655F]'
                              : 'bg-[#E6F7F2] border-[#D2E7DF] text-[#006A62]'
                          }`}
                        >
                          {unavailable ? 'Unavailable' : `${freeCount} free`}
                        </span>
                      </div>

                      <div className="border-t border-[#DEE5E1] pt-3 flex items-center justify-between gap-2">
                        <div>
                          <div className="flex items-baseline gap-1">
                            <span className="font-headline text-base font-semibold text-[#06281F] tabular-nums">
                              {formatINR(r.baseRentPaise)}
                            </span>
                            <span className="text-[11px] text-[#52655F]">/ mo</span>
                          </div>
                          <span className={`text-[11px] ${unavailable ? 'text-[#52655F]' : 'text-[#006A62]'}`}>
                            {unavailable ? '0 beds available' : 'Ready to reserve'}
                          </span>
                        </div>

                        {holdEnabled ? (
                          <button
                            type="button"
                            disabled={unavailable}
                            onClick={() => navigate(`/booking/${property._id}/select-bed`)}
                            className={`min-h-10 px-3.5 rounded-lg text-xs font-medium shrink-0 transition ${
                              unavailable
                                ? 'bg-[#F3FFF9] border border-[#DEE5E1] text-[#52655F] cursor-not-allowed'
                                : 'bg-[#06281F] text-white hover:opacity-95 cursor-pointer'
                            }`}
                          >
                            {unavailable ? 'Unavailable' : 'Request hold'}
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleContactAction('CALL')}
                            className="min-h-10 px-3.5 rounded-lg text-xs font-medium shrink-0 bg-[#E6F7F2] text-[#006A62] hover:bg-[#D2E7DF] cursor-pointer"
                          >
                            Call hostel
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>

            {/* Location & Neighborhood (Mapbox for logged-in users only) */}
            <section id="location-section" aria-labelledby="location-heading" className="space-y-3">
              <h2 id="location-heading" className="font-headline text-xl font-semibold text-[#06281F]">
                Location &amp; Neighborhood
              </h2>
              {user ? (
                <PropertyLocationMap property={property} />
              ) : (
                <div className="bg-white border border-[#DEE5E1] rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#06281F]">
                      <MapPin className="w-4 h-4 text-[#006A62]" />
                      <span>{property.locality}, {property.city}</span>
                    </div>
                    <p className="text-xs text-[#52655F]">
                      Log in to view the exact hostel address, map pin, and directions. The hostel will see your name and number.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleContactAction('DIRECTIONS')}
                    className="min-h-11 px-4 rounded-xl bg-[#006A62] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 shrink-0 hover:bg-[#06281F] transition cursor-pointer"
                  >
                    <Navigation className="w-4 h-4" />
                    <span>Log in for directions</span>
                  </button>
                </div>
              )}
            </section>

            {/* 9. Property Policies Accordions */}
            <section aria-labelledby="policies-heading" className="space-y-3">
              <h2 id="policies-heading" className="font-headline text-xl font-semibold text-[#06281F]">
                Good to know
              </h2>

              <div className="bg-white border border-[#DEE5E1] rounded-2xl divide-y divide-[#DEE5E1] overflow-hidden">
                <details className="group">
                  <summary className="min-h-14 px-4 py-3 flex items-center justify-between gap-3 cursor-pointer list-none hover:bg-[#F3FFF9]">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-10 h-10 rounded-xl bg-[#E6F7F2] text-[#006A62] flex items-center justify-center shrink-0">
                        <ListChecks className="w-5 h-5" />
                      </span>
                      <div className="min-w-0">
                        <span className="block font-headline text-sm font-semibold text-[#06281F]">House rules</span>
                        <span className="block text-xs text-[#52655F]">Living guidelines and visitor arrangements.</span>
                      </div>
                    </div>
                    <ChevronDown className="w-4 h-4 text-[#52655F] shrink-0 transition-transform group-open:rotate-180" />
                  </summary>
                  <div className="px-4 pb-4 pt-1 flex flex-col gap-1.5 text-xs text-[#52655F]">
                    {property.houseRules?.length ? (
                      property.houseRules.map((rule, i) => (
                        <span key={i}>• {rule}</span>
                      ))
                    ) : (
                      <span>No house rules listed by the owner yet.</span>
                    )}
                  </div>
                </details>

                <details className="group">
                  <summary className="min-h-14 px-4 py-3 flex items-center justify-between gap-3 cursor-pointer list-none hover:bg-[#F3FFF9]">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-10 h-10 rounded-xl bg-[#E6F7F2] text-[#006A62] flex items-center justify-center shrink-0">
                        <Wallet className="w-5 h-5" />
                      </span>
                      <div className="min-w-0">
                        <span className="block font-headline text-sm font-semibold text-[#06281F]">Security deposit</span>
                        <span className="block text-xs text-[#52655F] tabular-nums">
                          Listed deposit {formatINR(property.securityDepositPaise)}.
                        </span>
                      </div>
                    </div>
                    <ChevronDown className="w-4 h-4 text-[#52655F] shrink-0 transition-transform group-open:rotate-180" />
                  </summary>
                  <div className="px-4 pb-4 pt-1 text-xs text-[#52655F]">
                    Security deposit settlement follows the applicable property agreement terms.
                  </div>
                </details>

                <details className="group">
                  <summary className="min-h-14 px-4 py-3 flex items-center justify-between gap-3 cursor-pointer list-none hover:bg-[#F3FFF9]">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-10 h-10 rounded-xl bg-[#E6F7F2] text-[#006A62] flex items-center justify-center shrink-0">
                        <CalendarSync className="w-5 h-5" />
                      </span>
                      <div className="min-w-0">
                        <span className="block font-headline text-sm font-semibold text-[#06281F]">Notice period</span>
                        <span className="block text-xs text-[#52655F]">
                          {property.noticePeriodDays || 30}-day notice period.
                        </span>
                      </div>
                    </div>
                    <ChevronDown className="w-4 h-4 text-[#52655F] shrink-0 transition-transform group-open:rotate-180" />
                  </summary>
                  <div className="px-4 pb-4 pt-1 text-xs text-[#52655F]">
                    Advance, deposit, and monthly rent are settled directly between you and the hostel owner.
                  </div>
                </details>

                <details className="group">
                  <summary className="min-h-14 px-4 py-3 flex items-center justify-between gap-3 cursor-pointer list-none hover:bg-[#F3FFF9]">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-10 h-10 rounded-xl bg-[#E6F7F2] text-[#006A62] flex items-center justify-center shrink-0">
                        <Phone className="w-5 h-5" />
                      </span>
                      <div className="min-w-0">
                        <span className="block font-headline text-sm font-semibold text-[#06281F]">Contact property</span>
                        <span className="block text-xs text-[#52655F]">Sign in to view verified property contact.</span>
                      </div>
                    </div>
                    <ChevronDown className="w-4 h-4 text-[#52655F] shrink-0 transition-transform group-open:rotate-180" />
                  </summary>
                  <div className="px-4 pb-4 pt-1 flex flex-wrap items-center gap-2 text-xs text-[#52655F]">
                    <span>
                      {user
                        ? 'Tap Call, WhatsApp, or Directions below to reach this hostel.'
                        : 'Log in to reveal owner phone, WhatsApp, and directions. The hostel will see your name and number.'}
                    </span>
                  </div>
                </details>
              </div>
            </section>

            {/* 10. Resident Reviews */}
            {property.reviewsEnabled && (
              <section id="reviews-section" aria-labelledby="reviews-heading" className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 id="reviews-heading" className="font-headline text-xl font-semibold text-[#06281F]">
                    What residents say
                  </h2>
                  <div className="flex items-center gap-1 text-sm">
                    <Star className="w-4 h-4 fill-[#B45309] text-[#B45309]" />
                    {reviewCount > 0 ? (
                      <>
                        <span className="font-headline font-semibold text-[#06281F] tabular-nums">
                          {Number(property.ratingAvg || 0).toFixed(1)}
                        </span>
                        <span className="text-xs text-[#52655F] tabular-nums">
                          ({reviewCount} {reviewCount === 1 ? 'review' : 'reviews'})
                        </span>
                      </>
                    ) : (
                      <span className="text-xs font-semibold text-[#006A62] bg-[#E6F7F2] px-2 py-0.5 rounded-full">
                        New
                      </span>
                    )}
                  </div>
                </div>

                {reviews.length === 0 ? (
                  <div className="bg-white border border-[#DEE5E1] rounded-2xl p-4 text-xs text-[#52655F]">
                    No verified reviews published yet.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {reviews.map((rev, idx) => (
                      <article
                        key={rev._id}
                        className="bg-white border border-[#DEE5E1] rounded-2xl p-4 space-y-2.5"
                      >
                        {idx === 0 && (
                          <span className="text-[11px] font-medium uppercase tracking-wider text-[#006A62] block">
                            Featured review
                          </span>
                        )}
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5">
                            <span className="w-10 h-10 rounded-full bg-[#E6F7F2] text-[#06281F] font-headline text-xs font-semibold flex items-center justify-center shrink-0">
                              {getInitials(rev.user?.fullName, 'RS')}
                            </span>
                            <span className="font-headline text-sm font-semibold text-[#06281F]">
                              {rev.user?.fullName || 'Resident'}
                            </span>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <Star className="w-4 h-4 fill-[#B45309] text-[#B45309]" />
                            <span className="font-headline text-xs font-semibold text-[#06281F] tabular-nums">
                              {Number(rev.rating || 5).toFixed(1)}
                            </span>
                          </div>
                        </div>
                        {rev.title && <p className="text-xs font-semibold text-[#06281F]">{rev.title}</p>}
                        <p className="text-xs sm:text-sm text-[#52655F] leading-relaxed">&ldquo;{rev.comment}&rdquo;</p>
                      </article>
                    ))}
                  </div>
                )}
              </section>
            )}
          </div>

          {/* RIGHT COLUMN: Sticky Move-in Cost, Offer & Booking CTAs */}
          <aside className="lg:col-span-5 xl:col-span-4 lg:sticky lg:top-20 space-y-5">
            {/* 11. Flagship Move-in Cost Breakdown */}
            <section aria-labelledby="movein-cost-heading" className="space-y-2.5">
              <div>
                <span className="text-[11px] font-medium uppercase tracking-wider text-[#006A62] block">
                  NO CONFUSION. JUST CLARITY.
                </span>
                <h2 id="movein-cost-heading" className="font-headline text-xl font-semibold text-[#06281F]">
                  Know your move-in cost
                </h2>
              </div>

              <div className="bg-[#06281F] text-white rounded-2xl p-5 space-y-3">
                <span className="text-xs text-[#ABCEC0] block">
                  Illustrative cost · {lowestRoom?.sharingType || 'Standard sharing'}
                </span>

                <div className="flex items-center justify-between gap-2 text-sm">
                  <span className="text-[#ABCEC0]">First month&apos;s rent</span>
                  <span className="font-headline font-semibold text-white tabular-nums">
                    {formatINR(property.startingRentPaise)}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2 text-sm">
                  <span className="text-[#ABCEC0]">Security deposit</span>
                  <span className="font-headline font-semibold text-white tabular-nums">
                    {formatINR(property.securityDepositPaise)}
                  </span>
                </div>

                <div className="border-t border-[#2D4D42] pt-3 flex items-center justify-between gap-2">
                  <span className="font-headline text-sm font-semibold text-white">Total move-in cost</span>
                  <span className="font-headline text-2xl font-semibold text-[#02D8B4] tabular-nums">
                    {formatINR(moveInTotal)}
                  </span>
                </div>

                <div className="border-t border-[#2D4D42] pt-3 flex items-center justify-between gap-2 text-xs">
                  <span className="text-[#ABCEC0]">Listed booking advance</span>
                  <span className="font-medium text-[#ABCEC0] tabular-nums">
                    {formatINR(property.bookingAdvancePaise)}
                  </span>
                </div>

                <div className="bg-[#16362C] border border-[#2D4D42] rounded-xl p-3 flex items-start gap-2 text-xs text-[#ABCEC0]">
                  <Info className="w-4 h-4 text-[#02D8B4] shrink-0 mt-0.5" />
                  <p>
                    Final pricing and booking advance adjustments are confirmed during your booking request.
                  </p>
                </div>
              </div>
            </section>

            {/* 12. Hostel Owner Offer Card (only when owner created an offer) */}
            {offers?.some((o) => o.scope === 'ORGANIZATION') && (
              <section aria-label="Hostel owner offer">
                <div className="bg-[#E6F7F2] border border-[#D2E7DF] rounded-2xl p-4 flex items-center justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <span className="text-[11px] font-medium uppercase tracking-wider text-[#006A62] block">
                      HOSTEL OFFER
                    </span>
                    <h3 className="font-headline text-lg font-semibold text-[#06281F] tabular-nums">
                      {offers.find((o) => o.scope === 'ORGANIZATION')?.title}
                    </h3>
                    <p className="text-xs text-[#52655F]">
                      {offers.find((o) => o.scope === 'ORGANIZATION')?.subtitle || 'Published by the hostel owner.'}
                    </p>
                    <Link to="/offers" className="inline-flex items-center gap-1 text-[#006A62] text-xs font-medium pt-0.5 hover:underline">
                      View offer terms <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                  <span className="w-12 h-12 rounded-xl bg-white border border-[#D2E7DF] text-[#006A62] flex items-center justify-center shrink-0">
                    <Ticket className="w-6 h-6" />
                  </span>
                </div>
              </section>
            )}

            {/* 13. Contact & Hold Actions */}
            <section aria-labelledby="booking-cta-heading">
              <div className="bg-white border border-[#DEE5E1] rounded-2xl p-5 space-y-4">
                <div className="space-y-1">
                  <h2 id="booking-cta-heading" className="font-headline text-lg font-semibold text-[#06281F]">
                    Ready to visit or hold a bed?
                  </h2>
                  <p className="text-xs text-[#52655F]">
                    {holdEnabled
                      ? 'Hold a bed free for 3 hours (8 AM–9 PM IST) or contact the hostel directly.'
                      : 'Contact the hostel directly to confirm room availability and visit timings.'}
                  </p>
                </div>

                {holdEnabled && (
                  <button
                    type="button"
                    onClick={() => navigate(`/booking/${property._id}/select-bed`)}
                    className="w-full min-h-14 rounded-xl bg-[#02D8B4] text-[#06281F] px-4 flex items-center justify-center gap-2 font-headline text-sm font-semibold hover:opacity-90 transition cursor-pointer"
                  >
                    <span>Select bed &amp; Request for Hold</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                )}

                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    disabled={contactLoading === 'CALL'}
                    onClick={() => handleContactAction('CALL')}
                    className="min-h-12 rounded-xl bg-[#06281F] text-white px-2 flex items-center justify-center gap-1.5 text-xs font-semibold hover:opacity-90 transition cursor-pointer disabled:opacity-60"
                  >
                    <Phone className="w-4 h-4 text-[#02D8B4] shrink-0" />
                    <span>{contactLoading === 'CALL' ? '...' : 'Call'}</span>
                  </button>

                  <button
                    type="button"
                    disabled={contactLoading === 'WHATSAPP'}
                    onClick={() => handleContactAction('WHATSAPP')}
                    className="min-h-12 rounded-xl bg-[#E6F7F2] border border-[#008B80] text-[#006A62] px-2 flex items-center justify-center gap-1.5 text-xs font-semibold hover:bg-[#D2E7DF] transition cursor-pointer disabled:opacity-60"
                  >
                    <ShieldCheck className="w-4 h-4 shrink-0" />
                    <span>{contactLoading === 'WHATSAPP' ? '...' : 'WhatsApp'}</span>
                  </button>

                  <button
                    type="button"
                    disabled={contactLoading === 'DIRECTIONS'}
                    onClick={() => handleContactAction('DIRECTIONS')}
                    className="min-h-12 rounded-xl bg-white border border-[#DEE5E1] text-[#06281F] px-2 flex items-center justify-center gap-1.5 text-xs font-semibold hover:bg-[#F3FFF9] transition cursor-pointer disabled:opacity-60"
                  >
                    <Navigation className="w-4 h-4 text-[#006A62] shrink-0" />
                    <span>{contactLoading === 'DIRECTIONS' ? '...' : 'Directions'}</span>
                  </button>
                </div>

                <p className="text-[11px] text-[#52655F] text-center">
                  The hostel will see your name and number.
                </p>
              </div>
            </section>
          </aside>
        </div>

        {/* 14. Signature Hostelzzz Brand Footer */}
        <footer className="pt-8 pb-2 flex flex-col items-center text-center gap-1.5">
          <span className="w-10 h-10 rounded-full bg-[#E6F7F2] text-[#006A62] flex items-center justify-center">
            <HeartHandshake className="w-5 h-5" />
          </span>
          <span className="font-headline text-sm font-semibold text-[#06281F]">
            More than a place to stay. <span className="text-[#006A62]">A place to belong.</span>
          </span>
        </footer>
      </main>

      {/* Fullscreen Image Lightbox */}
      {lightboxUrl && (
        <div
          className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4"
          onClick={() => setLightboxUrl(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxUrl(null)}
            className="absolute top-4 right-4 p-2 rounded-full bg-white/15 text-white cursor-pointer"
          >
            <X className="w-6 h-6" />
          </button>
          <img src={lightboxUrl} alt="Full View" className="max-w-full max-h-[85dvh] rounded-2xl object-contain" />
        </div>
      )}

    </div>
  );
}
