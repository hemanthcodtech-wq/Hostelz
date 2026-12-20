import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BedDouble,
  Calendar,
  CalendarCheck2,
  Check,
  Clock,
  CreditCard,
  Eye,
  FileText,
  Headphones,
  MapPin,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { useTranslation } from 'react-i18next';
import { bookingService } from '../../services/booking.service';
import { EmptyState, ErrorState, PageSkeleton } from '../../components/common/StateFeedback';
import { formatDateIN, formatINR, getErrorMessage } from '../../utils/format';

export default function MyBookingsPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState('ALL');
  const [rescheduleTarget, setRescheduleTarget] = useState(null);
  const [newMoveInDate, setNewMoveInDate] = useState('');

  const bookingsQuery = useQuery({
    queryKey: ['bookings', activeTab],
    queryFn: () => bookingService.listMine(activeTab),
  });

  const cancelMutation = useMutation({
    mutationFn: ({ id, reason }) => bookingService.cancel(id, reason),
    onSuccess: () => {
      toast.success('Booking cancelled and bed released');
      queryClient.invalidateQueries({ queryKey: ['bookings'] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const rescheduleMutation = useMutation({
    mutationFn: ({ id, moveInDate }) => bookingService.reschedule(id, moveInDate),
    onSuccess: () => {
      toast.success('Move-in date rescheduled');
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
    { key: 'COMPLETED', label: `Completed (${counts.COMPLETED || 0})`, icon: Check },
    { key: 'PENDING', label: `Pending (${counts.PENDING || 0})`, icon: Clock },
    { key: 'CANCELLED', label: `Cancelled (${counts.CANCELLED || 0})`, icon: X },
  ];

  const getBadgeMeta = (b) => {
    if (b.status === 'CHECKED_IN') {
      return {
        tag: 'Ongoing',
        TagIcon: BedDouble,
        tagCls: 'bg-[#FEF3C7]/95 text-[#78350F]',
        statusText: 'Active Stay',
        statusCls: 'bg-[#E6F7F2] text-[#15803D]',
        solidCheck: true,
      };
    }
    if (b.status === 'CONFIRMED') {
      return {
        tag: 'Upcoming',
        TagIcon: Calendar,
        tagCls: 'bg-[#DBEAFE]/95 text-[#1E40AF]',
        statusText: 'Confirmed',
        statusCls: 'bg-[#E6F7F2] text-[#15803D]',
        solidCheck: true,
      };
    }
    if (b.status === 'APPROVED') {
      return {
        tag: 'Upcoming',
        TagIcon: Calendar,
        tagCls: 'bg-[#DBEAFE]/95 text-[#1E40AF]',
        statusText: 'Approved',
        statusCls: 'bg-[#E6F7F2] text-[#15803D]',
        solidCheck: true,
      };
    }
    if (b.status === 'COMPLETED') {
      return {
        tag: 'Completed',
        TagIcon: Check,
        tagCls: 'bg-white/95 text-[#334155]',
        statusText: 'Completed',
        statusCls: 'bg-slate-100 text-slate-600',
        solidCheck: false,
      };
    }
    if (['PENDING_APPROVAL', 'HOLD'].includes(b.status)) {
      return {
        tag: 'Pending',
        TagIcon: Clock,
        tagCls: 'bg-amber-100 text-amber-800',
        statusText: 'Awaiting Approval',
        statusCls: 'bg-amber-50 text-amber-700',
        solidCheck: false,
      };
    }
    return {
      tag: b.status,
      TagIcon: X,
      tagCls: 'bg-rose-100 text-rose-700',
      statusText: b.status,
      statusCls: 'bg-rose-50 text-rose-700',
      solidCheck: false,
    };
  };

  return (
    <div className="bg-[#F3FFF9] min-h-full">
      <div className="max-w-[1440px] mx-auto px-4 md:px-6 lg:px-8 pt-2 md:pt-8 space-y-4">
        <div className="hidden md:flex items-center justify-between">
          <div>
            <h1 className="font-heading text-2xl font-extrabold text-[#06281F]">{t('myBookings')}</h1>
            <p className="text-sm text-[#52655F]">{t('myBookingsSub')}</p>
          </div>
          <Link
            to="/explore"
            className="px-4 py-2.5 rounded-full bg-[#006A62] hover:bg-[#005049] text-white text-sm font-medium transition"
          >
            + Book New Stay
          </Link>
        </div>

        {/* Horizontal Filter Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-medium whitespace-nowrap transition shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#006A62] text-white'
                    : 'bg-white text-[#06281F] border border-[#D2E7DF] hover:border-[#006A62]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {bookingsQuery.isLoading ? (
          <PageSkeleton rows={4} />
        ) : bookingsQuery.isError ? (
          <ErrorState message="Could not load your bookings." onRetry={() => bookingsQuery.refetch()} />
        ) : bookings.length === 0 ? (
          <EmptyState
            icon={CalendarCheck2}
            title="No bookings in this tab"
            description="Explore verified hostels, PGs & co-living spaces to book your bed."
            actionLabel="Explore Stays"
            onAction={() => navigate('/explore')}
          />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {bookings.map((b) => {
              const meta = getBadgeMeta(b);
              const TagIcon = meta.TagIcon;
              const img = b.property?.images?.[0]?.url || '/images/room-lakeview.jpg';

              return (
                <div key={b._id} className="hz-card p-3 sm:p-4 space-y-2.5">
                  <div className="flex gap-3">
                    {/* Left Photo with Category Tag */}
                    <div className="relative w-26 sm:w-32 h-22 sm:h-26 rounded-2xl overflow-hidden shrink-0 bg-slate-100">
                      <img src={img} alt={b.property?.name} className="w-full h-full object-cover" />
                      <span
                        className={`absolute top-1.5 left-1.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold shadow-xs ${meta.tagCls}`}
                      >
                        <TagIcon className="w-3 h-3" /> {meta.tag}
                      </span>
                    </div>

                    {/* Right Info */}
                    <div className="flex-1 min-w-0 flex flex-col justify-between">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="font-heading font-bold text-sm sm:text-base text-[#06281F] truncate">
                            {b.property?.name}
                          </h3>
                          <p className="text-[11px] sm:text-xs text-[#52655F] flex items-center gap-1 truncate mt-0.5">
                            <MapPin className="w-3 h-3 text-[#008B80] shrink-0" />
                            {b.property?.locality}, {b.property?.city}
                          </p>
                        </div>

                        <div className="text-right shrink-0">
                          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${meta.statusCls}`}>
                            {meta.solidCheck ? (
                              <span className="w-3.5 h-3.5 rounded-full bg-[#006A62] text-white inline-flex items-center justify-center">
                                <Check className="w-2.5 h-2.5 stroke-[3]" />
                              </span>
                            ) : (
                              <Check className="w-3 h-3" />
                            )}
                            {meta.statusText}
                          </span>
                          {b.status !== 'COMPLETED' && (
                            <div className="mt-1 font-heading font-extrabold text-sm sm:text-base text-[#06281F]">
                              {formatINR(b.pricing?.monthlyRentPaise)}
                              <span className="block text-[10px] font-medium text-[#52655F] leading-none">/month</span>
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="space-y-0.5 text-[11px] sm:text-xs text-[#52655F] mt-1">
                        {b.status !== 'COMPLETED' ? (
                          <>
                            <div className="flex items-center gap-1.5">
                              <BedDouble className="w-3.5 h-3.5 text-[#008B80] shrink-0" />
                              <span className="truncate">
                                Bed: <strong className="text-[#06281F]">{b.bed?.bedNumber}</strong> | Room:{' '}
                                <strong className="text-[#06281F]">{b.room?.roomNumber}</strong>
                              </span>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <Calendar className="w-3.5 h-3.5 text-[#006A62] shrink-0" />
                              <span className="truncate">
                                {b.status === 'CHECKED_IN' ? 'Check-in:' : 'Move-in:'}{' '}
                                <strong className="text-[#06281F]">{formatDateIN(b.checkedInAt || b.moveInDate)}</strong>
                              </span>
                            </div>
                          </>
                        ) : (
                          <div className="flex flex-col gap-1.5 pt-1">
                            <div className="flex items-center gap-1 text-[11px] text-[#475569]">
                              <span>
                                Stay Period:{' '}
                                <strong className="font-semibold text-[#06281F]">
                                  {formatDateIN(b.checkedInAt || b.moveInDate)} – {formatDateIN(b.completedAt)}
                                </strong>
                              </span>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Context-sensitive Actions Row matching Reference Image 4 */}
                  <div
                    className={`flex items-center gap-1.5 sm:gap-2 ${
                      b.status === 'COMPLETED' ? 'justify-end pt-0.5' : 'pt-2 border-t border-slate-100'
                    }`}
                  >
                    {b.status === 'CHECKED_IN' && (
                      <>
                        <Link
                          to="/my-stay"
                          className="flex-1 min-w-0 py-1.5 sm:py-2 px-2 sm:px-3 rounded-full border border-[#008B80]/35 text-[#06281F] text-[11px] sm:text-xs font-bold inline-flex items-center justify-center gap-1 whitespace-nowrap hover:bg-[#E6F7F2]"
                        >
                          <BedDouble className="w-3.5 h-3.5 text-[#008B80] shrink-0" />
                          <span className="truncate">My Stay</span>
                        </Link>
                        <Link
                          to="/my-stay/payments"
                          className="flex-1 min-w-0 py-1.5 sm:py-2 px-2 sm:px-3 rounded-full hz-primary-gradient text-white text-[11px] sm:text-xs font-bold inline-flex items-center justify-center gap-1 whitespace-nowrap shadow-xs"
                        >
                          <CreditCard className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">Pay Rent</span>
                        </Link>
                        <Link
                          to="/my-stay/complaints"
                          className="flex-1 min-w-0 py-1.5 sm:py-2 px-2 sm:px-3 rounded-full border border-[#008B80]/25 text-[#06281F] text-[11px] sm:text-xs font-bold inline-flex items-center justify-center gap-1 whitespace-nowrap hover:bg-slate-50"
                        >
                          <Headphones className="w-3.5 h-3.5 text-[#008B80] shrink-0" />
                          <span className="truncate">Raise Issue</span>
                        </Link>
                      </>
                    )}

                    {['PENDING_APPROVAL', 'HOLD', 'APPROVED', 'CONFIRMED'].includes(b.status) && (
                      <>
                        <Link
                          to={`/bookings/${b._id}`}
                          className="flex-1 min-w-0 py-1.5 sm:py-2 px-2 sm:px-3 rounded-full border border-[#008B80]/35 text-[#06281F] text-[11px] sm:text-xs font-bold inline-flex items-center justify-center gap-1 whitespace-nowrap hover:bg-slate-50"
                        >
                          <Eye className="w-3.5 h-3.5 text-[#008B80] shrink-0" />
                          <span className="truncate">View Details</span>
                        </Link>
                        <button
                          type="button"
                          onClick={() => {
                            setRescheduleTarget(b);
                            setNewMoveInDate(new Date(b.moveInDate).toISOString().slice(0, 10));
                          }}
                          className="flex-1 min-w-0 py-1.5 sm:py-2 px-2 sm:px-3 rounded-full border border-[#008B80]/30 text-[#06281F] text-[11px] sm:text-xs font-bold inline-flex items-center justify-center gap-1 whitespace-nowrap hover:bg-slate-50 cursor-pointer"
                        >
                          <Calendar className="w-3.5 h-3.5 text-[#008B80] shrink-0" />
                          <span className="truncate">Reschedule</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (window.confirm(`Cancel booking ${b.bookingNumber}?`)) {
                              cancelMutation.mutate({ id: b._id, reason: 'Cancelled from My Bookings' });
                            }
                          }}
                          className="py-1.5 sm:py-2 px-3 sm:px-3.5 rounded-full border border-rose-200 text-[#B42318] text-[11px] sm:text-xs font-bold inline-flex items-center justify-center gap-1 whitespace-nowrap hover:bg-rose-50 cursor-pointer shrink-0"
                        >
                          <X className="w-3.5 h-3.5 shrink-0" /> Cancel
                        </button>
                      </>
                    )}

                    {b.status === 'COMPLETED' && (
                      <Link
                        to={`/bookings/${b._id}`}
                        className="py-1.5 sm:py-2 px-3.5 rounded-full border border-[#008B80]/35 text-[#06281F] text-[11px] sm:text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap hover:bg-[#E6F7F2]"
                      >
                        <FileText className="w-3.5 h-3.5 text-[#008B80]" /> View History
                      </Link>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Reschedule Modal */}
      {rescheduleTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className="bg-white rounded-3xl p-5 max-w-sm w-full space-y-4 shadow-2xl">
            <h3 className="font-heading font-bold text-lg text-[#06281F]">
              Reschedule Move-in ({rescheduleTarget.property?.name})
            </h3>
            <input
              type="date"
              value={newMoveInDate}
              onChange={(e) => setNewMoveInDate(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
            />
            <div className="flex gap-2 justify-end">
              <button
                type="button"
                onClick={() => setRescheduleTarget(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() =>
                  rescheduleMutation.mutate({ id: rescheduleTarget._id, moveInDate: newMoveInDate })
                }
                className="px-4 py-2 rounded-xl hz-primary-gradient text-white text-xs font-bold cursor-pointer"
              >
                Confirm New Date
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
