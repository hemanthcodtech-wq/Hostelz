import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Calculator,
  ChevronRight,
  Download,
  Landmark,
  MapPin,
  Percent,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { toast } from 'sonner';
import { adminService } from '../../services/admin.service';
import { PageSkeleton } from '../../components/common/StateFeedback';
import {
  AdminFilterChips,
  AdminSheet,
  AdminStatusBadge,
} from '../../components/superadmin/SuperAdminStitchUI';
import { formatINR, getErrorMessage } from '../../utils/format';

const BED_STATE_META = [
  { key: 'AVAILABLE', label: 'Vacant', pill: 'bg-[#E6F7F2] text-[#006B58]' },
  { key: 'HELD', label: 'On hold', pill: 'bg-[#FFF4DB] text-[#79510E]' },
  { key: 'PENDING_APPROVAL', label: 'Pending', pill: 'bg-[#FFF4DB] text-[#79510E]' },
  { key: 'CONFIRMED', label: 'Booked', pill: 'bg-[#E6F7F2] text-[#006A62]' },
  { key: 'OCCUPIED', label: 'Occupied', pill: 'bg-[#06281F] text-[#02D8B4]' },
  { key: 'NOTICE_PERIOD', label: 'Notice', pill: 'bg-[#FFF4DB] text-[#79510E]' },
  { key: 'BLOCKED', label: 'Blocked', pill: 'bg-[#F8FAF9] border border-[#DEE5E1] text-[#52655F]' },
];

export function AdminInventoryMonitorPage() {
  const [cityFilter, setCityFilter] = useState('');
  const [propChip, setPropChip] = useState('all');
  const [issueSheet, setIssueSheet] = useState(null);
  const [checksSheetOpen, setChecksSheetOpen] = useState(false);
  const [bedMapProp, setBedMapProp] = useState(null);
  const [resolvedIds, setResolvedIds] = useState({});

  const q = useQuery({
    queryKey: ['admin', 'inventory', cityFilter],
    queryFn: () => adminService.getInventoryOverview(cityFilter ? { city: cityFilter } : undefined),
  });

  const notifyMut = useMutation({
    mutationFn: ({ organizationId, propertyId, title, message }) =>
      adminService.sendDirectNotice({
        organizationId,
        propertyId,
        type: 'INVENTORY',
        title,
        message,
      }),
    onSuccess: () => toast.success('Owner notified'),
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  if (q.isLoading) return <PageSkeleton rows={4} />;
  const { properties = [], rooms = [], beds = [], cities = [], summary = {}, dataHealth = {} } = q.data || {};

  const totalLive = summary.bedCounts?.total ?? summary.totalLiveBeds ?? beds.length;
  const occupiedCount = summary.bedCounts?.occupied ?? summary.occupied ?? 0;
  const vacantCount = summary.bedCounts?.vacant ?? summary.vacant ?? 0;
  const bookedCount = summary.bedCounts?.booked ?? summary.booked ?? 0;
  const holdCount = summary.bedCounts?.onHold ?? summary.onHold ?? 0;
  const blockedCount = summary.bedCounts?.blocked ?? summary.blocked ?? 0;
  const barDenom = Math.max(1, totalLive);

  const visibleIssues = (dataHealth.issues || []).filter((i) => !resolvedIds[i.id]);
  const checks = dataHealth.checks || [];

  const filteredProperties = properties.filter((p) => {
    const pBeds = beds.filter((b) => String(b.property) === String(p._id));
    if (propChip === 'vacant') return pBeds.some((b) => b.status === 'AVAILABLE');
    if (propChip === 'holds') return pBeds.some((b) => ['HELD', 'HOLD', 'PENDING_APPROVAL'].includes(b.status));
    if (propChip === 'issues') return (p.issueCount || 0) > 0;
    return true;
  });

  const bedMapRooms = bedMapProp ? rooms.filter((r) => String(r.property) === String(bedMapProp._id)) : [];
  const bedMapBeds = bedMapProp ? beds.filter((b) => String(b.property) === String(bedMapProp._id)) : [];

  return (
    <div className="space-y-4 sm:space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="hidden md:block">
          <h1 className="font-heading text-2xl font-semibold text-[#06281F]">Bed inventory</h1>
          <p className="text-xs text-[#52655F] mt-0.5">
            Live read-only inventory monitor with automated data health checks.
          </p>
        </div>

        <div className="flex items-center gap-2 ml-auto">
          <label className="min-h-[40px] px-3.5 rounded-full bg-white border border-[#DEE5E1] inline-flex items-center gap-1.5 text-xs font-medium text-[#06281F]">
            <MapPin className="w-3.5 h-3.5 text-[#008B80]" />
            <select
              aria-label="Filter inventory by city"
              value={cityFilter}
              onChange={(e) => setCityFilter(e.target.value)}
              className="bg-transparent focus:outline-none cursor-pointer"
            >
              <option value="">All cities</option>
              {cities.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            onClick={() => {
              q.refetch();
              toast.success('Inventory checks refreshed');
            }}
            className="min-h-[40px] px-3.5 rounded-full bg-[#E6F7F2] text-[#006A62] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${q.isFetching ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Live Summary Card */}
      <section className="bg-white border border-[#DEE5E1] rounded-2xl p-4 sm:p-5 flex flex-col gap-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-heading text-lg font-semibold text-[#06281F] tabular-nums">
            {totalLive} beds on live listings
          </h2>
          <span className="text-[11px] text-[#52655F] tabular-nums">
            Last check{' '}
            {dataHealth.checkedAt
              ? new Date(dataHealth.checkedAt).toLocaleTimeString('en-IN', {
                  hour: '2-digit',
                  minute: '2-digit',
                })
              : 'just now'}
          </span>
        </div>

        {/* Multi-segment bar */}
        <div className="h-3 rounded-full bg-[#F8FAF9] border border-[#DEE5E1] overflow-hidden flex">
          {occupiedCount > 0 && (
            <div className="bg-[#06281F] h-full" style={{ width: `${(occupiedCount / barDenom) * 100}%` }} />
          )}
          {vacantCount > 0 && (
            <div className="bg-[#02D8B4] h-full" style={{ width: `${(vacantCount / barDenom) * 100}%` }} />
          )}
          {bookedCount > 0 && (
            <div className="bg-[#006A62] h-full" style={{ width: `${(bookedCount / barDenom) * 100}%` }} />
          )}
          {holdCount > 0 && (
            <div className="bg-[#B45309] h-full" style={{ width: `${(holdCount / barDenom) * 100}%` }} />
          )}
          {blockedCount > 0 && (
            <div className="bg-[#81958E] h-full" style={{ width: `${(blockedCount / barDenom) * 100}%` }} />
          )}
        </div>

        <div className="flex flex-wrap gap-2 text-xs font-medium tabular-nums">
          <span className="px-2.5 py-1 rounded-full bg-[#06281F] text-[#02D8B4]">
            Occupied · {occupiedCount} ({summary.noticePeriod ?? 0} notice)
          </span>
          <span className="px-2.5 py-1 rounded-full bg-[#E6F7F2] text-[#006B58]">
            Vacant · {vacantCount}
          </span>
          <span className="px-2.5 py-1 rounded-full bg-[#E6F7F2] text-[#006A62]">
            Booked · {bookedCount}
          </span>
          <span className="px-2.5 py-1 rounded-full bg-[#FFF4DB] text-[#79510E]">
            On hold · {holdCount}
          </span>
          <span className="px-2.5 py-1 rounded-full bg-[#F8FAF9] border border-[#DEE5E1] text-[#52655F]">
            Blocked · {blockedCount}
          </span>
        </div>

        {(summary.excludedBedsCount ?? 0) > 0 && (
          <p className="text-xs text-[#52655F]">
            {summary.excludedBedsCount} beds on properties not yet live are excluded.
          </p>
        )}
      </section>

      {/* Automated Data Health Card */}
      <section className="bg-white border border-[#DEE5E1] rounded-2xl p-4 sm:p-5 flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-heading text-base font-semibold text-[#06281F] flex items-center gap-2">
            <ShieldAlert className={`w-4 h-4 ${visibleIssues.length > 0 ? 'text-[#B45309]' : 'text-[#006B58]'}`} />
            Data health
          </h2>
          <AdminStatusBadge tone={visibleIssues.length > 0 ? 'warning' : 'mint'}>
            {visibleIssues.length} {visibleIssues.length === 1 ? 'issue' : 'issues'}
          </AdminStatusBadge>
        </div>

        {visibleIssues.length === 0 ? (
          <div className="p-3.5 rounded-xl bg-[#E6F7F2] text-[#06281F] text-xs font-medium">
            All 7 automated inventory consistency checks passed.
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {visibleIssues.map((iss) => (
              <button
                key={iss.id}
                type="button"
                onClick={() => setIssueSheet(iss)}
                className="w-full p-3.5 rounded-xl bg-[#FFF4DB] border border-[#FFF4DB] flex items-center justify-between gap-3 text-left cursor-pointer hover:opacity-90"
              >
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[#79510E] truncate">{iss.title}</div>
                  <div className="text-xs text-[#79510E]/90 truncate mt-0.5">{iss.summary}</div>
                </div>
                <ChevronRight className="w-4 h-4 text-[#79510E] shrink-0" />
              </button>
            ))}
          </div>
        )}

        <button
          type="button"
          onClick={() => setChecksSheetOpen(true)}
          className="self-start text-xs font-semibold text-[#006A62] hover:underline cursor-pointer"
        >
          View all checks →
        </button>
      </section>

      {/* Filter Chips */}
      <AdminFilterChips
        ariaLabel="Filter properties in inventory"
        activeKey={propChip}
        onChange={setPropChip}
        items={[
          { key: 'all', label: 'All properties', count: properties.length },
          { key: 'vacant', label: 'Has vacant beds' },
          { key: 'holds', label: 'Has holds' },
          { key: 'issues', label: 'Has issues' },
        ]}
      />

      {/* Property Inventory List */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {filteredProperties.map((p) => {
          const pBeds = beds.filter((b) => String(b.property) === String(p._id));
          const bc = p.bedCounts || {};
          const total = bc.total ?? pBeds.length;
          const occ = bc.occupied ?? pBeds.filter((b) => b.status === 'OCCUPIED' || b.status === 'NOTICE_PERIOD').length;
          const booked = bc.booked ?? pBeds.filter((b) => b.status === 'CONFIRMED').length;
          const hold = bc.onHold ?? pBeds.filter((b) => ['HELD', 'PENDING_APPROVAL'].includes(b.status)).length;
          const vac = bc.vacant ?? pBeds.filter((b) => b.status === 'AVAILABLE').length;
          const blk = bc.blocked ?? pBeds.filter((b) => ['MAINTENANCE', 'BLOCKED'].includes(b.status)).length;
          const isLive = p.isPublished && p.isVerified && p.status === 'ACTIVE';

          return (
            <button
              key={p._id}
              type="button"
              onClick={() => setBedMapProp(p)}
              className="text-left bg-white border border-[#DEE5E1] hover:border-[#006A62] rounded-2xl p-4 flex flex-col gap-2 transition cursor-pointer"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="font-heading text-sm font-semibold text-[#06281F] truncate">
                    {p.name}
                  </h3>
                  <p className="text-xs text-[#52655F] tabular-nums">
                    {isLive ? 'Live' : 'Not live'} · {p.planName || 'Free'} · {total} beds
                  </p>
                </div>
                {(p.issueCount || 0) > 0 && (
                  <AdminStatusBadge tone="warning">
                    {p.issueCount} issue{p.issueCount === 1 ? '' : 's'}
                  </AdminStatusBadge>
                )}
              </div>
              <p className="text-xs text-[#006A62] font-medium tabular-nums">
                {occ} occ · {booked} booked · {hold} hold · {vac} vac · {blk} blk
              </p>
              {!isLive && (
                <p className="text-[11px] text-[#52655F]">Excluded from live inventory totals</p>
              )}
            </button>
          );
        })}
      </div>

      {/* Issue Detail Sheet */}
      <AdminSheet
        open={Boolean(issueSheet)}
        onClose={() => setIssueSheet(null)}
        title="Issue detail"
        subtitle={issueSheet?.title || ''}
        maxWidth="max-w-md"
      >
        {issueSheet && (
          <div className="flex flex-col gap-4 text-xs">
            <div className="space-y-1.5">
              <div className="font-semibold text-[#06281F]">Affected records</div>
              <div className="p-3 rounded-xl bg-[#F8FAF9] border border-[#DEE5E1] space-y-1">
                {(issueSheet.affectedRecords || []).map((rec) => (
                  <div key={rec} className="text-[#06281F]">{rec}</div>
                ))}
              </div>
            </div>
            <div className="space-y-1">
              <div className="font-semibold text-[#06281F]">Suggested fix</div>
              <p className="text-[#52655F] leading-relaxed">{issueSheet.suggestedFix}</p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={notifyMut.isPending}
                onClick={() =>
                  notifyMut.mutate({
                    organizationId: issueSheet.organizationId,
                    propertyId: issueSheet.propertyId,
                    title: `Inventory check: ${issueSheet.title}`,
                    message: issueSheet.suggestedFix,
                  })
                }
                className="min-h-[44px] rounded-lg bg-[#006A62] text-white font-semibold cursor-pointer"
              >
                Notify owner
              </button>
              <button
                type="button"
                onClick={() => {
                  setResolvedIds((prev) => ({ ...prev, [issueSheet.id]: true }));
                  setIssueSheet(null);
                  toast.success('Issue dismissed for this session');
                }}
                className="min-h-[44px] rounded-lg border border-[#DEE5E1] bg-white text-[#06281F] font-semibold cursor-pointer"
              >
                Mark resolved
              </button>
            </div>
          </div>
        )}
      </AdminSheet>

      {/* Automated Data Checks (7) Sheet */}
      <AdminSheet
        open={checksSheetOpen}
        onClose={() => setChecksSheetOpen(false)}
        title="Automated data checks (7)"
        subtitle="Real-time consistency verification across rooms, beds, stays & payments"
        maxWidth="max-w-md"
      >
        <div className="divide-y divide-[#DEE5E1]">
          {checks.map((ck) => (
            <div key={ck.key} className="py-3 flex items-center justify-between gap-3 text-xs">
              <span className="font-medium text-[#06281F]">{ck.label}</span>
              <AdminStatusBadge tone={ck.passed ? 'mint' : 'warning'}>
                {ck.passed ? 'Pass' : `Fail (${ck.count})`}
              </AdminStatusBadge>
            </div>
          ))}
        </div>
      </AdminSheet>

      {/* Read-Only Property Bed Map Sheet */}
      <AdminSheet
        open={Boolean(bedMapProp)}
        onClose={() => setBedMapProp(null)}
        title={bedMapProp?.name || 'Property bed map'}
        subtitle="Read-only admin view · owners manage bed status"
        maxWidth="max-w-xl"
      >
        {bedMapProp && (
          <div className="flex flex-col gap-4">
            <div className="space-y-3">
              {bedMapRooms.map((room) => {
                const roomBeds = bedMapBeds.filter((b) => String(b.room) === String(room._id));
                return (
                  <div
                    key={room._id}
                    className="p-3.5 rounded-xl bg-[#F8FAF9] border border-[#DEE5E1] space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-heading font-semibold text-sm text-[#06281F]">
                        Room {room.roomNumber}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-[#E6F7F2] text-[#006A62] font-medium">
                        {room.sharingType || `${room.capacity || 0}-sharing`}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {roomBeds.map((b) => {
                        const meta = BED_STATE_META.find((m) => m.key === b.status) || BED_STATE_META[6];
                        return (
                          <div
                            key={b._id}
                            className="p-2.5 rounded-lg bg-white border border-[#DEE5E1] text-xs space-y-1"
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span className="font-semibold text-[#06281F]">{b.bedNumber}</span>
                              <span className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${meta.pill}`}>
                                {meta.label}
                              </span>
                            </div>
                            <div className="text-[#006A62] font-medium tabular-nums">
                              {formatINR(b.monthlyRentPaise)}/mo
                            </div>
                            {b.residentName && (
                              <div className="text-[11px] text-[#52655F] truncate">{b.residentName}</div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
              {bedMapRooms.length === 0 && (
                <p className="text-xs text-[#52655F] text-center py-4">
                  No rooms configured for this property yet.
                </p>
              )}
            </div>
            <button
              type="button"
              disabled={notifyMut.isPending}
              onClick={() =>
                notifyMut.mutate({
                  organizationId: bedMapProp.organization?._id || bedMapProp.organization,
                  propertyId: bedMapProp._id,
                  title: `Inventory update request: ${bedMapProp.name}`,
                  message: 'Please verify your room and bed statuses in the Hostelzzz Owner Portal.',
                })
              }
              className="min-h-[44px] rounded-lg bg-[#006A62] hover:bg-[#005142] text-white text-sm font-semibold cursor-pointer"
            >
              Notify owner
            </button>
          </div>
        )}
      </AdminSheet>
    </div>
  );
}

export function AdminCommissionSettingsPage() {
  const queryClient = useQueryClient();
  const q = useQuery({
    queryKey: ['admin', 'settings'],
    queryFn: () => adminService.listResource('settings'),
  });

  const [sampleRentRupees, setSampleRentRupees] = useState(10000);
  const [rateDraft, setRateDraft] = useState(null);
  const [triggerDraft, setTriggerDraft] = useState(null);
  const [exemptDraft, setExemptDraft] = useState(null);
  const [reverseDraft, setReverseDraft] = useState(null);

  const settings = q.data?.items || [];
  const findVal = (k, fallback) => {
    const row = settings.find((s) => s.key === k);
    return row !== undefined ? row.value : fallback;
  };

  const ratePercent = rateDraft ?? Number(findVal('commission_rate_percent', 10));
  const triggerRule = triggerDraft ?? String(findVal('commission_trigger', 'RESIDENT_CHECKED_IN'));
  const exemptRecurring = exemptDraft ?? Boolean(findVal('recurring_rent_commission_exempt', true));
  const autoReverseRefund = reverseDraft ?? Boolean(findVal('commission_refund_auto_reverse', true));

  const saveMut = useMutation({
    mutationFn: async () => {
      await adminService.upsertSetting({
        key: 'commission_rate_percent',
        value: Number(ratePercent),
        category: 'COMMISSION',
        description: 'First-month eligible rent marketplace commission %',
      });
      await adminService.upsertSetting({
        key: 'commission_trigger',
        value: triggerRule,
        category: 'COMMISSION',
        description: 'Event triggering commission accrual',
      });
      await adminService.upsertSetting({
        key: 'recurring_rent_commission_exempt',
        value: exemptRecurring,
        category: 'COMMISSION',
        description: 'Exempt recurring monthly rent from commission',
      });
      await adminService.upsertSetting({
        key: 'commission_refund_auto_reverse',
        value: autoReverseRefund,
        category: 'COMMISSION',
        description: 'Adjust commission automatically on approved cancellation/refund',
      });
    },
    onSuccess: () => {
      toast.success('Commission rules & rates updated');
      queryClient.invalidateQueries({ queryKey: ['admin', 'settings'] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  if (q.isLoading) return <PageSkeleton rows={3} />;
  const calculatedCommission = Math.round((Number(sampleRentRupees || 0) * Number(ratePercent || 0)) / 100);
  const ownerNet = Math.max(0, Number(sampleRentRupees || 0) - calculatedCommission);

  return (
    <div className="space-y-4 sm:space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div>
          <h1 className="font-heading text-2xl font-semibold text-[#06281F] flex items-center gap-2">
            <Percent className="w-5 h-5 text-[#006A62]" /> Commission settings
          </h1>
          <p className="text-xs text-[#52655F] mt-0.5">
            Configure first-month marketplace commission percentages, trigger events, and test calculations.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            to="/admin/commissions"
            className="min-h-[38px] px-3.5 rounded-full bg-white border border-[#DEE5E1] text-xs font-medium text-[#06281F] inline-flex items-center hover:bg-[#E6F7F2]"
          >
            Commissions ledger
          </Link>
          <Link
            to="/admin/settlements"
            className="min-h-[38px] px-3.5 rounded-full bg-[#E6F7F2] text-xs font-semibold text-[#006A62] inline-flex items-center"
          >
            Settlements
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveMut.mutate();
          }}
          className="lg:col-span-7 bg-white border border-[#DEE5E1] rounded-2xl p-5 space-y-4 text-xs"
        >
          <h2 className="font-heading font-semibold text-base text-[#06281F]">Commission rule configuration</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block">
              <span className="font-medium text-[#06281F]">First-month commission rate (%)</span>
              <input
                type="number"
                min={0}
                max={40}
                value={ratePercent}
                onChange={(e) => setRateDraft(e.target.value)}
                className="mt-1.5 w-full min-h-[44px] px-3.5 rounded-lg border border-[#DEE5E1] bg-white text-sm font-semibold text-[#06281F] focus:outline-none focus:border-[#006A62]"
              />
            </label>
            <label className="block">
              <span className="font-medium text-[#06281F]">Accrual trigger event</span>
              <select
                value={triggerRule}
                onChange={(e) => setTriggerDraft(e.target.value)}
                className="mt-1.5 w-full min-h-[44px] px-3.5 rounded-lg border border-[#DEE5E1] bg-white text-sm font-medium text-[#06281F] focus:outline-none focus:border-[#006A62]"
              >
                <option value="RESIDENT_CHECKED_IN">Resident checked in (verified stay)</option>
                <option value="BOOKING_CONFIRMED">Booking payment confirmed</option>
              </select>
            </label>
          </div>

          <div className="space-y-2 pt-1">
            <label className="flex items-center gap-2.5 p-3.5 rounded-xl bg-[#E6F7F2] border border-[#D2E7DF] text-[#06281F] font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={exemptRecurring}
                onChange={(e) => setExemptDraft(e.target.checked)}
                className="w-4 h-4 accent-[#006A62]"
              />
              Recurring monthly rent stays non-commissionable (1st month acquisition only)
            </label>
            <label className="flex items-center gap-2.5 p-3.5 rounded-xl bg-[#F8FAF9] border border-[#DEE5E1] text-[#06281F] font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={autoReverseRefund}
                onChange={(e) => setReverseDraft(e.target.checked)}
                className="w-4 h-4 accent-[#006A62]"
              />
              Automatically reverse or adjust commission on approved cancellations &amp; refunds
            </label>
          </div>

          <button
            type="submit"
            disabled={saveMut.isPending}
            className="min-h-[44px] px-5 rounded-lg bg-[#006A62] hover:bg-[#005142] text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
          >
            {saveMut.isPending ? 'Saving...' : 'Save commission rules'}
          </button>
        </form>

        <div className="lg:col-span-5 bg-white border border-[#DEE5E1] rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-heading font-semibold text-base text-[#06281F] flex items-center gap-2">
              <Calculator className="w-4 h-4 text-[#008B80]" /> Commission calculator
            </h2>
            <AdminStatusBadge tone="warning">Illustrative</AdminStatusBadge>
          </div>

          <div className="space-y-3 text-xs">
            <label className="block">
              <span className="font-medium text-[#52655F]">First-month eligible rent (₹)</span>
              <input
                type="number"
                value={sampleRentRupees}
                onChange={(e) => setSampleRentRupees(e.target.value)}
                className="mt-1.5 w-full min-h-[44px] px-3.5 rounded-lg border border-[#DEE5E1] font-semibold text-sm text-[#06281F] tabular-nums"
              />
            </label>
            <div className="flex items-center justify-between p-3 rounded-xl bg-[#F8FAF9] border border-[#DEE5E1]">
              <span className="text-[#52655F]">Commission percentage</span>
              <span className="font-semibold text-[#06281F] tabular-nums">{ratePercent}%</span>
            </div>
            <div className="p-4 rounded-2xl bg-[#06281F] border border-[#153D32] text-white flex items-center justify-between gap-3">
              <div>
                <div className="text-[11px] text-[#C4DDD6]">Hostelzzz commission</div>
                <div className="font-heading text-2xl font-bold text-[#02D8B4] tabular-nums">
                  ₹{calculatedCommission.toLocaleString('en-IN')}
                </div>
              </div>
              <div className="text-right">
                <div className="text-[11px] text-[#C4DDD6]">Owner balance</div>
                <div className="font-heading text-base font-semibold tabular-nums">
                  ₹{ownerNet.toLocaleString('en-IN')}
                </div>
              </div>
            </div>
            <p className="text-[11px] text-[#52655F] leading-relaxed">
              Recurring monthly rent is excluded by default. Changes apply to future attributed bookings.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export function AdminFinanceDashboardPage() {
  const [period, setPeriod] = useState('MONTHLY');
  const [city, setCity] = useState('');
  const [remindedIds, setRemindedIds] = useState({});

  const q = useQuery({
    queryKey: ['admin', 'finance', period, city],
    queryFn: () => adminService.getFinanceOverview({ period, ...(city ? { city } : {}) }),
  });

  const notifyMut = useMutation({
    mutationFn: (item) =>
      adminService.sendDirectNotice({
        organizationId: item.orgId,
        userId: item.ownerUserId,
        type: 'SUBSCRIPTION',
        title:
          item.issueType === 'FAILED'
            ? 'Action needed: AutoPay payment failed'
            : 'Reminder: Link AutoPay for your plan',
        message: `Please review AutoPay settings for ${item.orgName} (${item.planName}) to avoid listing disruption.`,
      }),
    onSuccess: (_, item) => {
      setRemindedIds((prev) => ({ ...prev, [item.subscriptionId]: true }));
      toast.success(`Reminder sent to ${item.orgName}`);
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  if (q.isLoading) return <PageSkeleton rows={4} />;
  const { summary = {}, planMix = [], series = [], needsAttention = [], ownerBreakdown = [], cities = [] } = q.data || {};

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Header & Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="hidden md:block">
          <h1 className="font-heading text-2xl font-semibold text-[#06281F] flex items-center gap-2">
            <Landmark className="w-5 h-5 text-[#006A62]" /> Platform finance
          </h1>
          <p className="text-xs text-[#52655F] mt-0.5">
            Subscription revenue, first-month commissions, AutoPay health, and owner breakdown.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 ml-auto">
          <label className="min-h-[38px] px-3 rounded-full bg-white border border-[#DEE5E1] inline-flex items-center gap-1.5 text-xs font-medium text-[#06281F]">
            <MapPin className="w-3.5 h-3.5 text-[#008B80]" />
            <select
              aria-label="Filter finance by city"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="bg-transparent focus:outline-none cursor-pointer"
            >
              <option value="">All cities</option>
              {cities.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            onClick={() => adminService.downloadExport('commissions', 'csv')}
            className="min-h-[38px] px-3.5 rounded-full bg-[#E6F7F2] text-[#006A62] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> CSV
          </button>
          <button
            type="button"
            onClick={() => adminService.downloadExport('commissions', 'xlsx')}
            className="min-h-[38px] px-3.5 rounded-full bg-[#06281F] text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> Excel
          </button>
        </div>
      </div>

      {/* Period Switcher + Adopted Nav Pills */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 bg-white border border-[#DEE5E1] rounded-full p-1">
          {[
            { key: 'MONTHLY', label: 'Month' },
            { key: 'QUARTERLY', label: 'Quarter' },
            { key: 'YEARLY', label: 'Year' },
          ].map((p) => (
            <button
              key={p.key}
              type="button"
              onClick={() => setPeriod(p.key)}
              className={`min-h-[34px] px-3.5 rounded-full text-xs font-medium cursor-pointer transition ${
                period === p.key ? 'bg-[#006A62] text-white' : 'text-[#52655F] hover:text-[#06281F]'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-2 text-xs">
          <Link to="/admin/plans" className="min-h-[34px] px-3 rounded-full bg-white border border-[#DEE5E1] text-[#06281F] font-medium inline-flex items-center hover:bg-[#E6F7F2]">
            Plans &amp; pricing
          </Link>
          <Link to="/admin/commission-settings" className="min-h-[34px] px-3 rounded-full bg-white border border-[#DEE5E1] text-[#06281F] font-medium inline-flex items-center hover:bg-[#E6F7F2]">
            Commission rules
          </Link>
          <Link to="/admin/commissions" className="min-h-[34px] px-3 rounded-full bg-white border border-[#DEE5E1] text-[#06281F] font-medium inline-flex items-center hover:bg-[#E6F7F2]">
            Commissions
          </Link>
          <Link to="/admin/settlements" className="min-h-[34px] px-3 rounded-full bg-[#E6F7F2] text-[#006A62] font-semibold inline-flex items-center">
            Settlements →
          </Link>
        </div>
      </div>

      {/* Explicit Platform vs Owner Rent Boundary Notice */}
      <div className="p-4 rounded-2xl bg-[#E6F7F2] border border-[#D2E7DF] flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-start gap-2.5 text-[#06281F]">
          <ShieldCheck className="w-5 h-5 text-[#006A62] shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            Hostelzzz revenue reflects owner subscriptions and eligible first-month commissions only. Owner rent and deposits ({formatINR(summary.ownerCollectedRentNotePaise)} logged) are the owner&apos;s money and are not counted here.
          </p>
        </div>
      </div>

      {/* Hero Billing Summary Card */}
      <section className="bg-[#06281F] text-white rounded-2xl p-5 border border-[#153D32] grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <div className="text-xs text-[#C4DDD6]">Total platform revenue</div>
          <div className="font-heading text-3xl font-bold text-white mt-1 tabular-nums">
            {formatINR(summary.totalPlatformRevenuePaise)}
          </div>
          <div className="text-xs text-[#02D8B4] mt-1 tabular-nums">
            Subscriptions: {formatINR(summary.subscriptionRevenuePaise)} · Commissions: {formatINR(summary.commissionRevenuePaise)}
          </div>
        </div>
        <div className="sm:border-l sm:border-[#31574B] sm:pl-5 flex flex-col justify-center">
          <div className="text-xs text-[#C4DDD6]">Committed monthly (active plans)</div>
          <div className="font-heading text-2xl font-bold text-[#02D8B4] mt-1 tabular-nums">
            {formatINR(summary.committedMonthlyPaise)} <span className="text-xs font-normal text-[#C4DDD6]">+ tax / mo</span>
          </div>
          <div className="text-xs text-[#C4DDD6] mt-1 tabular-nums">
            Pending commissions: {formatINR(summary.pendingCommissionsPaise)}
          </div>
        </div>
      </section>

      {/* 4-Metric Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white border border-[#DEE5E1] rounded-2xl p-4">
          <div className="text-xs text-[#52655F]">Collected</div>
          <div className="font-heading text-xl font-bold text-[#06281F] mt-1 tabular-nums">
            {formatINR(summary.completedCollectionsPaise)}
          </div>
        </div>
        <div className="bg-white border border-[#DEE5E1] rounded-2xl p-4">
          <div className="text-xs text-[#52655F]">AutoPay set up</div>
          <div className="font-heading text-xl font-bold text-[#006A62] mt-1 tabular-nums">
            {summary.autopayActiveCount ?? 0} of {summary.paidOwnersCount ?? 0}
          </div>
        </div>
        <div className="bg-white border border-[#DEE5E1] rounded-2xl p-4">
          <div className="text-xs text-[#52655F]">AutoPay failed</div>
          <div className="font-heading text-xl font-bold text-[#B42318] mt-1 tabular-nums">
            {summary.autopayFailedCount ?? 0}
          </div>
        </div>
        <div className="bg-white border border-[#DEE5E1] rounded-2xl p-4">
          <div className="text-xs text-[#52655F]">Refunds</div>
          <div className="font-heading text-xl font-bold text-[#06281F] mt-1 tabular-nums">
            {formatINR(summary.refundAdjustmentsPaise)}
          </div>
        </div>
      </div>

      {/* Plan Mix + Revenue Trend */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5">
        <section className="lg:col-span-5 bg-white border border-[#DEE5E1] rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-heading text-base font-semibold text-[#06281F]">Plan mix</h2>
            <span className="text-xs text-[#52655F] tabular-nums">
              {planMix.reduce((s, x) => s + (x.count || 0), 0)} active
            </span>
          </div>
          <div className="divide-y divide-[#DEE5E1]">
            {planMix.map((row) => (
              <div key={row.tier} className="py-2.5 flex items-center justify-between text-xs">
                <span className="font-medium text-[#06281F]">
                  {row.tier} · <span className="text-[#52655F] tabular-nums">{row.count}</span>
                </span>
                <span className="font-semibold text-[#006A62] tabular-nums">{formatINR(row.monthlyPaise)}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="lg:col-span-7 bg-white border border-[#DEE5E1] rounded-2xl p-5 space-y-3">
          <h2 className="font-heading text-base font-semibold text-[#06281F]">Revenue trend</h2>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={series}>
                <CartesianGrid strokeDasharray="3 3" stroke="#DEE5E1" />
                <XAxis dataKey="period" tick={{ fontSize: 11, fill: '#52655F' }} />
                <YAxis tick={{ fontSize: 11, fill: '#52655F' }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="subscriptionRupees" name="Subscriptions (₹)" fill="#06281F" radius={[6, 6, 0, 0]} />
                <Bar dataKey="commissionRupees" name="Commissions (₹)" fill="#006A62" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Needs Attention */}
      {needsAttention.length > 0 && (
        <section className="bg-white border border-[#DEE5E1] rounded-2xl p-5 space-y-3">
          <h2 className="font-heading text-base font-semibold text-[#06281F]">Needs attention</h2>
          <div className="space-y-2.5">
            {needsAttention.map((item) => {
              const sent = Boolean(remindedIds[item.subscriptionId]);
              const isFailed = item.issueType === 'FAILED';
              return (
                <div
                  key={item.subscriptionId}
                  className={`p-3.5 rounded-xl flex flex-wrap items-center justify-between gap-3 ${
                    isFailed ? 'bg-[#FCEDEA]' : 'bg-[#FFF4DB]'
                  }`}
                >
                  <div>
                    <div className={`text-xs font-semibold ${isFailed ? 'text-[#B42318]' : 'text-[#79510E]'}`}>
                      {isFailed ? 'AutoPay failed' : 'AutoPay missing'}
                    </div>
                    <div className="text-sm font-semibold text-[#06281F]">
                      {item.orgName} ({item.city})
                    </div>
                    <div className="text-xs text-[#52655F] tabular-nums">
                      {item.planName} · {formatINR(item.amountPaise)}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={sent || notifyMut.isPending}
                    onClick={() => notifyMut.mutate(item)}
                    className={`min-h-[38px] px-3.5 rounded-lg text-xs font-semibold cursor-pointer ${
                      sent
                        ? 'bg-white border border-[#DEE5E1] text-[#52655F]'
                        : isFailed
                          ? 'bg-[#B42318] text-white'
                          : 'bg-[#006A62] text-white'
                    }`}
                  >
                    {sent ? 'Sent' : isFailed ? 'Send retry link' : 'Send reminder'}
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* By Owner Breakdown */}
      <section className="bg-white border border-[#DEE5E1] rounded-2xl overflow-hidden">
        <div className="p-4 border-b border-[#DEE5E1] flex items-center justify-between gap-2">
          <h2 className="font-heading text-base font-semibold text-[#06281F]">By owner</h2>
          <Link to="/admin/owners" className="text-xs font-semibold text-[#006A62] hover:underline">
            All owners →
          </Link>
        </div>

        {/* Mobile Cards */}
        <div className="md:hidden divide-y divide-[#DEE5E1]">
          {ownerBreakdown.map((o) => (
            <Link
              key={o._id}
              to={`/admin/owners?inspect=${o.organizationId || o._id}`}
              className="p-4 flex items-center justify-between gap-3 hover:bg-[#F8FAF9]"
            >
              <div className="min-w-0">
                <div className="text-sm font-semibold text-[#06281F] truncate">{o.organizationName}</div>
                <div className="text-xs text-[#52655F] truncate">
                  {o.city} · {o.propertiesCount ?? 0} props · {o.planLabel || 'Trial'}
                </div>
              </div>
              <div className="text-right shrink-0">
                <div className="text-sm font-semibold text-[#006A62] tabular-nums">
                  {formatINR(o.totalPlatformRevenuePaise)}
                </div>
                <AdminStatusBadge
                  tone={o.autopayStatus === 'SET_UP' ? 'mint' : o.autopayStatus === 'FAILED' ? 'error' : 'warning'}
                  className="mt-1"
                >
                  {o.autopayStatus === 'SET_UP' ? 'Set up' : o.autopayStatus === 'FAILED' ? 'Failed' : 'Missing'}
                </AdminStatusBadge>
              </div>
            </Link>
          ))}
        </div>

        {/* Desktop Table */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F8FAF9] border-b border-[#DEE5E1] text-[#52655F]">
              <tr>
                <th className="p-3.5 font-medium">Owner organisation</th>
                <th className="p-3.5 font-medium">City</th>
                <th className="p-3.5 font-medium">Subscriptions</th>
                <th className="p-3.5 font-medium">Commissions</th>
                <th className="p-3.5 font-medium">Total value</th>
                <th className="p-3.5 font-medium text-right">AutoPay</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DEE5E1]">
              {ownerBreakdown.map((o) => (
                <tr key={o._id} className="hover:bg-[#F8FAF9]">
                  <td className="p-3.5">
                    <Link
                      to={`/admin/owners?inspect=${o.organizationId || o._id}`}
                      className="font-semibold text-[#06281F] hover:text-[#006A62]"
                    >
                      {o.organizationName}
                    </Link>
                  </td>
                  <td className="p-3.5 text-[#52655F]">{o.city}</td>
                  <td className="p-3.5 tabular-nums">{formatINR(o.subscriptionPaise)}</td>
                  <td className="p-3.5 tabular-nums text-[#006A62] font-medium">{formatINR(o.commissionPaise)}</td>
                  <td className="p-3.5 tabular-nums font-semibold text-[#06281F]">{formatINR(o.totalPlatformRevenuePaise)}</td>
                  <td className="p-3.5 text-right">
                    <AdminStatusBadge
                      tone={o.autopayStatus === 'SET_UP' ? 'mint' : o.autopayStatus === 'FAILED' ? 'error' : 'warning'}
                    >
                      {o.autopayStatus === 'SET_UP' ? 'Set up' : o.autopayStatus === 'FAILED' ? 'Failed' : 'Missing'}
                    </AdminStatusBadge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
