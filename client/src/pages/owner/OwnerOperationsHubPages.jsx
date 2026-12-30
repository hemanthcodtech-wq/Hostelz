import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  Bell,
  Calendar,
  Check,
  CheckCircle2,
  Download,
  Info,
  LogOut,
  Phone,
  Plus,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { ownerService } from '../../services/owner.service';
import { paymentService } from '../../services/payment.service';
import { useAuthStore } from '../../store/useAuthStore';
import { PageSkeleton } from '../../components/common/StateFeedback';
import { formatDateIN, formatINR, getErrorMessage, getInitials } from '../../utils/format';
import {
  OwnerFilterTabs,
  OwnerSheet,
  OwnerStatusBadge,
} from '../../components/owner/OwnerStitchUI';

function startOfDay(dateVal) {
  const d = new Date(dateVal);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

export function OwnerCheckInsPage() {
  const queryClient = useQueryClient();
  const { activeOrganizationId, activePropertyId } = useAuthStore();
  const [bucketFilter, setBucketFilter] = useState('all');
  const [checkInTarget, setCheckInTarget] = useState(null);
  const [checkInDate, setCheckInDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [sendWelcome, setSendWelcome] = useState(true);
  const [payTarget, setPayTarget] = useState(null);
  const [payAmountRupees, setPayAmountRupees] = useState('');
  const [payMode, setPayMode] = useState('UPI');
  const [payRef, setPayRef] = useState('');

  const q = useQuery({
    queryKey: ['owner', 'bookings', activeOrganizationId],
    queryFn: () => ownerService.listBookings(),
    enabled: Boolean(activeOrganizationId),
  });

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ['owner', 'bookings'] });
    queryClient.invalidateQueries({ queryKey: ['owner', 'residents'] });
    queryClient.invalidateQueries({ queryKey: ['owner', 'inventory'] });
    queryClient.invalidateQueries({ queryKey: ['owner', 'dashboard'] });
  };

  const checkInMut = useMutation({
    mutationFn: (id) => ownerService.checkInBooking(id),
    onSuccess: () => {
      toast.success('Resident checked in! Bed occupied & My Stay activated.');
      setCheckInTarget(null);
      invalidateAll();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const offlinePayMut = useMutation({
    mutationFn: (payload) => paymentService.recordOffline(payload),
    onSuccess: () => {
      toast.success('Payment recorded & booking confirmed!');
      setPayTarget(null);
      setPayRef('');
      invalidateAll();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  if (q.isLoading) return <PageSkeleton rows={4} />;

  const all = (q.data?.bookings || []).filter((b) => {
    if (!activePropertyId) return true;
    return (b.property?._id || b.property) === activePropertyId;
  });

  const todayMs = startOfDay(new Date());
  const pendingArrivals = all.filter((b) => ['CONFIRMED', 'APPROVED'].includes(b.status));
  const overdueArrivals = [];
  const todayArrivals = [];
  const upcomingArrivals = [];

  for (const b of pendingArrivals) {
    const moveMs = startOfDay(b.moveInDate || todayMs);
    if (moveMs < todayMs) overdueArrivals.push({ ...b, daysLate: Math.round((todayMs - moveMs) / 86400000) });
    else if (moveMs === todayMs) todayArrivals.push(b);
    else upcomingArrivals.push(b);
  }
  const checkedInBookings = all.filter((b) => b.status === 'CHECKED_IN');

  const openPayment = (b) => {
    const remaining = Math.max(
      0,
      (b.pricing?.payableNowPaise || b.pricing?.monthlyRentPaise || 0) - (b.pricing?.paidPaise || 0)
    );
    setPayTarget(b);
    setPayAmountRupees(String(Math.round(remaining / 100) || Math.round((b.pricing?.monthlyRentPaise || 0) / 100)));
    setPayMode('UPI');
    setPayRef('');
  };

  const renderArrivalCard = (b, isOverdue = false) => {
    const name = b.residentDetails?.fullName || b.customer?.fullName || 'Guest';
    const phone = b.residentDetails?.phone || b.customer?.phone || '';
    const isPaid = b.paymentStatus === 'PAID' || b.paymentPolicy === 'PAY_AT_PROPERTY';
    const pb = b.paymentBreakdown || {};
    const rows = [
      {
        label: 'Booking advance',
        amountPaise: pb.advance?.amountPaise ?? b.pricing?.bookingAdvancePaise ?? 0,
        status: pb.advance?.status || (b.pricing?.bookingAdvancePaise ? 'PENDING' : 'NOT_REQUIRED'),
      },
      {
        label: 'Security deposit',
        amountPaise: pb.deposit?.amountPaise ?? b.pricing?.securityDepositPaise ?? 0,
        status: pb.deposit?.status || (b.pricing?.securityDepositPaise ? 'PENDING' : 'NOT_REQUIRED'),
      },
      {
        label: 'Monthly rent',
        amountPaise: pb.rent?.amountPaise ?? b.pricing?.monthlyRentPaise ?? 0,
        status: pb.rent?.status || 'PENDING',
      },
    ];
    const badgeLabel = (st) =>
      st === 'RECEIVED'
        ? 'Received'
        : st === 'PARTIAL'
          ? 'Partial'
          : st === 'NOT_REQUIRED'
            ? 'Not required'
            : 'Pending';
    const myStayEligible = Boolean(b.myStayEligible);
    return (
      <article
        key={b._id}
        className={`bg-white rounded-2xl border border-[#DEE5E1] p-4 flex flex-col gap-3 ${
          isOverdue ? 'border-l-4 border-l-[#B42318]' : ''
        }`}
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-10 h-10 rounded-full bg-[#E6F7F2] text-[#006A62] font-heading text-sm font-semibold inline-flex items-center justify-center shrink-0">
              {getInitials(name, 'AR')}
            </span>
            <div className="flex flex-col min-w-0">
              <h3 className="font-heading text-sm font-semibold text-[#06281F] truncate">{name}</h3>
              <span className="text-xs text-[#52655F] tabular-nums truncate">{b.bookingNumber}</span>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <OwnerStatusBadge tone="mint">
              {b.status === 'CONFIRMED' ? 'Confirmed' : 'Approved'}
            </OwnerStatusBadge>
            {isOverdue && b.daysLate > 0 && (
              <OwnerStatusBadge tone="error">
                {b.daysLate} day{b.daysLate === 1 ? '' : 's'} late
              </OwnerStatusBadge>
            )}
          </div>
        </div>

        {/* Soft Mint 3-col strip */}
        <div className="bg-[#E6F7F2] rounded-xl p-3 grid grid-cols-3 gap-2">
          <div className="flex flex-col gap-0.5 min-w-0">
            <span className="text-[11px] text-[#52655F]">Bed</span>
            <span className="text-xs font-medium text-[#06281F] truncate tabular-nums">
              {b.property?.name || 'Property'}
              {b.bed?.bedNumber ? ` · ${b.bed.bedNumber}` : ''}
            </span>
          </div>
          <div className="flex flex-col gap-0.5 min-w-0">
            <span className="text-[11px] text-[#52655F]">Move-in</span>
            <span className="text-xs font-medium text-[#06281F] tabular-nums">
              {formatDateIN(b.moveInDate)}
            </span>
          </div>
          <div className="flex flex-col gap-0.5 min-w-0">
            <span className="text-[11px] text-[#52655F]">Rent / deposit</span>
            <span className="text-xs font-medium text-[#06281F] tabular-nums truncate">
              {formatINR(b.pricing?.monthlyRentPaise)}
            </span>
          </div>
        </div>

        {/* Separate Payment Breakdown Checklist */}
        <ul className="flex flex-col gap-1.5 text-xs">
          {rows.map((r) => {
            const done = r.status === 'RECEIVED' || r.status === 'NOT_REQUIRED';
            return (
              <li key={r.label} className="flex items-center justify-between gap-2">
                <span
                  className={`inline-flex items-center gap-2 ${
                    done ? 'text-[#006A62]' : 'text-[#79510E]'
                  }`}
                >
                  {done ? <Check className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
                  <span>
                    {r.label}: <strong className="tabular-nums">{formatINR(r.amountPaise)}</strong> — {badgeLabel(r.status)}
                  </span>
                </span>
              </li>
            );
          })}
          {!isPaid && (
            <li className="flex justify-end">
              <button
                type="button"
                onClick={() => openPayment(b)}
                className="font-medium text-[#006A62] hover:underline cursor-pointer"
              >
                Record payment
              </button>
            </li>
          )}
          <li className="flex items-center gap-2 text-[#006A62]">
            <Check className="w-4 h-4 shrink-0" />
            <span>Bed — Ready ({b.bed?.bedNumber || 'Assigned'})</span>
          </li>
        </ul>

        <p className="text-[11px] text-[#52655F]">
          {myStayEligible
            ? 'Records entered by owner · My Stay activates automatically after check-in.'
            : 'Records entered by owner · My Stay is available on the Elite plan.'}
        </p>

        <div className="flex items-center gap-2 pt-0.5">
          {isPaid ? (
            <button
              type="button"
              onClick={() => {
                setCheckInTarget(b);
                setCheckInDate(new Date().toISOString().slice(0, 10));
              }}
              className="flex-1 min-h-[46px] px-3 rounded-xl bg-[#006A62] hover:bg-[#005142] text-white text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              {myStayEligible ? 'Check in & activate My Stay' : 'Check in resident'}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => openPayment(b)}
              className="flex-1 min-h-[46px] px-3 rounded-xl bg-[#006A62] hover:bg-[#005142] text-white text-xs font-medium inline-flex items-center justify-center cursor-pointer"
            >
              Record payment first
            </button>
          )}
          {phone && (
            <a
              href={`tel:${phone}`}
              aria-label={`Call ${name}`}
              className="w-11 h-11 rounded-xl border border-[#DEE5E1] bg-white text-[#006A62] inline-flex items-center justify-center hover:bg-[#E6F7F2] shrink-0"
            >
              <Phone className="w-4 h-4" />
            </a>
          )}
        </div>
      </article>
    );
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="hidden md:block">
        <h1 className="font-heading text-2xl font-semibold text-[#06281F]">Check-in desk</h1>
        <p className="text-xs text-[#52655F] mt-0.5">
          Verify upcoming arrivals, record offline dues &amp; activate resident My Stay access
        </p>
      </div>

      {/* Filter Chips */}
      <OwnerFilterTabs
        ariaLabel="Filter arrivals"
        activeKey={bucketFilter}
        onChange={setBucketFilter}
        items={[
          { key: 'all', label: `All (${pendingArrivals.length})` },
          {
            key: 'overdue',
            label: 'Overdue',
            count: overdueArrivals.length,
            dotClass: 'bg-[#B42318]',
          },
          { key: 'today', label: 'Today', count: todayArrivals.length },
          { key: 'upcoming', label: 'Upcoming', count: upcomingArrivals.length },
          { key: 'done', label: 'Checked in', count: checkedInBookings.length },
        ]}
      />

      {(bucketFilter === 'all' || bucketFilter === 'overdue') && overdueArrivals.length > 0 && (
        <section className="flex flex-col gap-2.5">
          <h2 className="text-xs font-medium text-[#52655F]">Overdue arrivals</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {overdueArrivals.map((b) => renderArrivalCard(b, true))}
          </div>
        </section>
      )}

      {(bucketFilter === 'all' || bucketFilter === 'today') && todayArrivals.length > 0 && (
        <section className="flex flex-col gap-2.5">
          <h2 className="text-xs font-medium text-[#52655F] tabular-nums">
            Today · {formatDateIN(new Date())}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {todayArrivals.map((b) => renderArrivalCard(b, false))}
          </div>
        </section>
      )}

      {(bucketFilter === 'all' || bucketFilter === 'upcoming') && upcomingArrivals.length > 0 && (
        <section className="flex flex-col gap-2.5">
          <h2 className="text-xs font-medium text-[#52655F]">Upcoming</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {upcomingArrivals.map((b) => renderArrivalCard(b, false))}
          </div>
        </section>
      )}

      {bucketFilter !== 'done' &&
        ((bucketFilter === 'all' && pendingArrivals.length === 0) ||
          (bucketFilter === 'overdue' && overdueArrivals.length === 0) ||
          (bucketFilter === 'today' && todayArrivals.length === 0) ||
          (bucketFilter === 'upcoming' && upcomingArrivals.length === 0)) && (
          <div className="bg-white rounded-2xl border border-[#DEE5E1] p-8 text-center">
            <p className="font-heading text-base font-semibold text-[#06281F]">
              No pending arrivals in this bucket
            </p>
            <p className="text-xs text-[#52655F] mt-1">
              Confirmed bookings waiting for check-in will appear here.
            </p>
          </div>
        )}

      {(bucketFilter === 'all' || bucketFilter === 'done') && checkedInBookings.length > 0 && (
        <section className="flex flex-col gap-2.5">
          <h2 className="text-xs font-medium text-[#52655F]">Recently checked in</h2>
          <div className="bg-white rounded-2xl border border-[#DEE5E1] divide-y divide-[#DEE5E1] overflow-hidden">
            {checkedInBookings.map((b) => {
              const name = b.residentDetails?.fullName || b.customer?.fullName || 'Resident';
              return (
                <div
                  key={b._id}
                  className="px-4 py-3 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-9 h-9 rounded-full bg-[#E6F7F2] text-[#006A62] font-heading text-xs font-semibold inline-flex items-center justify-center shrink-0">
                      {getInitials(name, 'RS')}
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-[#06281F] truncate">{name}</div>
                      <div className="text-xs text-[#52655F] truncate tabular-nums">
                        {b.property?.name || 'Property'}
                        {b.bed?.bedNumber ? ` · ${b.bed.bedNumber}` : ''} ·{' '}
                        {formatDateIN(b.checkedInAt || b.moveInDate)}
                      </div>
                    </div>
                  </div>
                  <OwnerStatusBadge tone="mint">My Stay active</OwnerStatusBadge>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Confirm Check-In Sheet */}
      <OwnerSheet
        open={Boolean(checkInTarget)}
        onClose={() => setCheckInTarget(null)}
        title="Confirm check-in"
        subtitle={
          checkInTarget
            ? `${checkInTarget.residentDetails?.fullName || 'Guest'} · ${
                checkInTarget.property?.name || ''
              }${checkInTarget.bed?.bedNumber ? ` · ${checkInTarget.bed.bedNumber}` : ''}`
            : ''
        }
        maxWidth="max-w-sm"
      >
        {checkInTarget && (
          <div className="flex flex-col gap-3.5 text-xs">
            <div className="bg-[#E6F7F2] rounded-xl p-3 grid grid-cols-2 gap-2.5">
              <div>
                <span className="text-[#52655F]">Monthly rent</span>
                <div className="text-sm font-semibold text-[#06281F] tabular-nums">
                  {formatINR(checkInTarget.pricing?.monthlyRentPaise)}
                </div>
              </div>
              <div>
                <span className="text-[#52655F]">Security deposit</span>
                <div className="text-sm font-semibold text-[#06281F] tabular-nums">
                  {formatINR(checkInTarget.pricing?.securityDepositPaise || 0)}
                </div>
              </div>
            </div>

            <label className="flex flex-col gap-1">
              <span className="font-medium text-[#06281F]">Actual check-in date</span>
              <input
                type="date"
                value={checkInDate}
                onChange={(e) => setCheckInDate(e.target.value)}
                className="w-full h-12 rounded-xl border border-[#DEE5E1] bg-white px-3.5 text-sm text-[#06281F] tabular-nums focus:outline-none focus:border-[#006A62]"
              />
            </label>

            <label className="flex items-center justify-between gap-3 py-1 cursor-pointer">
              <span className="text-sm text-[#06281F]">Activate My Stay access immediately</span>
              <input
                type="checkbox"
                checked={sendWelcome}
                onChange={(e) => setSendWelcome(e.target.checked)}
                className="w-4 h-4 accent-[#006A62]"
              />
            </label>

            <button
              type="button"
              disabled={checkInMut.isPending}
              onClick={() => checkInMut.mutate(checkInTarget._id)}
              className="w-full min-h-[48px] rounded-xl bg-[#006A62] hover:bg-[#005142] text-white text-sm font-medium cursor-pointer disabled:opacity-60"
            >
              {checkInMut.isPending ? 'Checking in...' : 'Confirm check-in'}
            </button>
          </div>
        )}
      </OwnerSheet>

      {/* Record Payment Sheet */}
      <OwnerSheet
        open={Boolean(payTarget)}
        onClose={() => setPayTarget(null)}
        title="Record booking payment"
        subtitle={
          payTarget
            ? `${payTarget.residentDetails?.fullName || 'Guest'} · ${payTarget.bookingNumber}`
            : ''
        }
        maxWidth="max-w-sm"
      >
        {payTarget && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              offlinePayMut.mutate({
                purpose: 'BOOKING_ADVANCE',
                bookingId: payTarget._id,
                amountPaise: Math.round(Number(payAmountRupees || 0) * 100),
                method: payMode,
                offlineReference: payRef.trim() || `CHK-${Date.now().toString().slice(-4)}`,
              });
            }}
            className="flex flex-col gap-3 text-xs"
          >
            <label className="flex flex-col gap-1">
              <span className="font-medium text-[#06281F]">Amount received (₹)</span>
              <input
                required
                type="number"
                min={1}
                value={payAmountRupees}
                onChange={(e) => setPayAmountRupees(e.target.value)}
                className="w-full h-12 rounded-xl border border-[#DEE5E1] bg-white px-3.5 text-base font-semibold tabular-nums focus:outline-none focus:border-[#006A62]"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-medium text-[#06281F]">Mode</span>
              <select
                value={payMode}
                onChange={(e) => setPayMode(e.target.value)}
                className="w-full h-12 rounded-xl border border-[#DEE5E1] bg-white px-3 text-sm focus:outline-none focus:border-[#006A62]"
              >
                <option value="UPI">UPI / QR</option>
                <option value="CASH">Cash</option>
                <option value="BANK_TRANSFER">Bank transfer</option>
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-medium text-[#06281F]">Reference / UTR (optional)</span>
              <input
                type="text"
                placeholder="e.g. 435912884012"
                value={payRef}
                onChange={(e) => setPayRef(e.target.value)}
                className="w-full h-12 rounded-xl border border-[#DEE5E1] bg-white px-3.5 text-sm tabular-nums focus:outline-none focus:border-[#006A62]"
              />
            </label>
            <button
              type="submit"
              disabled={offlinePayMut.isPending}
              className="w-full min-h-[48px] rounded-xl bg-[#006A62] hover:bg-[#005142] text-white text-sm font-medium cursor-pointer disabled:opacity-60"
            >
              {offlinePayMut.isPending ? 'Saving...' : 'Save payment & confirm'}
            </button>
          </form>
        )}
      </OwnerSheet>
    </div>
  );
}

export function OwnerPendingDuesPage() {
  const queryClient = useQueryClient();
  const { activeOrganizationId, activePropertyId } = useAuthStore();
  const [propertyFilter, setPropertyFilter] = useState('');
  const [payTarget, setPayTarget] = useState(null);
  const [amountRupees, setAmountRupees] = useState('');
  const [payMethod, setPayMethod] = useState('UPI');
  const [payRef, setPayRef] = useState('');
  const [remindingAll, setRemindingAll] = useState(false);

  const q = useQuery({
    queryKey: ['owner', 'rent', activeOrganizationId],
    queryFn: () => ownerService.listRentAndCollections(),
    enabled: Boolean(activeOrganizationId),
  });
  const propsQ = useQuery({
    queryKey: ['owner', 'properties', activeOrganizationId],
    queryFn: ownerService.listProperties,
    enabled: Boolean(activeOrganizationId),
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['owner', 'rent'] });
    queryClient.invalidateQueries({ queryKey: ['owner', 'finance'] });
    queryClient.invalidateQueries({ queryKey: ['owner', 'dashboard'] });
  };

  const payMut = useMutation({
    mutationFn: (payload) => paymentService.recordOffline(payload),
    onSuccess: () => {
      toast.success('Payment recorded & receipt issued');
      setPayTarget(null);
      setPayRef('');
      invalidate();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const remindMut = useMutation({
    mutationFn: (invoiceId) => ownerService.remindRentInvoice(invoiceId),
    onSuccess: () => {
      toast.success('Rent reminder sent');
      invalidate();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  if (q.isLoading) return <PageSkeleton rows={4} />;

  const todayMs = startOfDay(new Date());
  const scopedPropId = propertyFilter || activePropertyId || '';
  const invoices = (q.data?.invoices || [])
    .filter(
      (i) =>
        (i.balanceAmountPaise || 0) > 0 &&
        (!scopedPropId || (i.property?._id || i.property) === scopedPropId)
    )
    .map((inv) => {
      const dueMs = inv.dueDate ? startOfDay(inv.dueDate) : null;
      const isOverdue = inv.status === 'OVERDUE' || (dueMs !== null && dueMs < todayMs);
      const daysOverdue =
        isOverdue && dueMs !== null ? Math.max(1, Math.round((todayMs - dueMs) / 86400000)) : 0;
      return { ...inv, isOverdue, daysOverdue };
    });

  const totalDue = invoices.reduce((s, i) => s + (i.balanceAmountPaise || 0), 0);
  const overdueCount = invoices.filter((i) => i.isOverdue).length;

  const handleRemindAll = async () => {
    if (!invoices.length) return;
    setRemindingAll(true);
    try {
      await Promise.all(invoices.map((inv) => ownerService.remindRentInvoice(inv._id)));
      toast.success(`Reminders sent for ${invoices.length} pending invoice${invoices.length === 1 ? '' : 's'}`);
      invalidate();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setRemindingAll(false);
    }
  };

  const payBalancePaise = payTarget?.balanceAmountPaise || 0;
  const enteredPaise = Math.round(Number(amountRupees || 0) * 100);
  const balanceAfterPaise = Math.max(0, payBalancePaise - (Number.isFinite(enteredPaise) ? enteredPaise : 0));

  return (
    <div className="flex flex-col gap-4 max-w-5xl">
      <div className="hidden md:block">
        <h1 className="font-heading text-2xl font-semibold text-[#06281F]">Pending dues</h1>
        <p className="text-xs text-[#52655F] mt-0.5">
          Track unpaid &amp; overdue rent invoices across your properties
        </p>
      </div>

      {/* Summary & Controls Card */}
      <section className="bg-white rounded-2xl border border-[#DEE5E1] p-4 flex flex-col gap-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex flex-col gap-0.5">
            <span className="text-xs text-[#52655F]">Total pending across scope</span>
            <span className="font-heading text-3xl font-semibold text-[#B42318] tabular-nums">
              {formatINR(totalDue)}
            </span>
            <span className="text-xs text-[#52655F] tabular-nums">
              {invoices.length} unpaid invoice{invoices.length === 1 ? '' : 's'} · {overdueCount}{' '}
              overdue
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!activePropertyId && (
              <select
                aria-label="Filter pending dues by property"
                value={propertyFilter}
                onChange={(e) => setPropertyFilter(e.target.value)}
                className="min-h-[40px] px-3 rounded-xl border border-[#DEE5E1] bg-white text-xs font-medium text-[#06281F] focus:outline-none focus:border-[#006A62]"
              >
                <option value="">All properties</option>
                {(propsQ.data?.properties || []).map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.name}
                  </option>
                ))}
              </select>
            )}
            {invoices.length > 0 && (
              <button
                type="button"
                disabled={remindingAll}
                onClick={handleRemindAll}
                className="min-h-[40px] px-3.5 rounded-xl bg-white border border-[#DEE5E1] text-[#06281F] text-xs font-medium inline-flex items-center gap-1.5 hover:bg-[#E6F7F2] cursor-pointer disabled:opacity-60"
              >
                <Bell className="w-4 h-4 text-[#006A62]" />
                {remindingAll ? 'Sending...' : 'Remind all'}
              </button>
            )}
            <button
              type="button"
              onClick={() => ownerService.downloadExport('outstanding-rent', 'csv')}
              className="min-h-[40px] px-3.5 rounded-xl bg-[#E6F7F2] text-[#006A62] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
          </div>
        </div>
      </section>

      {/* Pending Invoice Cards */}
      {invoices.length > 0 ? (
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {invoices.map((inv) => {
            const residentName = inv.resident?.fullName || 'Resident';
            const bedNumber = inv.stay?.bed?.bedNumber || '';
            return (
              <article
                key={inv._id}
                className={`bg-white rounded-2xl border border-[#DEE5E1] p-4 flex flex-col gap-3 ${
                  inv.isOverdue ? 'border-l-4 border-l-[#B42318]' : ''
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-10 h-10 rounded-full bg-[#E6F7F2] text-[#006A62] font-heading text-sm font-semibold inline-flex items-center justify-center shrink-0">
                      {getInitials(residentName)}
                    </span>
                    <div className="min-w-0">
                      <h2 className="font-heading text-sm font-semibold text-[#06281F] truncate">
                        {residentName}
                      </h2>
                      <p className="text-xs text-[#52655F] tabular-nums truncate">
                        {inv.invoiceNumber}
                        {inv.property?.name ? ` · ${inv.property.name}` : ''}
                        {bedNumber ? ` · ${bedNumber}` : ''}
                      </p>
                    </div>
                  </div>
                  <OwnerStatusBadge tone={inv.isOverdue ? 'error' : 'warning'}>
                    {inv.isOverdue ? 'Overdue' : 'Pending'}
                  </OwnerStatusBadge>
                </div>

                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-xs text-[#52655F] tabular-nums">
                    Month {inv.billingMonth} · Due {formatDateIN(inv.dueDate)}
                    {inv.isOverdue ? ` (${inv.daysOverdue}d late)` : ''}
                  </span>
                  <span className="text-base font-bold text-[#B42318] tabular-nums">
                    {formatINR(inv.balanceAmountPaise)}
                  </span>
                </div>

                {inv.reminderSentAt && (
                  <p className="text-[11px] text-[#52655F] tabular-nums">
                    Last reminder {formatDateIN(inv.reminderSentAt)}
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setPayTarget(inv);
                      setAmountRupees(String(Math.round(inv.balanceAmountPaise / 100)));
                      setPayMethod('UPI');
                      setPayRef('');
                    }}
                    className="min-h-[44px] px-3.5 rounded-xl bg-[#006A62] hover:bg-[#005142] text-white text-xs font-medium cursor-pointer"
                  >
                    Record payment
                  </button>
                  <button
                    type="button"
                    disabled={remindMut.isPending}
                    onClick={() => remindMut.mutate(inv._id)}
                    className="min-h-[44px] px-3 rounded-xl bg-white border border-[#DEE5E1] text-[#06281F] text-xs font-medium inline-flex items-center gap-1.5 hover:bg-[#F8FAF9] cursor-pointer disabled:opacity-60"
                  >
                    <Bell className="w-4 h-4 text-[#006A62]" />
                    Send reminder
                  </button>
                </div>
              </article>
            );
          })}
        </section>
      ) : (
        <div className="bg-white rounded-2xl border border-[#DEE5E1] p-8 flex flex-col items-center text-center gap-2">
          <span className="w-12 h-12 rounded-full bg-[#E6F7F2] text-[#006A62] inline-flex items-center justify-center">
            <CheckCircle2 className="w-6 h-6" />
          </span>
          <p className="font-heading text-base font-semibold text-[#06281F]">Zero pending dues</p>
          <p className="text-xs text-[#52655F]">All current cycle rent invoices are settled.</p>
        </div>
      )}

      <OwnerSheet
        open={Boolean(payTarget)}
        onClose={() => setPayTarget(null)}
        title="Record payment"
        subtitle={
          payTarget ? `${payTarget.resident?.fullName || 'Resident'} · ${payTarget.invoiceNumber}` : ''
        }
        maxWidth="max-w-sm"
      >
        {payTarget && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const amountPaise = Math.round(Number(amountRupees) * 100);
              if (!Number.isFinite(amountPaise) || amountPaise <= 0) {
                toast.error('Enter a valid amount greater than ₹0');
                return;
              }
              if (amountPaise > payBalancePaise) {
                toast.error('Amount exceeds remaining invoice balance');
                return;
              }
              payMut.mutate({
                purpose: 'RENT_INVOICE',
                rentInvoiceId: payTarget._id,
                amountPaise,
                method: payMethod,
                offlineReference: payRef.trim(),
              });
            }}
            className="flex flex-col gap-3.5 text-xs"
          >
            <label className="flex flex-col gap-1">
              <span className="font-medium text-[#06281F]">Amount (₹)</span>
              <input
                required
                type="number"
                min={1}
                value={amountRupees}
                onChange={(e) => setAmountRupees(e.target.value)}
                className="w-full h-12 rounded-xl border border-[#DEE5E1] px-3.5 text-sm font-semibold tabular-nums focus:outline-none focus:border-[#006A62]"
              />
              <span className="text-[11px] font-medium text-[#006A62] tabular-nums">
                Balance after: {formatINR(balanceAfterPaise)}
              </span>
            </label>

            <div className="grid grid-cols-3 gap-2">
              {[
                { key: 'UPI', label: 'UPI / QR' },
                { key: 'CASH', label: 'Cash' },
                { key: 'BANK_TRANSFER', label: 'Bank' },
              ].map((m) => (
                <button
                  key={m.key}
                  type="button"
                  onClick={() => setPayMethod(m.key)}
                  className={`min-h-[42px] rounded-xl text-xs font-medium cursor-pointer transition-colors ${
                    payMethod === m.key
                      ? 'bg-[#006A62] text-white'
                      : 'bg-white border border-[#DEE5E1] text-[#06281F]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <label className="flex flex-col gap-1">
              <span className="font-medium text-[#06281F]">Reference / UTR (optional)</span>
              <input
                type="text"
                placeholder="e.g. UPI-834489120099"
                value={payRef}
                onChange={(e) => setPayRef(e.target.value)}
                className="w-full h-12 rounded-xl border border-[#DEE5E1] px-3.5 text-sm focus:outline-none focus:border-[#006A62]"
              />
            </label>

            <button
              type="submit"
              disabled={payMut.isPending}
              className="w-full min-h-[48px] rounded-xl bg-[#006A62] hover:bg-[#005142] text-white text-sm font-medium cursor-pointer disabled:opacity-60"
            >
              {payMut.isPending ? 'Saving...' : 'Save payment'}
            </button>
          </form>
        )}
      </OwnerSheet>
    </div>
  );
}

export function OwnerDepositsPage() {
  const queryClient = useQueryClient();
  const { activeOrganizationId, activePropertyId } = useAuthStore();
  const [filter, setFilter] = useState('all');
  const [refundTarget, setRefundTarget] = useState(null);
  const [deductionsRupees, setDeductionsRupees] = useState('0');
  const [refundRef, setRefundRef] = useState('');
  const [refundNotes, setRefundNotes] = useState('');

  const q = useQuery({
    queryKey: ['owner', 'deposits', activeOrganizationId],
    queryFn: ownerService.listDeposits,
    enabled: Boolean(activeOrganizationId),
  });

  const refundMut = useMutation({
    mutationFn: ({ id, payload }) => ownerService.settleDepositRefund(id, payload),
    onSuccess: () => {
      toast.success('Security deposit refund processed');
      setRefundTarget(null);
      setRefundRef('');
      setRefundNotes('');
      queryClient.invalidateQueries({ queryKey: ['owner', 'deposits'] });
      queryClient.invalidateQueries({ queryKey: ['owner', 'finance'] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  if (q.isLoading) return <PageSkeleton rows={3} />;

  const deposits = (q.data?.deposits || []).filter(
    (d) => !activePropertyId || (d.property?._id || d.property) === activePropertyId
  );
  const dueBookings = (q.data?.dueBookings || []).filter(
    (b) => !activePropertyId || b.property === activePropertyId
  );

  const heldDeposits = deposits.filter((d) => d.status === 'HELD');
  const totalHeldPaise = heldDeposits.reduce((s, d) => s + (d.amountHeldPaise || 0), 0);
  const inSettlementDeposits = heldDeposits.filter((d) => d.inSettlement);
  const refundedDeposits = deposits.filter((d) =>
    ['REFUNDED', 'FORFEITED', 'PARTIALLY_REFUNDED'].includes(d.status)
  );
  const refundedTotalPaise = deposits.reduce((s, d) => s + (d.refundedPaise || 0), 0);

  const visibleDeposits =
    filter === 'held'
      ? heldDeposits.filter((d) => !d.inSettlement)
      : filter === 'settlement'
        ? inSettlementDeposits
        : filter === 'refunded'
          ? refundedDeposits
          : filter === 'due'
            ? []
            : deposits;

  const visibleDue = filter === 'due' || filter === 'all' ? dueBookings : [];

  const filterItems = [
    { key: 'all', label: 'All' },
    { key: 'held', label: 'Held', count: heldDeposits.length - inSettlementDeposits.length },
    { key: 'settlement', label: 'In settlement', count: inSettlementDeposits.length },
    { key: 'due', label: 'Due', count: dueBookings.length },
    { key: 'refunded', label: 'Refunded', count: refundedDeposits.length },
  ];

  const netRefundablePaise = refundTarget
    ? Math.max(
        0,
        (refundTarget.amountHeldPaise || 0) - Math.round(Number(deductionsRupees || 0) * 100)
      )
    : 0;

  return (
    <div className="flex flex-col gap-4 max-w-5xl">
      <div className="hidden md:block">
        <h1 className="font-heading text-2xl font-semibold text-[#06281F]">Security deposits</h1>
        <p className="text-xs text-[#52655F] mt-0.5">
          Track refundable deposits held, checkout settlements &amp; refund records
        </p>
      </div>

      {/* A) Summary Card */}
      <section className="bg-white rounded-2xl border border-[#DEE5E1] p-4 flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          <span className="text-xs text-[#52655F]">Deposits held</span>
          <span className="font-heading text-3xl font-semibold text-[#06281F] tabular-nums">
            {formatINR(totalHeldPaise)}
          </span>
          <span className="inline-flex items-center gap-1.5 text-xs text-[#52655F] pt-0.5">
            <Info className="w-4 h-4 text-[#006A62] shrink-0" />
            Refundable to residents — not income
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2 pt-3 border-t border-[#DEE5E1]">
          <div className="flex flex-col gap-0.5">
            <span className="text-[11px] text-[#52655F]">Residents</span>
            <span className="font-heading text-base font-semibold text-[#06281F] tabular-nums">
              {heldDeposits.length}
            </span>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="text-[11px] text-[#52655F]">In settlement</span>
            <span className="font-heading text-base font-semibold text-[#79510E] tabular-nums">
              {inSettlementDeposits.length}
            </span>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="text-[11px] text-[#52655F]">Refunded</span>
            <span className="font-heading text-base font-semibold text-[#06281F] tabular-nums">
              {formatINR(refundedTotalPaise)}
            </span>
          </div>
        </div>
      </section>

      {/* B) Filter Chips */}
      <OwnerFilterTabs
        items={filterItems}
        activeKey={filter}
        onChange={setFilter}
        ariaLabel="Filter deposits by status"
      />

      {/* C) Deposit & Due Cards */}
      {visibleDeposits.length > 0 || visibleDue.length > 0 ? (
        <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {visibleDeposits.map((d) => {
            const residentName = d.resident?.fullName || 'Resident';
            const isInSettlement = Boolean(d.inSettlement);
            const isRefunded = d.status === 'REFUNDED' || d.status === 'PARTIALLY_REFUNDED';
            const isForfeited = d.status === 'FORFEITED';

            return (
              <article
                key={d._id}
                className="bg-white rounded-2xl border border-[#DEE5E1] p-4 flex flex-col gap-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-10 h-10 rounded-full bg-[#E6F7F2] text-[#006A62] font-heading text-sm font-semibold inline-flex items-center justify-center shrink-0">
                      {getInitials(residentName)}
                    </span>
                    <div className="min-w-0">
                      <h2 className="font-heading text-sm font-semibold text-[#06281F] truncate">
                        {residentName}
                      </h2>
                      <p className="text-xs text-[#52655F] tabular-nums truncate">
                        {d.property?.name || 'Property'}
                        {d.stay?.stayNumber ? ` · ${d.stay.stayNumber}` : ''}
                      </p>
                    </div>
                  </div>
                  <OwnerStatusBadge
                    tone={
                      isInSettlement
                        ? 'warning'
                        : isForfeited
                          ? 'error'
                          : isRefunded
                            ? 'neutral'
                            : 'mint'
                    }
                  >
                    {isInSettlement
                      ? 'In settlement'
                      : isForfeited
                        ? 'Forfeited'
                        : isRefunded
                          ? 'Refunded'
                          : 'Held'}
                  </OwnerStatusBadge>
                </div>

                <div className="flex items-baseline justify-between gap-2 flex-wrap">
                  <span className="text-base font-bold text-[#06281F] tabular-nums">
                    {formatINR(d.amountHeldPaise)}
                  </span>
                  <span className="text-xs text-[#52655F] tabular-nums">
                    {isInSettlement && d.moveOutDate
                      ? `Move-out ${formatDateIN(d.moveOutDate)}`
                      : isRefunded || isForfeited
                        ? `Refunded ${formatINR(d.refundedPaise || 0)}${d.deductionsPaise ? ` · Ded. ${formatINR(d.deductionsPaise)}` : ''}`
                        : `Held since ${formatDateIN(d.stay?.checkInDate || d.createdAt)}`}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {isInSettlement ? (
                    <Link
                      to="/owner/checkouts"
                      className="min-h-[44px] px-4 rounded-xl bg-[#006A62] hover:bg-[#005142] text-white text-xs font-medium inline-flex items-center justify-center"
                    >
                      Open settlement
                    </Link>
                  ) : d.status === 'HELD' ? (
                    <>
                      <Link
                        to="/owner/residents"
                        className="min-h-[44px] px-4 rounded-xl bg-white border border-[#DEE5E1] text-[#06281F] hover:bg-[#F8FAF9] text-xs font-medium inline-flex items-center justify-center"
                      >
                        View stay
                      </Link>
                      <button
                        type="button"
                        onClick={() => {
                          setRefundTarget(d);
                          setDeductionsRupees('0');
                          setRefundRef('');
                          setRefundNotes('');
                        }}
                        className="min-h-[44px] px-4 rounded-xl bg-[#06281F] hover:bg-[#153D32] text-white text-xs font-medium cursor-pointer"
                      >
                        Process refund
                      </button>
                    </>
                  ) : (
                    <span className="text-xs text-[#52655F]">{d.notes || 'Settled'}</span>
                  )}
                </div>
              </article>
            );
          })}

          {visibleDue.map((b) => (
            <article
              key={`due-${b._id}`}
              className="bg-white rounded-2xl border border-[#DEE5E1] p-4 flex flex-col gap-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-10 h-10 rounded-full bg-[#FCEDEA] text-[#B42318] font-heading text-sm font-semibold inline-flex items-center justify-center shrink-0">
                    {getInitials(b.residentName)}
                  </span>
                  <div className="min-w-0">
                    <h2 className="font-heading text-sm font-semibold text-[#06281F] truncate">
                      {b.residentName}
                    </h2>
                    <p className="text-xs text-[#52655F] tabular-nums truncate">
                      {b.propertyName} · {b.bookingNumber}
                    </p>
                  </div>
                </div>
                <OwnerStatusBadge tone="error">Due</OwnerStatusBadge>
              </div>

              <div className="flex items-baseline justify-between gap-2">
                <span className="text-base font-bold text-[#B42318] tabular-nums">
                  {formatINR(b.amountPaise)}
                </span>
                <span className="text-xs text-[#52655F]">Not collected</span>
              </div>

              <div className="pt-1">
                <Link
                  to="/owner/check-ins"
                  className="min-h-[44px] px-4 rounded-xl bg-[#006A62] hover:bg-[#005142] text-white text-xs font-medium inline-flex items-center justify-center"
                >
                  Open check-in
                </Link>
              </div>
            </article>
          ))}
        </section>
      ) : (
        <div className="bg-white rounded-2xl border border-[#DEE5E1] p-8 text-center">
          <p className="font-heading text-base font-semibold text-[#06281F]">
            No deposits in this view
          </p>
          <p className="text-xs text-[#52655F] mt-1">
            Deposits from active stays and completed checkout settlements will appear here.
          </p>
        </div>
      )}

      {/* D) Soft Mint Policy Note */}
      <aside className="bg-[#E6F7F2] rounded-2xl border border-[#D2E7DF] p-4 flex items-start gap-3">
        <ShieldCheck className="w-5 h-5 text-[#006A62] shrink-0 mt-0.5" />
        <p className="text-xs text-[#06281F] leading-relaxed">
          Deposits are refunded through checkout settlement so deductions and receipts stay on
          record.
        </p>
      </aside>

      {/* Refund Sheet */}
      <OwnerSheet
        open={Boolean(refundTarget)}
        onClose={() => setRefundTarget(null)}
        title="Settle deposit refund"
        subtitle={
          refundTarget
            ? `${refundTarget.resident?.fullName || 'Resident'} · Held ${formatINR(refundTarget.amountHeldPaise)}`
            : ''
        }
        maxWidth="max-w-sm"
      >
        {refundTarget && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              refundMut.mutate({
                id: refundTarget._id,
                payload: {
                  deductionsPaise: Math.max(0, Math.round(Number(deductionsRupees || 0) * 100)),
                  reference: refundRef.trim(),
                  notes: refundNotes.trim(),
                },
              });
            }}
            className="flex flex-col gap-3.5 text-xs"
          >
            <label className="flex flex-col gap-1">
              <span className="font-medium text-[#06281F]">Deductions / pending dues (₹)</span>
              <input
                type="number"
                min={0}
                value={deductionsRupees}
                onChange={(e) => setDeductionsRupees(e.target.value)}
                className="w-full h-12 rounded-xl border border-[#DEE5E1] px-3.5 text-sm tabular-nums focus:outline-none focus:border-[#006A62]"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-medium text-[#06281F]">UTR / reference (optional)</span>
              <input
                type="text"
                placeholder="e.g. IMPS-435912884012"
                value={refundRef}
                onChange={(e) => setRefundRef(e.target.value)}
                className="w-full h-12 rounded-xl border border-[#DEE5E1] px-3.5 text-sm focus:outline-none focus:border-[#006A62]"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-medium text-[#06281F]">Notes (optional)</span>
              <input
                type="text"
                placeholder="e.g. Full refund after room check"
                value={refundNotes}
                onChange={(e) => setRefundNotes(e.target.value)}
                className="w-full h-12 rounded-xl border border-[#DEE5E1] px-3.5 text-sm focus:outline-none focus:border-[#006A62]"
              />
            </label>

            <div className="p-3.5 rounded-xl bg-[#E6F7F2] border border-[#D2E7DF] flex items-center justify-between font-semibold text-[#06281F]">
              <span>Net refundable</span>
              <span className="text-sm text-[#006A62] tabular-nums">
                {formatINR(netRefundablePaise)}
              </span>
            </div>

            <button
              type="submit"
              disabled={refundMut.isPending}
              className="w-full min-h-[48px] rounded-xl bg-[#006A62] hover:bg-[#005142] text-white text-sm font-medium cursor-pointer disabled:opacity-60"
            >
              {refundMut.isPending ? 'Processing...' : 'Confirm refund'}
            </button>
          </form>
        )}
      </OwnerSheet>
    </div>
  );
}

export function OwnerCheckoutsPage() {
  const queryClient = useQueryClient();
  const { activeOrganizationId, activePropertyId } = useAuthStore();
  const q = useQuery({
    queryKey: ['owner', 'residents', activeOrganizationId],
    queryFn: () => ownerService.listResidents(),
    enabled: Boolean(activeOrganizationId),
  });

  const [selectedNoticeId, setSelectedNoticeId] = useState('');
  const [deductionsByNotice, setDeductionsByNotice] = useState({});
  const [addDedOpen, setAddDedOpen] = useState(false);
  const [dedReason, setDedReason] = useState('Cleaning');
  const [dedNote, setDedNote] = useState('');
  const [dedAmountRupees, setDedAmountRupees] = useState('');

  const [refundMode, setRefundMode] = useState('UPI');
  const [refundRef, setRefundRef] = useState('');
  const [refundDate, setRefundDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [releaseBed, setReleaseBed] = useState(true);
  const [sendStatement, setSendStatement] = useState(true);
  const [showProrateInfo, setShowProrateInfo] = useState(false);

  const checkoutMut = useMutation({
    mutationFn: ({ id, deductionsPaise, deductionNotes }) =>
      ownerService.completeCheckout(id, { deductionsPaise, deductionNotes }),
    onSuccess: () => {
      toast.success('Settlement recorded, bed released & My Stay access revoked!');
      setRefundRef('');
      queryClient.invalidateQueries({ queryKey: ['owner', 'residents'] });
      queryClient.invalidateQueries({ queryKey: ['owner', 'inventory'] });
      queryClient.invalidateQueries({ queryKey: ['owner', 'dashboard'] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  if (q.isLoading) return <PageSkeleton rows={3} />;

  const stays = q.data?.stays || [];
  const stayMap = new Map(stays.map((s) => [String(s._id), s]));

  const notices = (q.data?.checkoutNotices || [])
    .filter((n) => {
      if (!activePropertyId) return true;
      return (n.property?._id || n.property) === activePropertyId;
    })
    .map((n) => ({
      ...n,
      stayDoc: stayMap.get(String(n.stay?._id || n.stay)) || null,
    }));

  if (notices.length === 0) {
    return (
      <div className="flex flex-col gap-4">
        <div className="hidden md:block">
          <h1 className="font-heading text-2xl font-semibold text-[#06281F]">
            Checkout settlement
          </h1>
          <p className="text-xs text-[#52655F] mt-0.5">
            Verify notice periods, itemize deductions &amp; settle refundable security deposits
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-[#DEE5E1] p-8 text-center">
          <p className="font-heading text-base font-semibold text-[#06281F]">
            No active resident checkout notices
          </p>
          <p className="text-xs text-[#52655F] mt-1">
            When a resident submits a move-out notice, their settlement ledger will appear here.
          </p>
        </div>
      </div>
    );
  }

  const activeNotice =
    notices.find((n) => n._id === selectedNoticeId) ||
    notices.find((n) => n.status !== 'COMPLETED') ||
    notices[0];

  const isCompleted = activeNotice.status === 'COMPLETED';
  const stayDoc = activeNotice.stayDoc;
  const residentName = activeNotice.resident?.fullName || 'Resident';
  const propertyName = activeNotice.property?.name || stayDoc?.property?.name || 'Property';
  const bedLabel = stayDoc?.bed?.bedNumber || '—';
  const roomLabel = stayDoc?.room?.roomNumber || '—';

  const dedItems = deductionsByNotice[activeNotice._id] || [];
  const itemDedPaise = dedItems.reduce((sum, d) => sum + d.amountPaise, 0);
  const heldPaise =
    activeNotice.settlement?.depositHeldPaise || stayDoc?.securityDepositPaise || 0;
  const pendingRentPaise = activeNotice.settlement?.pendingRentPaise || 0;
  const activeDedPaise = isCompleted
    ? activeNotice.settlement?.deductionsPaise || 0
    : itemDedPaise;
  const netRefundPaise = Math.max(0, heldPaise - pendingRentPaise - activeDedPaise);

  const handleAddDeduction = (e) => {
    e.preventDefault();
    const rupees = Number(dedAmountRupees);
    if (!Number.isFinite(rupees) || rupees <= 0) {
      toast.error('Enter a valid deduction amount');
      return;
    }
    const nextItem = {
      id: `${Date.now()}`,
      reason: dedReason,
      note: dedNote.trim(),
      amountPaise: Math.round(rupees * 100),
    };
    setDeductionsByNotice((prev) => ({
      ...prev,
      [activeNotice._id]: [...(prev[activeNotice._id] || []), nextItem],
    }));
    setDedAmountRupees('');
    setDedNote('');
    setAddDedOpen(false);
  };

  const removeDeduction = (id) => {
    setDeductionsByNotice((prev) => ({
      ...prev,
      [activeNotice._id]: (prev[activeNotice._id] || []).filter((item) => item.id !== id),
    }));
  };

  const handleConfirmSettlement = () => {
    const itemsText = dedItems
      .map((d) => `${d.reason}${d.note ? ` (${d.note})` : ''}: ₹${Math.round(d.amountPaise / 100)}`)
      .join('; ');
    const refundNote = `Refund via ${refundMode}${refundRef.trim() ? ` (Ref ${refundRef.trim()})` : ''} on ${refundDate}`;
    const deductionNotes = [itemsText, refundNote].filter(Boolean).join(' | ');
    checkoutMut.mutate({
      id: activeNotice._id,
      deductionsPaise: itemDedPaise,
      deductionNotes,
    });
  };

  return (
    <div className="flex flex-col gap-4 max-w-3xl">
      <div className="hidden md:block">
        <h1 className="font-heading text-2xl font-semibold text-[#06281F]">
          Checkout settlement
        </h1>
        <p className="text-xs text-[#52655F] mt-0.5 tabular-nums">
          {residentName} · {propertyName} · {bedLabel}
        </p>
      </div>

      {/* Multi-notice Switcher */}
      {notices.length > 1 && (
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
          {notices.map((n) => {
            const selected = n._id === activeNotice._id;
            return (
              <button
                key={n._id}
                type="button"
                onClick={() => setSelectedNoticeId(n._id)}
                className={`min-h-[40px] px-3.5 rounded-full text-xs font-medium shrink-0 cursor-pointer transition-colors ${
                  selected
                    ? 'bg-[#006A62] text-white'
                    : 'bg-white border border-[#DEE5E1] text-[#06281F] hover:bg-[#E6F7F2]'
                }`}
              >
                {n.resident?.fullName || 'Resident'} ({n.status})
              </button>
            );
          })}
        </div>
      )}

      {/* 3-Step Anchor Indicator */}
      <nav
        aria-label="Settlement steps"
        className="bg-white rounded-xl border border-[#DEE5E1] p-1.5 grid grid-cols-3 gap-1"
      >
        <a
          href="#checkout-review"
          className="min-h-9 rounded-lg bg-[#006A62] text-white text-xs font-medium px-2 inline-flex items-center justify-center tabular-nums"
        >
          1 Review
        </a>
        <a
          href="#checkout-deductions"
          className="min-h-9 rounded-lg text-[#06281F] text-xs font-medium px-2 inline-flex items-center justify-center hover:bg-[#F8FAF9] tabular-nums"
        >
          2 Deductions
        </a>
        <a
          href="#checkout-refund"
          className="min-h-9 rounded-lg text-[#06281F] text-xs font-medium px-2 inline-flex items-center justify-center hover:bg-[#F8FAF9] tabular-nums"
        >
          3 Refund
        </a>
      </nav>

      {/* A) Notice Details Card */}
      <section
        id="checkout-review"
        className="bg-white rounded-2xl border border-[#DEE5E1] p-4 flex flex-col gap-3"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-heading text-base font-semibold text-[#06281F]">Notice details</h2>
          <OwnerStatusBadge tone={isCompleted ? 'mint' : 'warning'}>
            {isCompleted ? 'Settled' : activeNotice.status}
          </OwnerStatusBadge>
        </div>

        <ul className="flex flex-col gap-2 text-sm text-[#06281F]">
          <li className="flex items-center gap-2.5 tabular-nums">
            <Calendar className="w-4 h-4 text-[#52655F] shrink-0" />
            <span>Notice given {formatDateIN(activeNotice.noticeSubmittedAt || activeNotice.createdAt)}</span>
          </li>
          <li className="flex items-center gap-2.5 tabular-nums">
            <LogOut className="w-4 h-4 text-[#52655F] shrink-0" />
            <span>Move-out {formatDateIN(activeNotice.requestedCheckoutDate)}</span>
          </li>
          <li className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2.5 tabular-nums">
              <ShieldCheck className="w-4 h-4 text-[#52655F] shrink-0" />
              <span>Notice period {activeNotice.noticePeriodDaysRequired ?? 30} days</span>
            </span>
            <OwnerStatusBadge tone={activeNotice.meetsNoticePeriodPolicy !== false ? 'mint' : 'warning'}>
              {activeNotice.meetsNoticePeriodPolicy !== false ? 'Met' : 'Short notice'}
            </OwnerStatusBadge>
          </li>
        </ul>

        {activeNotice.reason && (
          <p className="text-xs text-[#52655F] bg-[#F8FAF9] rounded-xl border border-[#DEE5E1] px-3 py-2">
            Reason: {activeNotice.reason}
          </p>
        )}

        <p className="text-xs text-[#52655F] tabular-nums">
          {activeNotice.stay?.stayNumber || stayDoc?.stayNumber || 'Stay'} · Room {roomLabel} · Bed{' '}
          {bedLabel}
          {stayDoc?.checkInDate ? ` · Checked in ${formatDateIN(stayDoc.checkInDate)}` : ''}
        </p>
      </section>

      {/* B) Stay Ledger Card */}
      <section className="bg-white rounded-2xl border border-[#DEE5E1] p-4 flex flex-col gap-3">
        <h2 className="font-heading text-base font-semibold text-[#06281F]">Stay ledger</h2>

        <div className="flex flex-col gap-2.5 text-sm">
          <div className="flex items-center justify-between gap-3">
            <span className="text-[#06281F]">Deposit held</span>
            <span className="font-semibold text-[#06281F] tabular-nums">
              {formatINR(heldPaise)}
            </span>
          </div>
          <hr className="border-[#DEE5E1]" />
          <div className="flex items-center justify-between gap-3">
            <span className="inline-flex items-center gap-1.5">
              <span className="text-[#06281F]">Pending rent</span>
              <button
                type="button"
                onClick={() => setShowProrateInfo((v) => !v)}
                aria-label="Rent settlement note"
                className="text-[#52655F] hover:text-[#06281F] cursor-pointer"
              >
                <Info className="w-4 h-4" />
              </button>
            </span>
            <span
              className={`font-semibold tabular-nums ${
                pendingRentPaise > 0 ? 'text-[#B42318]' : 'text-[#52655F]'
              }`}
            >
              {formatINR(pendingRentPaise)}
            </span>
          </div>
          {showProrateInfo && (
            <p className="text-xs text-[#52655F] bg-[#F8FAF9] rounded-xl border border-[#DEE5E1] px-3 py-2">
              Includes any unpaid monthly invoices linked to this active stay.
            </p>
          )}
        </div>
      </section>

      {/* C) Deductions Card */}
      <section
        id="checkout-deductions"
        className="bg-white rounded-2xl border border-[#DEE5E1] p-4 flex flex-col gap-3"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-heading text-base font-semibold text-[#06281F]">Deductions</h2>
          {!isCompleted && (
            <button
              type="button"
              onClick={() => setAddDedOpen(true)}
              className="text-xs font-medium text-[#006A62] hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Add deduction
            </button>
          )}
        </div>

        {isCompleted ? (
          <div className="bg-[#F8FAF9] rounded-xl border border-[#DEE5E1] p-3 text-xs flex flex-col gap-1">
            <div className="flex justify-between font-medium text-[#06281F]">
              <span>Recorded deductions</span>
              <span className="tabular-nums">{formatINR(activeDedPaise)}</span>
            </div>
            {activeNotice.settlement?.deductionNotes && (
              <p className="text-[#52655F]">{activeNotice.settlement.deductionNotes}</p>
            )}
          </div>
        ) : dedItems.length > 0 ? (
          <div className="flex flex-col gap-2">
            {dedItems.map((item) => (
              <div
                key={item.id}
                className="bg-[#F8FAF9] rounded-xl border border-[#DEE5E1] p-3 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="text-xs font-medium text-[#06281F]">{item.reason}</div>
                  {item.note && <div className="text-[11px] text-[#52655F]">{item.note}</div>}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-sm font-semibold text-[#06281F] tabular-nums">
                    {formatINR(item.amountPaise)}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeDeduction(item.id)}
                    aria-label={`Remove ${item.reason}`}
                    className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-[#52655F] hover:text-[#B42318] hover:bg-[#FCEDEA] cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-[#52655F] bg-[#F8FAF9] rounded-xl border border-[#DEE5E1] px-3 py-2.5">
            No deductions added. Tap &ldquo;+ Add deduction&rdquo; for cleaning, damage, or lost keys.
          </p>
        )}

        <p className="text-xs text-[#52655F]">
          The resident sees each deduction with its reason in their settlement statement.
        </p>
      </section>

      {/* D) Soft Mint Net Refund Summary */}
      <section className="bg-[#E6F7F2] rounded-2xl border border-[#D2E7DF] p-4 flex flex-col gap-2">
        <p className="text-xs text-[#06281F] tabular-nums">
          Deposit {formatINR(heldPaise)} − Pending rent {formatINR(pendingRentPaise)} − Deductions{' '}
          {formatINR(activeDedPaise)}
        </p>
        <div className="flex items-baseline justify-between gap-2 pt-1.5 border-t border-[#D2E7DF]">
          <span className="font-heading text-base font-semibold text-[#06281F]">Net refund</span>
          <span className="font-heading text-2xl font-semibold text-[#006A62] tabular-nums">
            {formatINR(netRefundPaise)}
          </span>
        </div>
      </section>

      {/* E) Refund & Release Card */}
      {!isCompleted && (
        <section
          id="checkout-refund"
          className="bg-white rounded-2xl border border-[#DEE5E1] p-4 flex flex-col gap-4"
        >
          <h2 className="font-heading text-base font-semibold text-[#06281F]">
            Refund &amp; release
          </h2>

          <div className="flex flex-col gap-2">
            <span className="text-xs font-medium text-[#06281F]">Refund paid via</span>
            <div className="grid grid-cols-3 gap-2">
              {['UPI', 'Bank', 'Cash'].map((mode) => {
                const active = refundMode === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setRefundMode(mode)}
                    className={`min-h-[44px] rounded-xl text-xs font-medium cursor-pointer transition-colors ${
                      active
                        ? 'border-2 border-[#006A62] bg-[#E6F7F2] text-[#006A62]'
                        : 'border border-[#DEE5E1] bg-white text-[#06281F] hover:bg-[#F8FAF9]'
                    }`}
                  >
                    {mode}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <label className="flex flex-col gap-1">
              <span className="text-[#52655F]">Reference / UTR</span>
              <input
                type="text"
                placeholder="UTR number"
                value={refundRef}
                onChange={(e) => setRefundRef(e.target.value)}
                className="w-full h-12 rounded-xl border border-[#DEE5E1] bg-white px-3 text-sm tabular-nums focus:outline-none focus:border-[#006A62]"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[#52655F]">Date</span>
              <input
                type="date"
                value={refundDate}
                onChange={(e) => setRefundDate(e.target.value)}
                className="w-full h-12 rounded-xl border border-[#DEE5E1] bg-white px-3 text-sm tabular-nums focus:outline-none focus:border-[#006A62]"
              />
            </label>
          </div>

          <hr className="border-[#DEE5E1]" />

          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="text-sm font-medium text-[#06281F]">
                Release bed {bedLabel} after settlement
              </div>
              <div className="text-xs text-[#52655F]">
                Bed becomes vacant and visible on Explore immediately.
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={releaseBed}
              onClick={() => setReleaseBed((v) => !v)}
              className={`w-12 h-7 rounded-full p-0.5 transition-colors shrink-0 inline-flex items-center cursor-pointer ${
                releaseBed ? 'bg-[#008B80] justify-end' : 'bg-[#DEE5E1] justify-start'
              }`}
            >
              <span className="w-6 h-6 rounded-full bg-white" />
            </button>
          </div>

          <div className="flex items-center justify-between gap-3">
            <span className="text-sm font-medium text-[#06281F]">
              Send settlement statement to resident
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={sendStatement}
              onClick={() => setSendStatement((v) => !v)}
              className={`w-12 h-7 rounded-full p-0.5 transition-colors shrink-0 inline-flex items-center cursor-pointer ${
                sendStatement ? 'bg-[#008B80] justify-end' : 'bg-[#DEE5E1] justify-start'
              }`}
            >
              <span className="w-6 h-6 rounded-full bg-white" />
            </button>
          </div>

          <button
            type="button"
            disabled={checkoutMut.isPending}
            onClick={handleConfirmSettlement}
            className="w-full min-h-[50px] rounded-xl bg-[#006A62] hover:bg-[#005142] text-white text-sm font-medium cursor-pointer disabled:opacity-60"
          >
            {checkoutMut.isPending ? 'Settling...' : 'Confirm settlement'}
          </button>
        </section>
      )}

      {/* Add Deduction Sheet */}
      <OwnerSheet
        open={addDedOpen}
        onClose={() => setAddDedOpen(false)}
        title="Add deduction"
        subtitle="Visible to the resident in their checkout statement"
        maxWidth="max-w-sm"
      >
        <form onSubmit={handleAddDeduction} className="flex flex-col gap-3.5 text-xs">
          <label className="flex flex-col gap-1">
            <span className="font-medium text-[#06281F]">Reason</span>
            <select
              value={dedReason}
              onChange={(e) => setDedReason(e.target.value)}
              className="w-full h-12 rounded-xl border border-[#DEE5E1] bg-white px-3 text-sm focus:outline-none focus:border-[#006A62]"
            >
              {['Cleaning', 'Damage', 'Lost key/card', 'Unpaid utilities', 'Other'].map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-medium text-[#06281F]">Amount (₹)</span>
            <input
              type="number"
              min={1}
              required
              placeholder="300"
              value={dedAmountRupees}
              onChange={(e) => setDedAmountRupees(e.target.value)}
              className="w-full h-12 rounded-xl border border-[#DEE5E1] bg-white px-3.5 text-base font-semibold tabular-nums focus:outline-none focus:border-[#006A62]"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-medium text-[#06281F]">Note (optional)</span>
            <input
              type="text"
              placeholder="Brief explanation"
              value={dedNote}
              onChange={(e) => setDedNote(e.target.value)}
              className="w-full h-12 rounded-xl border border-[#DEE5E1] bg-white px-3.5 text-sm focus:outline-none focus:border-[#006A62]"
            />
          </label>
          <button
            type="submit"
            className="w-full min-h-[48px] rounded-xl bg-[#006A62] hover:bg-[#005142] text-white text-sm font-medium cursor-pointer"
          >
            Add deduction
          </button>
        </form>
      </OwnerSheet>
    </div>
  );
}
