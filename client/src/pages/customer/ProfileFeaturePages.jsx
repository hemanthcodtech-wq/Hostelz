import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowRight,
  BadgePercent,
  Check,
  Copy,
  Gift,
  Share2,
  Sparkles,
  Tag,
  Ticket,
  Users,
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
      toast.success(`Promo code ${code} copied!`);
      setTimeout(() => setCopiedCode(''), 2000);
    } catch {
      toast.info(`Use code: ${code}`);
    }
  };

  const offers = offersQuery.data?.offers || [];
  const coupons = offersQuery.data?.coupons || [];
  const deals = dealsQuery.data?.data?.properties || [];

  return (
    <div className="bg-[#F7FAFC] min-h-full">
      <div className="max-w-[1440px] mx-auto px-4 md:px-6 lg:px-8 pt-2 md:pt-8 space-y-6">
        <div className="hidden md:flex items-center justify-between">
          <div>
            <h1 className="font-heading text-2xl font-extrabold text-[#101820] flex items-center gap-2">
              <Tag className="w-6 h-6 text-[#19B84B]" /> Offers & Deals
            </h1>
            <p className="text-sm text-[#64748B]">Exclusive Hostelzzz promos, zero-brokerage discounts & coupon codes</p>
          </div>
          <Link to="/explore?sort=rent_asc" className="px-4 py-2 rounded-xl hz-primary-gradient text-white text-xs font-bold">
            Explore All Deals →
          </Link>
        </div>

        {/* Highlight Promo Coupons */}
        {offersQuery.isLoading ? (
          <PageSkeleton rows={2} />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {offers.map((offer) => {
              const code = offer.badgeText || coupons[0]?.code || 'HOSTELZZZ';
              return (
                <div
                  key={offer._id}
                  className="hz-card p-5 bg-gradient-to-br from-[#EAF9F6] via-white to-[#F0FDF4] border border-[#00CFC1]/40 flex flex-col justify-between gap-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <div className="w-11 h-11 rounded-2xl hz-primary-gradient text-white flex items-center justify-center shrink-0 shadow-sm">
                        <BadgePercent className="w-6 h-6" />
                      </div>
                      <div>
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#DCFCE7] text-[#15803D] text-[10px] font-bold">
                          <Sparkles className="w-3 h-3" /> Active Offer
                        </span>
                        <h2 className="font-heading font-extrabold text-lg text-[#063B49] mt-1">{offer.title}</h2>
                        <p className="text-xs text-[#64748B] mt-0.5">{offer.subtitle}</p>
                        {offer.minRentPaise > 0 && (
                          <p className="text-[11px] text-[#007F80] font-semibold mt-1">
                            Valid on monthly stays {formatINR(offer.minRentPaise)}+
                          </p>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-3 pt-2 border-t border-emerald-100">
                    <button
                      type="button"
                      onClick={() => handleCopy(code)}
                      className="px-3.5 py-2 rounded-xl bg-white border border-dashed border-[#007F80] text-xs font-mono font-bold text-[#063B49] inline-flex items-center gap-2 hover:bg-[#EAF9F6] cursor-pointer"
                    >
                      <Ticket className="w-3.5 h-3.5 text-[#19B84B]" />
                      {code}
                      {copiedCode === code ? <Check className="w-3.5 h-3.5 text-[#19B84B]" /> : <Copy className="w-3.5 h-3.5 text-[#64748B]" />}
                    </button>

                    <button
                      type="button"
                      onClick={() => navigate('/explore')}
                      className="px-4 py-2 rounded-xl bg-[#063B49] text-white text-xs font-bold inline-flex items-center gap-1 hover:bg-[#007F80] transition cursor-pointer"
                    >
                      Book Now <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Best Deal Stays */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-heading text-lg font-extrabold text-[#101820]">Best Value Stays in {city}</h2>
            <Link to="/explore?sort=rent_asc" className="text-xs font-bold text-[#007F80] hover:underline">
              View All →
            </Link>
          </div>
          {dealsQuery.isLoading ? (
            <PageSkeleton rows={3} />
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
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
          )}
        </section>
      </div>
    </div>
  );
}

export function ReferAndEarnPage() {
  const user = useAuthStore((s) => s.user);
  const referralCode = user?.referralCode || 'HOSTEL500';
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(referralCode);
      setCopied(true);
      toast.success('Referral code copied to clipboard!');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.info(`Share code: ${referralCode}`);
    }
  };

  const handleShare = async () => {
    const shareText = `Book your next hostel or PG with Hostelzzz and get ₹500 OFF your first booking using my referral code ${referralCode}!`;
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
    <div className="bg-[#F7FAFC] min-h-full">
      <div className="max-w-4xl mx-auto px-4 md:px-6 pt-2 md:pt-8 space-y-6">
        <div className="hz-header-gradient text-white rounded-[24px] p-6 sm:p-8 shadow-md relative overflow-hidden">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 relative z-10">
            <div className="space-y-2 max-w-lg">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-[#A3E635] text-xs font-bold">
                <Gift className="w-3.5 h-3.5" /> Hostelzzz Rewards
              </span>
              <h1 className="font-heading text-2xl sm:text-3xl font-extrabold">
                Invite Friends, Earn ₹500 Stay Credits
              </h1>
              <p className="text-xs sm:text-sm text-white/85 leading-relaxed">
                Share your invite code with college friends or colleagues moving to a new city. They get ₹500 off their first bed booking, and you earn ₹500 rent credit once they check in!
              </p>
            </div>
            <div className="w-20 h-20 rounded-3xl bg-white/15 backdrop-blur-xs flex items-center justify-center shrink-0">
              <Users className="w-10 h-10 text-[#A3E635]" />
            </div>
          </div>

          <div className="mt-6 bg-white/10 border border-white/20 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-[11px] uppercase tracking-wider text-white/75 font-semibold">Your Personal Code</div>
              <div className="font-heading text-2xl font-extrabold tracking-widest text-[#A3E635]">{referralCode}</div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopy}
                className="px-4 py-2.5 rounded-xl bg-white text-[#063B49] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                {copied ? <Check className="w-4 h-4 text-[#19B84B]" /> : <Copy className="w-4 h-4" />}
                {copied ? 'Copied' : 'Copy Code'}
              </button>
              <button
                type="button"
                onClick={handleShare}
                className="px-4 py-2.5 rounded-xl hz-primary-gradient text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-md cursor-pointer"
              >
                <Share2 className="w-4 h-4" /> Share Invite
              </button>
            </div>
          </div>
        </div>

        {/* How It Works */}
        <div className="hz-card p-5 space-y-4">
          <h2 className="font-heading font-bold text-lg text-[#101820]">How Refer & Earn Works</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {[
              { step: '01', title: 'Share Your Code', desc: 'Send your code to friends looking for Hostels, PGs, or Co-Living.' },
              { step: '02', title: 'Friend Books a Bed', desc: 'Your friend applies your code during bed booking and gets ₹500 OFF.' },
              { step: '03', title: 'Receive Rent Credit', desc: '₹500 unlocks automatically in your Stay Credits on check-in.' },
            ].map((s) => (
              <div key={s.step} className="p-4 rounded-2xl bg-[#F7FAFC] border border-slate-100">
                <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#DCFCE7] text-[#15803D] text-xs font-extrabold">
                  Step {s.step}
                </span>
                <h3 className="font-heading font-bold text-sm text-[#063B49] mt-2">{s.title}</h3>
                <p className="text-xs text-[#64748B] mt-1 leading-relaxed">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
