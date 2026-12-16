import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  BedDouble,
  Calendar,
  Check,
  Heart,
  MapPin,
  MessageSquare,
  Share2,
  ShieldCheck,
  Star,
  Utensils,
  Wifi,
  X,
} from 'lucide-react';
import { Swiper, SwiperSlide } from 'swiper/react';
import { Navigation, Pagination } from 'swiper/modules';
import 'swiper/css';
import 'swiper/css/navigation';
import 'swiper/css/pagination';
import { toast } from 'sonner';
import { propertyService } from '../../services/property.service';
import { useAuthStore } from '../../store/useAuthStore';
import { ErrorState, PageSkeleton } from '../../components/common/StateFeedback';
import { formatINR } from '../../utils/format';

export default function PropertyDetailsPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const [lightboxUrl, setLightboxUrl] = useState(null);
  const [visitOpen, setVisitOpen] = useState(false);
  const [enquiryOpen, setEnquiryOpen] = useState(false);
  const [visitDate, setVisitDate] = useState('');
  const [visitSlot, setVisitSlot] = useState('11:00 AM – 12:00 PM');
  const [enquiryMsg, setEnquiryMsg] = useState('');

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
    return (
      <div className="max-w-3xl mx-auto p-6">
        <ErrorState
          title="Property unavailable"
          message="This property could not be found or is no longer published."
          onRetry={() => detailQuery.refetch()}
        />
      </div>
    );
  }

  const { property, policy, inventory, reviews, offers } = detailQuery.data;
  const beds = inventory?.beds || [];
  const rooms = inventory?.rooms || [];
  const availableBeds = beds.filter((b) => b.status === 'AVAILABLE');
  const images = property.images?.length ? property.images : [{ url: '/images/room-lakeview.jpg', caption: property.name }];

  const handleShare = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast.success('Property link copied to clipboard!');
    } catch {
      toast.info('Copy URL from your browser bar to share.');
    }
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 md:px-6 lg:px-8 py-4 md:py-8">
      {/* Top Bar */}
      <div className="flex items-center justify-between mb-4">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#06281F] hover:text-[#006A62] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleShare}
            className="p-2.5 rounded-full bg-white border border-[#D2E7DF] hover:bg-[#F3FFF9] cursor-pointer"
            aria-label="Share property"
          >
            <Share2 className="w-4 h-4 text-[#06281F]" />
          </button>
          <button
            type="button"
            onClick={() => {
              if (!user) return navigate('/login');
              saveMutation.mutate(property._id);
            }}
            className="p-2.5 rounded-full bg-white border border-slate-200 hover:bg-slate-50 cursor-pointer"
            aria-label="Save property"
          >
            <Heart
              className={`w-4 h-4 ${property.isSaved ? 'fill-rose-500 text-rose-500' : 'text-[#06281F]'}`}
            />
          </button>
        </div>
      </div>

      {/* Main 2-Column Layout on Desktop */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 space-y-6">
          {/* Gallery */}
          <div className="rounded-[24px] overflow-hidden shadow-md bg-slate-100">
            <Swiper modules={[Navigation, Pagination]} navigation pagination={{ clickable: true }}>
              {images.map((img, idx) => (
                <SwiperSlide key={idx}>
                  <button
                    type="button"
                    onClick={() => setLightboxUrl(img.url)}
                    className="w-full block relative cursor-zoom-in"
                  >
                    <img
                      src={img.url}
                      alt={img.caption || property.name}
                      className="w-full h-64 sm:h-80 lg:h-[420px] object-cover"
                    />
                  </button>
                </SwiperSlide>
              ))}
            </Swiper>
          </div>

          {/* Header Summary */}
          <div className="hz-card p-5 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              {property.isVerified && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#006A62] text-white text-xs font-bold">
                  <Check className="w-3.5 h-3.5 stroke-[3]" /> Verified Property
                </span>
              )}
              <span className="px-2.5 py-1 rounded-full bg-[#EAF9F6] text-[#008B80] text-xs font-bold">
                {property.propertyType} • {property.genderEligibility}
              </span>
              {property.isDemoListing && (
                <span className="px-2.5 py-1 rounded-full bg-slate-100 text-[#64748B] text-[11px] font-medium">
                  Demo Showcase Listing
                </span>
              )}
            </div>

            <h1 className="font-heading text-2xl sm:text-3xl font-extrabold text-[#101820]">
              {property.name}
            </h1>

            <div className="flex flex-wrap items-center gap-4 text-sm text-[#64748B]">
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-[#008B80]" />
                {property.addressLine}
              </span>
              {property.reviewsEnabled && property.reviewsCount > 0 && (
                <span className="inline-flex items-center gap-1 font-semibold text-[#101820]">
                  <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
                  {property.ratingAvg?.toFixed(1)} ({property.reviewsCount} reviews)
                </span>
              )}
            </div>

            <p className="text-sm text-[#101820]/85 leading-relaxed pt-1">{property.description}</p>
          </div>

          {/* Amenities & Food Details */}
          <div className="hz-card p-5 space-y-4">
            <h2 className="font-heading text-lg font-bold text-[#101820]">Amenities & Facilities</h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                { label: 'High-Speed Wi-Fi', ok: property.hasWifi, icon: Wifi },
                { label: 'Food Available', ok: property.hasFood, icon: Utensils },
                { label: '24/7 CCTV Security', ok: property.hasCctv, icon: ShieldCheck },
                { label: 'Attached Bath', ok: property.hasAttachedBath, icon: BedDouble },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.label}
                    className={`p-3 rounded-2xl border flex items-center gap-2.5 text-xs font-semibold ${
                      item.ok ? 'border-emerald-200 bg-[#EAF9F6]/60 text-[#06281F]' : 'border-slate-100 text-slate-400 line-through'
                    }`}
                  >
                    <Icon className="w-4 h-4 text-[#006A62] shrink-0" />
                    <span>{item.label}</span>
                  </div>
                );
              })}
            </div>

            {property.hasFood && property.foodDetails?.description && (
              <div className="p-3.5 rounded-2xl bg-[#ECFDF5] border border-emerald-200 text-xs text-[#06281F]">
                <strong>Meal Plan:</strong> {property.foodDetails.description}
              </div>
            )}
          </div>

          {/* Room Types & Live Bed Preview */}
          <div className="hz-card p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-heading text-lg font-bold text-[#101820]">
                Rooms & Live Bed Availability ({availableBeds.length} / {beds.length} free)
              </h2>
              <Link
                to={`/booking/${property._id}/select-bed`}
                className="text-xs font-bold text-[#008B80] hover:underline"
              >
                Open Visual Bed Selector →
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {rooms.map((r) => {
                const rBeds = beds.filter((b) => b.room === r._id);
                const freeCount = rBeds.filter((b) => b.status === 'AVAILABLE').length;
                return (
                  <div key={r._id} className="p-4 rounded-2xl border border-slate-200 bg-slate-50/50 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-heading font-semibold text-sm text-[#06281F]">
                        Room {r.roomNumber} ({r.sharingType})
                      </span>
                      <span className="text-xs font-medium text-[#006A62]">{freeCount} bed(s) free</span>
                    </div>
                    <div className="text-xs text-[#52655F]">
                      {r.isAc ? 'AC' : 'Non-AC'} • {r.hasAttachedBath ? 'Attached Bath' : 'Shared Bath'}
                    </div>
                    <div className="font-heading font-semibold text-sm text-[#06281F]">
                      {formatINR(r.baseRentPaise)}/month
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Policies, Security & House Rules */}
          <div className="hz-card p-5 grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <h3 className="font-heading font-bold text-base text-[#101820] mb-2">House Rules</h3>
              <ul className="space-y-1.5 text-xs text-[#64748B] list-disc pl-4">
                {(property.houseRules || []).map((rule, i) => (
                  <li key={i}>{rule}</li>
                ))}
              </ul>
            </div>
            <div className="space-y-2 text-xs text-[#64748B]">
              <h3 className="font-heading font-bold text-base text-[#101820]">Deposit & Refund Policy</h3>
              <p>Security Deposit: <strong>{formatINR(property.securityDepositPaise)}</strong></p>
              <p>Notice Period: <strong>{property.noticePeriodDays} days</strong></p>
              <p>{policy?.cancellationRules?.summary || 'Full advance refund up to 72 hours before move-in.'}</p>
              <p className="pt-1">Host Contact (Privacy Protected): <strong>{property.contactPhoneMasked || 'Available upon booking'}</strong></p>
            </div>
          </div>

          {/* Reviews */}
          {property.reviewsEnabled && (
            <div className="hz-card p-5 space-y-3">
              <h2 className="font-heading text-lg font-bold text-[#101820]">
                Resident Reviews ({reviews.length})
              </h2>
              {reviews.length === 0 ? (
                <p className="text-xs text-[#64748B]">No verified reviews published yet.</p>
              ) : (
                <div className="space-y-3">
                  {reviews.map((rev) => (
                    <div key={rev._id} className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-sm text-[#101820]">{rev.user?.fullName || 'Resident'}</span>
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-500">
                          <Star className="w-3.5 h-3.5 fill-amber-400" /> {rev.rating}
                        </span>
                      </div>
                      {rev.title && <p className="text-xs font-bold text-[#06281F] mt-1">{rev.title}</p>}
                      <p className="text-xs text-[#64748B] mt-1">{rev.comment}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Sticky Desktop Booking Card (Stitch HZ-RES-014 Move-in Cost) */}
        <aside className="lg:col-span-4 lg:sticky lg:top-20 space-y-4">
          <div className="bg-white rounded-2xl border border-[#D2E7DF] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-xs text-[#52655F]">Starting from</span>
                <div className="font-heading text-2xl font-semibold text-[#06281F]">
                  {formatINR(property.startingRentPaise)}
                  <span className="text-sm font-normal text-[#52655F]"> / month</span>
                </div>
              </div>
              {property.isVerified && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#E6F7F2] text-[#006A62] text-[11px] font-medium">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Verified
                </span>
              )}
            </div>

            <div className="p-3.5 rounded-xl bg-[#F3FFF9] border border-[#D2E7DF] space-y-2 text-xs">
              <div className="font-heading font-semibold text-[#06281F]">Know your move-in cost</div>
              <div className="flex justify-between">
                <span className="text-[#52655F]">First month&apos;s rent</span>
                <span className="font-medium text-[#06281F]">{formatINR(property.startingRentPaise)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#52655F]">Security deposit</span>
                <span className="font-medium text-[#06281F]">{formatINR(property.securityDepositPaise)}</span>
              </div>
              <div className="flex justify-between pt-1.5 border-t border-[#D2E7DF]">
                <span className="font-semibold text-[#06281F]">Total move-in</span>
                <span className="font-semibold text-[#006A62]">
                  {formatINR((property.startingRentPaise || 0) + (property.securityDepositPaise || 0))}
                </span>
              </div>
              <div className="flex justify-between pt-1">
                <span className="text-[#52655F]">Booking advance</span>
                <span className="font-medium text-[#06281F]">{formatINR(property.bookingAdvancePaise)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#52655F]">Available beds</span>
                <span className="font-medium text-[#006A62]">{availableBeds.length} beds ready</span>
              </div>
            </div>

            {offers?.length > 0 && (
              <div className="p-3 rounded-xl bg-[#E6F7F2] border border-[#D2E7DF] text-xs text-[#06281F]">
                <strong>Offer Available:</strong> {offers[0].title} — {offers[0].subtitle}
              </div>
            )}

            <button
              type="button"
              onClick={() => navigate(`/booking/${property._id}/select-bed`)}
              className="w-full py-3.5 rounded-full bg-[#006A62] hover:bg-[#005049] text-white font-heading font-medium text-sm transition cursor-pointer"
            >
              Request booking →
            </button>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setEnquiryOpen(true)}
                className="py-2.5 rounded-full bg-white border border-[#D2E7DF] text-[#06281F] text-xs font-medium inline-flex items-center justify-center gap-1.5 hover:bg-[#F3FFF9] transition cursor-pointer"
              >
                <MessageSquare className="w-3.5 h-3.5 text-[#006A62]" />
                Enquire
              </button>
              <button
                type="button"
                onClick={() => setVisitOpen(true)}
                className="py-2.5 rounded-full bg-[#E6F7F2] text-[#006A62] text-xs font-medium inline-flex items-center justify-center gap-1.5 hover:bg-[#D2E7DF] transition cursor-pointer"
              >
                <Calendar className="w-3.5 h-3.5" />
                Schedule visit
              </button>
            </div>
          </div>
        </aside>
      </div>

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

      {/* HZ-RES-019: Schedule a Visit Modal */}
      {visitOpen && (
        <div className="fixed inset-0 z-50 bg-[#06281F]/60 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl p-5 border border-[#D2E7DF] space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-heading font-semibold text-lg text-[#06281F]">Schedule a visit</h3>
                <p className="text-xs text-[#52655F]">{property.name}</p>
              </div>
              <button type="button" onClick={() => setVisitOpen(false)} className="p-1.5 rounded-full hover:bg-[#E6F7F2] text-[#52655F] cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                toast.success(`Visit scheduled for ${visitDate || 'tomorrow'} (${visitSlot})`);
                setVisitOpen(false);
              }}
              className="space-y-3"
            >
              <div>
                <label className="block text-xs font-medium text-[#06281F] mb-1">Preferred date</label>
                <input required type="date" value={visitDate} onChange={(e) => setVisitDate(e.target.value)} className="w-full px-3.5 py-2.5 rounded-xl bg-[#F3FFF9] border border-[#D2E7DF] text-sm" />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#06281F] mb-1">Time slot</label>
                <select value={visitSlot} onChange={(e) => setVisitSlot(e.target.value)} className="w-full px-3.5 py-2.5 rounded-xl bg-[#F3FFF9] border border-[#D2E7DF] text-sm">
                  <option>10:00 AM – 11:00 AM</option>
                  <option>11:00 AM – 12:00 PM</option>
                  <option>04:00 PM – 05:00 PM</option>
                  <option>05:30 PM – 06:30 PM</option>
                </select>
              </div>
              <button type="submit" className="w-full py-3 rounded-full bg-[#006A62] text-white text-sm font-medium cursor-pointer">
                Confirm visit slot
              </button>
            </form>
          </div>
        </div>
      )}

      {/* HZ-RES-020: Property Enquiry Modal */}
      {enquiryOpen && (
        <div className="fixed inset-0 z-50 bg-[#06281F]/60 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl p-5 border border-[#D2E7DF] space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-heading font-semibold text-lg text-[#06281F]">Enquire with property team</h3>
                <p className="text-xs text-[#52655F]">{property.name}</p>
              </div>
              <button type="button" onClick={() => setEnquiryOpen(false)} className="p-1.5 rounded-full hover:bg-[#E6F7F2] text-[#52655F] cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                toast.success('Enquiry sent to the property team!');
                setEnquiryMsg('');
                setEnquiryOpen(false);
              }}
              className="space-y-3"
            >
              <textarea
                required
                rows={3}
                value={enquiryMsg}
                onChange={(e) => setEnquiryMsg(e.target.value)}
                placeholder="Ask about room availability, meal timings, or move-in flexibility..."
                className="w-full p-3.5 rounded-xl bg-[#F3FFF9] border border-[#D2E7DF] text-sm"
              />
              <button type="submit" className="w-full py-3 rounded-full bg-[#006A62] text-white text-sm font-medium cursor-pointer">
                Send enquiry
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
