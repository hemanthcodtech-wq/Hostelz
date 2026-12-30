import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  BedDouble,
  Bell,
  CalendarCheck2,
  CheckCircle2,
  Clock,
  MapPin,
  Phone,
  ShieldCheck,
  Timer,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { bookingService } from '../../services/booking.service';
import { ErrorState, PageSkeleton } from '../../components/common/StateFeedback';
import {
  formatHoldCountdown,
  formatINR,
  formatISTDateTime,
  getErrorMessage,
} from '../../utils/format';

export default function MyBookingsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState('ACTIVE');
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelReason, setCancelReason] = useState('change_of_plans');
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const holdsQuery = useQuery({
    queryKey: ['holds', activeTab],
    queryFn: () => bookingService.listMyHolds(activeTab),
  });

  const cancelMutation = useMutation({
    mutationFn: ({ id, reason }) => bookingService.cancelMyHold(id, reason),
    onSuccess: () => {
      toast.success('Hold cancelled and bed released.');
      setCancelTarget(null);
      queryClient.invalidateQueries({ queryKey: ['holds'] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const holds = holdsQuery.data?.holds || [];
  const counts = holdsQuery.data?.counts || {};

  const TABS = [
    { key: 'ACTIVE', label: `Active (${counts.ACTIVE || 0})`, icon: Timer },
    { key: 'EXPIRED', label: `Expired (${counts.EXPIRED || 0})`, icon: Clock },
    { key: 'CANCELLED', label: `Cancelled (${counts.CANCELLED || 0})`, icon: XCircle },
    { key: 'JOINED', label: `Joined (${counts.JOINED || 0})`, icon: CheckCircle2 },
  ];

  const getBadgeMeta = (status) => {
    if (status === 'ACTIVE') {
      return { label: 'Bed held', cls: 'bg-[#E6F7F2] text-[#006A62]' };
    }
    if (status === 'CONVERTED') {
      return { label: 'Joined', cls: 'bg-[#E6F7F2] text-[#006A62]' };
    }
    if (status === 'EXPIRED') {
      return { label: 'Expired', cls: 'bg-[#FFF4DB] text-[#B45309]' };
    }
    return { label: 'Cancelled', cls: 'bg-rose-50 text-[#B42318]' };
  };

  return (
    <div className="bg-[#F4F8F6] min-h-full pb-24">
      <div className="max-w-[1440px] mx-auto px-0 md:px-6 lg:px-8 pt-0 md:pt-6 space-y-4">
        <header className="bg-[#06281F] text-white relative overflow-hidden pt-4 pb-5 px-5 rounded-b-[28px] md:rounded-3xl">
          <div className="relative z-10 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => navigate('/profile')}
                aria-label="Back to Profile"
                className="w-12 h-12 rounded-full bg-[#16362C] border border-[#2D4D42] flex items-center justify-center text-white shrink-0 hover:bg-[#003732] transition cursor-pointer"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>

              <div className="flex flex-col min-w-0">
                <h1 className="font-headline text-xl font-semibold text-white truncate">
                  My Holds
                </h1>
                <p className="text-xs text-[#ABCEC0] truncate">
                  Free 3-hour bed holds (counts 8 AM–9 PM IST)
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <Link
                to="/explore"
                className="hidden md:inline-flex items-center px-4 h-11 rounded-full bg-[#02D8B4] text-[#06281F] text-xs font-semibold hover:bg-[#E6F7F2] transition"
              >
                Explore Hostels
              </Link>
              <Link
                to="/notifications"
                aria-label="Notifications"
                className="relative w-12 h-12 rounded-full bg-[#16362C] border border-[#2D4D42] flex items-center justify-center text-white shrink-0 hover:bg-[#003732] transition md:hidden"
              >
                <Bell className="w-5 h-5" />
              </Link>
            </div>
          </div>
        </header>

        {/* Status Tabs */}
        <div
          role="tablist"
          aria-label="Filter holds by status"
          className="flex items-center gap-2 overflow-x-auto no-scrollbar px-5 md:px-0"
        >
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.key)}
                className={`min-h-11 px-3.5 rounded-2xl text-sm font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition cursor-pointer ${
                  active
                    ? 'bg-[#006A62] text-white'
                    : 'bg-white border border-[#DEE5E1] text-[#06281F] hover:bg-[#E6F7F2]'
                }`}
              >
                <Icon className={`w-4 h-4 ${active ? 'text-white' : 'text-[#006A62]'}`} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Holds List */}
        <div className="px-5 md:px-0">
          {holdsQuery.isLoading ? (
            <PageSkeleton rows={4} />
          ) : holdsQuery.isError ? (
            <ErrorState message="Could not load your holds." onRetry={() => holdsQuery.refetch()} />
          ) : holds.length === 0 ? (
            <section className="bg-white border border-[#DEE5E1] rounded-3xl p-8 flex flex-col items-center text-center gap-3">
              <div className="w-12 h-12 rounded-full bg-[#E6F7F2] flex items-center justify-center text-[#006A62]">
                <CalendarCheck2 className="w-6 h-6" />
              </div>
              <h2 className="font-headline font-semibold text-base text-[#06281F]">
                No {activeTab.toLowerCase()} holds
              </h2>
              <p className="text-xs text-[#52655F] max-w-xs">
                Find a verified hostel with instant hold enabled and lock your preferred bed free for 3 hours.
              </p>
              <Link
                to="/explore"
                className="min-h-11 px-5 rounded-2xl bg-[#006A62] text-white font-headline font-semibold text-sm inline-flex items-center"
              >
                Explore Hostels
              </Link>
            </section>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {holds.map((hold) => {
                const badge = getBadgeMeta(hold.status);
                const ownerPhone = hold.ownerContact?.phone || '';
                const ownerWaRaw = String(hold.ownerContact?.whatsappPhone || ownerPhone).replace(/\D/g, '');
                const waDigits = ownerWaRaw.length === 10 ? `91${ownerWaRaw}` : ownerWaRaw;
                return (
                  <article
                    key={hold._id}
                    className="bg-white border border-[#DEE5E1] rounded-3xl p-4 shadow-sm flex flex-col gap-3.5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 space-y-0.5">
                        <div className="text-[11px] font-mono text-[#52655F]">{hold.holdNumber}</div>
                        <h2 className="font-headline font-semibold text-base text-[#06281F] truncate">
                          {hold.property?.name || 'Hostel'}
                        </h2>
                        <div className="flex items-center gap-1 text-xs text-[#52655F] truncate">
                          <MapPin className="w-3.5 h-3.5 text-[#006A62] shrink-0" />
                          <span>{hold.property?.locality}, {hold.property?.city}</span>
                        </div>
                      </div>
                      <span className={`px-2.5 py-1 rounded-full text-[11px] font-semibold shrink-0 ${badge.cls}`}>
                        {badge.label}
                      </span>
                    </div>

                    {hold.status === 'ACTIVE' && (
                      <div className="rounded-2xl bg-[#06281F] text-white px-4 py-3 flex items-center justify-between gap-3">
                        <div className="text-xs text-[#ABCEC0]">
                          <div>Expires: <strong className="text-white">{formatISTDateTime(hold.expiresAt)}</strong></div>
                        </div>
                        <div className="font-headline text-sm font-semibold text-[#02D8B4] tabular-nums shrink-0">
                          {formatHoldCountdown(hold.expiresAt, nowMs)}
                        </div>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#52655F]">
                      <span className="inline-flex items-center gap-1.5">
                        <BedDouble className="w-4 h-4 text-[#006A62]" />
                        <strong className="text-[#06281F]">
                          Room {hold.room?.roomNumber || '—'} · Bed {hold.bed?.bedNumber || '—'}
                        </strong>
                      </span>
                      <span className="font-semibold text-[#06281F] tabular-nums">
                        {formatINR(hold.bed?.monthlyRentPaise)}/mo
                      </span>
                    </div>

                    <div className="border-t border-[#DEE5E1] pt-3 flex flex-wrap gap-2">
                      <Link
                        to={`/bookings/${hold._id}`}
                        className="flex-1 min-h-11 px-3 rounded-xl border border-[#DEE5E1] text-[#06281F] text-xs font-semibold inline-flex items-center justify-center hover:bg-[#F4F8F6]"
                      >
                        Details
                      </Link>
                      {hold.status === 'ACTIVE' && ownerPhone && (
                        <a
                          href={`tel:${ownerPhone}`}
                          className="min-h-11 px-3 rounded-xl bg-[#06281F] text-white text-xs font-semibold inline-flex items-center justify-center gap-1"
                        >
                          <Phone className="w-3.5 h-3.5 text-[#02D8B4]" /> Call
                        </a>
                      )}
                      {hold.status === 'ACTIVE' && waDigits && (
                        <a
                          href={`https://wa.me/${waDigits}?text=${encodeURIComponent(`Hi, checking on my hold ${hold.holdNumber} at ${hold.property?.name}.`)}`}
                          target="_blank"
                          rel="noreferrer"
                          className="min-h-11 px-3 rounded-xl bg-[#E6F7F2] text-[#006A62] text-xs font-semibold inline-flex items-center justify-center gap-1"
                        >
                          <ShieldCheck className="w-3.5 h-3.5" /> WhatsApp
                        </a>
                      )}
                      {hold.status === 'ACTIVE' && (
                        <button
                          type="button"
                          onClick={() => {
                            setCancelTarget(hold);
                            setCancelReason('change_of_plans');
                          }}
                          className="min-h-11 px-3 rounded-xl border border-[#B42318] text-[#B42318] text-xs font-semibold inline-flex items-center justify-center hover:bg-rose-50 cursor-pointer"
                        >
                          Cancel hold
                        </button>
                      )}
                      {hold.status === 'CONVERTED' && (
                        <Link
                          to="/my-stay"
                          className="flex-1 min-h-11 px-3 rounded-xl bg-[#006A62] text-white text-xs font-semibold inline-flex items-center justify-center"
                        >
                          Open My Stay
                        </Link>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Cancel Hold Sheet */}
      {cancelTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-[#06281F]/60 flex items-end sm:items-center justify-center sm:p-4"
          onClick={() => setCancelTarget(null)}
        >
          <div
            className="w-full max-w-md bg-white rounded-t-[28px] sm:rounded-3xl border-t sm:border border-[#DEE5E1] p-5 pb-8 sm:pb-6 flex flex-col gap-4 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex flex-col gap-1">
              <h2 className="font-headline text-lg font-semibold text-[#06281F]">Cancel hold?</h2>
              <p className="text-xs text-[#52655F]">
                Bed {cancelTarget.bed?.bedNumber || ''} at {cancelTarget.property?.name} will be released immediately.
              </p>
            </div>

            <select
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              className="w-full min-h-12 rounded-2xl border border-[#DEE5E1] bg-[#F4F8F6] px-3.5 text-sm text-[#06281F]"
            >
              <option value="change_of_plans">Change of plans</option>
              <option value="found_another_stay">Found another hostel</option>
              <option value="date_mismatch">Move-in timing changed</option>
              <option value="other">Other</option>
            </select>

            <div className="flex items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setCancelTarget(null)}
                className="flex-1 min-h-12 rounded-2xl border border-[#DEE5E1] bg-white text-[#06281F] font-headline font-semibold text-sm cursor-pointer"
              >
                Keep hold
              </button>
              <button
                type="button"
                disabled={cancelMutation.isPending}
                onClick={() =>
                  cancelMutation.mutate({ id: cancelTarget._id, reason: cancelReason })
                }
                className="flex-1 min-h-12 rounded-2xl bg-[#B42318] text-white font-headline font-semibold text-sm cursor-pointer disabled:opacity-60"
              >
                {cancelMutation.isPending ? 'Cancelling...' : 'Confirm Cancel'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
