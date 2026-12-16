import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BedDouble,
  Calculator,
  CheckCircle2,
  Download,
  Landmark,
  Percent,
  RefreshCw,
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
import { formatINR } from '../../utils/format';

const BED_STATE_META = [
  { key: 'AVAILABLE', label: 'Available', pill: 'bg-[#DCFCE7] text-[#15803D]' },
  { key: 'HOLD', label: 'Held', pill: 'bg-amber-50 text-amber-700' },
  { key: 'PENDING_APPROVAL', label: 'Pending', pill: 'bg-orange-50 text-orange-700' },
  { key: 'CONFIRMED', label: 'Confirmed', pill: 'bg-sky-50 text-sky-700' },
  { key: 'OCCUPIED', label: 'Occupied', pill: 'bg-[#E6F7F2] text-[#06281F]' },
  { key: 'NOTICE_PERIOD', label: 'Notice Period', pill: 'bg-purple-50 text-purple-700' },
  { key: 'BLOCKED', label: 'Blocked', pill: 'bg-slate-100 text-slate-700' },
];

export function AdminInventoryMonitorPage() {
  const [selectedPropertyId, setSelectedPropertyId] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const q = useQuery({
    queryKey: ['admin', 'inventory', selectedPropertyId],
    queryFn: () => adminService.getInventoryOverview(selectedPropertyId ? { propertyId: selectedPropertyId } : undefined),
  });

  if (q.isLoading) return <PageSkeleton rows={4} />;
  const { properties = [], rooms = [], beds = [] } = q.data || {};

  const filteredBeds = statusFilter === 'ALL' ? beds : beds.filter((b) => b.status === statusFilter || (statusFilter === 'BLOCKED' && b.status === 'MAINTENANCE'));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-extrabold text-[#101820] flex items-center gap-2">
            <BedDouble className="w-6 h-6 text-[#008B80]" /> Rooms & Bed Inventory Monitor
          </h1>
          <p className="text-xs text-[#64748B]">
            Real-time cross-portal bed synchronization between Customer Marketplace & Property Owner Portal
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#DCFCE7] text-[#15803D] text-xs font-bold">
            <RefreshCw className="w-3.5 h-3.5" /> Synchronized Inventory
          </span>
          <select
            aria-label="Filter by property"
            value={selectedPropertyId}
            onChange={(e) => setSelectedPropertyId(e.target.value)}
            className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-[#06281F]"
          >
            <option value="">All Properties ({properties.length})</option>
            {properties.map((p) => (
              <option key={p._id} value={p._id}>{p.name} ({p.locality})</option>
            ))}
          </select>
        </div>
      </div>

      {/* 7-State Bed Summary Strip */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setStatusFilter('ALL')}
          className={`px-3 py-1.5 rounded-full text-xs font-bold cursor-pointer ${
            statusFilter === 'ALL' ? 'bg-[#06281F] text-white' : 'bg-white border border-slate-200 text-[#64748B]'
          }`}
        >
          All Beds ({beds.length})
        </button>
        {BED_STATE_META.map((st) => {
          const count = beds.filter((b) => b.status === st.key || (st.key === 'BLOCKED' && b.status === 'MAINTENANCE')).length;
          return (
            <button
              key={st.key}
              type="button"
              onClick={() => setStatusFilter(st.key)}
              className={`px-3 py-1.5 rounded-full text-xs font-bold cursor-pointer transition ${
                statusFilter === st.key ? 'ring-2 ring-[#06281F] ' + st.pill : st.pill
              }`}
            >
              {st.label}: {count}
            </button>
          );
        })}
      </div>

      {/* Rooms & Beds Visual Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {rooms.map((room) => {
          const roomBeds = filteredBeds.filter((b) => b.room === room._id);
          if (statusFilter !== 'ALL' && roomBeds.length === 0) return null;
          return (
            <div key={room._id} className="hz-card p-4 space-y-3">
              <div className="flex items-start justify-between">
                <div>
                  <div className="text-[11px] font-bold text-[#008B80]">
                    {properties.find((p) => p._id === room.property)?.name || 'Property'}
                  </div>
                  <div className="font-heading font-extrabold text-base text-[#101820]">
                    Room {room.roomNumber} • {room.roomType}
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-[#E6F7F2] text-[#06281F] text-[10px] font-bold">
                  {room.sharingCapacity}-Sharing
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {roomBeds.map((b) => {
                  const meta = BED_STATE_META.find((m) => m.key === b.status) || BED_STATE_META[6];
                  return (
                    <div key={b._id} className="p-2.5 rounded-xl border border-slate-200 bg-[#F3FFF9] text-xs space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-[#06281F]">{b.bedNumber}</span>
                        <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${meta.pill}`}>
                          {b.status}
                        </span>
                      </div>
                      <div className="font-bold text-[#006A62]">{formatINR(b.monthlyRentPaise)}/mo</div>
                      {b.residentName && <div className="text-[10px] text-[#64748B] truncate">{b.residentName}</div>}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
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
  const [ratePercent, setRatePercent] = useState(10);
  const [triggerRule, setTriggerRule] = useState('RESIDENT_CHECKED_IN');
  const [exemptRecurring, setExemptRecurring] = useState(true);
  const [autoReverseRefund, setAutoReverseRefund] = useState(true);

  const saveMut = useMutation({
    mutationFn: async () => {
      await adminService.upsertSetting({ key: 'commission_rate_percent', value: Number(ratePercent), category: 'COMMISSION', description: 'First-month eligible rent marketplace commission %' });
      await adminService.upsertSetting({ key: 'commission_trigger', value: triggerRule, category: 'COMMISSION', description: 'Event triggering commission accrual' });
      await adminService.upsertSetting({ key: 'recurring_rent_commission_exempt', value: exemptRecurring, category: 'COMMISSION', description: 'Exempt recurring monthly rent from commission' });
      await adminService.upsertSetting({ key: 'commission_refund_auto_reverse', value: autoReverseRefund, category: 'COMMISSION', description: 'Adjust commission automatically on approved cancellation/refund' });
    },
    onSuccess: () => {
      toast.success('Commission rules & rates updated!');
      queryClient.invalidateQueries({ queryKey: ['admin', 'settings'] });
    },
  });

  if (q.isLoading) return <PageSkeleton rows={3} />;
  const calculatedCommission = Math.round((Number(sampleRentRupees || 0) * Number(ratePercent || 0)) / 100);
  const ownerNet = Math.max(0, Number(sampleRentRupees || 0) - calculatedCommission);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-2xl font-extrabold text-[#101820] flex items-center gap-2">
          <Percent className="w-6 h-6 text-[#006A62]" /> Marketplace Commission Settings
        </h1>
        <p className="text-xs text-[#64748B]">
          Configure first-month marketplace commission percentages, trigger events, cancellation adjustments & test calculations
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveMut.mutate();
          }}
          className="lg:col-span-7 hz-card p-5 space-y-4 text-xs"
        >
          <h2 className="font-heading font-bold text-base text-[#06281F]">Commission Rule Configuration</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block">
              <span className="font-bold text-[#06281F]">First-Month Commission Rate (%)</span>
              <input
                type="number"
                min={0}
                max={40}
                value={ratePercent}
                onChange={(e) => setRatePercent(e.target.value)}
                className="mt-1 w-full px-3.5 py-2.5 rounded-xl border border-slate-200 font-bold"
              />
            </label>
            <label className="block">
              <span className="font-bold text-[#06281F]">Accrual Trigger Event</span>
              <select
                value={triggerRule}
                onChange={(e) => setTriggerRule(e.target.value)}
                className="mt-1 w-full px-3.5 py-2.5 rounded-xl border border-slate-200 font-semibold"
              >
                <option value="RESIDENT_CHECKED_IN">Resident Checked-In (Verified Stay)</option>
                <option value="BOOKING_CONFIRMED">Booking Payment Confirmed</option>
              </select>
            </label>
          </div>

          <div className="space-y-2 pt-2">
            <label className="flex items-center gap-2.5 p-3 rounded-xl bg-[#E6F7F2] text-[#06281F] font-semibold cursor-pointer">
              <input type="checkbox" checked={exemptRecurring} onChange={(e) => setExemptRecurring(e.target.checked)} />
              Recurring monthly rent stays non-commissionable (1st month marketplace acquisition only)
            </label>
            <label className="flex items-center gap-2.5 p-3 rounded-xl bg-slate-50 text-[#101820] font-semibold cursor-pointer">
              <input type="checkbox" checked={autoReverseRefund} onChange={(e) => setAutoReverseRefund(e.target.checked)} />
              Automatically reverse or adjust commission on approved cancellations & refunds
            </label>
          </div>

          <button type="submit" className="px-5 py-2.5 rounded-xl hz-primary-gradient text-white font-bold cursor-pointer">
            Save Commission Rules
          </button>
        </form>

        {/* Interactive Commission Calculator Matching Page 12 Spec */}
        <div className="lg:col-span-5 hz-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-heading font-bold text-base text-[#06281F] flex items-center gap-2">
              <Calculator className="w-4 h-4 text-[#008B80]" /> Commission Calculator
            </h2>
            <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 text-[10px] font-bold">Illustrative</span>
          </div>

          <div className="space-y-3 text-xs">
            <label className="block">
              <span className="font-bold text-[#64748B]">First-month eligible rent (₹)</span>
              <input
                type="number"
                value={sampleRentRupees}
                onChange={(e) => setSampleRentRupees(e.target.value)}
                className="mt-1 w-full px-3.5 py-2.5 rounded-xl border border-slate-200 font-bold text-sm"
              />
            </label>
            <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50">
              <span className="text-[#64748B]">Commission percentage</span>
              <span className="font-bold text-[#06281F]">{ratePercent}%</span>
            </div>
            <div className="p-4 rounded-2xl hz-header-gradient text-white flex items-center justify-between">
              <div>
                <div className="text-[11px] text-white/80">Hostelzzz Commission</div>
                <div className="font-heading text-2xl font-extrabold text-[#A3E635]">
                  ₹{calculatedCommission.toLocaleString('en-IN')}
                </div>
              </div>
              <div className="text-right">
                <div className="text-[11px] text-white/80">Owner Balance</div>
                <div className="font-heading text-base font-bold">₹{ownerNet.toLocaleString('en-IN')}</div>
              </div>
            </div>
            <p className="text-[11px] text-[#64748B]">
              Recurring monthly rent is excluded from commission by default. Changes apply to future attributed bookings.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export function AdminFinanceDashboardPage() {
  const [period, setPeriod] = useState('MONTHLY');
  const q = useQuery({
    queryKey: ['admin', 'finance', period],
    queryFn: () => adminService.getFinanceOverview({ period }),
  });

  if (q.isLoading) return <PageSkeleton rows={4} />;
  const { summary = {}, series = [], ownerBreakdown = [] } = q.data || {};

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-extrabold text-[#101820] flex items-center gap-2">
            <Landmark className="w-6 h-6 text-[#006A62]" /> Revenue & Finance Dashboard
          </h1>
          <p className="text-xs text-[#64748B]">
            Platform revenue, partner subscription billing, commission collections & settlement reconciliation
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {['DAILY', 'WEEKLY', 'MONTHLY', 'YEARLY'].map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPeriod(p)}
              className={`px-3 py-1.5 rounded-full text-xs font-bold cursor-pointer ${
                period === p ? 'bg-[#06281F] text-white' : 'bg-white border border-slate-200 text-[#64748B]'
              }`}
            >
              {p}
            </button>
          ))}
          <a
            href={adminService.getExportUrl('commissions', 'csv')}
            target="_blank"
            rel="noreferrer"
            className="px-3.5 py-1.5 rounded-xl bg-[#E6F7F2] text-[#06281F] text-xs font-bold inline-flex items-center gap-1"
          >
            <Download className="w-3.5 h-3.5" /> Financial CSV
          </a>
        </div>
      </div>

      {/* Explicit Platform vs Owner Rent Boundary Notice */}
      <div className="p-4 rounded-2xl bg-[#E6F7F2] border border-[#02D8B4]/45 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2.5 text-[#06281F]">
          <ShieldCheck className="w-5 h-5 text-[#006A62] shrink-0" />
          <div>
            <strong>Platform Revenue vs Owner Rent Boundary:</strong> Hostelzzz platform revenue reflects subscription fees & eligible first-month commissions only. Owner monthly rent collections ({formatINR(summary.ownerCollectedRentNotePaise)} logged) are tracked separately in property ledgers.
          </div>
        </div>
        <Link to="/admin/settlements" className="font-bold text-[#008B80] hover:underline shrink-0">
          Manage Settlements →
        </Link>
      </div>

      {/* Financial KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {[
          { label: 'Total Platform Revenue', val: formatINR(summary.totalPlatformRevenuePaise), sub: 'Subscriptions + Commissions' },
          { label: 'Subscription Revenue', val: formatINR(summary.subscriptionRevenuePaise), sub: 'Active partner plan billings' },
          { label: 'Commission Revenue', val: formatINR(summary.commissionRevenuePaise), sub: 'Attributed marketplace bookings' },
          { label: 'Pending Commission Dues', val: formatINR(summary.pendingCommissionsPaise), sub: 'Awaiting owner settlement' },
          { label: 'Completed Collections', val: formatINR(summary.completedCollectionsPaise), sub: 'Cleared into platform account' },
          { label: 'Refund Adjustments', val: formatINR(summary.refundAdjustmentsPaise), sub: 'Processed cancellation reversals' },
        ].map((card) => (
          <div key={card.label} className="hz-card p-4">
            <div className="text-xs font-semibold text-[#64748B]">{card.label}</div>
            <div className="font-heading text-2xl font-extrabold text-[#101820] mt-1">{card.val}</div>
            <div className="text-[11px] text-[#008B80] mt-1 flex items-center gap-1">
              <CheckCircle2 className="w-3 h-3 text-[#006A62]" /> {card.sub}
            </div>
          </div>
        ))}
      </div>

      <div className="hz-card p-5 space-y-3">
        <h2 className="font-heading font-bold text-base text-[#101820]">Platform Revenue Breakdown ({period})</h2>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={series}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis dataKey="period" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip />
              <Legend />
              <Bar dataKey="subscriptionRupees" name="Subscriptions (₹)" fill="#06281F" radius={[8, 8, 0, 0]} />
              <Bar dataKey="commissionRupees" name="Commissions (₹)" fill="#006A62" radius={[8, 8, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Owner-wise Platform Revenue Table */}
      <div className="hz-card overflow-x-auto">
        <div className="p-4 border-b border-slate-100 font-heading font-bold text-sm text-[#101820]">
          Owner-Wise Revenue Contribution
        </div>
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 border-b border-slate-200 text-[#64748B] uppercase">
            <tr>
              <th className="p-3.5">Client Organization</th>
              <th className="p-3.5">City</th>
              <th className="p-3.5">Subscriptions</th>
              <th className="p-3.5">Commissions</th>
              <th className="p-3.5">Total Platform Value</th>
              <th className="p-3.5 text-right">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {ownerBreakdown.map((o) => (
              <tr key={o._id}>
                <td className="p-3.5 font-bold text-[#06281F]">{o.organizationName}</td>
                <td className="p-3.5 text-[#64748B]">{o.city}</td>
                <td className="p-3.5 font-semibold">{formatINR(o.subscriptionPaise)}</td>
                <td className="p-3.5 font-semibold text-[#008B80]">{formatINR(o.commissionPaise)}</td>
                <td className="p-3.5 font-bold text-[#006A62]">{formatINR(o.totalPlatformRevenuePaise)}</td>
                <td className="p-3.5 text-right">
                  <span className="px-2.5 py-0.5 rounded-full bg-[#E6F7F2] text-[#06281F] font-bold">{o.status}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
