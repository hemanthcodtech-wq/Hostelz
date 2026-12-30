import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Download,
  History,
  MapPin,
  MoreHorizontal,
  Phone,
  Plus,
  RefreshCcw,
  Search,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { toast } from 'sonner';
import { adminService } from '../../services/admin.service';
import { PageSkeleton } from '../../components/common/StateFeedback';
import {
  AdminFilterChips,
  AdminSheet,
  AdminStatusBadge,
} from '../../components/superadmin/SuperAdminStitchUI';
import { formatDateIN, formatINR, getErrorMessage } from '../../utils/format';

/* ============================================================
   SA-BKG-01 — BOOKINGS & HOLDS (/admin/bookings)
   ============================================================ */
const BOOKING_TONES = {
  HOLD: 'warning',
  PENDING_APPROVAL: 'warning',
  APPROVED: 'mint',
  CONFIRMED: 'mint',
  CHECKED_IN: 'success',
  COMPLETED: 'neutral',
  EXPIRED: 'error',
  CANCELLED: 'error',
  REJECTED: 'error',
};

export function AdminBookingsPage() {
  const queryClient = useQueryClient();
  const [city, setCity] = useState('');
  const [range, setRange] = useState('30D');
  const [chip, setChip] = useState('all');
  const [search, setSearch] = useState('');
  const [timelineBkg, setTimelineBkg] = useState(null);
  const [actionsBkg, setActionsBkg] = useState(null);
  const [disputeBkg, setDisputeBkg] = useState(null);
  const [disputeReason, setDisputeReason] = useState('Owner unresponsive on hold');
  const [disputeNotes, setDisputeNotes] = useState('');
  const [exportOpen, setExportOpen] = useState(false);
  const [nowTs] = useState(() => Date.now());

  const q = useQuery({
    queryKey: ['admin', 'resource', 'bookings'],
    queryFn: () => adminService.listResource('bookings'),
  });

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['admin', 'resource', 'bookings'] });
    queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] });
  };

  const bkgMut = useMutation({
    mutationFn: ({ id, payload }) => adminService.updateBookingStatus(id, payload),
    onSuccess: (_, vars) => {
      toast.success(vars.payload.disputeFlag ? 'Dispute recorded & audited' : 'Booking updated');
      setDisputeBkg(null);
      setActionsBkg(null);
      setTimelineBkg(null);
      setDisputeNotes('');
      refresh();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const noticeMut = useMutation({
    mutationFn: (payload) => adminService.sendDirectNotice(payload),
    onSuccess: () => toast.success('Notification dispatched'),
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  if (q.isLoading) return <PageSkeleton rows={4} />;
  const allBookings = q.data?.items || [];
  const cities = Array.from(new Set(allBookings.map((b) => b.property?.city).filter(Boolean))).sort();

  const rangeMs = range === '7D' ? 7 * 864e5 : range === '30D' ? 30 * 864e5 : null;
  const scoped = allBookings.filter((b) => {
    if (city && String(b.property?.city || '').toLowerCase() !== city.toLowerCase()) return false;
    if (rangeMs && b.createdAt && nowTs - new Date(b.createdAt).getTime() > rangeMs) return false;
    return true;
  });

  const holdsCount = scoped.filter((b) => ['HOLD', 'PENDING_APPROVAL'].includes(b.status)).length;
  const confirmedCount = scoped.filter((b) => ['CONFIRMED', 'CHECKED_IN', 'COMPLETED'].includes(b.status)).length;
  const expiredCount = scoped.filter((b) => b.status === 'EXPIRED').length;
  const checkedInCount = scoped.filter((b) => b.status === 'CHECKED_IN').length;
  const convPct = scoped.length ? Math.round((confirmedCount / scoped.length) * 100) : 0;

  const filtered = scoped.filter((b) => {
    if (chip === 'disputes' && !b.disputeFlag) return false;
    else if (chip !== 'all' && chip !== 'disputes' && b.status !== chip) return false;
    if (!search.trim()) return true;
    const needle = search.toLowerCase();
    return [b.bookingNumber, b.residentDetails?.fullName, b.customer?.fullName, b.property?.name, b.organization?.name]
      .some((v) => String(v || '').toLowerCase().includes(needle));
  });

  const expiredByProp = {};
  for (const b of scoped.filter((x) => x.status === 'EXPIRED')) {
    const k = b.property?.name || 'Property';
    expiredByProp[k] = (expiredByProp[k] || 0) + 1;
  }
  const topExpiredProp = Object.entries(expiredByProp).sort((a, b) => b[1] - a[1])[0];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="hidden md:block">
          <h1 className="font-heading text-2xl font-semibold text-[#06281F]">Bookings &amp; holds</h1>
          <p className="text-xs text-[#52655F] mt-0.5">
            Read-only marketplace booking monitor, timelines, disputes, and audited cancellations.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 ml-auto">
          <label className="min-h-[38px] px-3 rounded-full bg-white border border-[#DEE5E1] inline-flex items-center gap-1.5 text-xs font-medium text-[#06281F]">
            <MapPin className="w-3.5 h-3.5 text-[#008B80]" />
            <select
              aria-label="Filter bookings by city"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="bg-transparent focus:outline-none cursor-pointer"
            >
              <option value="">All cities</option>
              {cities.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </label>
          <select
            aria-label="Booking date range"
            value={range}
            onChange={(e) => setRange(e.target.value)}
            className="min-h-[38px] px-3 rounded-full bg-white border border-[#DEE5E1] text-xs font-medium text-[#06281F] cursor-pointer"
          >
            <option value="30D">Last 30 days</option>
            <option value="7D">Last 7 days</option>
            <option value="ALL">All time</option>
          </select>
          <button
            type="button"
            onClick={() => setExportOpen(true)}
            className="min-h-[38px] px-3.5 rounded-full bg-[#06281F] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-[#02D8B4]" /> Export
          </button>
        </div>
      </div>

      {/* Marketplace Health Strip */}
      <section className="bg-white border border-[#DEE5E1] rounded-2xl p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-heading text-sm font-semibold text-[#06281F]">Marketplace health</h2>
          <AdminStatusBadge tone="neutral">Read-only</AdminStatusBadge>
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="p-3 rounded-xl bg-[#F8FAF9] border border-[#DEE5E1]">
            <div className="text-xs text-[#52655F]">Requests &amp; holds</div>
            <div className="font-heading text-xl font-bold text-[#06281F] tabular-nums">{holdsCount}</div>
          </div>
          <div className="p-3 rounded-xl bg-[#E6F7F2] border border-[#D2E7DF]">
            <div className="text-xs text-[#006A62]">Confirmed</div>
            <div className="font-heading text-xl font-bold text-[#06281F] tabular-nums">{confirmedCount} · {convPct}%</div>
          </div>
          <div className="p-3 rounded-xl bg-[#FCEDEA]">
            <div className="text-xs text-[#B42318]">Expired holds</div>
            <div className="font-heading text-xl font-bold text-[#B42318] tabular-nums">{expiredCount}</div>
          </div>
          <div className="p-3 rounded-xl bg-[#F8FAF9] border border-[#DEE5E1]">
            <div className="text-xs text-[#52655F]">Checked in</div>
            <div className="font-heading text-xl font-bold text-[#006B58] tabular-nums">{checkedInCount}</div>
          </div>
        </div>
      </section>

      {topExpiredProp && (
        <div className="p-3.5 rounded-xl bg-[#FFF4DB] text-[#79510E] flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-medium">
            {topExpiredProp[0]} — {topExpiredProp[1]} hold{topExpiredProp[1] === 1 ? '' : 's'} expired unanswered
          </span>
          <Link to="/admin/owners" className="font-semibold hover:underline">
            View owner →
          </Link>
        </div>
      )}

      <label className="relative flex items-center">
        <Search className="w-4 h-4 text-[#52655F] absolute left-3.5 pointer-events-none" />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search booking #, guest, property or owner"
          className="w-full min-h-[44px] bg-white border border-[#DEE5E1] rounded-xl pl-10 pr-3.5 text-sm text-[#06281F] placeholder:text-[#52655F] focus:outline-none focus:border-[#006A62]"
        />
      </label>

      <AdminFilterChips
        ariaLabel="Filter bookings by status"
        activeKey={chip}
        onChange={setChip}
        items={[
          { key: 'all', label: 'All', count: scoped.length },
          { key: 'HOLD', label: 'On hold' },
          { key: 'PENDING_APPROVAL', label: 'Requested' },
          { key: 'APPROVED', label: 'Approved' },
          { key: 'CONFIRMED', label: 'Confirmed' },
          { key: 'CHECKED_IN', label: 'Checked in' },
          { key: 'EXPIRED', label: 'Expired' },
          { key: 'CANCELLED', label: 'Cancelled' },
          { key: 'disputes', label: 'Disputes' },
        ]}
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
        {filtered.map((b) => {
          const guest = b.residentDetails?.fullName || b.customer?.fullName || 'Guest';
          return (
            <article key={b._id} className="bg-white border border-[#DEE5E1] rounded-2xl p-4 flex flex-col gap-2.5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[11px] font-mono text-[#52655F]">{b.bookingNumber}</div>
                  <h3 className="font-heading text-base font-semibold text-[#06281F] truncate">{guest}</h3>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {b.disputeFlag && <AdminStatusBadge tone="error">Dispute</AdminStatusBadge>}
                  <AdminStatusBadge tone={BOOKING_TONES[b.status] || 'neutral'}>
                    {String(b.status || '').replace(/_/g, ' ')}
                  </AdminStatusBadge>
                </div>
              </div>
              <div className="text-xs text-[#52655F] space-y-0.5 tabular-nums">
                <p className="text-[#06281F] font-medium">
                  {b.property?.name || 'Property'} · Bed {b.bed?.bedNumber || '—'} · {formatINR(b.pricing?.monthlyRentPaise)}/mo
                </p>
                <p>Move-in {formatDateIN(b.moveInDate)} · Payment: {b.paymentStatus || 'UNPAID'}</p>
                <p>Owner: {b.organization?.name || 'Partner org'}</p>
              </div>
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setTimelineBkg(b)}
                  className="flex-1 min-h-[40px] px-3 rounded-lg bg-[#E6F7F2] text-[#006A62] text-xs font-semibold cursor-pointer hover:border-[#006A62]"
                >
                  View timeline
                </button>
                <button
                  type="button"
                  aria-label={`Actions for ${b.bookingNumber}`}
                  onClick={() => setActionsBkg(b)}
                  className="w-10 h-10 rounded-lg border border-[#DEE5E1] bg-white hover:bg-[#F8FAF9] inline-flex items-center justify-center text-[#06281F] cursor-pointer"
                >
                  <MoreHorizontal className="w-4 h-4" />
                </button>
              </div>
            </article>
          );
        })}
      </div>

      {filtered.length === 0 && (
        <div className="bg-white border border-[#DEE5E1] rounded-2xl p-8 text-center">
          <h3 className="font-heading text-base font-semibold text-[#06281F]">No bookings match</h3>
          <button
            type="button"
            onClick={() => { setSearch(''); setChip('all'); }}
            className="mt-3 min-h-[40px] px-4 rounded-full bg-[#E6F7F2] text-[#006A62] text-xs font-semibold cursor-pointer"
          >
            Reset filters
          </button>
        </div>
      )}

      {/* Booking Timeline Sheet */}
      <AdminSheet
        open={Boolean(timelineBkg)}
        onClose={() => setTimelineBkg(null)}
        title={`Booking ${timelineBkg?.bookingNumber || ''}`}
        subtitle="Payments recorded by owner are tracked in the owner portal."
        maxWidth="max-w-md"
      >
        {timelineBkg && (
          <div className="flex flex-col gap-4 text-xs">
            <div className="p-3.5 rounded-xl bg-[#F8FAF9] border border-[#DEE5E1] space-y-1">
              <div className="font-semibold text-sm text-[#06281F]">
                {timelineBkg.residentDetails?.fullName || timelineBkg.customer?.fullName}
              </div>
              <div className="text-[#52655F]">
                {timelineBkg.property?.name} · Room {timelineBkg.room?.roomNumber || '—'} · Bed {timelineBkg.bed?.bedNumber || '—'}
              </div>
              <div className="text-[#006A62] font-semibold tabular-nums">
                Rent: {formatINR(timelineBkg.pricing?.monthlyRentPaise)} · Advance: {formatINR(timelineBkg.pricing?.bookingAdvancePaise)}
              </div>
            </div>
            <div className="space-y-2 border-l-2 border-[#D2E7DF] pl-3.5">
              <div>
                <div className="font-semibold text-[#06281F]">Created</div>
                <div className="text-[#52655F] tabular-nums">{formatDateIN(timelineBkg.createdAt)}</div>
              </div>
              <div>
                <div className="font-semibold text-[#06281F]">Move-in date</div>
                <div className="text-[#52655F] tabular-nums">{formatDateIN(timelineBkg.moveInDate)}</div>
              </div>
              <div>
                <div className="font-semibold text-[#06281F]">Current status: {timelineBkg.status}</div>
                <div className="text-[#52655F]">Payment: {timelineBkg.paymentStatus}</div>
              </div>
              {timelineBkg.disputeFlag && (
                <div className="p-2.5 rounded-lg bg-[#FCEDEA] text-[#B42318]">
                  <strong>Dispute:</strong> {timelineBkg.disputeReason} {timelineBkg.disputeNotes ? `— ${timelineBkg.disputeNotes}` : ''}
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => {
                setDisputeBkg(timelineBkg);
                setTimelineBkg(null);
              }}
              className="min-h-[44px] rounded-lg bg-[#FFF4DB] text-[#79510E] font-semibold cursor-pointer"
            >
              Open dispute
            </button>
          </div>
        )}
      </AdminSheet>

      {/* Overflow Actions Sheet */}
      <AdminSheet
        open={Boolean(actionsBkg)}
        onClose={() => setActionsBkg(null)}
        title={`Actions · ${actionsBkg?.bookingNumber || ''}`}
        maxWidth="max-w-sm"
      >
        {actionsBkg && (
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={() => {
                noticeMut.mutate({
                  userId: actionsBkg.customer?._id || actionsBkg.customer,
                  title: `Update on booking ${actionsBkg.bookingNumber}`,
                  message: 'Hostelzzz Admin reviewed your booking. Check your My Bookings tab for details.',
                });
                setActionsBkg(null);
              }}
              className="min-h-[46px] px-3.5 rounded-lg border border-[#DEE5E1] text-sm font-medium text-[#06281F] text-left cursor-pointer hover:bg-[#F8FAF9]"
            >
              Contact customer
            </button>
            <button
              type="button"
              onClick={() => {
                noticeMut.mutate({
                  organizationId: actionsBkg.organization?._id || actionsBkg.organization,
                  propertyId: actionsBkg.property?._id || actionsBkg.property,
                  title: `Booking review: ${actionsBkg.bookingNumber}`,
                  message: 'Please review the booking status and respond promptly in the Owner Portal.',
                });
                setActionsBkg(null);
              }}
              className="min-h-[46px] px-3.5 rounded-lg border border-[#DEE5E1] text-sm font-medium text-[#06281F] text-left cursor-pointer hover:bg-[#F8FAF9]"
            >
              Contact owner
            </button>
            <button
              type="button"
              onClick={() => {
                setDisputeBkg(actionsBkg);
                setActionsBkg(null);
              }}
              className="min-h-[46px] px-3.5 rounded-lg bg-[#FFF4DB] text-[#79510E] text-sm font-semibold text-left cursor-pointer"
            >
              Open dispute
            </button>
            {actionsBkg.status !== 'CANCELLED' && (
              <button
                type="button"
                onClick={() =>
                  bkgMut.mutate({
                    id: actionsBkg._id,
                    payload: { status: 'CANCELLED', cancellationReason: 'Cancelled by Super Admin' },
                  })
                }
                className="min-h-[46px] px-3.5 rounded-lg bg-[#FCEDEA] text-[#B42318] text-sm font-semibold text-left cursor-pointer"
              >
                Cancel booking (audited)
              </button>
            )}
          </div>
        )}
      </AdminSheet>

      {/* Open Dispute Sheet */}
      <AdminSheet
        open={Boolean(disputeBkg)}
        onClose={() => setDisputeBkg(null)}
        title="Open dispute"
        subtitle={disputeBkg?.bookingNumber || ''}
        maxWidth="max-w-md"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!disputeBkg) return;
            bkgMut.mutate({
              id: disputeBkg._id,
              payload: { disputeFlag: true, disputeReason, disputeNotes },
            });
          }}
          className="flex flex-col gap-3 text-xs"
        >
          <label className="flex flex-col gap-1.5">
            <span className="font-medium text-[#06281F]">Dispute reason</span>
            <select
              value={disputeReason}
              onChange={(e) => setDisputeReason(e.target.value)}
              className="min-h-[44px] rounded-lg border border-[#DEE5E1] px-3 text-sm bg-white"
            >
              <option>Owner unresponsive on hold</option>
              <option>Bed mismatch on arrival</option>
              <option>Owner-recorded payment dispute</option>
              <option>Customer no-show / late arrival</option>
            </select>
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="font-medium text-[#06281F]">Admin notes</span>
            <textarea
              rows={3}
              value={disputeNotes}
              onChange={(e) => setDisputeNotes(e.target.value)}
              placeholder="Document dispute findings..."
              className="rounded-lg border border-[#DEE5E1] px-3 py-2 text-sm"
            />
          </label>
          <div className="grid grid-cols-2 gap-2">
            <button type="submit" className="min-h-[44px] rounded-lg bg-[#006A62] text-white font-semibold cursor-pointer">
              Submit dispute
            </button>
            <button
              type="button"
              onClick={() => {
                if (!disputeBkg) return;
                bkgMut.mutate({
                  id: disputeBkg._id,
                  payload: { status: 'CANCELLED', disputeFlag: true, disputeReason, cancellationReason: disputeNotes || disputeReason },
                });
              }}
              className="min-h-[44px] rounded-lg bg-[#B42318] text-white font-semibold cursor-pointer"
            >
              Cancel booking
            </button>
          </div>
        </form>
      </AdminSheet>

      <AdminSheet
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        title="Export bookings"
        subtitle="Personal contact fields remain masked unless audited."
        maxWidth="max-w-sm"
      >
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => {
              adminService.downloadExport('bookings', 'csv');
              setExportOpen(false);
            }}
            className="min-h-[44px] rounded-lg bg-[#E6F7F2] text-[#006A62] text-sm font-semibold inline-flex items-center justify-center cursor-pointer"
          >
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => {
              adminService.downloadExport('bookings', 'xlsx');
              setExportOpen(false);
            }}
            className="min-h-[44px] rounded-lg bg-[#006A62] text-white text-sm font-semibold inline-flex items-center justify-center cursor-pointer"
          >
            Export Excel
          </button>
        </div>
      </AdminSheet>
    </div>
  );
}

/* ============================================================
   SA-PLAN-01 — PLANS & PRICING (/admin/plans)
   ============================================================ */
export function AdminPlansPage() {
  const queryClient = useQueryClient();
  const [editPlan, setEditPlan] = useState(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [ruleSheet, setRuleSheet] = useState(null);
  const [ruleValue, setRuleValue] = useState('');
  const [newPlan, setNewPlan] = useState({ name: '', code: '', monthlyRupees: 299 });
  const [draft, setDraft] = useState({});

  const plansQ = useQuery({
    queryKey: ['admin', 'resource', 'plans'],
    queryFn: () => adminService.listResource('plans'),
  });
  const settingsQ = useQuery({
    queryKey: ['admin', 'settings'],
    queryFn: () => adminService.listResource('settings'),
  });
  const auditQ = useQuery({
    queryKey: ['admin', 'resource', 'audit-logs'],
    queryFn: () => adminService.listResource('audit-logs'),
    enabled: historyOpen,
  });

  const savePlanMut = useMutation({
    mutationFn: ({ id, payload }) => adminService.updatePlan(id, payload),
    onSuccess: () => {
      toast.success('Subscription plan updated');
      setEditPlan(null);
      queryClient.invalidateQueries({ queryKey: ['admin', 'resource', 'plans'] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const createPlanMut = useMutation({
    mutationFn: () =>
      adminService.createCatalogItem('plan', {
        name: newPlan.name,
        code: newPlan.code || newPlan.name,
        monthlyPaise: Number(newPlan.monthlyRupees || 0) * 100,
      }),
    onSuccess: () => {
      toast.success('New plan created');
      setCreateOpen(false);
      setNewPlan({ name: '', code: '', monthlyRupees: 299 });
      queryClient.invalidateQueries({ queryKey: ['admin', 'resource', 'plans'] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const ruleMut = useMutation({
    mutationFn: (payload) => adminService.upsertSetting(payload),
    onSuccess: () => {
      toast.success('Global billing rule saved & audited');
      setRuleSheet(null);
      queryClient.invalidateQueries({ queryKey: ['admin', 'settings'] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  if (plansQ.isLoading) return <PageSkeleton rows={4} />;
  const plans = plansQ.data?.items || [];
  const settings = settingsQ.data?.items || [];
  const getSetting = (k, fb) => settings.find((s) => s.key === k)?.value ?? fb;

  const globalRules = [
    { key: 'plan_free_period_months', label: 'Free period for new owners', value: `${getSetting('plan_free_period_months', 3)} months` },
    { key: 'plan_autopay_required', label: 'AutoPay required for paid plans', value: String(getSetting('plan_autopay_required', 'On')) },
    { key: 'plan_billing_period', label: 'Billing period', value: String(getSetting('plan_billing_period', 'Monthly')) },
    { key: 'plan_prices_shown', label: 'Prices shown', value: String(getSetting('plan_prices_shown', 'Excluding tax')) },
  ];

const PLAN_FEATURE_SWITCHES = [
  ['leads', 'Leads & alerts'],
  ['floorBedVacancy', 'Floor & bed vacancy'],
  ['requestHold', 'Request for Hold'],
  ['residents', 'Residents management'],
  ['rent', 'Rent tracking & dues'],
  ['expenses', 'Expenses tracking'],
  ['reports', 'Reports & exports'],
  ['myStay', 'Resident My Stay app'],
  ['food', 'Food menu & RSVP'],
  ['wifi', 'Wi-Fi details & info'],
  ['announcements', 'Announcements'],
  ['complaints', 'Complaints & maintenance'],
  ['communityChannel', 'Community channel'],
];

  const openEditPlan = (plan) => {
    const ent = plan.entitlements || {};
    setEditPlan(plan);
    setDraft({
      name: plan.name || '',
      tagline: plan.tagline || plan.description || '',
      listMonthlyRupees: Math.round((plan.listMonthlyPaise || 0) / 100),
      showListPrice: Boolean(plan.showListPrice),
      monthlyRupees: Math.round((plan.billingCycles?.monthlyPaise || 0) / 100),
      annualRupees: Math.round((plan.billingCycles?.annualPaise || 0) / 100),
      maxProperties: plan.limits?.maxProperties ?? 1,
      maxBeds: plan.limits?.maxBeds ?? 100,
      maxStaff: plan.limits?.maxStaff ?? 10,
      extraBedPaisePerDay: plan.extraBedPaisePerDay ?? 0,
      isActive: plan.isActive !== false,
      isFeatured: Boolean(plan.isFeatured),
      entitlements: {
        leads: Boolean(ent.leads),
        floorBedVacancy: Boolean(ent.floorBedVacancy),
        requestHold: Boolean(ent.requestHold),
        residents: Boolean(ent.residents),
        rent: Boolean(ent.rent ?? ent.automatedRent),
        expenses: Boolean(ent.expenses),
        reports: Boolean(ent.reports ?? ent.reportsExport),
        myStay: Boolean(ent.myStay),
        food: Boolean(ent.food ?? ent.foodManagement),
        wifi: Boolean(ent.wifi),
        announcements: Boolean(ent.announcements),
        complaints: Boolean(ent.complaints),
        communityChannel: Boolean(ent.communityChannel ?? ent.communityChat),
      },
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="hidden md:block">
          <h1 className="font-heading text-2xl font-semibold text-[#06281F]">Plans &amp; pricing</h1>
          <p className="text-xs text-[#52655F] mt-0.5">
            Configure partner subscription tiers, limits, entitlements, and global billing rules.
          </p>
        </div>
        <div className="flex items-center gap-2 ml-auto">
          <Link
            to="/owner/plans"
            className="min-h-[38px] px-3.5 rounded-full bg-white border border-[#DEE5E1] text-xs font-medium text-[#06281F] inline-flex items-center"
          >
            Preview as owner
          </Link>
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="min-h-[38px] px-3.5 rounded-full bg-[#006A62] text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> New plan
          </button>
        </div>
      </div>

      {/* Global Rules Card */}
      <section className="bg-white border border-[#DEE5E1] rounded-2xl p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-heading text-base font-semibold text-[#06281F]">Global rules</h2>
          <button
            type="button"
            onClick={() => setHistoryOpen(true)}
            className="text-xs font-semibold text-[#006A62] hover:underline inline-flex items-center gap-1 cursor-pointer"
          >
            <History className="w-3.5 h-3.5" /> History →
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {globalRules.map((r) => (
            <button
              key={r.key}
              type="button"
              onClick={() => { setRuleSheet(r); setRuleValue(String(getSetting(r.key, r.value))); }}
              className="text-left p-3 rounded-xl bg-[#F8FAF9] border border-[#DEE5E1] hover:border-[#006A62] transition cursor-pointer"
            >
              <div className="text-[11px] text-[#52655F]">{r.label}</div>
              <div className="text-sm font-semibold text-[#06281F] mt-0.5">{r.value}</div>
            </button>
          ))}
        </div>
      </section>

      {/* Plans Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {plans.map((p) => (
          <article key={p._id} className="bg-white border border-[#DEE5E1] rounded-2xl p-5 flex flex-col gap-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-heading text-lg font-semibold text-[#06281F]">{p.name}</h3>
                  {p.isFeatured && (
                    <AdminStatusBadge tone="forest">
                      <Sparkles className="w-3 h-3" /> Recommended
                    </AdminStatusBadge>
                  )}
                </div>
                <div className="text-xs font-mono text-[#52655F]">{p.code}</div>
              </div>
              <AdminStatusBadge tone={p.isActive !== false ? 'mint' : 'neutral'}>
                {p.isActive !== false ? 'Visible' : 'Hidden'}
              </AdminStatusBadge>
            </div>

            <div className="flex items-baseline gap-2 tabular-nums">
              {p.showListPrice && p.listMonthlyPaise > 0 && (
                <span className="text-sm line-through text-[#52655F]">{formatINR(p.listMonthlyPaise)}</span>
              )}
              <span className="font-heading text-2xl font-bold text-[#06281F]">
                {formatINR(p.billingCycles?.monthlyPaise)}
              </span>
              <span className="text-xs text-[#52655F]">/month per property</span>
            </div>

            <p className="text-xs text-[#52655F]">
              Up to {p.limits?.maxProperties ?? 1} properties · {p.limits?.maxBeds ?? 100} beds · {p.limits?.maxStaff ?? 10} staff
              {p.extraBedPaisePerDay > 0 ? ` · +${p.extraBedPaisePerDay}p/bed/day` : ''}
            </p>

            <div className="flex flex-wrap gap-1.5">
              {Object.entries(p.entitlements || {})
                .filter(([, enabled]) => enabled)
                .map(([k]) => (
                  <span key={k} className="px-2 py-0.5 rounded-full bg-[#E6F7F2] text-[#006A62] text-[10px] font-medium">
                    {k.replace(/([A-Z])/g, ' $1').trim()}
                  </span>
                ))}
            </div>

            <div className="pt-2 border-t border-[#DEE5E1] flex items-center justify-between gap-2 text-xs">
              <span className="text-[#52655F] tabular-nums">{p.activeCount ?? 0} active subscription{p.activeCount === 1 ? '' : 's'}</span>
              <button
                type="button"
                onClick={() => openEditPlan(p)}
                className="min-h-[38px] px-4 rounded-lg bg-[#006A62] hover:bg-[#005142] text-white font-semibold cursor-pointer"
              >
                Edit plan
              </button>
            </div>
          </article>
        ))}
      </div>

      {/* Edit Plan Sheet */}
      <AdminSheet open={Boolean(editPlan)} onClose={() => setEditPlan(null)} title={`Edit ${editPlan?.name || 'plan'}`} maxWidth="max-w-lg">
        {editPlan && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              savePlanMut.mutate({
                id: editPlan._id,
                payload: {
                  name: draft.name,
                  tagline: draft.tagline,
                  listMonthlyPaise: Number(draft.listMonthlyRupees || 0) * 100,
                  showListPrice: draft.showListPrice,
                  extraBedPaisePerDay: Number(draft.extraBedPaisePerDay || 0),
                  isActive: draft.isActive,
                  isFeatured: draft.isFeatured,
                  billingCycles: {
                    monthlyPaise: Number(draft.monthlyRupees || 0) * 100,
                    quarterlyPaise: 0,
                    annualPaise: Number(draft.annualRupees || 0) * 100,
                  },
                  limits: {
                    maxProperties: Number(draft.maxProperties || 1),
                    maxBeds: Number(draft.maxBeds || 1),
                    maxStaff: Number(draft.maxStaff || 1),
                  },
                  entitlements: {
                    ...draft.entitlements,
                    customOffers: true,
                    foodManagement: Boolean(draft.entitlements.food),
                    reportsExport: Boolean(draft.entitlements.reports),
                    communityChat: Boolean(draft.entitlements.communityChannel),
                    automatedRent: Boolean(draft.entitlements.rent),
                  },
                },
              });
            }}
            className="flex flex-col gap-3.5 text-xs"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block">
                <span className="font-medium text-[#06281F]">Display name</span>
                <input value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} className="mt-1 w-full min-h-[42px] px-3 rounded-lg border border-[#DEE5E1]" />
              </label>
              <label className="block">
                <span className="font-medium text-[#06281F]">Tagline</span>
                <input value={draft.tagline} onChange={(e) => setDraft({ ...draft, tagline: e.target.value })} className="mt-1 w-full min-h-[42px] px-3 rounded-lg border border-[#DEE5E1]" />
              </label>
              <label className="block">
                <span className="font-medium text-[#06281F]">List price (₹)</span>
                <input type="number" value={draft.listMonthlyRupees} onChange={(e) => setDraft({ ...draft, listMonthlyRupees: e.target.value })} className="mt-1 w-full min-h-[42px] px-3 rounded-lg border border-[#DEE5E1]" />
              </label>
              <label className="block">
                <span className="font-medium text-[#06281F]">Offer monthly (₹)</span>
                <input type="number" value={draft.monthlyRupees} onChange={(e) => setDraft({ ...draft, monthlyRupees: e.target.value })} className="mt-1 w-full min-h-[42px] px-3 rounded-lg border border-[#DEE5E1]" />
              </label>
              <label className="block">
                <span className="font-medium text-[#06281F]">Annual total (₹)</span>
                <input type="number" value={draft.annualRupees} onChange={(e) => setDraft({ ...draft, annualRupees: e.target.value })} className="mt-1 w-full min-h-[42px] px-3 rounded-lg border border-[#DEE5E1]" />
              </label>
              <label className="block">
                <span className="font-medium text-[#06281F]">Max properties</span>
                <input type="number" min={1} value={draft.maxProperties} onChange={(e) => setDraft({ ...draft, maxProperties: e.target.value })} className="mt-1 w-full min-h-[42px] px-3 rounded-lg border border-[#DEE5E1]" />
              </label>
              <label className="block">
                <span className="font-medium text-[#06281F]">Max beds</span>
                <input type="number" min={1} value={draft.maxBeds} onChange={(e) => setDraft({ ...draft, maxBeds: e.target.value })} className="mt-1 w-full min-h-[42px] px-3 rounded-lg border border-[#DEE5E1]" />
              </label>
              <label className="block">
                <span className="font-medium text-[#06281F]">Max staff</span>
                <input type="number" min={1} value={draft.maxStaff} onChange={(e) => setDraft({ ...draft, maxStaff: e.target.value })} className="mt-1 w-full min-h-[42px] px-3 rounded-lg border border-[#DEE5E1]" />
              </label>
              <label className="block">
                <span className="font-medium text-[#06281F]">Extra bed (paise/day)</span>
                <input type="number" min={0} value={draft.extraBedPaisePerDay} onChange={(e) => setDraft({ ...draft, extraBedPaisePerDay: e.target.value })} className="mt-1 w-full min-h-[42px] px-3 rounded-lg border border-[#DEE5E1]" />
              </label>
            </div>

            <div className="space-y-1.5">
              <div className="font-medium text-[#06281F]">Plan Features (13 flags · Offers always allowed)</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {PLAN_FEATURE_SWITCHES.map(([key, label]) => (
                  <label key={key} className="flex items-center gap-2 p-2 rounded-lg bg-[#F8FAF9] border border-[#DEE5E1] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(draft.entitlements?.[key])}
                      onChange={(e) =>
                        setDraft({ ...draft, entitlements: { ...draft.entitlements, [key]: e.target.checked } })
                      }
                      className="accent-[#006A62]"
                    />
                    <span>{label}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap gap-4">
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={draft.showListPrice} onChange={(e) => setDraft({ ...draft, showListPrice: e.target.checked })} className="accent-[#006A62]" />
                Show list price struck through
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={draft.isActive} onChange={(e) => setDraft({ ...draft, isActive: e.target.checked })} className="accent-[#006A62]" />
                Visible to owners
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={draft.isFeatured} onChange={(e) => setDraft({ ...draft, isFeatured: e.target.checked })} className="accent-[#006A62]" />
                Recommended
              </label>
            </div>

            <button type="submit" disabled={savePlanMut.isPending} className="min-h-[44px] rounded-lg bg-[#006A62] hover:bg-[#005142] text-white text-sm font-semibold cursor-pointer">
              Save &amp; publish plan
            </button>
          </form>
        )}
      </AdminSheet>

      {/* New Plan Sheet */}
      <AdminSheet open={createOpen} onClose={() => setCreateOpen(false)} title="Create new plan" maxWidth="max-w-sm">
        <form
          onSubmit={(e) => { e.preventDefault(); createPlanMut.mutate(); }}
          className="flex flex-col gap-3 text-xs"
        >
          <label className="block">
            <span className="font-medium text-[#06281F]">Plan name</span>
            <input required value={newPlan.name} onChange={(e) => setNewPlan({ ...newPlan, name: e.target.value })} className="mt-1 w-full min-h-[42px] px-3 rounded-lg border border-[#DEE5E1]" />
          </label>
          <label className="block">
            <span className="font-medium text-[#06281F]">Code</span>
            <input value={newPlan.code} onChange={(e) => setNewPlan({ ...newPlan, code: e.target.value })} placeholder="PRO_PLUS" className="mt-1 w-full min-h-[42px] px-3 rounded-lg border border-[#DEE5E1]" />
          </label>
          <label className="block">
            <span className="font-medium text-[#06281F]">Monthly price (₹)</span>
            <input type="number" min={0} value={newPlan.monthlyRupees} onChange={(e) => setNewPlan({ ...newPlan, monthlyRupees: e.target.value })} className="mt-1 w-full min-h-[42px] px-3 rounded-lg border border-[#DEE5E1]" />
          </label>
          <button type="submit" disabled={createPlanMut.isPending} className="min-h-[44px] rounded-lg bg-[#006A62] text-white text-sm font-semibold cursor-pointer">
            Create plan
          </button>
        </form>
      </AdminSheet>

      {/* Global Rule Sheet */}
      <AdminSheet open={Boolean(ruleSheet)} onClose={() => setRuleSheet(null)} title="Edit global rule" subtitle={ruleSheet?.label || ''} maxWidth="max-w-sm">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!ruleSheet) return;
            ruleMut.mutate({ key: ruleSheet.key, value: ruleValue, category: 'PAYMENT' });
          }}
          className="flex flex-col gap-3 text-xs"
        >
          <input value={ruleValue} onChange={(e) => setRuleValue(e.target.value)} className="min-h-[44px] px-3 rounded-lg border border-[#DEE5E1] text-sm" />
          <button type="submit" disabled={ruleMut.isPending} className="min-h-[44px] rounded-lg bg-[#006A62] text-white text-sm font-semibold cursor-pointer">
            Save &amp; audit
          </button>
        </form>
      </AdminSheet>

      {/* History Sheet */}
      <AdminSheet open={historyOpen} onClose={() => setHistoryOpen(false)} title="Plan config history" maxWidth="max-w-md">
        <div className="divide-y divide-[#DEE5E1] text-xs">
          {(auditQ.data?.items || []).slice(0, 12).map((log) => (
            <div key={log._id} className="py-2.5">
              <div className="font-semibold text-[#06281F]">{log.action}</div>
              <div className="text-[#52655F]">{log.resourceType} · {formatDateIN(log.createdAt)}</div>
            </div>
          ))}
        </div>
      </AdminSheet>
    </div>
  );
}

/* ============================================================
   SA-SUB-01 — OWNER SUBSCRIPTIONS (/admin/subscriptions)
   ============================================================ */
export function AdminSubscriptionsPage() {
  const queryClient = useQueryClient();
  const [city, setCity] = useState('');
  const [chip, setChip] = useState('all');
  const [search, setSearch] = useState('');
  const [viewSub, setViewSub] = useState(null);
  const [actionsSub, setActionsSub] = useState(null);
  const [overrideState, setOverrideState] = useState(null);
  const [overrideReason, setOverrideReason] = useState('');

  const q = useQuery({
    queryKey: ['admin', 'resource', 'subscriptions'],
    queryFn: () => adminService.listResource('subscriptions'),
  });

  const subMut = useMutation({
    mutationFn: ({ id, payload }) => adminService.updateSubscription(id, payload),
    onSuccess: (_, vars) => {
      toast.success(vars.payload.sendReminder ? 'AutoPay setup link sent to owner' : 'Subscription updated');
      setOverrideState(null);
      setOverrideReason('');
      setActionsSub(null);
      queryClient.invalidateQueries({ queryKey: ['admin', 'resource', 'subscriptions'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'finance'] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  if (q.isLoading) return <PageSkeleton rows={4} />;
  const subs = q.data?.items || [];
  const cities = Array.from(new Set(subs.map((s) => s.city).filter(Boolean))).sort();

  const scoped = city ? subs.filter((s) => String(s.city || '').toLowerCase() === city.toLowerCase()) : subs;
  const readyCount = scoped.filter((s) => s.autoRenew && s.status !== 'GRACE_PERIOD').length;
  const missingCount = scoped.filter((s) => !s.autoRenew && s.status === 'ACTIVE').length;
  const failedCount = scoped.filter((s) => s.status === 'GRACE_PERIOD').length;

  const filtered = scoped.filter((s) => {
    if (chip === 'missing' && !(!s.autoRenew && s.status === 'ACTIVE')) return false;
    if (chip === 'failed' && s.status !== 'GRACE_PERIOD') return false;
    if (chip === 'trial' && s.status !== 'TRIAL') return false;
    if (chip === 'expired' && s.status !== 'EXPIRED') return false;
    if (chip === 'cancelled' && s.status !== 'CANCELLED') return false;
    if (!search.trim()) return true;
    const needle = search.toLowerCase();
    return [s.organization?.name, s.ownerName, s.primaryPropertyName, s.plan?.name].some((v) =>
      String(v || '').toLowerCase().includes(needle)
    );
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="hidden md:block">
          <h1 className="font-heading text-2xl font-semibold text-[#06281F]">Owner subscriptions</h1>
          <p className="text-xs text-[#52655F] mt-0.5">Monitor AutoPay readiness, trials, and audited plan overrides.</p>
        </div>
        <select
          aria-label="Filter subscriptions by city"
          value={city}
          onChange={(e) => setCity(e.target.value)}
          className="ml-auto min-h-[38px] px-3 rounded-full bg-white border border-[#DEE5E1] text-xs font-medium text-[#06281F]"
        >
          <option value="">All cities</option>
          {cities.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
      </div>

      {/* AutoPay Ready Summary */}
      <section className="bg-white border border-[#DEE5E1] rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-xs text-[#52655F]">AutoPay ready</div>
          <div className="font-heading text-2xl font-bold text-[#06281F] tabular-nums">
            {readyCount} of {scoped.length}
          </div>
        </div>
        <div className="flex flex-wrap gap-2 text-xs tabular-nums">
          <AdminStatusBadge tone="warning">Missing {missingCount}</AdminStatusBadge>
          <AdminStatusBadge tone="error">Failed {failedCount}</AdminStatusBadge>
          <AdminStatusBadge tone="mint">Trial {scoped.filter((s) => s.status === 'TRIAL').length}</AdminStatusBadge>
        </div>
      </section>

      <label className="relative flex items-center">
        <Search className="w-4 h-4 text-[#52655F] absolute left-3.5 pointer-events-none" />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search organisation, owner, property or plan"
          className="w-full min-h-[44px] bg-white border border-[#DEE5E1] rounded-xl pl-10 pr-3.5 text-sm focus:outline-none focus:border-[#006A62]"
        />
      </label>

      <AdminFilterChips
        ariaLabel="Filter subscriptions"
        activeKey={chip}
        onChange={setChip}
        items={[
          { key: 'all', label: 'All', count: scoped.length },
          { key: 'missing', label: 'AutoPay missing' },
          { key: 'failed', label: 'AutoPay failed' },
          { key: 'trial', label: 'Trial' },
          { key: 'expired', label: 'Expired' },
          { key: 'cancelled', label: 'Cancelled' },
        ]}
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
        {filtered.map((s) => {
          const isFailed = s.status === 'GRACE_PERIOD';
          const isMissing = !s.autoRenew && s.status === 'ACTIVE';
          return (
            <article key={s._id} className="bg-white border border-[#DEE5E1] rounded-2xl p-4 flex flex-col gap-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="font-heading text-base font-semibold text-[#06281F] truncate">
                    {s.primaryPropertyName || s.organization?.name || 'Organization'}
                  </h3>
                  <p className="text-xs text-[#52655F] truncate">
                    {s.organization?.name} {s.ownerName ? `· ${s.ownerName}` : ''}
                  </p>
                </div>
                <AdminStatusBadge tone={isFailed ? 'error' : isMissing ? 'warning' : s.status === 'CANCELLED' ? 'neutral' : 'mint'}>
                  {isFailed ? 'Failed' : isMissing ? 'Missing' : s.status}
                </AdminStatusBadge>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs tabular-nums">
                <div className="p-2.5 rounded-lg bg-[#F8FAF9] border border-[#DEE5E1]">
                  <span className="text-[#52655F] block">Plan</span>
                  <strong className="text-[#06281F]">{s.plan?.name || 'Plan'} · {formatINR(s.pricePaise)}</strong>
                </div>
                <div className="p-2.5 rounded-lg bg-[#F8FAF9] border border-[#DEE5E1]">
                  <span className="text-[#52655F] block">Period end</span>
                  <strong className="text-[#06281F]">{formatDateIN(s.currentPeriodEnd)}</strong>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {isFailed || isMissing ? (
                  <button
                    type="button"
                    disabled={subMut.isPending}
                    onClick={() => subMut.mutate({ id: s._id, payload: { sendReminder: true } })}
                    className={`flex-1 min-h-[40px] px-3 rounded-lg text-white text-xs font-semibold cursor-pointer ${
                      isFailed ? 'bg-[#B42318]' : 'bg-[#006A62]'
                    }`}
                  >
                    {isFailed ? 'Retry / send link' : 'Send AutoPay link'}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setViewSub(s)}
                    className="flex-1 min-h-[40px] px-3 rounded-lg bg-[#E6F7F2] text-[#006A62] text-xs font-semibold cursor-pointer"
                  >
                    View
                  </button>
                )}
                {s.ownerPhone && (
                  <a
                    href={`tel:${s.ownerPhone}`}
                    className="min-h-[40px] px-3 rounded-lg border border-[#DEE5E1] text-xs font-medium text-[#06281F] inline-flex items-center gap-1"
                  >
                    <Phone className="w-3.5 h-3.5" /> Call
                  </a>
                )}
                <button
                  type="button"
                  aria-label="Subscription actions"
                  onClick={() => setActionsSub(s)}
                  className="w-10 h-10 rounded-lg border border-[#DEE5E1] inline-flex items-center justify-center text-[#06281F] cursor-pointer"
                >
                  <MoreHorizontal className="w-4 h-4" />
                </button>
              </div>
            </article>
          );
        })}
      </div>

      <AdminSheet open={Boolean(viewSub)} onClose={() => setViewSub(null)} title={viewSub?.organization?.name || 'Subscription'} maxWidth="max-w-md">
        {viewSub && (
          <div className="space-y-3 text-xs">
            <div className="p-3.5 rounded-xl bg-[#F8FAF9] border border-[#DEE5E1] space-y-1">
              <div>Plan: <strong>{viewSub.plan?.name}</strong> ({viewSub.billingCycle})</div>
              <div>Price: <strong>{formatINR(viewSub.pricePaise)}</strong></div>
              <div>AutoPay: <strong>{viewSub.autoRenew ? 'Enabled' : 'Not set up'}</strong></div>
              <div>Period ends: <strong>{formatDateIN(viewSub.currentPeriodEnd)}</strong></div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Link to={`/admin/owners?inspect=${viewSub.organization?._id || viewSub.organization}`} className="min-h-[42px] rounded-lg border border-[#DEE5E1] inline-flex items-center justify-center font-medium text-[#06281F]">
                View owner
              </Link>
              <Link to="/admin/plans" className="min-h-[42px] rounded-lg bg-[#E6F7F2] inline-flex items-center justify-center font-semibold text-[#006A62]">
                Plans &amp; pricing
              </Link>
            </div>
          </div>
        )}
      </AdminSheet>

      <AdminSheet open={Boolean(actionsSub)} onClose={() => setActionsSub(null)} title="Subscription actions" maxWidth="max-w-sm">
        {actionsSub && (
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={() => { setOverrideState({ sub: actionsSub, mode: 'extend' }); setActionsSub(null); }}
              className="min-h-[46px] px-3.5 rounded-lg border border-[#DEE5E1] text-sm font-medium text-[#06281F] text-left cursor-pointer"
            >
              Extend free / billing period (+30 days)
            </button>
            <button
              type="button"
              onClick={() => { setOverrideState({ sub: actionsSub, mode: 'expire' }); setActionsSub(null); }}
              className="min-h-[46px] px-3.5 rounded-lg bg-[#FFF4DB] text-[#79510E] text-sm font-semibold text-left cursor-pointer"
            >
              Mark paused / expired
            </button>
            <button
              type="button"
              onClick={() => { setOverrideState({ sub: actionsSub, mode: 'cancel' }); setActionsSub(null); }}
              className="min-h-[46px] px-3.5 rounded-lg bg-[#FCEDEA] text-[#B42318] text-sm font-semibold text-left cursor-pointer"
            >
              Cancel subscription
            </button>
          </div>
        )}
      </AdminSheet>

      <AdminSheet open={Boolean(overrideState)} onClose={() => setOverrideState(null)} title="Subscription override" maxWidth="max-w-md">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!overrideState) return;
            const payload =
              overrideState.mode === 'extend'
                ? { extendDays: 30, reason: overrideReason }
                : overrideState.mode === 'expire'
                  ? { status: 'EXPIRED', reason: overrideReason }
                  : { status: 'CANCELLED', reason: overrideReason };
            subMut.mutate({ id: overrideState.sub._id, payload });
          }}
          className="flex flex-col gap-3 text-xs"
        >
          <label className="flex flex-col gap-1.5">
            <span className="font-medium text-[#06281F]">Reason (required &amp; audited)</span>
            <textarea
              required
              rows={3}
              value={overrideReason}
              onChange={(e) => setOverrideReason(e.target.value)}
              placeholder="Explain why this subscription is being updated..."
              className="rounded-lg border border-[#DEE5E1] px-3 py-2 text-sm"
            />
          </label>
          <button type="submit" disabled={subMut.isPending} className="min-h-[44px] rounded-lg bg-[#006A62] text-white text-sm font-semibold cursor-pointer">
            Confirm &amp; notify owner
          </button>
        </form>
      </AdminSheet>
    </div>
  );
}

/* ============================================================
   SA-PAY-01 — SUBSCRIPTION PAYMENTS (/admin/transactions)
   ============================================================ */
export function AdminTransactionsPage() {
  const queryClient = useQueryClient();
  const [chip, setChip] = useState('all');
  const [search, setSearch] = useState('');
  const [detailPay, setDetailPay] = useState(null);
  const [actionsPay, setActionsPay] = useState(null);
  const [creditPay, setCreditPay] = useState(null);
  const [creditRupees, setCreditRupees] = useState('');
  const [creditReason, setCreditReason] = useState('');
  const [reconPay, setReconPay] = useState(null);
  const [reconRef, setReconRef] = useState('');

  const q = useQuery({
    queryKey: ['admin', 'resource', 'transactions'],
    queryFn: () => adminService.listResource('transactions'),
  });

  const txMut = useMutation({
    mutationFn: ({ id, payload }) => adminService.updateTransaction(id, payload),
    onSuccess: () => {
      toast.success('Payment record updated & audited');
      setCreditPay(null);
      setReconPay(null);
      setActionsPay(null);
      setCreditRupees('');
      setCreditReason('');
      setReconRef('');
      queryClient.invalidateQueries({ queryKey: ['admin', 'resource', 'transactions'] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  if (q.isLoading) return <PageSkeleton rows={4} />;
  const items = q.data?.items || [];

  const paidSum = items.filter((i) => i.status === 'PAID').reduce((s, i) => s + (i.amountPaise || 0), 0);
  const failedSum = items.filter((i) => i.status === 'FAILED').reduce((s, i) => s + (i.amountPaise || 0), 0);
  const refundedSum = items.reduce((s, i) => s + (i.creditNotePaise || (i.status === 'REFUNDED' ? i.amountPaise : 0)), 0);
  const reconciledCount = items.filter((i) => i.reconciled).length;

  const filtered = items.filter((i) => {
    if (chip === 'paid' && i.status !== 'PAID') return false;
    if (chip === 'failed' && i.status !== 'FAILED') return false;
    if (chip === 'refunded' && i.status !== 'REFUNDED') return false;
    if (chip === 'unreconciled' && i.reconciled) return false;
    if (!search.trim()) return true;
    const needle = search.toLowerCase();
    return [i.paymentReference, i.organization?.name, i.property?.name, i.user?.fullName, i.purpose].some((v) =>
      String(v || '').toLowerCase().includes(needle)
    );
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="hidden md:block">
          <h1 className="font-heading text-2xl font-semibold text-[#06281F]">Subscription payments</h1>
          <p className="text-xs text-[#52655F] mt-0.5">Ledger reconciliation, credit notes, and invoice records.</p>
        </div>
        <div className="flex gap-2 ml-auto">
          <button type="button" onClick={() => adminService.downloadExport('transactions', 'csv')} className="min-h-[38px] px-3.5 rounded-full bg-[#E6F7F2] text-[#006A62] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer">
            <Download className="w-3.5 h-3.5" /> CSV
          </button>
          <button type="button" onClick={() => adminService.downloadExport('transactions', 'xlsx')} className="min-h-[38px] px-3.5 rounded-full bg-[#06281F] text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer">
            <Download className="w-3.5 h-3.5" /> Excel
          </button>
        </div>
      </div>

      <div className="p-3.5 rounded-xl bg-[#E6F7F2] border border-[#D2E7DF] text-xs text-[#06281F] flex items-center gap-2">
        <ShieldCheck className="w-4 h-4 text-[#006A62] shrink-0" />
        <span>Platform ledger records are reconciled separately from each owner&apos;s monthly rent collections.</span>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white border border-[#DEE5E1] rounded-2xl p-3.5">
          <div className="text-xs text-[#52655F]">Collected</div>
          <div className="font-heading text-lg font-bold text-[#006A62] tabular-nums">{formatINR(paidSum)}</div>
        </div>
        <div className="bg-white border border-[#DEE5E1] rounded-2xl p-3.5">
          <div className="text-xs text-[#52655F]">Failed</div>
          <div className="font-heading text-lg font-bold text-[#B42318] tabular-nums">{formatINR(failedSum)}</div>
        </div>
        <div className="bg-white border border-[#DEE5E1] rounded-2xl p-3.5">
          <div className="text-xs text-[#52655F]">Refunds / credits</div>
          <div className="font-heading text-lg font-bold text-[#06281F] tabular-nums">{formatINR(refundedSum)}</div>
        </div>
        <div className="bg-white border border-[#DEE5E1] rounded-2xl p-3.5">
          <div className="text-xs text-[#52655F]">Reconciled</div>
          <div className="font-heading text-lg font-bold text-[#06281F] tabular-nums">{reconciledCount} of {items.length}</div>
        </div>
      </div>

      <label className="relative flex items-center">
        <Search className="w-4 h-4 text-[#52655F] absolute left-3.5 pointer-events-none" />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search invoice, reference, owner or property"
          className="w-full min-h-[44px] bg-white border border-[#DEE5E1] rounded-xl pl-10 pr-3.5 text-sm focus:outline-none focus:border-[#006A62]"
        />
      </label>

      <AdminFilterChips
        ariaLabel="Filter payments"
        activeKey={chip}
        onChange={setChip}
        items={[
          { key: 'all', label: 'All', count: items.length },
          { key: 'paid', label: 'Paid' },
          { key: 'failed', label: 'Failed' },
          { key: 'refunded', label: 'Refunded' },
          { key: 'unreconciled', label: 'Not reconciled' },
        ]}
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
        {filtered.map((p) => (
          <article key={p._id} className="bg-white border border-[#DEE5E1] rounded-2xl p-4 flex flex-col gap-2.5">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[11px] font-mono text-[#52655F] truncate">
                  {p.subscriptionInvoice?.invoiceNumber || p.paymentReference}
                </div>
                <h3 className="font-heading text-sm font-semibold text-[#06281F] truncate">
                  {p.property?.name || p.organization?.name || 'Transaction'}
                </h3>
              </div>
              <AdminStatusBadge tone={p.status === 'PAID' ? 'mint' : p.status === 'FAILED' ? 'error' : 'warning'}>
                {p.status}
              </AdminStatusBadge>
            </div>
            <div className="text-xs text-[#52655F] space-y-0.5 tabular-nums">
              <div className="text-[#06281F] font-semibold">
                {formatINR(p.amountPaise)} · {p.method} · {p.purpose}
              </div>
              <div>{formatDateIN(p.paidAt || p.createdAt)}</div>
              <div className={p.reconciled ? 'text-[#006B58] font-medium' : 'text-[#B45309]'}>
                {p.reconciled ? `Reconciled (${p.reconciledReference || 'Manual'})` : 'Awaiting reconciliation'}
              </div>
            </div>
            <div className="flex items-center gap-2 pt-1">
              <button type="button" onClick={() => setDetailPay(p)} className="flex-1 min-h-[40px] rounded-lg bg-[#E6F7F2] text-[#006A62] text-xs font-semibold cursor-pointer">
                Invoice / details
              </button>
              <button type="button" aria-label="Payment actions" onClick={() => setActionsPay(p)} className="w-10 h-10 rounded-lg border border-[#DEE5E1] inline-flex items-center justify-center text-[#06281F] cursor-pointer">
                <MoreHorizontal className="w-4 h-4" />
              </button>
            </div>
          </article>
        ))}
      </div>

      <AdminSheet open={Boolean(detailPay)} onClose={() => setDetailPay(null)} title="Invoice detail" subtitle={detailPay?.paymentReference || ''} maxWidth="max-w-md">
        {detailPay && (
          <div className="p-3.5 rounded-xl bg-[#F8FAF9] border border-[#DEE5E1] text-xs space-y-1.5">
            <div>Organisation: <strong>{detailPay.organization?.name || '—'}</strong></div>
            <div>Amount: <strong>{formatINR(detailPay.amountPaise)}</strong></div>
            <div>Method: <strong>{detailPay.method} ({detailPay.channel})</strong></div>
            <div>Gateway ref: <strong>{detailPay.razorpayPaymentId || detailPay.offlineReference || '—'}</strong></div>
            <div>Credit note: <strong>{formatINR(detailPay.creditNotePaise || 0)}</strong></div>
            <div>Notes: <strong>{detailPay.notes || '—'}</strong></div>
          </div>
        )}
      </AdminSheet>

      <AdminSheet open={Boolean(actionsPay)} onClose={() => setActionsPay(null)} title="Payment actions" maxWidth="max-w-sm">
        {actionsPay && (
          <div className="flex flex-col gap-2">
            <button type="button" onClick={() => { setCreditPay(actionsPay); setCreditRupees(String(Math.round((actionsPay.amountPaise || 0) / 100))); setActionsPay(null); }} className="min-h-[46px] px-3.5 rounded-lg border border-[#DEE5E1] text-sm font-medium text-[#06281F] text-left cursor-pointer">
              Issue credit note (audited)
            </button>
            <button type="button" onClick={() => { setReconPay(actionsPay); setReconRef(actionsPay.reconciledReference || ''); setActionsPay(null); }} className="min-h-[46px] px-3.5 rounded-lg bg-[#E6F7F2] text-[#006A62] text-sm font-semibold text-left cursor-pointer">
              Mark as manually reconciled
            </button>
          </div>
        )}
      </AdminSheet>

      <AdminSheet open={Boolean(creditPay)} onClose={() => setCreditPay(null)} title="Issue credit note" maxWidth="max-w-md">
        {creditPay && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              txMut.mutate({ id: creditPay._id, payload: { creditNotePaise: Number(creditRupees || 0) * 100, notes: creditReason } });
            }}
            className="flex flex-col gap-3 text-xs"
          >
            <label className="block">
              <span className="font-medium text-[#06281F]">Credit amount (₹)</span>
              <input required type="number" min={1} value={creditRupees} onChange={(e) => setCreditRupees(e.target.value)} className="mt-1 w-full min-h-[42px] px-3 rounded-lg border border-[#DEE5E1]" />
            </label>
            <label className="block">
              <span className="font-medium text-[#06281F]">Reason (required &amp; audited)</span>
              <textarea required rows={3} value={creditReason} onChange={(e) => setCreditReason(e.target.value)} className="mt-1 w-full px-3 py-2 rounded-lg border border-[#DEE5E1]" />
            </label>
            <button type="submit" disabled={txMut.isPending} className="min-h-[44px] rounded-lg bg-[#006A62] text-white text-sm font-semibold cursor-pointer">
              Confirm &amp; issue credit note
            </button>
          </form>
        )}
      </AdminSheet>

      <AdminSheet open={Boolean(reconPay)} onClose={() => setReconPay(null)} title="Mark manually reconciled" maxWidth="max-w-md">
        {reconPay && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              txMut.mutate({ id: reconPay._id, payload: { reconciled: true, reconciledReference: reconRef, status: 'PAID' } });
            }}
            className="flex flex-col gap-3 text-xs"
          >
            <label className="block">
              <span className="font-medium text-[#06281F]">Settlement reference / reason (audited)</span>
              <input required value={reconRef} onChange={(e) => setReconRef(e.target.value)} placeholder="UTR / Bank ref" className="mt-1 w-full min-h-[42px] px-3 rounded-lg border border-[#DEE5E1]" />
            </label>
            <button type="submit" disabled={txMut.isPending} className="min-h-[44px] rounded-lg bg-[#006A62] text-white text-sm font-semibold cursor-pointer">
              Save &amp; audit
            </button>
          </form>
        )}
      </AdminSheet>
    </div>
  );
}

/* ============================================================
   SA-REF-01 — REFUND TRACKING (/admin/refunds)
   ============================================================ */
export function AdminRefundsPage() {
  const queryClient = useQueryClient();
  const [chip, setChip] = useState('all');
  const [actionsRef, setActionsRef] = useState(null);
  const [disputeRef, setDisputeRef] = useState(null);
  const [disputeNotes, setDisputeNotes] = useState('');

  const q = useQuery({
    queryKey: ['admin', 'resource', 'refunds'],
    queryFn: () => adminService.listResource('refunds'),
  });

  const decideMut = useMutation({
    mutationFn: ({ id, decision }) => adminService.decideRefund(id, decision),
    onSuccess: () => {
      toast.success('Refund decision saved');
      queryClient.invalidateQueries({ queryKey: ['admin', 'resource', 'refunds'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const noticeMut = useMutation({
    mutationFn: (payload) => adminService.sendDirectNotice(payload),
    onSuccess: () => toast.success('Reminder sent'),
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const auditMut = useMutation({
    mutationFn: (payload) => adminService.logAuditAction(payload),
    onSuccess: () => {
      toast.success('Action logged to audit trail');
      setDisputeRef(null);
      setDisputeNotes('');
      setActionsRef(null);
    },
  });

  const [refundNowTs] = useState(() => Date.now());
  if (q.isLoading) return <PageSkeleton rows={4} />;
  const refunds = q.data?.items || [];
  const isOverdue = (r) => ['REQUESTED', 'APPROVED'].includes(r.status) && refundNowTs - new Date(r.createdAt).getTime() > 7 * 864e5;

  const openCount = refunds.filter((r) => ['REQUESTED', 'APPROVED'].includes(r.status)).length;
  const overdueCount = refunds.filter(isOverdue).length;
  const awaitingCount = refunds.filter((r) => r.status === 'APPROVED').length;
  const completedCount = refunds.filter((r) => r.status === 'PROCESSED').length;

  const filtered = refunds.filter((r) => {
    if (chip === 'overdue') return isOverdue(r);
    if (chip !== 'all' && r.status !== chip) return false;
    return true;
  });

  return (
    <div className="space-y-4">
      <div className="hidden md:block">
        <h1 className="font-heading text-2xl font-semibold text-[#06281F]">Refund tracking</h1>
        <p className="text-xs text-[#52655F] mt-0.5">Track customer refunds, SLA delays, approvals, and disputes.</p>
      </div>

      <div className="p-3.5 rounded-xl bg-[#E6F7F2] border border-[#D2E7DF] text-xs text-[#06281F] flex items-center gap-2">
        <RefreshCcw className="w-4 h-4 text-[#006A62] shrink-0" />
        <span>Owners refund customers directly within 7 days. Hostelzzz tracks progress and steps in if overdue or disputed.</span>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white border border-[#DEE5E1] rounded-2xl p-3.5">
          <div className="text-xs text-[#52655F]">Open</div>
          <div className="font-heading text-xl font-bold text-[#06281F] tabular-nums">{openCount}</div>
        </div>
        <div className="bg-white border border-[#DEE5E1] rounded-2xl p-3.5">
          <div className="text-xs text-[#52655F]">Overdue (&gt;7d)</div>
          <div className="font-heading text-xl font-bold text-[#B42318] tabular-nums">{overdueCount}</div>
        </div>
        <div className="bg-white border border-[#DEE5E1] rounded-2xl p-3.5">
          <div className="text-xs text-[#52655F]">Awaiting payout</div>
          <div className="font-heading text-xl font-bold text-[#B45309] tabular-nums">{awaitingCount}</div>
        </div>
        <div className="bg-white border border-[#DEE5E1] rounded-2xl p-3.5">
          <div className="text-xs text-[#52655F]">Completed</div>
          <div className="font-heading text-xl font-bold text-[#006B58] tabular-nums">{completedCount}</div>
        </div>
      </div>

      <AdminFilterChips
        ariaLabel="Filter refunds"
        activeKey={chip}
        onChange={setChip}
        items={[
          { key: 'all', label: 'All', count: refunds.length },
          { key: 'overdue', label: 'Overdue', count: overdueCount },
          { key: 'REQUESTED', label: 'Requested' },
          { key: 'APPROVED', label: 'Approved' },
          { key: 'PROCESSED', label: 'Completed' },
          { key: 'REJECTED', label: 'Rejected' },
        ]}
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
        {filtered.map((r) => {
          const overdue = isOverdue(r);
          return (
            <article key={r._id} className="bg-white border border-[#DEE5E1] rounded-2xl p-4 flex flex-col gap-2.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-[11px] font-mono text-[#52655F]">
                    {r.refundReference}{r.booking?.bookingNumber ? ` · ${r.booking.bookingNumber}` : ''}
                  </div>
                  <div className="font-heading text-lg font-bold text-[#06281F] tabular-nums">{formatINR(r.amountPaise)}</div>
                </div>
                <AdminStatusBadge tone={overdue || r.status === 'REJECTED' ? 'error' : r.status === 'PROCESSED' ? 'mint' : 'warning'}>
                  {overdue ? 'Overdue' : r.status}
                </AdminStatusBadge>
              </div>
              <div className="text-xs text-[#52655F] space-y-0.5">
                <p className="text-[#06281F] font-medium">
                  {r.user?.fullName || 'Customer'} → {r.property?.name || r.organization?.name || 'Owner'}
                </p>
                <p>{r.reason}</p>
                <p className="tabular-nums">Requested {formatDateIN(r.createdAt)}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                {r.status === 'REQUESTED' && (
                  <>
                    <button type="button" onClick={() => decideMut.mutate({ id: r._id, decision: 'APPROVE' })} className="min-h-[38px] px-3.5 rounded-lg bg-[#006A62] text-white text-xs font-semibold cursor-pointer">
                      Approve
                    </button>
                    <button type="button" onClick={() => decideMut.mutate({ id: r._id, decision: 'REJECT' })} className="min-h-[38px] px-3.5 rounded-lg bg-[#FCEDEA] text-[#B42318] text-xs font-semibold cursor-pointer">
                      Reject
                    </button>
                  </>
                )}
                {['REQUESTED', 'APPROVED'].includes(r.status) && (
                  <button
                    type="button"
                    onClick={() =>
                      noticeMut.mutate({
                        organizationId: r.organization?._id || r.organization,
                        title: `Refund reminder: ${r.refundReference}`,
                        message: `Please process the pending refund of ${formatINR(r.amountPaise)}.`,
                      })
                    }
                    className="min-h-[38px] px-3 rounded-lg bg-[#E6F7F2] text-[#006A62] text-xs font-semibold cursor-pointer"
                  >
                    Remind owner
                  </button>
                )}
                <button type="button" aria-label="Refund actions" onClick={() => setActionsRef(r)} className="ml-auto w-9 h-9 rounded-lg border border-[#DEE5E1] inline-flex items-center justify-center text-[#06281F] cursor-pointer">
                  <MoreHorizontal className="w-4 h-4" />
                </button>
              </div>
            </article>
          );
        })}
      </div>

      {filtered.length === 0 && (
        <div className="bg-white border border-[#DEE5E1] rounded-2xl p-8 text-center">
          <p className="text-sm text-[#52655F]">No refunds match this filter.</p>
        </div>
      )}

      <AdminSheet open={Boolean(actionsRef)} onClose={() => setActionsRef(null)} title="Refund actions" maxWidth="max-w-sm">
        {actionsRef && (
          <div className="flex flex-col gap-2">
            <button type="button" onClick={() => { setDisputeRef(actionsRef); setActionsRef(null); }} className="min-h-[46px] px-3.5 rounded-lg bg-[#FFF4DB] text-[#79510E] text-sm font-semibold text-left cursor-pointer">
              Open refund dispute
            </button>
            <button
              type="button"
              onClick={() =>
                auditMut.mutate({
                  action: 'REFUND_RESTRICT_OWNER_BOOKINGS',
                  resourceType: 'Refund',
                  resourceId: actionsRef._id,
                  description: `Flagged ${actionsRef.organization?.name || 'owner'} for overdue refund review`,
                })
              }
              className="min-h-[46px] px-3.5 rounded-lg bg-[#FCEDEA] text-[#B42318] text-sm font-semibold text-left cursor-pointer"
            >
              Restrict new bookings (audited)
            </button>
          </div>
        )}
      </AdminSheet>

      <AdminSheet open={Boolean(disputeRef)} onClose={() => setDisputeRef(null)} title="Open refund dispute" maxWidth="max-w-md">
        {disputeRef && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              auditMut.mutate({
                action: 'REFUND_DISPUTE_OPENED',
                resourceType: 'Refund',
                resourceId: disputeRef._id,
                description: disputeNotes,
              });
            }}
            className="flex flex-col gap-3 text-xs"
          >
            <textarea required rows={3} value={disputeNotes} onChange={(e) => setDisputeNotes(e.target.value)} placeholder="Dispute notes (audited)" className="rounded-lg border border-[#DEE5E1] px-3 py-2 text-sm" />
            <button type="submit" className="min-h-[44px] rounded-lg bg-[#B42318] text-white text-sm font-semibold cursor-pointer">
              Open dispute
            </button>
          </form>
        )}
      </AdminSheet>
    </div>
  );
}

/* ============================================================
   ADOPTED — COMMISSIONS LEDGER (/admin/commissions)
   ============================================================ */
export function AdminCommissionsPage() {
  const queryClient = useQueryClient();
  const [chip, setChip] = useState('all');
  const [search, setSearch] = useState('');

  const q = useQuery({
    queryKey: ['admin', 'resource', 'commissions'],
    queryFn: () => adminService.listResource('commissions'),
  });

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['admin', 'resource', 'commissions'] });
    queryClient.invalidateQueries({ queryKey: ['admin', 'finance'] });
  };

  const invoiceMut = useMutation({
    mutationFn: (commissionId) => adminService.generateCommissionInvoice({ commissionId }),
    onSuccess: () => { toast.success('Commission invoice issued'); refresh(); },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const settleMut = useMutation({
    mutationFn: (id) => adminService.updateCommission(id, { status: 'SETTLED' }),
    onSuccess: () => { toast.success('Commission marked settled'); refresh(); },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  if (q.isLoading) return <PageSkeleton rows={4} />;
  const items = q.data?.items || [];

  const totalAccrued = items.reduce((s, c) => s + (c.netCommissionPaise || 0), 0);
  const pendingSum = items.filter((c) => ['PENDING', 'INVOICED'].includes(c.status)).reduce((s, c) => s + (c.netCommissionPaise || 0), 0);
  const settledSum = items.filter((c) => c.status === 'SETTLED').reduce((s, c) => s + (c.netCommissionPaise || 0), 0);

  const filtered = items.filter((c) => {
    if (chip !== 'all' && c.status !== chip) return false;
    if (!search.trim()) return true;
    const needle = search.toLowerCase();
    return [c.commissionNumber, c.organization?.name, c.property?.name, c.booking?.bookingNumber].some((v) =>
      String(v || '').toLowerCase().includes(needle)
    );
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="font-heading text-2xl font-semibold text-[#06281F]">Commissions ledger</h1>
          <p className="text-xs text-[#52655F] mt-0.5">Eligible first-month marketplace commissions accrued per booking.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/admin/commission-settings" className="min-h-[38px] px-3.5 rounded-full bg-white border border-[#DEE5E1] text-xs font-medium text-[#06281F] inline-flex items-center">
            Commission rules
          </Link>
          <button type="button" onClick={() => adminService.downloadExport('commissions', 'csv')} className="min-h-[38px] px-3.5 rounded-full bg-[#E6F7F2] text-[#006A62] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer">
            <Download className="w-3.5 h-3.5" /> CSV
          </button>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <div className="bg-white border border-[#DEE5E1] rounded-2xl p-3.5">
          <div className="text-xs text-[#52655F]">Total accrued</div>
          <div className="font-heading text-lg font-bold text-[#06281F] tabular-nums">{formatINR(totalAccrued)}</div>
        </div>
        <div className="bg-white border border-[#DEE5E1] rounded-2xl p-3.5">
          <div className="text-xs text-[#52655F]">Pending / invoiced</div>
          <div className="font-heading text-lg font-bold text-[#B45309] tabular-nums">{formatINR(pendingSum)}</div>
        </div>
        <div className="bg-white border border-[#DEE5E1] rounded-2xl p-3.5">
          <div className="text-xs text-[#52655F]">Settled</div>
          <div className="font-heading text-lg font-bold text-[#006A62] tabular-nums">{formatINR(settledSum)}</div>
        </div>
      </div>

      <label className="relative flex items-center">
        <Search className="w-4 h-4 text-[#52655F] absolute left-3.5 pointer-events-none" />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search commission #, org, property or booking"
          className="w-full min-h-[44px] bg-white border border-[#DEE5E1] rounded-xl pl-10 pr-3.5 text-sm focus:outline-none focus:border-[#006A62]"
        />
      </label>

      <AdminFilterChips
        ariaLabel="Filter commissions"
        activeKey={chip}
        onChange={setChip}
        items={[
          { key: 'all', label: 'All', count: items.length },
          { key: 'PENDING', label: 'Pending' },
          { key: 'INVOICED', label: 'Invoiced' },
          { key: 'SETTLED', label: 'Settled' },
          { key: 'REVERSED', label: 'Reversed' },
        ]}
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
        {filtered.map((c) => (
          <article key={c._id} className="bg-white border border-[#DEE5E1] rounded-2xl p-4 flex flex-col gap-2.5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-[11px] font-mono text-[#52655F]">{c.commissionNumber}</div>
                <div className="font-heading text-base font-semibold text-[#06281F]">{c.organization?.name || 'Organization'}</div>
              </div>
              <AdminStatusBadge tone={c.status === 'SETTLED' ? 'mint' : c.status === 'REVERSED' ? 'error' : 'warning'}>
                {c.status}
              </AdminStatusBadge>
            </div>
            <div className="text-xs text-[#52655F] tabular-nums">
              {c.property?.name || 'Property'} · Booking {c.booking?.bookingNumber || '—'} · Rate {c.commissionRatePercent}%
            </div>
            <div className="flex items-center justify-between gap-2 pt-1">
              <strong className="font-heading text-lg text-[#006A62] tabular-nums">{formatINR(c.netCommissionPaise)}</strong>
              <div className="flex gap-2">
                {c.status === 'PENDING' && (
                  <button type="button" onClick={() => invoiceMut.mutate(c._id)} className="min-h-[36px] px-3 rounded-lg bg-[#06281F] text-white text-xs font-semibold cursor-pointer">
                    Issue invoice
                  </button>
                )}
                {c.status !== 'SETTLED' && c.status !== 'REVERSED' && (
                  <button type="button" onClick={() => settleMut.mutate(c._id)} className="min-h-[36px] px-3 rounded-lg bg-[#006A62] text-white text-xs font-semibold cursor-pointer">
                    Mark settled
                  </button>
                )}
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

/* ============================================================
   ADOPTED — OWNER SETTLEMENTS (/admin/settlements)
   ============================================================ */
export function AdminSettlementsPage() {
  const queryClient = useQueryClient();
  const [chip, setChip] = useState('all');
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({ organizationId: '', direction: 'OWNER_TO_PLATFORM', amountRupees: '', reference: '', notes: '' });

  const q = useQuery({
    queryKey: ['admin', 'resource', 'settlements'],
    queryFn: () => adminService.listResource('settlements'),
  });
  const ownersQ = useQuery({
    queryKey: ['admin', 'resource', 'owners'],
    queryFn: () => adminService.listResource('owners'),
  });

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['admin', 'resource', 'settlements'] });
    queryClient.invalidateQueries({ queryKey: ['admin', 'finance'] });
  };

  const createMut = useMutation({
    mutationFn: () =>
      adminService.createSettlement({
        organizationId: form.organizationId || undefined,
        direction: form.direction,
        amountPaise: Number(form.amountRupees || 0) * 100,
        reference: form.reference,
        notes: form.notes,
      }),
    onSuccess: () => {
      toast.success('Settlement recorded');
      setCreateOpen(false);
      setForm({ organizationId: '', direction: 'OWNER_TO_PLATFORM', amountRupees: '', reference: '', notes: '' });
      refresh();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const reconcileMut = useMutation({
    mutationFn: (id) => adminService.updateSettlement(id, { status: 'SETTLED' }),
    onSuccess: () => { toast.success('Settlement reconciled'); refresh(); },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  if (q.isLoading) return <PageSkeleton rows={4} />;
  const items = q.data?.items || [];
  const pendingSum = items.filter((s) => s.status !== 'SETTLED').reduce((sum, s) => sum + (s.netAmountPaise || s.amountPaise || 0), 0);
  const settledSum = items.filter((s) => s.status === 'SETTLED').reduce((sum, s) => sum + (s.netAmountPaise || s.amountPaise || 0), 0);

  const filtered = items.filter((s) => chip === 'all' || s.status === chip);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="font-heading text-2xl font-semibold text-[#06281F]">Owner settlements</h1>
          <p className="text-xs text-[#52655F] mt-0.5">Reconcile bank/UTR settlements between Hostelzzz and partner organisations.</p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={() => adminService.downloadExport('settlements', 'csv')} className="min-h-[38px] px-3.5 rounded-full bg-[#E6F7F2] text-[#006A62] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer">
            <Download className="w-3.5 h-3.5" /> CSV
          </button>
          <button type="button" onClick={() => setCreateOpen(true)} className="min-h-[38px] px-4 rounded-full bg-[#006A62] text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer">
            <Plus className="w-3.5 h-3.5" /> Record settlement
          </button>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <div className="bg-white border border-[#DEE5E1] rounded-2xl p-3.5">
          <div className="text-xs text-[#52655F]">Total settlements</div>
          <div className="font-heading text-lg font-bold text-[#06281F] tabular-nums">{items.length}</div>
        </div>
        <div className="bg-white border border-[#DEE5E1] rounded-2xl p-3.5">
          <div className="text-xs text-[#52655F]">Pending payout</div>
          <div className="font-heading text-lg font-bold text-[#B45309] tabular-nums">{formatINR(pendingSum)}</div>
        </div>
        <div className="bg-white border border-[#DEE5E1] rounded-2xl p-3.5">
          <div className="text-xs text-[#52655F]">Settled volume</div>
          <div className="font-heading text-lg font-bold text-[#006A62] tabular-nums">{formatINR(settledSum)}</div>
        </div>
      </div>

      <AdminFilterChips
        ariaLabel="Filter settlements"
        activeKey={chip}
        onChange={setChip}
        items={[
          { key: 'all', label: 'All', count: items.length },
          { key: 'PENDING', label: 'Pending' },
          { key: 'PROCESSING', label: 'Processing' },
          { key: 'SETTLED', label: 'Settled' },
          { key: 'FAILED', label: 'Failed' },
        ]}
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
        {filtered.map((s) => (
          <article key={s._id} className="bg-white border border-[#DEE5E1] rounded-2xl p-4 flex flex-col gap-2.5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-[11px] font-mono text-[#52655F]">{s.settlementNumber}</div>
                <div className="font-heading text-base font-semibold text-[#06281F]">{s.organization?.name || 'Organization'}</div>
              </div>
              <AdminStatusBadge tone={s.status === 'SETTLED' ? 'mint' : s.status === 'FAILED' ? 'error' : 'warning'}>
                {s.status}
              </AdminStatusBadge>
            </div>
            <div className="text-xs text-[#52655F] tabular-nums">
              {String(s.direction || '').replace(/_/g, ' ')} · UTR: {s.utrReference || s.reference || 'Pending'} · {formatDateIN(s.settledAt || s.createdAt)}
            </div>
            <div className="flex items-center justify-between gap-2 pt-1">
              <strong className="font-heading text-lg text-[#006A62] tabular-nums">{formatINR(s.netAmountPaise ?? s.amountPaise)}</strong>
              {s.status !== 'SETTLED' && (
                <button type="button" onClick={() => reconcileMut.mutate(s._id)} className="min-h-[36px] px-3.5 rounded-lg bg-[#006A62] text-white text-xs font-semibold cursor-pointer">
                  Reconcile settled
                </button>
              )}
            </div>
          </article>
        ))}
      </div>

      <AdminSheet open={createOpen} onClose={() => setCreateOpen(false)} title="Record settlement" maxWidth="max-w-md">
        <form onSubmit={(e) => { e.preventDefault(); createMut.mutate(); }} className="flex flex-col gap-3 text-xs">
          <label className="block">
            <span className="font-medium text-[#06281F]">Organisation</span>
            <select value={form.organizationId} onChange={(e) => setForm({ ...form, organizationId: e.target.value })} className="mt-1 w-full min-h-[42px] px-3 rounded-lg border border-[#DEE5E1] bg-white">
              <option value="">Select organisation</option>
              {(ownersQ.data?.items || []).map((o) => <option key={o._id} value={o._id}>{o.name}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="font-medium text-[#06281F]">Direction</span>
            <select value={form.direction} onChange={(e) => setForm({ ...form, direction: e.target.value })} className="mt-1 w-full min-h-[42px] px-3 rounded-lg border border-[#DEE5E1] bg-white">
              <option value="OWNER_TO_PLATFORM">Owner to Platform</option>
              <option value="PLATFORM_TO_OWNER">Platform to Owner</option>
            </select>
          </label>
          <label className="block">
            <span className="font-medium text-[#06281F]">Amount (₹)</span>
            <input required type="number" min={1} value={form.amountRupees} onChange={(e) => setForm({ ...form, amountRupees: e.target.value })} className="mt-1 w-full min-h-[42px] px-3 rounded-lg border border-[#DEE5E1]" />
          </label>
          <label className="block">
            <span className="font-medium text-[#06281F]">UTR / bank reference</span>
            <input value={form.reference} onChange={(e) => setForm({ ...form, reference: e.target.value })} placeholder="UTR2026..." className="mt-1 w-full min-h-[42px] px-3 rounded-lg border border-[#DEE5E1]" />
          </label>
          <button type="submit" disabled={createMut.isPending} className="min-h-[44px] rounded-lg bg-[#006A62] text-white text-sm font-semibold cursor-pointer">
            Save settlement
          </button>
        </form>
      </AdminSheet>
    </div>
  );
}
