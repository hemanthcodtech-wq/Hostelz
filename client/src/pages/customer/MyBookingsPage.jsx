import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  BedDouble,
  Bell,
  Calendar,
  CalendarCheck2,
  CalendarRange,
  Check,
  CheckCircle2,
  Clock,
  Headphones,
  MapPin,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { bookingService } from '../../services/booking.service';
import { ErrorState, PageSkeleton } from '../../components/common/StateFeedback';
import { formatDateIN, formatINR, getErrorMessage } from '../../utils/format';

export default function MyBookingsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState('ALL');
  const [rescheduleTarget, setRescheduleTarget] = useState(null);
  const [newMoveInDate, setNewMoveInDate] = useState('');
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelReason, setCancelReason] = useState('change_of_plans');

  const bookingsQuery = useQuery({
    queryKey: ['bookings', activeTab],
    queryFn: () => bookingService.listMine(activeTab),
  });

  const cancelMutation = useMutation({
    mutationFn: ({ id, reason }) => bookingService.cancel(id, reason),
    onSuccess: () => {
      toast.success('Cancellation request submitted and bed released.');
      setCancelTarget(null);
      queryClient.invalidateQueries({ queryKey: ['bookings'] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const rescheduleMutation = useMutation({
    mutationFn: ({ id, moveInDate }) => bookingService.reschedule(id, moveInDate),
    onSuccess: () => {
      toast.success('Move-in date rescheduled.');
      setRescheduleTarget(null);
      queryClient.invalidateQueries({ queryKey: ['bookings'] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const bookings = bookingsQuery.data?.bookings || [];
  const counts = bookingsQuery.data?.counts || {};

  const TABS = [
    { key: 'ALL', label: `All Bookings (${counts.ALL || 0})`, icon: CalendarCheck2 },
    { key: 'UPCOMING', label: `Upcoming (${counts.UPCOMING || 0})`, icon: Clock },
    { key: 'ONGOING', label: `Ongoing (${counts.ONGOING || 0})`, icon: BedDouble },
    { key: 'COMPLETED', label: `Completed (${counts.COMPLETED || 0})`, icon: CheckCircle2 },
    { key: 'CANCELLED', label: counts.CANCELLED ? `Cancelled (${counts.CANCELLED})` : 'Cancelled', icon: XCircle },
  ];

  const getBadgeMeta = (b) => {
    if (b.status === 'CHECKED_IN') {
      return {
        tag: 'Ongoing',
        TagIcon: BedDouble,
        tagStyle: { backgroundColor: '#FFF4DB', color: '#79510E' },
        tagCls: '',
        statusText: 'Active Stay',
        statusCls: 'bg-[#E6F7F2] text-[#006A62]',
      };
    }
    if (b.status === 'CONFIRMED') {
      return {
        tag: 'Upcoming',
        TagIcon: Calendar,
        tagStyle: undefined,
        tagCls: 'bg-[#E6F7F2] text-[#006A62]',
        statusText: 'Confirmed',
        statusCls: 'bg-[#E6F7F2] text-[#006A62]',
      };
    }
    if (b.status === 'APPROVED') {
      return {
        tag: 'Upcoming',
        TagIcon: Calendar,
        tagStyle: undefined,
        tagCls: 'bg-[#E6F7F2] text-[#006A62]',
        statusText: 'Approved',
        statusCls: 'bg-[#E6F7F2] text-[#006A62]',
      };
    }
    if (b.status === 'COMPLETED') {
      return {
        tag: 'Completed',
        TagIcon: Check,
        tagStyle: undefined,
        tagCls: 'bg-white text-[#52655F] border border-[#DEE5E1]',
        statusText: 'Completed',
        statusCls: 'bg-[#F4F8F6] text-[#52655F] border border-[#DEE5E1]',
      };
    }
    if (['PENDING_APPROVAL', 'HOLD'].includes(b.status)) {
      return {
        tag: 'Pending',
        TagIcon: Clock,
        tagStyle: { backgroundColor: '#FFF4DB', color: '#B45309' },
        tagCls: '',
        statusText: 'Pending',
        statusCls: 'bg-[#FFF4DB] text-[#B45309]',
      };
    }
    return {
      tag: b.status === 'CANCELLED' ? 'Cancelled' : b.status,
      TagIcon: XCircle,
      tagStyle: undefined,
      tagCls: 'bg-rose-50 text-[#B42318] border border-rose-200',
      statusText: b.status === 'CANCELLED' ? 'Cancelled' : b.status,
      statusCls: 'bg-rose-50 text-[#B42318]',
    };
  };

  return (
    <div className="bg-[#F4F8F6] min-h-full pb-24">
      <div className="max-w-[1440px] mx-auto px-0 md:px-6 lg:px-8 pt-0 md:pt-6 space-y-4">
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
                onClick={() => navigate('/profile')}
                aria-label="Back to Profile"
                className="w-12 h-12 rounded-full bg-[#16362C] border border-[#2D4D42] flex items-center justify-center text-white shrink-0 hover:bg-[#003732] transition cursor-pointer"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>

              <div className="flex flex-col min-w-0">
                <h1 className="font-headline text-xl font-semibold text-white truncate">
                  My Bookings
                </h1>
                <p className="text-xs text-[#ABCEC0] truncate">Track and manage your stays</p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <Link
                to="/explore"
                className="hidden md:inline-flex items-center px-4 h-11 rounded-full bg-[#02D8B4] text-[#06281F] text-xs font-semibold hover:bg-[#E6F7F2] transition"
              >
                + Book New Stay
              </Link>
              <Link
                to="/notifications"
                aria-label="Notifications"
                className="relative w-12 h-12 rounded-full bg-[#16362C] border border-[#2D4D42] flex items-center justify-center text-white shrink-0 hover:bg-[#003732] transition md:hidden"
              >
                <Bell className="w-5 h-5" />
                <span className="absolute top-3 right-3 w-2 h-2 rounded-full bg-[#02D8B4]" />
              </Link>
            </div>
          </div>
        </header>

        {/* 2. Status Filter Chips */}
        <div
          role="tablist"
          aria-label="Filter bookings by status"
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

        {/* 3. Bookings List */}
        <div className="px-5 md:px-0">
          {bookingsQuery.isLoading ? (
            <PageSkeleton rows={4} />
          ) : bookingsQuery.isError ? (
            <ErrorState message="Could not load your bookings." onRetry={() => bookingsQuery.refetch()} />
          ) : bookings.length === 0 ? (
            <section className="bg-white border border-[#DEE5E1] rounded-3xl p-8 flex flex-col items-center text-center gap-3">
              <div className="w-12 h-12 rounded-full bg-[#E6F7F2] flex items-center justify-center text-[#006A62]">
                <CalendarCheck2 className="w-6 h-6" />
              </div>
              <h2 className="font-headline font-semibold text-base text-[#06281F]">
                {activeTab === 'ALL'
                  ? 'No bookings yet'
                  : `No ${activeTab.toLowerCase()} bookings`}
              </h2>
              <p className="text-xs text-[#52655F] max-w-xs">
                Explore verified hostels, PGs &amp; co-living spaces to book your bed.
              </p>
              <button
                type="button"
                onClick={() =>
                  activeTab === 'ALL' ? navigate('/explore') : setActiveTab('ALL')
                }
                className="min-h-11 px-5 rounded-2xl text-[#006A62] font-headline font-semibold text-sm hover:bg-[#E6F7F2] transition cursor-pointer"
              >
                {activeTab === 'ALL' ? 'Explore Stays' : 'View all bookings'}
              </button>
            </section>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {bookings.map((b) => {
                const meta = getBadgeMeta(b);
                const TagIcon = meta.TagIcon;
                const rawImg = b.property?.images?.[0]?.url || '';
                const hasPhoto = Boolean(rawImg) && !rawImg.includes('/images/room-lakeview.jpg');

                return (
                  <article
                    key={b._id}
                    className="bg-white border border-[#DEE5E1] rounded-3xl p-4 shadow-sm flex flex-col gap-3.5"
                  >
                    <div className="flex items-start gap-3">
                      {/* Thumbnail + Phase Tag */}
                      <div className="relative w-28 h-24 rounded-2xl overflow-hidden shrink-0 border border-[#DEE5E1] bg-[#F3FFF9]">
                        {hasPhoto ? (
                          <img
                            src={rawImg}
                            alt={b.property?.name}
                            className="w-28 h-24 object-cover"
                          />
                        ) : (
                          <div className="w-28 h-24 flex items-center justify-center text-[11px] text-[#52655F]">
                            No photo yet
                          </div>
                        )}
                        <span
                          style={meta.tagStyle}
                          className={`absolute top-1.5 left-1.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium ${meta.tagCls}`}
                        >
                          <TagIcon className="w-3 h-3" />
                          <span>{meta.tag}</span>
                        </span>
                      </div>

                      {/* Property Info & Price */}
                      <div className="flex-1 min-w-0 flex flex-col justify-between min-h-24 gap-1.5">
                        <div className="flex flex-col gap-0.5 min-w-0">
                          <h2 className="font-headline font-semibold text-base text-[#06281F] truncate">
                            {b.property?.name}
                          </h2>
                          <div className="flex items-center gap-1 text-[#52655F] min-w-0">
                            <MapPin className="w-3.5 h-3.5 text-[#006A62] shrink-0" />
                            <span className="text-xs truncate">
                              {b.property?.locality}, {b.property?.city}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center justify-between flex-wrap gap-1.5 pt-1">
                          <span
                            className={`h-7 px-2 rounded-full inline-flex items-center gap-1 shrink-0 text-[11px] font-medium ${meta.statusCls}`}
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>{meta.statusText}</span>
                          </span>
                          {b.status !== 'COMPLETED' && (
                            <div className="flex items-baseline gap-0.5 shrink-0">
                              <span className="font-bold text-base text-[#06281F] tabular-nums whitespace-nowrap">
                                {formatINR(b.pricing?.monthlyRentPaise)}
                              </span>
                              <span className="text-xs text-[#52655F] whitespace-nowrap">/mo</span>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Detail Rows */}
                    <div className="flex flex-col gap-1.5 pt-0.5 text-sm">
                      {b.status !== 'COMPLETED' ? (
                        <>
                          <div className="flex items-center gap-2">
                            <BedDouble className="w-4 h-4 text-[#006A62] shrink-0" />
                            <span className="text-[#52655F]">Bed:</span>
                            <span className="font-semibold text-[#06281F] truncate">
                              {b.bed?.bedNumber || 'TBD'} | Room: {b.room?.roomNumber || 'TBD'}
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <Calendar className="w-4 h-4 text-[#006A62] shrink-0" />
                            <span className="text-[#52655F]">
                              {b.status === 'CHECKED_IN' ? 'Check-in:' : 'Move-in:'}
                            </span>
                            <span className="font-semibold text-[#06281F]">
                              {formatDateIN(b.checkedInAt || b.moveInDate)}
                            </span>
                          </div>
                        </>
                      ) : (
                        <div className="flex items-center gap-2">
                          <CalendarRange className="w-4 h-4 text-[#006A62] shrink-0" />
                          <span className="text-[#52655F]">Stay period:</span>
                          <span className="font-semibold text-[#06281F]">
                            {formatDateIN(b.checkedInAt || b.moveInDate)} –{' '}
                            {formatDateIN(b.completedAt)}
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Action Row */}
                    {b.status === 'CHECKED_IN' && (
                      <div className="border-t border-[#DEE5E1] pt-3 grid grid-cols-3 gap-2">
                        <Link
                          to="/my-stay"
                          className="min-h-12 px-2 rounded-2xl border border-[#006A62] text-[#006A62] font-headline font-semibold text-xs flex items-center justify-center hover:bg-[#E6F7F2] transition"
                        >
                          <span className="truncate">My Stay</span>
                        </Link>
                        <Link
                          to="/my-stay/payments"
                          className="min-h-12 px-2 rounded-2xl bg-[#006A62] text-white font-headline font-semibold text-xs flex items-center justify-center hover:bg-[#06281F] transition"
                        >
                          <span className="truncate">Pay Rent</span>
                        </Link>
                        <Link
                          to="/my-stay/complaints"
                          className="min-h-12 px-2 rounded-2xl border border-[#006A62] text-[#006A62] font-headline font-semibold text-xs flex items-center justify-center gap-1 hover:bg-[#E6F7F2] transition"
                        >
                          <Headphones className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">Issue</span>
                        </Link>
                      </div>
                    )}

                    {['PENDING_APPROVAL', 'HOLD', 'APPROVED', 'CONFIRMED'].includes(b.status) && (
                      <div className="border-t border-[#DEE5E1] pt-3 grid grid-cols-3 gap-2">
                        <Link
                          to={`/bookings/${b._id}`}
                          className="min-h-12 px-2 rounded-2xl border border-[#DEE5E1] text-[#06281F] font-headline font-semibold text-xs flex items-center justify-center hover:bg-[#F4F8F6] transition"
                        >
                          <span className="truncate">Details</span>
                        </Link>
                        <button
                          type="button"
                          onClick={() => {
                            setRescheduleTarget(b);
                            setNewMoveInDate(new Date(b.moveInDate).toISOString().slice(0, 10));
                          }}
                          className="min-h-12 px-2 rounded-2xl border border-[#DEE5E1] text-[#06281F] font-headline font-semibold text-xs flex items-center justify-center hover:bg-[#F4F8F6] transition cursor-pointer"
                        >
                          <span className="truncate">Reschedule</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setCancelTarget(b);
                            setCancelReason('change_of_plans');
                          }}
                          className="min-h-12 px-2 rounded-2xl border border-[#B42318] text-[#B42318] font-headline font-semibold text-xs flex items-center justify-center hover:bg-[#F4F8F6] transition cursor-pointer"
                        >
                          <span className="truncate">Cancel</span>
                        </button>
                      </div>
                    )}

                    {b.status === 'COMPLETED' && (
                      <div className="border-t border-[#DEE5E1] pt-3 grid grid-cols-2 gap-2">
                        <Link
                          to={`/bookings/${b._id}`}
                          className="min-h-12 px-3 rounded-2xl border border-[#DEE5E1] text-[#06281F] font-headline font-semibold text-xs flex items-center justify-center hover:bg-[#F4F8F6] transition"
                        >
                          <span>View History</span>
                        </Link>
                        <Link
                          to={b.property?._id ? `/properties/${b.property._id}` : '/explore'}
                          className="min-h-12 px-3 rounded-2xl bg-[#006A62] text-white font-headline font-semibold text-xs flex items-center justify-center hover:bg-[#06281F] transition"
                        >
                          <span>Book Again</span>
                        </Link>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Cancel Booking Bottom Sheet */}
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
            <div className="w-10 h-1 rounded-full bg-[#DEE5E1] mx-auto sm:hidden" aria-hidden="true" />
            <div className="flex flex-col gap-1">
              <h2 className="font-headline text-lg font-semibold text-[#06281F]">Cancel booking?</h2>
              <p className="text-xs text-[#52655F]">
                Review the cancellation policy for {cancelTarget.property?.name}. Refunds are
                processed according to the booking terms.
              </p>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="cancel-reason" className="text-xs font-medium text-[#06281F]">
                Reason for cancellation
              </label>
              <select
                id="cancel-reason"
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                className="w-full min-h-12 rounded-2xl border border-[#DEE5E1] bg-[#F4F8F6] px-3.5 text-sm text-[#06281F] focus:border-[#006A62] focus:outline-none"
              >
                <option value="change_of_plans">Change of plans</option>
                <option value="found_another_stay">Found another stay</option>
                <option value="date_mismatch">Move-in date changed</option>
                <option value="other">Other</option>
              </select>
            </div>

            <div className="flex items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setCancelTarget(null)}
                className="flex-1 min-h-12 rounded-2xl border border-[#DEE5E1] bg-white text-[#06281F] font-headline font-semibold text-sm hover:bg-[#F4F8F6] cursor-pointer"
              >
                Keep Booking
              </button>
              <button
                type="button"
                disabled={cancelMutation.isPending}
                onClick={() =>
                  cancelMutation.mutate({ id: cancelTarget._id, reason: cancelReason })
                }
                className="flex-1 min-h-12 rounded-2xl bg-[#B42318] text-white font-headline font-semibold text-sm hover:opacity-90 disabled:opacity-60 cursor-pointer"
              >
                {cancelMutation.isPending ? 'Cancelling...' : 'Confirm Cancel'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reschedule Modal */}
      {rescheduleTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#06281F]/60"
          onClick={() => setRescheduleTarget(null)}
        >
          <div
            className="bg-white border border-[#DEE5E1] rounded-3xl p-5 max-w-sm w-full space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-1">
              <h3 className="font-headline font-semibold text-lg text-[#06281F]">
                Reschedule Move-in
              </h3>
              <p className="text-xs text-[#52655F]">{rescheduleTarget.property?.name}</p>
            </div>
            <input
              type="date"
              value={newMoveInDate}
              onChange={(e) => setNewMoveInDate(e.target.value)}
              className="w-full min-h-12 px-3.5 rounded-2xl border border-[#DEE5E1] bg-[#F4F8F6] text-sm text-[#06281F] focus:border-[#006A62] focus:outline-none"
            />
            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={() => setRescheduleTarget(null)}
                className="flex-1 min-h-12 rounded-2xl border border-[#DEE5E1] bg-white text-[#06281F] text-sm font-semibold hover:bg-[#F4F8F6] cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                disabled={rescheduleMutation.isPending}
                onClick={() =>
                  rescheduleMutation.mutate({
                    id: rescheduleTarget._id,
                    moveInDate: newMoveInDate,
                  })
                }
                className="flex-1 min-h-12 rounded-2xl bg-[#006A62] text-white text-sm font-semibold hover:bg-[#06281F] disabled:opacity-60 cursor-pointer"
              >
                {rescheduleMutation.isPending ? 'Saving...' : 'Confirm Date'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
