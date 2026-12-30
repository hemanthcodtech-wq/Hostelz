import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  ArrowRight,
  Bell,
  Calendar,
  Check,
  CheckCircle2,
  Copy,
  Heart,
  MapPin,
  Sparkles,
  Tag,
  Ticket,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { propertyService } from '../../services/property.service';
import { useAuthStore } from '../../store/useAuthStore';
import { useAppStore } from '../../store/useAppStore';
import PropertyCard from '../../components/cards/PropertyCard';
import { PageSkeleton } from '../../components/common/StateFeedback';
import { formatINR } from '../../utils/format';

export function OffersDealsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const city = useAppStore((s) => s.city);
  const [copiedCode, setCopiedCode] = useState('');
  const [termsTarget, setTermsTarget] = useState(null);

  const offersQuery = useQuery({
    queryKey: ['offers'],
    queryFn: propertyService.listOffers,
  });

  const dealsQuery = useQuery({
    queryKey: ['properties', 'deals', city],
    queryFn: () => propertyService.search({ city, sort: 'rent_asc' }),
  });

  const saveMut = useMutation({
    mutationFn: (id) => propertyService.toggleSave(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['properties'] });
      queryClient.invalidateQueries({ queryKey: ['saved-stays'] });
    },
  });

  const handleCopy = async (code) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      toast.success(`Code ${code} copied`);
      setTimeout(() => setCopiedCode(''), 1800);
    } catch {
      toast.info(`Use code: ${code}`);
    }
  };

  const offers = (offersQuery.data?.offers || []).filter((o) => o.scope === 'ORGANIZATION');
  const coupons = (offersQuery.data?.coupons || []).filter((c) => c.scope === 'ORGANIZATION');
  const deals = dealsQuery.data?.data?.properties || [];

  return (
    <div className="bg-[#F4F8F6] min-h-full pb-24">
      <div className="max-w-[1440px] mx-auto px-0 md:px-6 lg:px-8 pt-0 md:pt-6 space-y-5">
        {/* 1. Deep Forest Green Header */}
        <header className="bg-[#06281F] text-white relative overflow-hidden pt-4 pb-5 px-5 rounded-b-[28px] md:rounded-3xl">
          <svg
            className="absolute -right-8 -top-4 w-44 h-44 text-[#2D4D42] opacity-25 pointer-events-none"
            viewBox="0 0 180 180"
            fill="none"
            aria-hidden="true"
          >
            <path d="M24 160V78L90 26L156 78V160" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M60 160V104H120V160" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>

          <div className="relative z-10 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => navigate('/')}
                aria-label="Back to Explore"
                className="w-12 h-12 rounded-full bg-[#16362C] border border-[#2D4D42] flex items-center justify-center text-white shrink-0 hover:bg-[#003732] transition cursor-pointer"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>

              <div className="flex flex-col min-w-0">
                <h1 className="font-headline text-xl font-semibold text-white truncate">
                  Offers from Hostels
                </h1>
                <p className="text-xs text-[#ABCEC0] truncate">
                  Direct offers published by hostel owners
                </p>
              </div>
            </div>

            <Link
              to="/notifications"
              aria-label="Notifications"
              className="relative w-12 h-12 rounded-full bg-[#16362C] border border-[#2D4D42] flex items-center justify-center text-white shrink-0 hover:bg-[#003732] transition md:hidden"
            >
              <Bell className="w-5 h-5" />
              <span className="absolute top-3 right-3 w-2 h-2 rounded-full bg-[#02D8B4]" />
            </Link>
          </div>
        </header>

        <div className="px-5 md:px-0 space-y-6">
          {/* A) Offer Cards */}
          <section aria-label="Available offers">
            {offersQuery.isLoading ? (
              <PageSkeleton rows={2} />
            ) : offers.length === 0 ? (
              <div className="bg-white border border-[#DEE5E1] rounded-3xl p-8 text-center space-y-2">
                <Tag className="w-8 h-8 text-[#006A62] mx-auto" />
                <h2 className="font-headline text-base font-semibold text-[#06281F]">
                  No hostel offers available right now
                </h2>
                <p className="text-xs text-[#52655F]">
                  Check back later for direct promotions published by hostel owners.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {offers.map((offer, idx) => {
                  const code =
                    offer.couponCode ||
                    coupons[idx]?.code ||
                    offer.badgeText ||
                    '';
                  return (
                    <article
                      key={offer._id}
                      className="bg-white border border-[#DEE5E1] rounded-3xl p-5 shadow-sm flex flex-col justify-between gap-3.5"
                    >
                      <div className="space-y-3.5">
                        <div className="flex items-start justify-between gap-3">
                          <div className="w-14 h-14 rounded-2xl bg-[#006A62] flex items-center justify-center text-white shrink-0">
                            <Tag className="w-7 h-7" />
                          </div>
                          <span className="h-7 px-2.5 rounded-full bg-[#E6F7F2] text-[#006A62] inline-flex items-center gap-1 shrink-0 text-[11px] font-medium">
                            <Sparkles className="w-3.5 h-3.5" />
                            <span>Active</span>
                          </span>
                        </div>

                        <div className="flex flex-col gap-1">
                          <h2 className="font-headline text-xl font-semibold text-[#06281F]">
                            {offer.title}
                          </h2>
                          <p className="text-sm text-[#52655F]">{offer.subtitle}</p>
                          {offer.minRentPaise > 0 && (
                            <p className="font-semibold text-sm text-[#006A62] tabular-nums pt-0.5">
                              Min. monthly rent {formatINR(offer.minRentPaise)}
                            </p>
                          )}
                        </div>

                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <span className="inline-flex items-center gap-1.5 text-xs text-[#52655F] tabular-nums">
                            <Calendar className="w-4 h-4 text-[#006A62]" />
                            <span>{offer.validUntilText || 'Valid till 31 Jan 2027'}</span>
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setTermsTarget({
                                title: offer.title,
                                code,
                                desc: `${offer.subtitle}${
                                  offer.minRentPaise > 0
                                    ? `. Minimum monthly rent ${formatINR(offer.minRentPaise)}.`
                                    : '.'
                                } Applicable on eligible bookings made through Hostelzzz.`,
                              })
                            }
                            className="min-h-8 px-2 font-semibold text-xs text-[#006A62] hover:underline cursor-pointer"
                          >
                            View T&amp;C
                          </button>
                        </div>
                      </div>

                      <div className="border-t border-[#DEE5E1] pt-3.5 flex flex-wrap items-center gap-2.5">
                        {code ? (
                          <button
                            type="button"
                            onClick={() => handleCopy(code)}
                            aria-label={`Copy coupon code ${code}`}
                            className="flex-1 min-w-0 min-h-12 px-3 rounded-2xl border-[1.5px] border-dashed border-[#006A62] bg-[#E6F7F2] flex items-center justify-between gap-1.5 hover:bg-[#DDF3EA] transition cursor-pointer"
                          >
                            <span className="flex items-center gap-1.5 min-w-0">
                              <Ticket className="w-4 h-4 text-[#006A62] shrink-0" />
                              <span className="font-semibold text-sm tracking-wide text-[#06281F] truncate">
                                {code}
                              </span>
                            </span>
                            {copiedCode === code ? (
                              <Check className="w-4 h-4 text-[#006A62] shrink-0" />
                            ) : (
                              <Copy className="w-4 h-4 text-[#006A62] shrink-0" />
                            )}
                          </button>
                        ) : null}

                        <Link
                          to="/explore?sort=rent_asc"
                          className="min-h-12 px-4 rounded-2xl bg-[#006A62] text-white font-semibold text-sm inline-flex items-center justify-center gap-1 shrink-0 hover:bg-[#06281F] transition"
                        >
                          <span>Find Stays</span>
                          <ArrowRight className="w-4 h-4" />
                        </Link>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          {/* B) Stays Where Offers Apply */}
          <section aria-labelledby="stays-offers-heading" className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex flex-col min-w-0">
                <h2
                  id="stays-offers-heading"
                  className="font-headline text-lg font-semibold text-[#06281F] truncate"
                >
                  Stays where offers apply
                </h2>
                <p className="text-xs text-[#52655F]">{city}</p>
              </div>
              <Link
                to="/explore?sort=rent_asc"
                className="min-h-10 px-2 text-[#006A62] font-headline font-semibold text-sm inline-flex items-center gap-1 shrink-0 hover:underline"
              >
                <span>View all</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            {dealsQuery.isLoading ? (
              <PageSkeleton rows={3} />
            ) : (
              <>
                {/* Mobile horizontal snap-scroll carousel */}
                <div className="flex md:hidden gap-4 overflow-x-auto snap-x snap-mandatory no-scrollbar -mx-5 px-5 pb-1">
                  {deals.map((p) => {
                    const rawImg = p.images?.[0]?.url || '';
                    const hasPhoto = Boolean(rawImg) && !rawImg.includes('/images/room-lakeview.jpg');
                    const applyCode = offers[0]?.badgeText || coupons[0]?.code || '';
                    return (
                      <article
                        key={p._id}
                        className="w-[260px] shrink-0 snap-start bg-white border border-[#DEE5E1] rounded-3xl overflow-hidden shadow-sm flex flex-col"
                      >
                        <div className="relative h-40 w-full bg-[#F3FFF9]">
                          {hasPhoto ? (
                            <img src={rawImg} alt={p.name} className="w-full h-40 object-cover" />
                          ) : (
                            <div className="w-full h-40 flex items-center justify-center text-xs text-[#52655F]">
                              No photo yet
                            </div>
                          )}
                          <span className="absolute top-3 left-3 h-7 px-2.5 rounded-full bg-[#06281F]/90 text-white inline-flex items-center gap-1 text-[11px] font-medium">
                            <CheckCircle2 className="w-3.5 h-3.5 text-[#02D8B4]" />
                            <span>Verified</span>
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              if (!user) return navigate('/login');
                              saveMut.mutate(p._id);
                            }}
                            aria-label={`Save ${p.name}`}
                            className="absolute top-2 right-2 w-10 h-10 rounded-full bg-white flex items-center justify-center shadow-sm cursor-pointer"
                          >
                            <Heart
                              className={`w-5 h-5 ${
                                p.isSaved ? 'fill-[#006A62] text-[#006A62]' : 'text-[#06281F]'
                              }`}
                            />
                          </button>
                        </div>

                        <Link to={`/properties/${p._id}`} className="p-4 flex flex-col gap-1.5 flex-1">
                          <h3 className="font-headline font-semibold text-base text-[#06281F] truncate">
                            {p.name}
                          </h3>
                          <div className="flex items-center gap-1 text-[#52655F] min-w-0">
                            <MapPin className="w-3.5 h-3.5 text-[#006A62] shrink-0" />
                            <span className="text-xs truncate">
                              {p.locality}, {p.city}
                            </span>
                          </div>
                          <div className="flex items-baseline gap-1 pt-0.5">
                            <span className="font-bold text-base text-[#06281F] tabular-nums">
                              {formatINR(p.startingRentPaise || p.minRentPaise)}
                            </span>
                            <span className="text-xs text-[#52655F]">/month</span>
                          </div>
                          {applyCode && (
                            <span className="self-start mt-1 px-2.5 py-1 rounded-full bg-[#E6F7F2] text-[#006A62] text-[11px] font-medium">
                              {applyCode} applies
                            </span>
                          )}
                        </Link>
                      </article>
                    );
                  })}
                </div>

                {/* Tablet/Desktop responsive grid */}
                <div className="hidden md:grid md:grid-cols-3 lg:grid-cols-4 gap-4">
                  {deals.map((p) => (
                    <PropertyCard
                      key={p._id}
                      property={p}
                      showBedsBadge
                      onToggleSave={(id) => {
                        if (!user) return navigate('/login');
                        saveMut.mutate(id);
                      }}
                    />
                  ))}
                </div>
              </>
            )}
          </section>
        </div>
      </div>

      {/* Offer Terms Bottom Sheet */}
      {termsTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-[#06281F]/60 flex items-end sm:items-center justify-center sm:p-4"
          onClick={() => setTermsTarget(null)}
        >
          <div
            className="w-full max-w-md bg-white rounded-t-[28px] sm:rounded-3xl border-t sm:border border-[#DEE5E1] p-5 pb-8 sm:pb-5 flex flex-col gap-3.5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1 rounded-full bg-[#DEE5E1] mx-auto sm:hidden" aria-hidden="true" />
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-headline text-lg font-semibold text-[#06281F]">
                {termsTarget.title}
              </h2>
              <button
                type="button"
                aria-label="Close terms"
                onClick={() => setTermsTarget(null)}
                className="w-10 h-10 rounded-full hover:bg-[#F4F8F6] flex items-center justify-center text-[#52655F] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="font-semibold text-xs text-[#006A62]">Code: {termsTarget.code}</p>
            <p className="text-sm text-[#52655F]">{termsTarget.desc}</p>
            <button
              type="button"
              onClick={() => setTermsTarget(null)}
              className="w-full min-h-12 rounded-2xl bg-[#006A62] text-white font-headline font-semibold text-sm hover:bg-[#06281F] transition cursor-pointer"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
