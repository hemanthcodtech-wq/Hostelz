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
  Gift,
  Heart,
  MapPin,
  Share2,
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

  const offers = offersQuery.data?.offers || [];
  const coupons = offersQuery.data?.coupons || [];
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
                  Offers &amp; Deals
                </h1>
                <p className="text-xs text-[#ABCEC0] truncate">
                  Offers available for your account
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
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {offers.map((offer, idx) => {
                  const code =
                    offer.couponCode ||
                    coupons[idx]?.code ||
                    offer.badgeText ||
                    coupons[0]?.code ||
                    'FIRST1000';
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
                    const img = p.images?.[0]?.url || '/images/room-lakeview.jpg';
                    const applyCode = offers[0]?.badgeText || coupons[0]?.code || 'FIRST1000';
                    return (
                      <article
                        key={p._id}
                        className="w-[260px] shrink-0 snap-start bg-white border border-[#DEE5E1] rounded-3xl overflow-hidden shadow-sm flex flex-col"
                      >
                        <div className="relative h-40 w-full">
                          <img src={img} alt={p.name} className="w-full h-40 object-cover" />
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
                          <span className="self-start mt-1 px-2.5 py-1 rounded-full bg-[#E6F7F2] text-[#006A62] text-[11px] font-medium">
                            {applyCode} applies
                          </span>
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

export function ReferAndEarnPage() {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const referralCode = user?.referralCode || 'AARAV2026';
  const [copied, setCopied] = useState(false);
  const [termsOpen, setTermsOpen] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(referralCode);
      setCopied(true);
      toast.success('Code copied');
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.info(`Share code: ${referralCode}`);
    }
  };

  const handleShare = async () => {
    const shareText = `Join me on Hostelzzz! Use my code ${referralCode} to get ₹500 off your first booking.`;
    if (navigator.share) {
      try {
        await navigator.share({ title: 'Hostelzzz Invite', text: shareText, url: window.location.origin });
        return;
      } catch {
        // user cancelled native share
      }
    }
    handleCopy();
  };

  return (
    <div className="bg-[#F4F8F6] min-h-full pb-24">
      <div className="max-w-5xl mx-auto px-0 md:px-6 pt-0 md:pt-6 space-y-4">
        {/* 1. Deep Forest Header */}
        <header className="bg-[#06281F] text-white pt-4 pb-5 px-5 rounded-b-[28px] md:rounded-3xl">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => navigate('/profile')}
                aria-label="Back to Profile"
                className="w-12 h-12 rounded-full bg-[#16362C] border border-[#2D4D42] flex items-center justify-center text-white shrink-0 hover:bg-[#003732] transition cursor-pointer"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              <h1 className="font-headline text-xl font-semibold text-white truncate">
                Refer &amp; Earn
              </h1>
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

        <div className="px-5 md:px-0 grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* LEFT: Reward Hero Card + How It Works */}
          <div className="lg:col-span-6 space-y-4">
            <section className="bg-[#16362C] border border-[#2D4D42] rounded-3xl p-5 text-white flex flex-col gap-3.5">
              <span className="h-7 px-3 rounded-full bg-[#06281F] text-[#02D8B4] inline-flex items-center gap-1.5 self-start text-xs font-medium">
                <Gift className="w-3.5 h-3.5" />
                <span>Hostelzzz Rewards</span>
              </span>

              <h2 className="font-headline text-xl font-semibold text-white">
                Invite friends, earn ₹500 Stay Credits
              </h2>

              <ul className="flex flex-col gap-2 text-sm text-[#E6F7F2]">
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#02D8B4] shrink-0 mt-0.5" />
                  <span>Your friend gets ₹500 off their first booking</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#02D8B4] shrink-0 mt-0.5" />
                  <span>You get ₹500 Stay Credits once their stay is confirmed</span>
                </li>
              </ul>

              <div className="bg-[#06281F] border border-[#2D4D42] rounded-2xl p-4 flex flex-col gap-3">
                <div className="flex flex-col gap-0.5">
                  <span className="text-xs font-semibold text-[#ABCEC0]">Your invite code</span>
                  <p className="font-bold text-[26px] leading-tight text-[#02D8B4] tabular-nums tracking-[2px]">
                    {referralCode}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="min-h-12 rounded-2xl bg-white text-[#06281F] text-sm font-medium inline-flex items-center justify-center gap-1.5 hover:bg-[#E6F7F2] transition cursor-pointer"
                  >
                    {copied ? <Check className="w-4 h-4 text-[#006A62]" /> : <Copy className="w-4 h-4" />}
                    <span>{copied ? 'Copied' : 'Copy code'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleShare}
                    className="min-h-12 rounded-2xl bg-[#006A62] text-white text-sm font-medium inline-flex items-center justify-center gap-1.5 hover:bg-[#008B80] transition cursor-pointer"
                  >
                    <Share2 className="w-4 h-4" />
                    <span>Share invite</span>
                  </button>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setTermsOpen(true)}
                className="inline-flex items-center gap-0.5 self-start text-xs text-[#E6F7F2] underline hover:text-white cursor-pointer"
              >
                <span>Terms &amp; conditions apply</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </section>

            {/* How It Works */}
            <section className="bg-white border border-[#DEE5E1] rounded-3xl p-5 flex flex-col gap-4">
              <h2 className="font-headline font-semibold text-lg text-[#06281F]">How it works</h2>
              <ol className="flex flex-col">
                {[
                  { n: '1', title: 'Share your code', desc: 'Send your code or link to friends looking for a hostel, PG or co-living space.' },
                  { n: '2', title: 'Friend books a bed', desc: 'They apply your code at checkout and get ₹500 off their first booking.' },
                  { n: '3', title: 'You earn Stay Credits', desc: '₹500 is added to your Stay Credits once their stay is confirmed.' },
                ].map((s, idx) => (
                  <li key={s.n} className="flex gap-3.5">
                    <div className="flex flex-col items-center shrink-0">
                      <span className="w-8 h-8 rounded-full bg-[#006A62] text-white text-xs font-semibold flex items-center justify-center">
                        {s.n}
                      </span>
                      {idx < 2 && <span className="w-0.5 flex-1 bg-[#DEE5E1] my-1" />}
                    </div>
                    <div className={idx < 2 ? 'pb-4' : ''}>
                      <h3 className="font-headline font-semibold text-sm text-[#06281F]">{s.title}</h3>
                      <p className="text-xs text-[#52655F] mt-0.5">{s.desc}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </section>
          </div>

          {/* RIGHT: Your Referrals */}
          <div className="lg:col-span-6">
            <section className="bg-white border border-[#DEE5E1] rounded-3xl p-4 sm:p-5 flex flex-col gap-3.5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-headline font-semibold text-lg text-[#06281F]">Your referrals</h2>
                <span className="inline-flex items-center gap-0.5 text-xs font-medium text-[#006A62]">
                  <span>View all</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="bg-[#E6F7F2] rounded-2xl p-3 flex flex-col gap-0.5">
                  <span className="text-xs text-[#52655F]">Invited</span>
                  <span className="font-bold text-xl text-[#06281F] tabular-nums">3</span>
                </div>
                <div className="bg-[#E6F7F2] rounded-2xl p-3 flex flex-col gap-0.5">
                  <span className="text-xs text-[#52655F]">Booked</span>
                  <span className="font-bold text-xl text-[#06281F] tabular-nums">2</span>
                </div>
                <div className="bg-[#E6F7F2] rounded-2xl p-3 flex flex-col gap-0.5">
                  <span className="text-xs text-[#52655F]">Credited</span>
                  <span className="font-bold text-xl text-[#06281F] tabular-nums">₹500</span>
                </div>
                <div className="bg-[#F4F8F6] border border-[#DEE5E1] rounded-2xl p-3 flex flex-col gap-0.5">
                  <span className="text-xs text-[#52655F]">Pending</span>
                  <span className="font-bold text-xl text-[#06281F] tabular-nums">₹500</span>
                </div>
              </div>

              <Link
                to="/my-stay/payments"
                className="border-t border-b border-[#DEE5E1] py-2.5 flex items-center justify-between gap-2 text-[#006A62] text-xs font-semibold hover:underline"
              >
                <span>Stay Credits balance: ₹500</span>
                <ArrowRight className="w-4 h-4" />
              </Link>

              <ul className="divide-y divide-[#DEE5E1]">
                <li className="py-3 first:pt-1 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-10 h-10 rounded-full bg-[#E6F7F2] text-[#006A62] text-xs font-semibold flex items-center justify-center shrink-0">
                      RK
                    </span>
                    <div className="min-w-0">
                      <p className="font-semibold text-sm text-[#06281F] truncate">Rahul K.</p>
                      <p className="text-xs text-[#52655F] truncate">Booked Lakeview Hostel · 18 Dec 2026</p>
                    </div>
                  </div>
                  <span
                    style={{ backgroundColor: '#FFF4DB', color: '#79510E' }}
                    className="px-2.5 py-1 rounded-full text-[11px] font-medium shrink-0"
                  >
                    Credit pending
                  </span>
                </li>

                <li className="py-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-10 h-10 rounded-full bg-[#E6F7F2] text-[#006A62] text-xs font-semibold flex items-center justify-center shrink-0">
                      SM
                    </span>
                    <div className="min-w-0">
                      <p className="font-semibold text-sm text-[#06281F] truncate">Sneha M.</p>
                      <p className="text-xs text-[#52655F] truncate">Stay confirmed · 02 Dec 2026</p>
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-[#E6F7F2] text-[#006A62] text-[11px] font-medium shrink-0">
                    ₹500 credited
                  </span>
                </li>

                <li className="py-3 last:pb-1 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-10 h-10 rounded-full bg-[#E6F7F2] text-[#006A62] text-xs font-semibold flex items-center justify-center shrink-0">
                      VP
                    </span>
                    <div className="min-w-0">
                      <p className="font-semibold text-sm text-[#06281F] truncate">Vikram P.</p>
                      <p className="text-xs text-[#52655F] truncate">Signed up, no booking yet · 28 Nov 2026</p>
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-[#F4F8F6] border border-[#DEE5E1] text-[#52655F] text-[11px] font-medium shrink-0">
                    Joined
                  </span>
                </li>
              </ul>
            </section>
          </div>
        </div>
      </div>

      {/* Referral Terms Bottom Sheet */}
      {termsOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-[#06281F]/60 flex items-end sm:items-center justify-center sm:p-4"
          onClick={() => setTermsOpen(false)}
        >
          <div
            className="w-full max-w-md bg-white rounded-t-[28px] sm:rounded-3xl border-t sm:border border-[#DEE5E1] p-5 pb-8 sm:pb-5 flex flex-col gap-3.5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1 rounded-full bg-[#DEE5E1] mx-auto sm:hidden" aria-hidden="true" />
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-headline text-lg font-semibold text-[#06281F]">
                Referral terms &amp; conditions
              </h2>
              <button
                type="button"
                aria-label="Close referral terms"
                onClick={() => setTermsOpen(false)}
                className="w-10 h-10 rounded-full flex items-center justify-center text-[#52655F] hover:bg-[#F4F8F6] shrink-0 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <ul className="flex flex-col gap-2 text-sm text-[#52655F] list-disc pl-5">
              <li>Credits valid for 6 months from credit date.</li>
              <li>Your friend must be a new Hostelzzz user and apply your code before checkout.</li>
              <li>Stay Credits are released once the referred resident&apos;s stay is confirmed and first rent is settled.</li>
              <li>Self-referrals and duplicate accounts are not eligible.</li>
            </ul>
            <button
              type="button"
              onClick={() => setTermsOpen(false)}
              className="w-full min-h-12 rounded-2xl bg-[#006A62] text-white font-semibold text-sm hover:bg-[#06281F] transition cursor-pointer"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
