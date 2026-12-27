import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Bell,
  Building2,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  Droplets,
  MoreHorizontal,
  Paperclip,
  Plus,
  Receipt,
  Sparkles,
  Users,
  Utensils,
  Wifi,
  Wrench,
  Zap,
} from 'lucide-react';
import { toast } from 'sonner';
import { ownerService } from '../../services/owner.service';
import { paymentService } from '../../services/payment.service';
import { getProtectedAssetUrl, uploadMediaFile } from '../../services/upload.service';
import { useAuthStore } from '../../store/useAuthStore';
import { PageSkeleton } from '../../components/common/StateFeedback';
import { formatDateIN, formatINR, getErrorMessage, getInitials, resolveMediaUrl } from '../../utils/format';
import {
  OwnerSheet,
  OwnerStatusBadge,
} from '../../components/owner/OwnerStitchUI';

function shiftYearMonth(ym, delta) {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function formatYearMonthLabel(ym) {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(y, m - 1, 1);
  if (Number.isNaN(d.getTime())) return ym;
  return d.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
}

function startOfTodayMs() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

export function OwnerRentPage() {
  const queryClient = useQueryClient();
  const { activeOrganizationId, activePropertyId } = useAuthStore();
  const [billingMonth, setBillingMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [tab, setTab] = useState('overdue');

  const [payTarget, setPayTarget] = useState(null);
  const [payAmountRupees, setPayAmountRupees] = useState('');
  const [payMethod, setPayMethod] = useState('UPI');
  const [payRef, setPayRef] = useState('');

  const [adjustTarget, setAdjustTarget] = useState(null);
  const [adjustType, setAdjustType] = useState('LATE_FEE');
  const [adjustAmountRupees, setAdjustAmountRupees] = useState('');
  const [adjustLabel, setAdjustLabel] = useState('');

  const [remindingAll, setRemindingAll] = useState(false);

  const q = useQuery({
    queryKey: ['owner', 'rent', activeOrganizationId],
    queryFn: () => ownerService.listRentAndCollections(),
    enabled: Boolean(activeOrganizationId),
  });

  const invalidateRent = () => {
    queryClient.invalidateQueries({ queryKey: ['owner', 'rent'] });
    queryClient.invalidateQueries({ queryKey: ['owner', 'finance'] });
    queryClient.invalidateQueries({ queryKey: ['owner', 'dashboard'] });
  };

  const genMut = useMutation({
    mutationFn: () =>
      ownerService.generateRentInvoices({
        billingMonth,
        propertyId: activePropertyId || undefined,
      }),
    onSuccess: (res) => {
      toast.success(`Generated ${res.createdCount} invoice${res.createdCount === 1 ? '' : 's'} for ${res.billingMonth}`);
      invalidateRent();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const offlineMut = useMutation({
    mutationFn: (payload) => paymentService.recordOffline(payload),
    onSuccess: () => {
      toast.success('Offline payment recorded & receipt issued');
      setPayTarget(null);
      setPayRef('');
      invalidateRent();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const remindMut = useMutation({
    mutationFn: (invoiceId) => ownerService.remindRentInvoice(invoiceId),
    onSuccess: () => {
      toast.success('Rent reminder sent');
      invalidateRent();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const adjustMut = useMutation({
    mutationFn: ({ id, payload }) => ownerService.adjustRentInvoice(id, payload),
    onSuccess: () => {
      toast.success('Invoice adjusted');
      setAdjustTarget(null);
      setAdjustAmountRupees('');
      setAdjustLabel('');
      invalidateRent();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  if (q.isLoading) return <PageSkeleton rows={4} />;

  const todayMs = startOfTodayMs();
  const monthInvoices = (q.data?.invoices || []).filter((inv) => {
    if (inv.billingMonth && inv.billingMonth !== billingMonth) return false;
    if (activePropertyId && (inv.property?._id || inv.property) !== activePropertyId) return false;
    return true;
  });

  const enriched = monthInvoices.map((inv) => {
    const dueMs = inv.dueDate ? new Date(inv.dueDate).setHours(0, 0, 0, 0) : null;
    const isOverdue =
      (inv.balanceAmountPaise || 0) > 0 &&
      (inv.status === 'OVERDUE' || (dueMs !== null && dueMs < todayMs));
    const daysOverdue =
      isOverdue && dueMs !== null ? Math.max(1, Math.round((todayMs - dueMs) / 86400000)) : 0;
    return { ...inv, isOverdue, daysOverdue };
  });

  const overdueInvoices = enriched.filter((i) => i.isOverdue);
  const paidInvoices = enriched.filter((i) => (i.balanceAmountPaise || 0) === 0);

  const visibleInvoices =
    tab === 'overdue' ? overdueInvoices : tab === 'paid' ? paidInvoices : enriched;

  const billedPaise = enriched.reduce((s, i) => s + (i.totalAmountPaise || 0), 0);
  const collectedPaise = enriched.reduce((s, i) => s + (i.paidAmountPaise || 0), 0);
  const pct = billedPaise > 0 ? Math.min(100, Math.round((collectedPaise / billedPaise) * 100)) : 0;
  const duePaise = enriched.reduce((s, i) => s + (i.balanceAmountPaise || 0), 0);
  const overduePaise = overdueInvoices.reduce((s, i) => s + (i.balanceAmountPaise || 0), 0);

  const handleRemindAll = async () => {
    if (overdueInvoices.length === 0) return;
    setRemindingAll(true);
    try {
      await Promise.all(overdueInvoices.map((inv) => ownerService.remindRentInvoice(inv._id)));
      toast.success(`Reminders sent to ${overdueInvoices.length} resident${overdueInvoices.length === 1 ? '' : 's'}`);
      invalidateRent();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setRemindingAll(false);
    }
  };

  const openPaySheet = (inv) => {
    setPayTarget(inv);
    setPayAmountRupees(String(Math.round((inv.balanceAmountPaise || 0) / 100)));
    setPayMethod('UPI');
    setPayRef('');
  };

  const payBalancePaise = payTarget?.balanceAmountPaise || 0;
  const enteredPaise = Math.round(Number(payAmountRupees || 0) * 100);
  const balanceAfterPaise = Math.max(0, payBalancePaise - (Number.isFinite(enteredPaise) ? enteredPaise : 0));

  return (
    <div className="flex flex-col gap-4 max-w-5xl">
      <div className="hidden md:block">
        <h1 className="font-heading text-2xl font-semibold text-[#06281F]">Rent &amp; dues</h1>
        <p className="text-xs text-[#52655F] mt-0.5">
          Generate monthly rent invoices, send payment reminders &amp; record collections
        </p>
      </div>

      {/* A) Month Stepper */}
      <section className="flex items-center justify-between gap-2 max-w-md w-full mx-auto md:mx-0">
        <button
          type="button"
          aria-label="Previous month"
          onClick={() => setBillingMonth((m) => shiftYearMonth(m, -1))}
          className="w-11 h-11 rounded-full bg-white border border-[#DEE5E1] text-[#06281F] inline-flex items-center justify-center hover:bg-[#E6F7F2] transition-colors cursor-pointer"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>

        <div className="flex flex-col items-center text-center">
          <span className="font-heading text-base font-semibold text-[#06281F] tabular-nums">
            {formatYearMonthLabel(billingMonth)}
          </span>
          <span className="text-xs text-[#52655F]">Monthly billing cycle</span>
        </div>

        <button
          type="button"
          aria-label="Next month"
          onClick={() => setBillingMonth((m) => shiftYearMonth(m, 1))}
          className="w-11 h-11 rounded-full bg-white border border-[#DEE5E1] text-[#06281F] inline-flex items-center justify-center hover:bg-[#E6F7F2] transition-colors cursor-pointer"
        >
          <ChevronRight className="w-5 h-5" />
        </button>
      </section>

      {/* B) Summary Card */}
      <section className="bg-white rounded-2xl border border-[#DEE5E1] p-4 flex flex-col gap-3">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="font-heading text-base font-semibold text-[#06281F] tabular-nums">
            Collected {formatINR(collectedPaise)} of {formatINR(billedPaise)}
          </h2>
          <span className="text-xs font-semibold text-[#006A62] tabular-nums">{pct}%</span>
        </div>

        <div
          className="w-full h-2 rounded-full bg-[#E6F7F2] overflow-hidden"
          role="progressbar"
          aria-valuenow={pct}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className="h-full rounded-full bg-[#006A62] transition-all"
            style={{ width: `${pct}%` }}
          />
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div className="bg-[#F8FAF9] rounded-xl border border-[#DEE5E1] px-3.5 py-2.5 flex flex-col gap-0.5">
            <span className="text-[11px] font-medium text-[#52655F]">Due</span>
            <span className="font-heading text-base font-semibold text-[#06281F] tabular-nums">
              {formatINR(duePaise)}
            </span>
          </div>
          <div className="bg-[#FCEDEA] rounded-xl px-3.5 py-2.5 flex flex-col gap-0.5">
            <span className="text-[11px] font-medium text-[#B42318]">Overdue</span>
            <span className="font-heading text-base font-semibold text-[#B42318] tabular-nums">
              {formatINR(overduePaise)} · {overdueInvoices.length}
            </span>
          </div>
        </div>
      </section>

      {/* C) 3-Tab Segmented Control */}
      <div
        role="tablist"
        aria-label="Invoice status filter"
        className="bg-white rounded-xl border border-[#DEE5E1] p-1 grid grid-cols-3 gap-1"
      >
        {[
          { key: 'overdue', label: `Overdue (${overdueInvoices.length})` },
          { key: 'all', label: `All invoices (${enriched.length})` },
          { key: 'paid', label: `Paid (${paidInvoices.length})` },
        ].map((item) => {
          const active = tab === item.key;
          return (
            <button
              key={item.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(item.key)}
              className={`min-h-[42px] rounded-lg text-xs font-medium px-2 tabular-nums cursor-pointer transition-colors ${
                active ? 'bg-[#006A62] text-white' : 'text-[#06281F] hover:bg-[#F8FAF9]'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Bulk Remind Row */}
      {tab === 'overdue' && overdueInvoices.length > 0 && (
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs text-[#52655F] tabular-nums">
            {overdueInvoices.length} overdue invoice{overdueInvoices.length === 1 ? '' : 's'}
          </span>
          <button
            type="button"
            disabled={remindingAll}
            onClick={handleRemindAll}
            className="min-h-[42px] px-3.5 rounded-xl bg-white border border-[#DEE5E1] text-[#06281F] text-xs font-medium inline-flex items-center gap-1.5 hover:bg-[#E6F7F2] transition-colors cursor-pointer disabled:opacity-60"
          >
            <Bell className="w-4 h-4 text-[#006A62]" />
            {remindingAll ? 'Sending...' : 'Remind all overdue'}
          </button>
        </div>
      )}

      {/* D) Invoice Cards */}
      {visibleInvoices.length > 0 ? (
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {visibleInvoices.map((inv) => {
            const residentName = inv.resident?.fullName || 'Resident';
            const bedNumber = inv.stay?.bed?.bedNumber || '';
            const isPaid = (inv.balanceAmountPaise || 0) === 0;
            const isPartial = !isPaid && (inv.paidAmountPaise || 0) > 0;
            const badgeTone = isPaid
              ? 'mint'
              : isPartial
                ? 'warning'
                : inv.isOverdue
                  ? 'error'
                  : 'mint';
            const badgeText = isPaid
              ? 'Paid'
              : isPartial
                ? 'Partly paid'
                : inv.isOverdue
                  ? 'Overdue'
                  : 'Issued';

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
                      <h3 className="font-heading text-sm font-semibold text-[#06281F] truncate">
                        {residentName}
                      </h3>
                      <p className="text-xs text-[#52655F] tabular-nums truncate">
                        {inv.invoiceNumber}
                        {inv.property?.name ? ` · ${inv.property.name}` : ''}
                        {bedNumber ? ` · ${bedNumber}` : ''}
                      </p>
                    </div>
                  </div>
                  <OwnerStatusBadge tone={badgeTone}>{badgeText}</OwnerStatusBadge>
                </div>

                <div className="flex items-baseline justify-between gap-2 flex-wrap">
                  <span className="text-xs text-[#52655F] tabular-nums">
                    Rent {formatINR(inv.totalAmountPaise)} · Paid {formatINR(inv.paidAmountPaise)}
                  </span>
                  <span
                    className={`text-base font-bold tabular-nums ${
                      inv.isOverdue ? 'text-[#B42318]' : 'text-[#06281F]'
                    }`}
                  >
                    Balance {formatINR(inv.balanceAmountPaise)}
                  </span>
                </div>

                <div className="flex flex-col gap-0.5 text-xs">
                  <span
                    className={`tabular-nums ${
                      inv.isOverdue ? 'font-medium text-[#B42318]' : 'text-[#52655F]'
                    }`}
                  >
                    Due {formatDateIN(inv.dueDate)}
                    {inv.isOverdue ? ` · ${inv.daysOverdue} day${inv.daysOverdue === 1 ? '' : 's'} overdue` : ''}
                  </span>
                  {inv.reminderSentAt && (
                    <span className="text-[11px] text-[#52655F] tabular-nums">
                      Last reminder {formatDateIN(inv.reminderSentAt)}
                    </span>
                  )}
                </div>

                {!isPaid && (
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => openPaySheet(inv)}
                      className="min-h-[44px] px-3.5 rounded-xl bg-[#006A62] hover:bg-[#005142] text-white text-xs font-medium cursor-pointer"
                    >
                      Record payment
                    </button>
                    <button
                      type="button"
                      disabled={remindMut.isPending}
                      onClick={() => remindMut.mutate(inv._id)}
                      className="min-h-[44px] px-3 rounded-xl bg-white border border-[#DEE5E1] text-[#06281F] hover:bg-[#F8FAF9] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                    >
                      <Bell className="w-4 h-4 text-[#006A62]" />
                      Send reminder
                    </button>
                    <button
                      type="button"
                      aria-label={`Adjust invoice ${inv.invoiceNumber}`}
                      onClick={() => {
                        setAdjustTarget(inv);
                        setAdjustType('LATE_FEE');
                        setAdjustAmountRupees('');
                        setAdjustLabel('');
                      }}
                      className="w-11 h-11 ml-auto rounded-xl bg-white border border-[#DEE5E1] text-[#06281F] inline-flex items-center justify-center hover:bg-[#F8FAF9] cursor-pointer"
                    >
                      <MoreHorizontal className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </section>
      ) : (
        <div className="bg-white rounded-2xl border border-[#DEE5E1] p-8 flex flex-col items-center text-center gap-2">
          <span className="w-12 h-12 rounded-full bg-[#E6F7F2] text-[#006A62] inline-flex items-center justify-center">
            <CheckCircle2 className="w-6 h-6" />
          </span>
          <p className="font-heading text-base font-semibold text-[#06281F]">
            {tab === 'overdue'
              ? 'No overdue invoices'
              : tab === 'paid'
                ? 'No paid invoices yet'
                : 'No invoices for this month'}
          </p>
          <p className="text-xs text-[#52655F]">
            {tab === 'overdue'
              ? `All due balances for ${formatYearMonthLabel(billingMonth)} are up to date.`
              : `Generate invoices for ${formatYearMonthLabel(billingMonth)} to start collecting rent.`}
          </p>
          {tab === 'overdue' && enriched.length > 0 && (
            <button
              type="button"
              onClick={() => setTab('all')}
              className="mt-1 px-4 py-2 rounded-xl bg-[#E6F7F2] text-[#006A62] text-xs font-medium cursor-pointer"
            >
              View all {enriched.length} invoices
            </button>
          )}
        </div>
      )}

      {/* E) Footer Actions */}
      <section className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <button
          type="button"
          onClick={() => ownerService.downloadExport('rent-collection', 'csv')}
          className="min-h-[44px] px-4 rounded-xl bg-white border border-[#DEE5E1] text-[#06281F] hover:bg-[#F8FAF9] text-xs font-medium inline-flex items-center gap-2 cursor-pointer"
        >
          <Download className="w-4 h-4 text-[#006A62]" />
          Export CSV
        </button>
        <button
          type="button"
          disabled={genMut.isPending}
          onClick={() => genMut.mutate()}
          className="min-h-[44px] px-4 rounded-xl text-[#006A62] hover:bg-[#E6F7F2] text-xs font-semibold cursor-pointer disabled:opacity-60"
        >
          {genMut.isPending ? 'Generating...' : 'Generate invoices now'}
        </button>
      </section>

      {/* Record Payment Sheet */}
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
              const amountPaise = Math.round(Number(payAmountRupees) * 100);
              if (!Number.isFinite(amountPaise) || amountPaise <= 0) {
                toast.error('Enter a valid amount greater than ₹0');
                return;
              }
              if (amountPaise > payBalancePaise) {
                toast.error('Amount exceeds the remaining invoice balance');
                return;
              }
              offlineMut.mutate({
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
                step="1"
                value={payAmountRupees}
                onChange={(e) => setPayAmountRupees(e.target.value)}
                className="w-full h-12 rounded-xl border border-[#DEE5E1] px-3.5 text-sm font-semibold tabular-nums focus:outline-none focus:border-[#006A62]"
              />
              <span className="text-[11px] font-medium text-[#006A62] tabular-nums">
                Balance after: {formatINR(balanceAfterPaise)}
              </span>
            </label>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {[
                { key: 'UPI', label: 'UPI / QR' },
                { key: 'CASH', label: 'Cash' },
                { key: 'BANK_TRANSFER', label: 'Bank' },
                { key: 'CARD', label: 'Card' },
              ].map((m) => (
                <button
                  key={m.key}
                  type="button"
                  onClick={() => setPayMethod(m.key)}
                  className={`min-h-[42px] rounded-xl text-xs font-medium cursor-pointer transition-colors ${
                    payMethod === m.key
                      ? 'bg-[#006A62] text-white'
                      : 'bg-white border border-[#DEE5E1] text-[#06281F] hover:bg-[#F8FAF9]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <label className="flex flex-col gap-1">
                <span className="font-medium text-[#06281F]">Reference / UTR</span>
                <input
                  type="text"
                  placeholder="Optional UTR"
                  value={payRef}
                  onChange={(e) => setPayRef(e.target.value)}
                  className="w-full h-12 rounded-xl border border-[#DEE5E1] px-3 text-sm focus:outline-none focus:border-[#006A62]"
                />
              </label>
              <div className="flex flex-col gap-1">
                <span className="font-medium text-[#06281F]">Date</span>
                <div className="w-full h-12 rounded-xl border border-[#DEE5E1] bg-[#F8FAF9] px-3 text-sm text-[#52655F] inline-flex items-center tabular-nums">
                  {formatDateIN(new Date())}
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={offlineMut.isPending}
              className="w-full min-h-[48px] rounded-xl bg-[#006A62] hover:bg-[#005142] text-white text-sm font-medium cursor-pointer disabled:opacity-60"
            >
              {offlineMut.isPending ? 'Recording...' : 'Record payment'}
            </button>
          </form>
        )}
      </OwnerSheet>

      {/* Adjust Invoice Sheet */}
      <OwnerSheet
        open={Boolean(adjustTarget)}
        onClose={() => setAdjustTarget(null)}
        title="Adjust invoice"
        subtitle={
          adjustTarget
            ? `${adjustTarget.invoiceNumber} · Current balance ${formatINR(adjustTarget.balanceAmountPaise)}`
            : ''
        }
        maxWidth="max-w-sm"
      >
        {adjustTarget && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const rupees = Number(adjustAmountRupees);
              if (!Number.isFinite(rupees) || rupees <= 0) {
                toast.error('Enter a valid amount greater than ₹0');
                return;
              }
              const isDiscount = adjustType === 'CONCESSION' || adjustType === 'CREDIT';
              const signedPaise = Math.round(rupees * 100) * (isDiscount ? -1 : 1);
              adjustMut.mutate({
                id: adjustTarget._id,
                payload: {
                  adjustmentPaise: signedPaise,
                  type: adjustType,
                  label: adjustLabel.trim() || undefined,
                },
              });
            }}
            className="flex flex-col gap-3.5 text-xs"
          >
            <label className="flex flex-col gap-1">
              <span className="font-medium text-[#06281F]">Adjustment type</span>
              <select
                value={adjustType}
                onChange={(e) => setAdjustType(e.target.value)}
                className="w-full h-12 rounded-xl border border-[#DEE5E1] bg-white px-3 text-sm focus:outline-none focus:border-[#006A62]"
              >
                <option value="LATE_FEE">Add late fee (+)</option>
                <option value="ELECTRICITY">Add electricity charge (+)</option>
                <option value="MAINTENANCE">Add maintenance charge (+)</option>
                <option value="OTHER">Add other charge (+)</option>
                <option value="CONCESSION">Apply concession (−)</option>
                <option value="CREDIT">Apply credit (−)</option>
              </select>
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-medium text-[#06281F]">Amount (₹)</span>
              <input
                required
                type="number"
                min={1}
                step="1"
                placeholder="e.g. 250"
                value={adjustAmountRupees}
                onChange={(e) => setAdjustAmountRupees(e.target.value)}
                className="w-full h-12 rounded-xl border border-[#DEE5E1] px-3.5 text-sm tabular-nums focus:outline-none focus:border-[#006A62]"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-medium text-[#06281F]">Reason / label</span>
              <input
                type="text"
                placeholder="e.g. Late payment fee or festival discount"
                value={adjustLabel}
                onChange={(e) => setAdjustLabel(e.target.value)}
                className="w-full h-12 rounded-xl border border-[#DEE5E1] px-3.5 text-sm focus:outline-none focus:border-[#006A62]"
              />
            </label>

            <button
              type="submit"
              disabled={adjustMut.isPending}
              className="w-full min-h-[48px] rounded-xl bg-[#006A62] hover:bg-[#005142] text-white text-sm font-medium cursor-pointer disabled:opacity-60"
            >
              {adjustMut.isPending ? 'Saving...' : 'Apply adjustment'}
            </button>
          </form>
        )}
      </OwnerSheet>
    </div>
  );
}

const EXPENSE_CATEGORY_META = [
  { key: 'Food', label: 'Food & groceries', icon: Utensils },
  { key: 'Electricity', label: 'Electricity', icon: Zap },
  { key: 'Water', label: 'Water', icon: Droplets },
  { key: 'Property Rent', label: 'Property rent', icon: Building2 },
  { key: 'Internet', label: 'Internet', icon: Wifi },
  { key: 'Staff Salaries', label: 'Salaries', icon: Users },
  { key: 'Maintenance', label: 'Maintenance', icon: Wrench },
  { key: 'Cleaning', label: 'Cleaning', icon: Sparkles },
  { key: 'Other', label: 'Other', icon: Receipt },
];

const EXPENSE_META_MAP = new Map(EXPENSE_CATEGORY_META.map((c) => [c.key, c]));

export function OwnerExpensesPage() {
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const { activeOrganizationId, activePropertyId } = useAuthStore();

  const propsQuery = useQuery({
    queryKey: ['owner', 'properties', activeOrganizationId],
    queryFn: ownerService.listProperties,
    enabled: Boolean(activeOrganizationId),
  });
  const q = useQuery({
    queryKey: ['owner', 'expenses', activeOrganizationId],
    queryFn: ownerService.listExpenses,
    enabled: Boolean(activeOrganizationId),
  });

  const properties = propsQuery.data?.properties || [];
  const [selectedMonth, setSelectedMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [addSheetOpen, setAddSheetOpen] = useState(() => searchParams.get('action') === 'add');
  const [uploadingBill, setUploadingBill] = useState(false);

  const [form, setForm] = useState({
    propertyId: '',
    category: 'Food',
    title: '',
    amountRupees: '',
    expenseDate: new Date().toISOString().slice(0, 10),
    paymentMethod: 'UPI',
    vendorName: '',
    receiptUrl: '',
    receiptKey: '',
    receiptName: '',
  });

  useEffect(() => {
    if (searchParams.get('action') === 'add') {
      const next = new URLSearchParams(searchParams);
      next.delete('action');
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const createMut = useMutation({
    mutationFn: (payload) => ownerService.createExpense(payload),
    onSuccess: () => {
      toast.success('Expense logged to ledger');
      setAddSheetOpen(false);
      setForm({
        propertyId: '',
        category: 'Food',
        title: '',
        amountRupees: '',
        expenseDate: new Date().toISOString().slice(0, 10),
        paymentMethod: 'UPI',
        vendorName: '',
        receiptUrl: '',
        receiptKey: '',
        receiptName: '',
      });
      queryClient.invalidateQueries({ queryKey: ['owner', 'expenses'] });
      queryClient.invalidateQueries({ queryKey: ['owner', 'finance'] });
      queryClient.invalidateQueries({ queryKey: ['owner', 'dashboard'] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const handleBillFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingBill(true);
    try {
      const targetPropId = form.propertyId || activePropertyId || properties[0]?._id || null;
      const uploaded = await uploadMediaFile(file, {
        folder: 'expenses',
        propertyId: targetPropId,
      });
      const storedUrl = uploaded.url || (uploaded.assetId ? `asset:${uploaded.assetId}` : '');
      setForm((prev) => ({
        ...prev,
        receiptUrl: storedUrl,
        receiptKey: uploaded.key || '',
        receiptName: uploaded.originalName || file.name,
      }));
      toast.success('Bill photo attached');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not upload bill photo'));
    } finally {
      setUploadingBill(false);
    }
  };

  const handleOpenBill = async (rawUrl) => {
    if (!rawUrl) return;
    try {
      if (rawUrl.startsWith('asset:')) {
        const assetId = rawUrl.slice(6);
        const signedUrl = await getProtectedAssetUrl(assetId);
        if (signedUrl) window.open(signedUrl, '_blank', 'noopener,noreferrer');
        else toast.error('Bill photo link unavailable');
        return;
      }
      window.open(resolveMediaUrl(rawUrl, ''), '_blank', 'noopener,noreferrer');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not open bill photo'));
    }
  };

  if (q.isLoading) return <PageSkeleton rows={3} />;

  const monthExpenses = (q.data?.expenses || []).filter((e) => {
    const ym = e.expenseDate ? new Date(e.expenseDate).toISOString().slice(0, 7) : '';
    if (ym && ym !== selectedMonth) return false;
    if (activePropertyId && (e.property?._id || e.property) !== activePropertyId) return false;
    return true;
  });

  const monthTotalPaise = monthExpenses.reduce((s, e) => s + (e.amountPaise || 0), 0);

  const byCategory = new Map();
  for (const e of monthExpenses) {
    const k = e.category || 'Other';
    byCategory.set(k, (byCategory.get(k) || 0) + (e.amountPaise || 0));
  }
  const breakdown = Array.from(byCategory.entries())
    .map(([category, amountPaise]) => ({
      category,
      label: EXPENSE_META_MAP.get(category)?.label || category,
      amountPaise,
      percent: monthTotalPaise > 0 ? Math.round((amountPaise / monthTotalPaise) * 100) : 0,
    }))
    .sort((a, b) => b.amountPaise - a.amountPaise);

  const visibleExpenses =
    categoryFilter === 'ALL'
      ? monthExpenses
      : monthExpenses.filter((e) => e.category === categoryFilter);

  return (
    <div className="flex flex-col gap-4 max-w-4xl">
      <div className="hidden md:flex items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-semibold text-[#06281F]">Expenses</h1>
          <p className="text-xs text-[#52655F] mt-0.5">
            Track property operating spend, bills &amp; monthly category breakdown
          </p>
        </div>
        <button
          type="button"
          onClick={() => setAddSheetOpen(true)}
          className="min-h-[44px] px-4 rounded-xl bg-[#006A62] hover:bg-[#005142] text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Add expense
        </button>
      </div>

      {/* A) Month Stepper */}
      <section className="flex items-center justify-between gap-2 max-w-md w-full mx-auto md:mx-0">
        <button
          type="button"
          aria-label="Previous month"
          onClick={() => setSelectedMonth((m) => shiftYearMonth(m, -1))}
          className="w-11 h-11 rounded-full bg-white border border-[#DEE5E1] text-[#06281F] inline-flex items-center justify-center hover:bg-[#E6F7F2] transition-colors cursor-pointer"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>
        <span className="font-heading text-base font-semibold text-[#06281F] tabular-nums">
          {formatYearMonthLabel(selectedMonth)}
        </span>
        <button
          type="button"
          aria-label="Next month"
          onClick={() => setSelectedMonth((m) => shiftYearMonth(m, 1))}
          className="w-11 h-11 rounded-full bg-white border border-[#DEE5E1] text-[#06281F] inline-flex items-center justify-center hover:bg-[#E6F7F2] transition-colors cursor-pointer"
        >
          <ChevronRight className="w-5 h-5" />
        </button>
      </section>

      {/* B) Summary Card with Category Bars */}
      <section className="bg-white rounded-2xl border border-[#DEE5E1] p-4 flex flex-col gap-3.5">
        <div className="flex flex-col gap-0.5">
          <span className="text-xs text-[#52655F]">Total expenses</span>
          <span className="font-heading text-3xl font-semibold text-[#06281F] tabular-nums">
            {formatINR(monthTotalPaise)}
          </span>
        </div>

        {breakdown.length > 0 && (
          <div className="flex flex-col gap-2.5 pt-2.5 border-t border-[#DEE5E1]">
            {breakdown.map((b) => (
              <div key={b.category} className="flex flex-col gap-1">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-[#06281F]">{b.label}</span>
                  <span className="font-medium text-[#06281F] tabular-nums">
                    {formatINR(b.amountPaise)} · {b.percent}%
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-[#E6F7F2] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#006A62]"
                    style={{ width: `${Math.min(100, Math.max(0, b.percent))}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* C) Filter Chips */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1" role="group" aria-label="Filter expenses by category">
        <button
          type="button"
          onClick={() => setCategoryFilter('ALL')}
          className={`shrink-0 min-h-[40px] px-4 rounded-full text-xs font-medium cursor-pointer transition-colors ${
            categoryFilter === 'ALL'
              ? 'bg-[#006A62] text-white'
              : 'bg-white border border-[#DEE5E1] text-[#06281F] hover:bg-[#E6F7F2]'
          }`}
        >
          All
        </button>
        {EXPENSE_CATEGORY_META.map((cat) => (
          <button
            key={cat.key}
            type="button"
            onClick={() => setCategoryFilter(cat.key)}
            className={`shrink-0 min-h-[40px] px-4 rounded-full text-xs font-medium cursor-pointer transition-colors ${
              categoryFilter === cat.key
                ? 'bg-[#006A62] text-white'
                : 'bg-white border border-[#DEE5E1] text-[#06281F] hover:bg-[#E6F7F2]'
            }`}
          >
            {cat.label}
          </button>
        ))}
      </div>

      {/* D) Expense Rows */}
      {visibleExpenses.length > 0 ? (
        <section className="flex flex-col gap-3">
          {visibleExpenses.map((e) => {
            const meta = EXPENSE_META_MAP.get(e.category) || { label: e.category, icon: Receipt };
            const Icon = meta.icon;
            return (
              <article
                key={e._id}
                className="bg-white rounded-2xl border border-[#DEE5E1] p-4 flex items-start gap-3"
              >
                <span className="w-10 h-10 rounded-xl bg-[#E6F7F2] text-[#006A62] inline-flex items-center justify-center shrink-0">
                  <Icon className="w-5 h-5" />
                </span>

                <div className="flex-1 min-w-0 flex flex-col gap-1">
                  <h2 className="text-sm font-semibold text-[#06281F] leading-snug">
                    {e.title}
                  </h2>
                  <p className="text-xs text-[#52655F] tabular-nums">
                    {e.property?.name || 'Property'} · {meta.label} · {e.paymentMethod} ·{' '}
                    {formatDateIN(e.expenseDate)}
                  </p>
                  {e.receiptUrl && (
                    <button
                      type="button"
                      onClick={() => handleOpenBill(e.receiptUrl)}
                      className="self-start inline-flex items-center gap-1 text-[11px] font-medium text-[#006A62] hover:underline pt-0.5 cursor-pointer"
                    >
                      <Paperclip className="w-3.5 h-3.5" />
                      Bill photo
                    </button>
                  )}
                </div>

                <span className="shrink-0 text-sm font-bold text-[#06281F] tabular-nums whitespace-nowrap">
                  {formatINR(e.amountPaise)}
                </span>
              </article>
            );
          })}
        </section>
      ) : (
        <div className="bg-white rounded-2xl border border-[#DEE5E1] p-8 text-center">
          <p className="font-heading text-base font-semibold text-[#06281F]">
            No expenses in this category
          </p>
          <p className="text-xs text-[#52655F] mt-1">
            Tap + to record a property expense for {formatYearMonthLabel(selectedMonth)}.
          </p>
        </div>
      )}

      {/* E) Mobile FAB */}
      <button
        type="button"
        onClick={() => setAddSheetOpen(true)}
        aria-label="Add expense"
        className="md:hidden fixed bottom-24 right-5 z-30 w-14 h-14 rounded-full bg-[#006A62] hover:bg-[#005142] text-white inline-flex items-center justify-center shadow-lg cursor-pointer"
      >
        <Plus className="w-6 h-6" />
      </button>

      {/* F) Add Expense Sheet */}
      <OwnerSheet
        open={addSheetOpen}
        onClose={() => setAddSheetOpen(false)}
        title="Add expense"
        subtitle="Log property operating spend to the ledger"
        maxWidth="max-w-md"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const propId = form.propertyId || activePropertyId || properties[0]?._id;
            if (!propId) {
              toast.error('Please add a property first');
              return;
            }
            const amountPaise = Math.round(Number(form.amountRupees) * 100);
            if (!Number.isFinite(amountPaise) || amountPaise <= 0) {
              toast.error('Enter a valid amount greater than ₹0');
              return;
            }
            createMut.mutate({
              propertyId: propId,
              category: form.category,
              title: form.title.trim(),
              amountPaise,
              expenseDate: form.expenseDate,
              paymentMethod: form.paymentMethod,
              vendorName: form.vendorName.trim() || undefined,
              receiptUrl: form.receiptUrl || undefined,
              receiptKey: form.receiptKey || undefined,
            });
          }}
          className="flex flex-col gap-3.5 text-xs"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <label className="flex flex-col gap-1">
              <span className="font-medium text-[#06281F]">Property</span>
              <select
                value={form.propertyId || activePropertyId || properties[0]?._id || ''}
                onChange={(e) => setForm({ ...form, propertyId: e.target.value })}
                className="w-full h-12 rounded-xl border border-[#DEE5E1] bg-white px-3 text-sm focus:outline-none focus:border-[#006A62]"
              >
                {properties.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-medium text-[#06281F]">Category</span>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full h-12 rounded-xl border border-[#DEE5E1] bg-white px-3 text-sm focus:outline-none focus:border-[#006A62]"
              >
                {EXPENSE_CATEGORY_META.map((c) => (
                  <option key={c.key} value={c.key}>
                    {c.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="flex flex-col gap-1">
            <span className="font-medium text-[#06281F]">Title</span>
            <input
              required
              type="text"
              placeholder="e.g. Weekly groceries"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="w-full h-12 rounded-xl border border-[#DEE5E1] px-3.5 text-sm focus:outline-none focus:border-[#006A62]"
            />
          </label>

          <div className="grid grid-cols-2 gap-2.5">
            <label className="flex flex-col gap-1">
              <span className="font-medium text-[#06281F]">Amount (₹)</span>
              <input
                required
                type="number"
                min={1}
                placeholder="0"
                value={form.amountRupees}
                onChange={(e) => setForm({ ...form, amountRupees: e.target.value })}
                className="w-full h-12 rounded-xl border border-[#DEE5E1] px-3.5 text-sm tabular-nums focus:outline-none focus:border-[#006A62]"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-medium text-[#06281F]">Date</span>
              <input
                required
                type="date"
                value={form.expenseDate}
                onChange={(e) => setForm({ ...form, expenseDate: e.target.value })}
                className="w-full h-12 rounded-xl border border-[#DEE5E1] px-3 text-sm tabular-nums focus:outline-none focus:border-[#006A62]"
              />
            </label>
          </div>

          <div className="flex flex-col gap-1">
            <span className="font-medium text-[#06281F]">Payment method</span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {[
                { key: 'UPI', label: 'UPI' },
                { key: 'CASH', label: 'Cash' },
                { key: 'BANK_TRANSFER', label: 'Bank' },
                { key: 'CARD', label: 'Card' },
              ].map((m) => (
                <button
                  key={m.key}
                  type="button"
                  onClick={() => setForm({ ...form, paymentMethod: m.key })}
                  className={`min-h-[40px] rounded-xl text-xs font-medium cursor-pointer transition-colors ${
                    form.paymentMethod === m.key
                      ? 'bg-[#006A62] text-white'
                      : 'bg-white border border-[#DEE5E1] text-[#06281F]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <label className="flex flex-col gap-1">
              <span className="font-medium text-[#06281F]">Vendor (optional)</span>
              <input
                type="text"
                placeholder="e.g. Metro Cash & Carry"
                value={form.vendorName}
                onChange={(e) => setForm({ ...form, vendorName: e.target.value })}
                className="w-full h-11 rounded-xl border border-[#DEE5E1] px-3 text-sm focus:outline-none focus:border-[#006A62]"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-medium text-[#06281F]">Bill photo (optional)</span>
              <input
                type="file"
                accept="image/*,application/pdf"
                disabled={uploadingBill}
                onChange={handleBillFile}
                className="w-full text-xs text-[#52655F] file:mr-2 file:px-3 file:py-2 file:rounded-lg file:border-0 file:bg-[#E6F7F2] file:text-[#006A62] file:font-medium file:cursor-pointer"
              />
              {uploadingBill && <span className="text-[11px] text-[#006A62]">Uploading...</span>}
              {form.receiptName && !uploadingBill && (
                <span className="text-[11px] text-[#006A62] truncate">
                  Attached: {form.receiptName}
                </span>
              )}
            </label>
          </div>

          <button
            type="submit"
            disabled={createMut.isPending || uploadingBill}
            className="w-full min-h-[48px] rounded-xl bg-[#006A62] hover:bg-[#005142] text-white text-sm font-medium cursor-pointer disabled:opacity-60"
          >
            {createMut.isPending ? 'Saving...' : 'Save expense'}
          </button>
        </form>
      </OwnerSheet>
    </div>
  );
}
