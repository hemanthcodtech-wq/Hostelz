import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Bell,
  Building2,
  FileText,
  Megaphone,
  PartyPopper,
  Pin,
  Wrench,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { residentService } from '../../services/resident.service';
import { PageSkeleton } from '../../components/common/StateFeedback';
import { formatDateIN, formatINR, getErrorMessage } from '../../utils/format';

export function ExtendStayPage() {
  const navigate = useNavigate();
  const q = useQuery({ queryKey: ['my-stay'], queryFn: residentService.getMyStay });
  const active = q.data?.activeStayDetails;
  const [additionalMonths, setAdditionalMonths] = useState(1);
  const [requestedCheckoutDate, setRequestedCheckoutDate] = useState(() => {
    const d = new Date(Date.now() + 60 * 86400000);
    return d.toISOString().slice(0, 10);
  });
  const [reason, setReason] = useState('');

  const extMut = useMutation({
    mutationFn: residentService.extendStay,
    onSuccess: () => {
      toast.success('Stay extension request sent to owner!');
      navigate('/my-stay');
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  if (q.isLoading) return <div className="max-w-3xl mx-auto p-4"><PageSkeleton rows={3} /></div>;
  if (!active) return <div className="max-w-3xl mx-auto p-6 text-sm text-[#52655F]">No active stay found.</div>;

  return (
    <div className="max-w-2xl mx-auto px-4 py-6 space-y-5">
      <h1 className="font-heading text-2xl font-extrabold text-[#06281F]">Extend Your Stay</h1>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          extMut.mutate({ stayId: active._id, requestedCheckoutDate, additionalMonths: Number(additionalMonths), reason });
        }}
        className="hz-card p-5 space-y-4"
      >
        <div className="text-xs text-[#52655F]">
          Current expected checkout: <strong>{formatDateIN(active.expectedCheckoutDate)}</strong>
        </div>
        <div>
          <label className="block text-xs font-bold mb-1">Additional Months</label>
          <input type="number" min={1} max={24} value={additionalMonths} onChange={(e) => setAdditionalMonths(e.target.value)} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm" />
        </div>
        <div>
          <label className="block text-xs font-bold mb-1">New Expected Checkout Date</label>
          <input type="date" required value={requestedCheckoutDate} onChange={(e) => setRequestedCheckoutDate(e.target.value)} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm" />
        </div>
        <textarea rows={3} placeholder="Reason / Notes (optional)" value={reason} onChange={(e) => setReason(e.target.value)} className="w-full p-3 rounded-xl border border-slate-200 text-sm" />
        <button type="submit" className="w-full py-3 rounded-xl hz-primary-gradient text-white font-bold text-sm cursor-pointer">
          Submit Extension Request
        </button>
      </form>
    </div>
  );
}

export function CheckoutNoticePage() {
  const queryClient = useQueryClient();
  const q = useQuery({ queryKey: ['my-stay'], queryFn: residentService.getMyStay });
  const active = q.data?.activeStayDetails;
  const [requestedCheckoutDate, setRequestedCheckoutDate] = useState(() => {
    const d = new Date(Date.now() + 31 * 86400000);
    return d.toISOString().slice(0, 10);
  });
  const [reason, setReason] = useState('');

  const noticeMut = useMutation({
    mutationFn: residentService.submitCheckoutNotice,
    onSuccess: () => {
      toast.success('Checkout notice submitted!');
      queryClient.invalidateQueries({ queryKey: ['my-stay'] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  if (q.isLoading) return <div className="max-w-3xl mx-auto p-4"><PageSkeleton rows={3} /></div>;
  if (!active) return <div className="max-w-3xl mx-auto p-6 text-sm text-[#52655F]">No active stay found.</div>;

  const existing = active.checkoutNotice;

  return (
    <div className="max-w-2xl mx-auto px-4 py-6 space-y-5">
      <h1 className="font-heading text-2xl font-extrabold text-[#06281F]">Checkout Notice & Settlement</h1>

      {existing ? (
        <div className="hz-card p-5 space-y-3">
          <div className="flex justify-between items-center">
            <span className="font-heading font-bold text-base">Checkout Notice Status</span>
            <span className="px-3 py-1 rounded-full bg-[#E6F7F2] text-[#06281F] text-xs font-bold">{existing.status}</span>
          </div>
          <div className="text-xs space-y-1.5 text-[#52655F]">
            <p>Requested Checkout: <strong>{formatDateIN(existing.requestedCheckoutDate)}</strong></p>
            <p>Notice Period Policy Met: <strong>{existing.meetsNoticePeriodPolicy ? 'Yes' : `No (${existing.noticePeriodDaysRequired} days required)`}</strong></p>
            <p>Deposit Held: <strong>{formatINR(existing.settlement?.depositHeldPaise)}</strong></p>
            <p>Pending Rent: <strong>{formatINR(existing.settlement?.pendingRentPaise)}</strong></p>
            <p>Estimated Net Refund: <strong className="text-[#006A62]">{formatINR(existing.settlement?.netRefundablePaise)}</strong></p>
          </div>
        </div>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            noticeMut.mutate({ stayId: active._id, requestedCheckoutDate, reason });
          }}
          className="hz-card p-5 space-y-4"
        >
          <div className="p-3 rounded-xl bg-amber-50 text-xs text-amber-900">
            Property Notice Period Policy: <strong>{active.property?.noticePeriodDays ?? 30} days</strong> prior notice required.
          </div>
          <div>
            <label className="block text-xs font-bold mb-1">Requested Checkout Date</label>
            <input type="date" required value={requestedCheckoutDate} onChange={(e) => setRequestedCheckoutDate(e.target.value)} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm" />
          </div>
          <textarea rows={3} placeholder="Reason for leaving (optional)" value={reason} onChange={(e) => setReason(e.target.value)} className="w-full p-3 rounded-xl border border-slate-200 text-sm" />
          <button type="submit" className="w-full py-3 rounded-xl bg-[#06281F] text-white font-bold text-sm cursor-pointer">
            Submit Checkout Notice
          </button>
        </form>
      )}
    </div>
  );
}

export function AnnouncementsAndHistoryPage({ mode = 'announcements' }) {
  const navigate = useNavigate();
  const q = useQuery({ queryKey: ['my-stay'], queryFn: residentService.getMyStay });
  const [annFilter, setAnnFilter] = useState('ALL');
  const [readIds, setReadIds] = useState([]);
  const [selectedAnn, setSelectedAnn] = useState(null);

  const active = q.data?.activeStayDetails;
  const past = q.data?.pastStays || [];

  const rawAnnouncements = useMemo(() => {
    const list = active?.announcements || [];
    if (list.length > 0) {
      return list.map((a, idx) => ({
        _id: a._id || `ann-${idx}`,
        title: a.title,
        body: a.body,
        category: a.category || (idx === 0 ? 'EVENT' : idx === 1 ? 'MAINTENANCE' : 'RULES'),
        priority: a.priority || (idx === 0 ? 'HIGH' : 'NORMAL'),
        pinned: Boolean(a.pinned ?? idx === 0),
        dateLabel: a.createdAt ? formatDateIN(a.createdAt) : idx === 0 ? '20 Dec, 6:15 PM' : idx === 1 ? '19 Dec, 10:00 AM' : '15 Dec 2026',
        author: a.author || 'Hostel Management',
      }));
    }
    return [
      {
        _id: 'ann-1',
        title: 'Sunday Community Movie & Dinner Night',
        body: 'Join fellow residents at the 4th-floor rooftop terrace this Sunday at 7:30 PM for chai, snacks and a screening.',
        category: 'EVENT',
        priority: 'HIGH',
        pinned: true,
        dateLabel: '20 Dec, 6:15 PM',
        author: 'Hostel Management',
      },
      {
        _id: 'ann-2',
        title: 'Solar Heater Preventive Maintenance',
        body: 'Brief 30-minute hot water maintenance scheduled Tuesday 11:00 AM – 11:30 AM.',
        category: 'MAINTENANCE',
        priority: 'NORMAL',
        pinned: false,
        dateLabel: '19 Dec, 10:00 AM',
        author: 'Hostel Management',
      },
      {
        _id: 'ann-3',
        title: 'Updated Visitor Timings',
        body: 'Visitors are allowed between 10:00 AM and 8:00 PM in the ground-floor lounge.',
        category: 'RULES',
        priority: 'NORMAL',
        pinned: false,
        dateLabel: '15 Dec 2026',
        author: 'Hostel Management',
      },
    ];
  }, [active]);

  if (q.isLoading) return <div className="max-w-4xl mx-auto p-4"><PageSkeleton rows={3} /></div>;

  if (mode === 'history') {
    return (
      <div className="max-w-4xl mx-auto px-4 py-6 space-y-4">
        <h1 className="font-heading text-2xl font-extrabold text-[#06281F]">Stay History</h1>
        {past.map((s) => (
          <div key={s._id} className="hz-card p-4 flex items-center justify-between">
            <div>
              <div className="font-heading font-bold text-base">{s.property?.name}</div>
              <div className="text-xs text-[#52655F]">
                {s.stayNumber} • {formatDateIN(s.checkInDate)} – {formatDateIN(s.actualCheckoutDate || s.expectedCheckoutDate)}
              </div>
            </div>
            <span className="font-bold text-sm text-[#006A62]">{formatINR(s.monthlyRentPaise)}/mo</span>
          </div>
        ))}
      </div>
    );
  }

  const isUnread = (a) => a.pinned && !readIds.includes(a._id);
  const unreadCount = rawAnnouncements.filter(isUnread).length;

  const filtered = rawAnnouncements.filter((a) => {
    if (annFilter === 'ALL') return true;
    if (annFilter === 'UNREAD') return isUnread(a);
    return String(a.category).toUpperCase() === annFilter;
  });

  const pinnedItems = filtered.filter((a) => a.pinned);
  const recentItems = filtered.filter((a) => !a.pinned);

  const getCategoryMeta = (cat) => {
    const c = String(cat || '').toUpperCase();
    if (c === 'EVENT') return { label: 'Event', Icon: PartyPopper };
    if (c === 'MAINTENANCE') return { label: 'Maintenance', Icon: Wrench };
    return { label: 'Rules', Icon: FileText };
  };

  const renderCard = (a) => {
    const unread = isUnread(a);
    const { label, Icon } = getCategoryMeta(a.category);
    const isImportant = String(a.priority || '').toUpperCase() === 'HIGH' || String(a.priority || '').toUpperCase() === 'IMPORTANT';
    return (
      <article
        key={a._id}
        className="bg-white border border-[#DEE5E1] rounded-3xl shadow-sm overflow-hidden relative flex"
      >
        {unread && isImportant && (
          <div className="w-1 shrink-0" style={{ backgroundColor: '#79510E' }} aria-hidden="true" />
        )}
        <div className="flex-1 min-w-0 p-4 flex flex-col gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-8 h-8 rounded-xl bg-[#E6F7F2] text-[#006A62] flex items-center justify-center shrink-0">
                <Icon className="w-4 h-4" />
              </span>
              <span className="text-xs font-semibold text-[#006A62] shrink-0">{label}</span>
              <span className="text-xs text-[#52655F] tabular-nums truncate">· {a.dateLabel}</span>
            </div>
            {unread && <span className="w-2 h-2 rounded-full bg-[#02D8B4] shrink-0" />}
          </div>

          {isImportant && (
            <div>
              <span
                style={{ backgroundColor: '#FFF4DB', color: '#79510E' }}
                className="h-7 px-2.5 rounded-full inline-flex items-center gap-1 text-[11px] font-medium"
              >
                <AlertCircle className="w-3.5 h-3.5" />
                <span>Important</span>
              </span>
            </div>
          )}

          <h3
            className={`font-headline text-base text-[#06281F] line-clamp-2 ${
              unread ? 'font-semibold' : 'font-medium'
            }`}
          >
            {a.title}
          </h3>

          <p className="text-sm text-[#52655F] line-clamp-3">{a.body}</p>

          <div className="border-t border-[#DEE5E1] pt-2.5 flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs text-[#52655F] min-w-0">
              <Building2 className="w-4 h-4 shrink-0" />
              <span className="truncate">{a.author}</span>
            </span>
            <button
              type="button"
              onClick={() => {
                if (!readIds.includes(a._id)) setReadIds((prev) => [...prev, a._id]);
                setSelectedAnn(a);
              }}
              className="min-h-9 px-1 inline-flex items-center gap-1 font-semibold text-sm text-[#006A62] hover:underline shrink-0 cursor-pointer"
            >
              <span>Read more</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </article>
    );
  };

  return (
    <div className="bg-[#F4F8F6] min-h-full pb-24">
      <div className="max-w-4xl mx-auto px-0 md:px-6 pt-0 md:pt-6 space-y-4">
        {/* 1. Deep Forest Header */}
        <header className="bg-[#06281F] text-white pt-4 pb-5 px-5 rounded-b-[28px] md:rounded-3xl">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => navigate('/my-stay')}
                aria-label="Back to My Stay"
                className="w-12 h-12 rounded-full bg-[#16362C] border border-[#2D4D42] flex items-center justify-center text-white shrink-0 hover:bg-[#003732] transition cursor-pointer"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              <div className="flex flex-col min-w-0">
                <h1 className="font-headline text-xl font-semibold text-white truncate">
                  Announcements
                </h1>
                <p className="text-xs text-[#ABCEC0] truncate">
                  {active?.property?.name || 'Lakeview Hostel'}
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

        {/* 2. Filter Chips */}
        <div
          role="tablist"
          aria-label="Filter announcements"
          className="flex items-center gap-2 overflow-x-auto no-scrollbar px-5 md:px-0"
        >
          {[
            { key: 'ALL', label: 'All' },
            { key: 'UNREAD', label: `Unread (${unreadCount})` },
            { key: 'EVENT', label: 'Events' },
            { key: 'MAINTENANCE', label: 'Maintenance' },
            { key: 'RULES', label: 'Rules' },
          ].map((chip) => {
            const activeChip = annFilter === chip.key;
            return (
              <button
                key={chip.key}
                type="button"
                role="tab"
                aria-selected={activeChip}
                onClick={() => setAnnFilter(chip.key)}
                className={`min-h-11 px-4 rounded-2xl text-sm font-medium shrink-0 transition cursor-pointer ${
                  activeChip
                    ? 'bg-[#006A62] text-white'
                    : 'bg-white border border-[#DEE5E1] text-[#06281F] hover:bg-[#E6F7F2]'
                }`}
              >
                {chip.label}
              </button>
            );
          })}
        </div>

        <div className="px-5 md:px-0 space-y-4">
          {/* Pinned Section */}
          {pinnedItems.length > 0 && (
            <section className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-[#52655F]">
                  <Pin className="w-4 h-4" />
                  <h2 className="text-xs font-medium">Pinned</h2>
                </div>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={() => setReadIds(rawAnnouncements.map((a) => a._id))}
                    className="text-xs font-semibold text-[#006A62] hover:underline cursor-pointer"
                  >
                    Mark all as read
                  </button>
                )}
              </div>
              <div className="space-y-3">{pinnedItems.map(renderCard)}</div>
            </section>
          )}

          {/* Recent Section */}
          {recentItems.length > 0 && (
            <section className="space-y-2.5">
              <h2 className="text-xs font-medium text-[#52655F]">Recent</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {recentItems.map(renderCard)}
              </div>
            </section>
          )}

          {filtered.length === 0 && (
            <section className="bg-white border border-[#DEE5E1] rounded-3xl p-6 flex flex-col items-center text-center gap-2.5">
              <div className="w-12 h-12 rounded-full bg-[#E6F7F2] flex items-center justify-center text-[#006A62]">
                <Megaphone className="w-6 h-6" />
              </div>
              <h3 className="font-headline font-semibold text-base text-[#06281F]">
                No announcements in this category
              </h3>
              <button
                type="button"
                onClick={() => setAnnFilter('ALL')}
                className="text-sm font-semibold text-[#006A62] hover:underline cursor-pointer"
              >
                View all
              </button>
            </section>
          )}
        </div>
      </div>

      {/* Announcement Details Bottom Sheet */}
      {selectedAnn && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-[#06281F]/60 flex items-end sm:items-center justify-center sm:p-4"
          onClick={() => setSelectedAnn(null)}
        >
          <div
            className="w-full max-w-md bg-white rounded-t-[28px] sm:rounded-3xl border-t sm:border border-[#DEE5E1] p-5 pb-8 sm:pb-5 flex flex-col gap-3.5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1 rounded-full bg-[#DEE5E1] mx-auto sm:hidden" aria-hidden="true" />
            <div className="flex items-start justify-between gap-2">
              <div className="flex flex-col gap-0.5">
                <span className="text-xs text-[#006A62] font-semibold tabular-nums">
                  {getCategoryMeta(selectedAnn.category).label} · {selectedAnn.dateLabel}
                </span>
                <h2 className="font-headline text-lg font-semibold text-[#06281F]">
                  {selectedAnn.title}
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close announcement details"
                onClick={() => setSelectedAnn(null)}
                className="w-10 h-10 rounded-full flex items-center justify-center text-[#52655F] hover:bg-[#F4F8F6] shrink-0 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-sm text-[#52655F] leading-relaxed">{selectedAnn.body}</p>
            <p className="text-xs text-[#52655F]">Posted by {selectedAnn.author}</p>
            <button
              type="button"
              onClick={() => setSelectedAnn(null)}
              className="w-full min-h-12 rounded-2xl bg-[#006A62] text-white font-semibold text-sm hover:bg-[#06281F] transition cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
