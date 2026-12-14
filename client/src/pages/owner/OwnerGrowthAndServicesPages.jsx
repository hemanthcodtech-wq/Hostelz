import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BedDouble,
  Download,
  Landmark,
  Lock,
  MessageSquare,
  Send,
  ShieldCheck,
  Sparkles,
  Tag,
  Wifi,
} from 'lucide-react';
import { toast } from 'sonner';
import { ownerService } from '../../services/owner.service';
import { PageSkeleton } from '../../components/common/StateFeedback';
import { formatDateIN, formatINR } from '../../utils/format';

export function OwnerPropertyServicesPage() {
  const queryClient = useQueryClient();
  const q = useQuery({ queryKey: ['owner', 'properties'], queryFn: ownerService.listProperties });
  const properties = q.data?.properties || [];
  const [selectedId, setSelectedId] = useState('');
  const prop = properties.find((p) => p._id === selectedId) || properties[0];

  const [wifiSsid, setWifiSsid] = useState(null);
  const [wifiPassword, setWifiPassword] = useState(null);
  const [rulesText, setRulesText] = useState(null);

  const saveMut = useMutation({
    mutationFn: ({ id, payload }) => ownerService.updatePropertyServices(id, payload),
    onSuccess: () => {
      toast.success('Property Wi-Fi & resident services updated!');
      setWifiSsid(null);
      setWifiPassword(null);
      setRulesText(null);
      queryClient.invalidateQueries({ queryKey: ['owner', 'properties'] });
    },
  });

  if (q.isLoading) return <PageSkeleton rows={3} />;
  if (!prop) return <div className="hz-card p-6 text-xs text-[#64748B]">Create a property first.</div>;

  const curSsid = wifiSsid ?? prop.wifiDetails?.networkName ?? '';
  const curPass = wifiPassword ?? prop.wifiDetails?.password ?? '';
  const curRules = rulesText ?? (prop.houseRules || []).join('\n');

  return (
    <div className="space-y-5 max-w-4xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-extrabold text-[#101820] flex items-center gap-2">
            <Wifi className="w-6 h-6 text-[#007F80]" /> Property Information & Services
          </h1>
          <p className="text-xs text-[#64748B]">Manage Wi-Fi credentials, house rules & emergency contacts visible only to active My Stay residents</p>
        </div>
        <select value={prop._id} onChange={(e) => { setSelectedId(e.target.value); setWifiSsid(null); setWifiPassword(null); setRulesText(null); }} className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold">
          {properties.map((p) => <option key={p._id} value={p._id}>{p.name}</option>)}
        </select>
      </div>

      <div className="p-3.5 rounded-2xl bg-[#EAF9F6] border border-[#00CFC1]/40 flex items-center gap-2 text-xs text-[#063B49]">
        <Lock className="w-4 h-4 text-[#007F80] shrink-0" />
        Private Wi-Fi passwords and emergency contacts are automatically hidden from public visitors and revoked on resident checkout.
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          saveMut.mutate({
            id: prop._id,
            payload: {
              wifiDetails: { ...(prop.wifiDetails || {}), networkName: curSsid, password: curPass },
              houseRules: curRules.split('\n').map((s) => s.trim()).filter(Boolean),
            },
          });
        }}
        className="hz-card p-5 space-y-4 text-xs"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="block">
            <span className="font-bold text-[#063B49]">Wi-Fi Network Name (SSID)</span>
            <input value={curSsid} onChange={(e) => setWifiSsid(e.target.value)} className="mt-1 w-full px-3.5 py-2.5 rounded-xl border border-slate-200" />
          </label>
          <label className="block">
            <span className="font-bold text-[#063B49]">Wi-Fi Password</span>
            <input value={curPass} onChange={(e) => setWifiPassword(e.target.value)} className="mt-1 w-full px-3.5 py-2.5 rounded-xl border border-slate-200 font-mono" />
          </label>
        </div>

        <label className="block">
          <span className="font-bold text-[#063B49]">House Rules (one per line)</span>
          <textarea rows={4} value={curRules} onChange={(e) => setRulesText(e.target.value)} className="mt-1 w-full p-3 rounded-xl border border-slate-200" />
        </label>

        <button type="submit" className="px-5 py-2.5 rounded-xl hz-primary-gradient text-white font-bold cursor-pointer">
          Save Property Services
        </button>
      </form>
    </div>
  );
}

export function OwnerCommunityPage() {
  const queryClient = useQueryClient();
  const q = useQuery({ queryKey: ['owner', 'community'], queryFn: ownerService.getCommunityOverview });
  const [propertyId, setPropertyId] = useState('');
  const [text, setText] = useState('');

  const postMut = useMutation({
    mutationFn: ownerService.postCommunityAnnouncement,
    onSuccess: () => {
      toast.success('Authorized host message sent to property community!');
      setText('');
      queryClient.invalidateQueries({ queryKey: ['owner', 'community'] });
    },
  });

  const toggleMut = useMutation({
    mutationFn: ({ id, enabled }) => ownerService.updatePropertyServices(id, { communityEnabled: enabled }),
    onSuccess: () => {
      toast.success('Community opt-in setting updated');
      queryClient.invalidateQueries({ queryKey: ['owner', 'community'] });
    },
  });

  if (q.isLoading) return <PageSkeleton rows={3} />;
  const { properties = [], reports = [] } = q.data || {};

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-heading text-2xl font-extrabold text-[#101820] flex items-center gap-2">
          <MessageSquare className="w-6 h-6 text-[#007F80]" /> Community Messaging & Moderation
        </h1>
        <p className="text-xs text-[#64748B]">Enable resident community groups per property, send authorized announcements & monitor reports</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {properties.map((p) => (
          <div key={p._id} className="hz-card p-4 flex items-center justify-between text-xs">
            <div>
              <div className="font-bold text-sm text-[#063B49]">{p.name}</div>
              <div className="text-[#64748B]">Opt-in resident peer chat & group channel</div>
            </div>
            <button
              type="button"
              onClick={() => toggleMut.mutate({ id: p._id, enabled: !p.communityEnabled })}
              className={`px-3 py-1.5 rounded-full font-bold cursor-pointer ${
                p.communityEnabled ? 'bg-[#DCFCE7] text-[#15803D]' : 'bg-slate-100 text-slate-600'
              }`}
            >
              {p.communityEnabled ? 'Enabled' : 'Disabled'}
            </button>
          </div>
        ))}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          postMut.mutate({ propertyId: propertyId || properties[0]?._id, text });
        }}
        className="hz-card p-5 space-y-3 text-xs"
      >
        <h2 className="font-heading font-bold text-base text-[#063B49]">Post Authorized Property Message</h2>
        <select value={propertyId || properties[0]?._id || ''} onChange={(e) => setPropertyId(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200 font-semibold">
          {properties.map((p) => <option key={p._id} value={p._id}>{p.name}</option>)}
        </select>
        <textarea required rows={2} placeholder="Message to active residents..." value={text} onChange={(e) => setText(e.target.value)} className="w-full p-3 rounded-xl border border-slate-200" />
        <button type="submit" className="px-4 py-2 rounded-xl hz-primary-gradient text-white font-bold inline-flex items-center gap-1.5 cursor-pointer">
          <Send className="w-3.5 h-3.5" /> Send Message
        </button>
      </form>

      {reports.length > 0 && (
        <div className="hz-card p-5 space-y-2 text-xs">
          <h2 className="font-heading font-bold text-base text-rose-600">Reported Community Messages ({reports.length})</h2>
          {reports.map((r) => (
            <div key={r._id} className="p-3 rounded-xl bg-rose-50/50 border border-rose-100 flex items-center justify-between">
              <div>
                <div className="font-bold text-[#101820]">{r.reportedUserName} • {r.propertyName}</div>
                <div className="text-[#64748B]">{r.reason}</div>
              </div>
              <span className="px-2 py-0.5 rounded-full bg-white text-[#063B49] font-bold">{r.status}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function OwnerVacancyPage() {
  const q = useQuery({ queryKey: ['owner', 'vacancy'], queryFn: ownerService.getVacancyOverview });
  if (q.isLoading) return <PageSkeleton rows={4} />;
  const { vacantBeds = [], propertyStats = [], totalRentableVacant = 0, totalPotentialMonthlyPaise = 0, blockedExcludedCount = 0 } = q.data || {};

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-extrabold text-[#101820] flex items-center gap-2">
            <Sparkles className="w-6 h-6 text-[#19B84B]" /> Vacancy & Revenue Opportunities
          </h1>
          <p className="text-xs text-[#64748B]">Estimated potential rent from rentable vacant beds (excludes {blockedExcludedCount} blocked/maintenance beds)</p>
        </div>
        <Link to="/owner/offers" className="px-4 py-2.5 rounded-xl hz-primary-gradient text-white text-xs font-bold inline-flex items-center gap-1.5">
          <Tag className="w-4 h-4" /> Create Offer for Vacant Beds
        </Link>
      </div>

      <div className="hz-header-gradient text-white rounded-[24px] p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="px-2.5 py-0.5 rounded-full bg-white/15 text-[10px] font-bold text-[#A7F3D0]">ESTIMATE ONLY</span>
          <div className="font-heading text-3xl font-extrabold mt-1">
            {formatINR(totalPotentialMonthlyPaise)}<span className="text-sm font-normal text-white/75">/month</span>
          </div>
          <p className="text-xs text-white/80 mt-1">Across {totalRentableVacant} rentable vacant beds @ configured bed rent</p>
        </div>
        <BedDouble className="w-12 h-12 text-[#00CFC1]/60" />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {propertyStats.map((ps) => (
          <div key={ps._id} className="hz-card p-4 space-y-2 text-xs">
            <div className="font-heading font-bold text-base text-[#063B49]">{ps.name}</div>
            <div className="text-[#64748B]">{ps.locality}, {ps.city}</div>
            <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
              <div className="h-full bg-[#19B84B]" style={{ width: `${ps.occupancyPercent}%` }} />
            </div>
            <div className="flex justify-between font-bold pt-1">
              <span className="text-[#19B84B]">{ps.occupancyPercent}% Occupied</span>
              <span className="text-[#007F80]">{ps.vacantCount} vacant ({formatINR(ps.potentialMonthlyPaise)})</span>
            </div>
          </div>
        ))}
      </div>

      <div className="hz-card p-5 space-y-3 text-xs">
        <h2 className="font-heading font-bold text-base text-[#101820]">Rentable Vacant Beds ({vacantBeds.length})</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
          {vacantBeds.map((b) => (
            <div key={b._id} className="p-3 rounded-xl bg-[#F7FAFC] border border-slate-200 flex items-center justify-between">
              <div>
                <div className="font-bold text-[#063B49]">{b.bedNumber} • Room {b.roomNumber}</div>
                <div className="text-[11px] text-[#64748B]">{b.propertyName}</div>
              </div>
              <span className="font-bold text-[#19B84B]">{formatINR(b.monthlyRentPaise)}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function OwnerFinanceDashboardPage() {
  const [period, setPeriod] = useState('MONTHLY');
  const q = useQuery({ queryKey: ['owner', 'finance', period], queryFn: () => ownerService.getFinanceOverview({ period }) });
  if (q.isLoading) return <PageSkeleton rows={4} />;
  const { summary = {}, propertyBreakdown = [] } = q.data || {};

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-extrabold text-[#101820] flex items-center gap-2">
            <Landmark className="w-6 h-6 text-[#19B84B]" /> Finance & Revenue Dashboard
          </h1>
          <p className="text-xs text-[#64748B]">Rent billed, collections, expenses, deposits, commissions & property-wise P&L</p>
        </div>
        <div className="flex gap-1.5">
          {['DAILY', 'WEEKLY', 'MONTHLY', 'YEARLY'].map((p) => (
            <button key={p} type="button" onClick={() => setPeriod(p)} className={`px-3 py-1.5 rounded-full text-xs font-bold cursor-pointer ${period === p ? 'bg-[#063B49] text-white' : 'bg-white border border-slate-200 text-[#64748B]'}`}>
              {p}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {[
          { label: 'Total Rent Billed', val: formatINR(summary.rentBilledPaise) },
          { label: 'Total Rent Collected', val: formatINR(summary.rentCollectedPaise) },
          { label: 'Outstanding Rent', val: formatINR(summary.outstandingRentPaise) },
          { label: 'Operating Expenses', val: formatINR(summary.operatingExpensesPaise) },
          { label: 'Food & Staff Spend', val: `${formatINR(summary.foodExpenditurePaise)} / ${formatINR(summary.salaryExpenditurePaise)}` },
          { label: 'Deposits Held / Net Surplus', val: `${formatINR(summary.depositsHeldPaise)} / ${formatINR(summary.netOperatingSurplusPaise)}` },
        ].map((k) => (
          <div key={k.label} className="hz-card p-4">
            <div className="text-xs font-semibold text-[#64748B]">{k.label}</div>
            <div className="font-heading text-xl font-extrabold text-[#101820] mt-1">{k.val}</div>
          </div>
        ))}
      </div>

      <div className="hz-card overflow-x-auto">
        <div className="p-4 border-b border-slate-100 font-heading font-bold text-sm">Property-Wise Financial Performance</div>
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 border-b border-slate-200 text-[#64748B] uppercase">
            <tr>
              <th className="p-3.5">Property</th>
              <th className="p-3.5">City</th>
              <th className="p-3.5">Rent Collected</th>
              <th className="p-3.5">Expenses</th>
              <th className="p-3.5 text-right">Net Operating Surplus</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {propertyBreakdown.map((pb) => (
              <tr key={pb._id}>
                <td className="p-3.5 font-bold text-[#063B49]">{pb.name}</td>
                <td className="p-3.5 text-[#64748B]">{pb.city}</td>
                <td className="p-3.5 font-bold text-[#19B84B]">{formatINR(pb.collectedPaise)}</td>
                <td className="p-3.5 font-semibold text-[#063B49]">{formatINR(pb.expensesPaise)}</td>
                <td className="p-3.5 text-right font-bold">{formatINR(pb.surplusPaise)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function OwnerPaymentsHistoryPage() {
  const [search, setSearch] = useState('');
  const q = useQuery({ queryKey: ['owner', 'rent'], queryFn: () => ownerService.listRentAndCollections() });
  if (q.isLoading) return <PageSkeleton rows={4} />;
  const payments = (q.data?.payments || []).filter((p) => !search.trim() || [p.paymentReference, p.resident?.fullName, p.property?.name, p.method, p.status].some((v) => String(v || '').toLowerCase().includes(search.toLowerCase())));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-extrabold text-[#101820]">Payments & Transaction History</h1>
          <p className="text-xs text-[#64748B]">Online Razorpay & offline Cash/UPI receipts across all residents</p>
        </div>
        <div className="flex gap-2">
          <input type="search" placeholder="Search payment or resident..." value={search} onChange={(e) => setSearch(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white" />
          <a href={ownerService.getExportUrl('rent-collection', 'csv')} target="_blank" rel="noreferrer" className="px-3.5 py-2 rounded-xl bg-[#EAF9F6] text-[#063B49] text-xs font-bold inline-flex items-center gap-1">
            <Download className="w-3.5 h-3.5" /> CSV
          </a>
        </div>
      </div>

      <div className="hz-card overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 border-b border-slate-200 text-[#64748B] uppercase">
            <tr>
              <th className="p-3.5">Reference</th>
              <th className="p-3.5">Resident</th>
              <th className="p-3.5">Property</th>
              <th className="p-3.5">Method / Purpose</th>
              <th className="p-3.5">Amount</th>
              <th className="p-3.5">Status</th>
              <th className="p-3.5 text-right">Date</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {payments.map((p) => (
              <tr key={p._id}>
                <td className="p-3.5 font-bold text-[#063B49]">{p.paymentReference || p._id}</td>
                <td className="p-3.5">{p.resident?.fullName || 'Resident'}</td>
                <td className="p-3.5 text-[#64748B]">{p.property?.name || 'Property'}</td>
                <td className="p-3.5">{p.method} • {p.purpose}</td>
                <td className="p-3.5 font-bold text-[#19B84B]">{formatINR(p.amountPaise)}</td>
                <td className="p-3.5"><span className="px-2.5 py-0.5 rounded-full bg-[#DCFCE7] text-[#15803D] font-bold">{p.status}</span></td>
                <td className="p-3.5 text-right text-[#64748B]">{formatDateIN(p.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function OwnerStaffRolesPage() {
  const queryClient = useQueryClient();
  const q = useQuery({ queryKey: ['owner', 'staff-roles'], queryFn: ownerService.listStaffRoles });
  const saveMut = useMutation({
    mutationFn: ownerService.upsertStaffRole,
    onSuccess: () => {
      toast.success('Staff role permissions saved!');
      queryClient.invalidateQueries({ queryKey: ['owner', 'staff-roles'] });
    },
  });

  if (q.isLoading) return <PageSkeleton rows={4} />;
  const roles = q.data?.roles || [];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-heading text-2xl font-extrabold text-[#101820] flex items-center gap-2">
          <ShieldCheck className="w-6 h-6 text-[#19B84B]" /> Staff Roles & Permissions
        </h1>
        <p className="text-xs text-[#64748B]">Configure property-specific access & financial visibility across all 7 staff roles</p>
      </div>

      <div className="hz-card overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 border-b border-slate-200 text-[#64748B] uppercase">
            <tr>
              <th className="p-3.5">Role</th>
              <th className="p-3.5 text-center">Bookings</th>
              <th className="p-3.5 text-center">Residents</th>
              <th className="p-3.5 text-center">Rent</th>
              <th className="p-3.5 text-center">Food</th>
              <th className="p-3.5 text-center">Complaints</th>
              <th className="p-3.5 text-center">Financial Access</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {roles.map((r) => (
              <tr key={r._id}>
                <td className="p-3.5">
                  <div className="font-bold text-[#063B49]">{r.label}</div>
                  <div className="text-[11px] text-[#64748B]">{r.description}</div>
                </td>
                {['bookings', 'residents', 'rent', 'food', 'complaints'].map((k) => (
                  <td key={k} className="p-3.5 text-center">
                    <input
                      type="checkbox"
                      checked={Boolean(r.permissions?.[k])}
                      onChange={() => saveMut.mutate({ ...r, permissions: { ...r.permissions, [k]: !r.permissions?.[k] } })}
                      className="w-4 h-4 accent-[#19B84B] cursor-pointer"
                    />
                  </td>
                ))}
                <td className="p-3.5 text-center">
                  <input
                    type="checkbox"
                    checked={Boolean(r.financialAccess)}
                    onChange={() => saveMut.mutate({ ...r, financialAccess: !r.financialAccess })}
                    className="w-4 h-4 accent-[#007F80] cursor-pointer"
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
