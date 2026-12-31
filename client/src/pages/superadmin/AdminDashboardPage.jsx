import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  Activity,
  BadgeCheck,
  Building2,
  Calendar,
  ChevronRight,
  CreditCard,
  FileBarChart,
  Headphones,
  MapPin,
  MessageSquareWarning,
  Users,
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
import { ErrorState, PageSkeleton } from '../../components/common/StateFeedback';
import {
  AdminSheet,
  AdminStatusBadge,
} from '../../components/superadmin/SuperAdminStitchUI';
import { formatDateIN, formatINR, getErrorMessage } from '../../utils/format';

const STAT_NOTES = {
  views: 'Listing views count property card impressions and detail opens across the marketplace.',
  leads: 'Leads include booking inquiries and prospective owner leads recorded in the period.',
  holds: 'Requests & holds cover pending booking approvals and beds currently locked on hold.',
  confirmed: 'Confirmed stays reflect marketplace bookings verified, checked in, or completed.',
};

export default function AdminDashboardPage() {
  const [cityFilter, setCityFilter] = useState('');
  const [dateRange, setDateRange] = useState('30D');
  const [selectedStat, setSelectedStat] = useState('views');
  const [triageKey, setTriageKey] = useState(null);
  const [autopayOpen, setAutopayOpen] = useState(false);
  const [remindedIds, setRemindedIds] = useState({});

  const q = useQuery({
    queryKey: ['admin', 'overview', cityFilter, dateRange],
    queryFn: () =>
      adminService.getOverview({
        ...(cityFilter ? { city: cityFilter } : {}),
        range: dateRange,
      }),
  });

  const remindMut = useMutation({
    mutationFn: (entry) =>
      adminService.sendDirectNotice({
        organizationId: entry.orgId,
        userId: entry.ownerUserId,
        type: 'SUBSCRIPTION',
        title: 'Set up AutoPay for your Hostelzzz plan',
        message: `Please enable AutoPay for ${entry.orgName} (${entry.planName}) to keep your listings uninterrupted.`,
      }),
    onSuccess: (_, entry) => {
      setRemindedIds((prev) => ({ ...prev, [entry.subscriptionId]: true }));
      toast.success(`AutoPay setup reminder sent to ${entry.orgName}`);
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  if (q.isLoading) return <PageSkeleton rows={4} />;
  if (q.isError) {
    return (
      <ErrorState
        message="Could not load Super Admin overview."
        onRetry={() => q.refetch()}
      />
    );
  }

  const m = q.data?.metrics || {};
  const triage = q.data?.triage || {
    propertiesToVerify: m.pendingVerifications ?? 0,
    ownerKycPending: 0,
    autopayFailed: 0,
    supportTicketsOpen: 0,
    escalatedReports: 0,
  };
  const triagePreviews = q.data?.triagePreviews || {};
  const planBreakdown = q.data?.planBreakdown || [
    { tier: 'Start', count: 0 },
    { tier: 'Plus', count: 0 },
    { tier: 'Pro', count: 0 },
    { tier: 'Elite', count: 0 },
  ];
  const mostPopularPlan = q.data?.mostPopularPlan || m.mostPopularPlan || 'Start';
  const payingOwnersCount = q.data?.payingOwnersCount ?? m.payingOwnersCount ?? 0;
  const freePeriodOwnersCount = q.data?.freePeriodOwnersCount ?? m.freePeriodOwnersCount ?? 0;
  const paidOwnersCount = q.data?.paidOwnersCount ?? (payingOwnersCount + freePeriodOwnersCount);
  const autopayActiveCount = q.data?.autopayActiveCount ?? 0;
  const autopayMissing = q.data?.autopayMissing || [];
  const hostelsPerOwner = q.data?.hostelsPerOwner || [];
  const areaBreakdown = q.data?.areaBreakdown || [];
  const ownerValue = q.data?.ownerValue || {
    listingViews: 0,
    leadsCount: 0,
    customerLeadsCount: 0,
    ownerOnboardingLeadsCount: 0,
    requestsAndHolds: m.pendingBookings ?? 0,
    confirmedStays: 0,
  };
  const cities = q.data?.cities || [];
  const series = q.data?.charts?.revenueSeries || [];
  const recentActivities = q.data?.recentActivities || [];

  const totalTriage =
    (triage.propertiesToVerify ?? 0) +
    (triage.ownerKycPending ?? 0) +
    (triage.autopayFailed ?? 0) +
    (triage.supportTicketsOpen ?? 0) +
    (triage.escalatedReports ?? 0);

  const triageRows = [
    {
      key: 'verify',
      label: 'Properties to verify',
      count: triage.propertiesToVerify ?? 0,
      icon: BadgeCheck,
      tone: 'warning',
      href: '/admin/verifications',
      subtitle: 'Next property awaiting review',
    },
    {
      key: 'kyc',
      label: 'Owner KYC pending',
      count: triage.ownerKycPending ?? 0,
      icon: Building2,
      tone: 'warning',
      href: '/admin/owners',
      subtitle: 'Identity & compliance check',
    },
    {
      key: 'autopay',
      label: 'AutoPay failed',
      count: triage.autopayFailed ?? 0,
      icon: CreditCard,
      tone: 'error',
      href: '/admin/subscriptions',
      subtitle: 'Subscription mandate attention',
    },
    {
      key: 'tickets',
      label: 'Support tickets open',
      count: triage.supportTicketsOpen ?? 0,
      icon: Headphones,
      tone: 'warning',
      href: '/admin/support',
      subtitle: 'Oldest open support request',
    },
    {
      key: 'moderation',
      label: 'Escalated reports',
      count: triage.escalatedReports ?? 0,
      icon: MessageSquareWarning,
      tone: 'error',
      href: '/admin/community-moderation',
      subtitle: 'Reported community messages',
    },
  ];

  const activeTriageRow = triageRows.find((r) => r.key === triageKey);
  const activeTriagePreview = triageKey ? triagePreviews[triageKey] : null;
  const pilotTarget = 50;
  const onboardedOwners = m.totalOwners ?? 0;
  const pilotPct = Math.min(100, Math.round((onboardedOwners / pilotTarget) * 100));

  const valueTiles = [
    { key: 'views', label: 'Listing views', value: ownerValue.listingViews ?? 0 },
    { key: 'leads', label: 'Customer leads', value: ownerValue.customerLeadsCount ?? ownerValue.leadsCount ?? 0 },
    { key: 'holds', label: 'Requests & holds', value: ownerValue.requestsAndHolds ?? 0 },
    { key: 'confirmed', label: 'Confirmed', value: ownerValue.confirmedStays ?? 0 },
  ];

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Stitch Filter & Quick Actions Header */}
      <section className="bg-[#06281F] text-white rounded-2xl p-4 sm:p-6 border border-[#153D32] flex flex-col gap-4">
        <div className="hidden md:flex items-start justify-between gap-4">
          <div className="space-y-1">
            <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#02D8B4] block">
              Platform governance
            </span>
            <h1 className="font-heading text-2xl sm:text-3xl font-semibold tracking-tight leading-tight">
              Marketplace health. <span className="text-[#02D8B4]">At a glance.</span>
            </h1>
            <p className="text-sm text-[#C4DDD6] max-w-2xl">
              Live oversight across owner onboarding, verifications, billing health, and resident activity.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Link
              to="/admin/verifications"
              className="min-h-[42px] px-4 rounded-xl bg-[#02D8B4] hover:opacity-95 text-[#06281F] text-xs font-semibold inline-flex items-center gap-1.5 transition"
            >
              <BadgeCheck className="w-4 h-4" />
              Verify ({triage.propertiesToVerify ?? 0})
            </Link>
            <Link
              to="/admin/reports"
              className="min-h-[42px] px-4 rounded-xl bg-[#153D32] hover:bg-[#003732] border border-[#31574B] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition"
            >
              <FileBarChart className="w-4 h-4 text-[#02D8B4]" />
              Reports
            </Link>
          </div>
        </div>

        {/* City & Date Range Chips */}
        <div className="flex flex-wrap items-center gap-2.5">
          <label className="min-h-[40px] px-3.5 rounded-full bg-[#153D32] border border-[#31574B] text-white inline-flex items-center gap-2 text-xs font-medium cursor-pointer">
            <MapPin className="w-3.5 h-3.5 text-[#02D8B4] shrink-0" />
            <select
              aria-label="Filter dashboard by city"
              value={cityFilter}
              onChange={(e) => setCityFilter(e.target.value)}
              className="bg-transparent text-white font-medium focus:outline-none cursor-pointer [&>option]:text-[#06281F]"
            >
              <option value="">All cities</option>
              {cities.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>

          <label className="min-h-[40px] px-3.5 rounded-full bg-[#153D32] border border-[#31574B] text-white inline-flex items-center gap-2 text-xs font-medium cursor-pointer">
            <Calendar className="w-3.5 h-3.5 text-[#02D8B4] shrink-0" />
            <select
              aria-label="Date range"
              value={dateRange}
              onChange={(e) => setDateRange(e.target.value)}
              className="bg-transparent text-white font-medium focus:outline-none cursor-pointer [&>option]:text-[#06281F]"
            >
              <option value="30D">Last 30 days</option>
              <option value="7D">Last 7 days</option>
              <option value="MONTH">This month</option>
              <option value="90D">Quarter</option>
              <option value="ALL">All time</option>
            </select>
          </label>

          <span className="ml-auto hidden sm:inline-flex items-center gap-1.5 text-xs text-[#C4DDD6] tabular-nums">
            Occupancy <strong className="text-[#02D8B4]">{m.platformOccupancyPercent ?? 0}%</strong>
            <span aria-hidden="true">·</span>
            Conversion <strong className="text-[#02D8B4]">{m.bookingConversionRate ?? 0}%</strong>
          </span>
        </div>
      </section>

      {/* Separate Platform Counts Strip */}
      <section aria-label="Platform counts" className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
        {[
          { label: 'Customers', value: m.activeCustomers ?? 0, to: '/admin/customers' },
          { label: 'Owners', value: m.totalOwners ?? 0, to: '/admin/owners' },
          { label: 'Total hostels', value: m.totalProperties ?? 0, to: '/admin/properties' },
          { label: 'Live hostels', value: m.liveProperties ?? m.verifiedProperties ?? 0, to: '/admin/properties' },
          {
            label: 'Total beds (all)',
            sub: 'Includes live & pending',
            value: m.totalBeds ?? 0,
            to: '/admin/inventory',
            spanFullMobile: true,
          },
        ].map((item) => (
          <Link
            key={item.label}
            to={item.to}
            className={`bg-white border border-[#DEE5E1] hover:border-[#006A62] rounded-2xl p-3.5 transition ${
              item.spanFullMobile ? 'col-span-2 sm:col-span-1' : ''
            }`}
          >
            <div className="text-[11px] text-[#52655F]">{item.label}</div>
            <div className="font-heading text-2xl font-bold text-[#06281F] tabular-nums mt-0.5">
              {Number(item.value || 0).toLocaleString('en-IN')}
            </div>
            {item.sub && <div className="text-[10px] text-[#52655F] mt-0.5">{item.sub}</div>}
          </Link>
        ))}
      </section>

      {/* Main Responsive Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5">
        {/* Needs Action Card */}
        <section className="lg:col-span-5 bg-white border border-[#DEE5E1] rounded-2xl p-4 sm:p-5 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-heading text-base font-semibold text-[#06281F]">
              Needs action
            </h2>
            <AdminStatusBadge tone={totalTriage > 0 ? 'warning' : 'mint'}>
              {totalTriage} {totalTriage === 1 ? 'item' : 'items'}
            </AdminStatusBadge>
          </div>

          <div className="flex flex-col gap-2">
            {triageRows.map((row) => {
              const Icon = row.icon;
              const hasItems = row.count > 0;
              const bgClass = !hasItems
                ? 'bg-[#F8FAF9] border border-[#DEE5E1]'
                : row.tone === 'error'
                  ? 'bg-[#FCEDEA] border border-[#FCEDEA]'
                  : 'bg-[#FFF4DB] border border-[#FFF4DB]';
              const inkClass = !hasItems
                ? 'text-[#52655F]'
                : row.tone === 'error'
                  ? 'text-[#B42318]'
                  : 'text-[#79510E]';

              return (
                <button
                  key={row.key}
                  type="button"
                  onClick={() => setTriageKey(row.key)}
                  className={`w-full min-h-[48px] px-3.5 py-2.5 rounded-lg flex items-center justify-between gap-3 text-left transition-opacity hover:opacity-90 cursor-pointer ${bgClass}`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon className={`w-4 h-4 shrink-0 ${inkClass}`} strokeWidth={1.9} />
                    <span className={`text-sm font-medium truncate ${inkClass}`}>
                      {row.label}
                    </span>
                  </span>
                  <span className="flex items-center gap-1.5 shrink-0">
                    <span className={`text-sm font-bold tabular-nums ${inkClass}`}>
                      {row.count}
                    </span>
                    <ChevronRight className={`w-4 h-4 ${inkClass}`} />
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Rollout Progress + Expected Monthly Revenue Column */}
        <div className="lg:col-span-7 flex flex-col gap-4 sm:gap-5">
          {/* Growth / Rollout Progress Card */}
          <section className="bg-white border border-[#DEE5E1] rounded-2xl p-4 sm:p-5 flex flex-col gap-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-xs font-medium text-[#52655F]">
                  {cityFilter ? `${cityFilter} rollout` : 'Platform rollout'}
                </div>
                <h2 className="font-heading text-lg font-semibold text-[#06281F] mt-0.5 tabular-nums">
                  {onboardedOwners} of {pilotTarget} owners
                </h2>
              </div>
              <Link
                to="/admin/leads"
                className="text-xs font-semibold text-[#006A62] hover:underline shrink-0"
              >
                Leads →
              </Link>
            </div>

            <div className="h-2.5 rounded-full bg-[#E6F7F2] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#006A62] transition-all"
                style={{ width: `${pilotPct}%` }}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#52655F] tabular-nums">
              <span>
                <strong className="text-[#06281F]">{m.liveProperties ?? m.verifiedProperties ?? 0}</strong> of{' '}
                <strong className="text-[#06281F]">{m.totalProperties ?? 0}</strong> hostels live ·{' '}
                <strong className="text-[#06281F]">{m.totalBeds ?? 0}</strong> beds
              </span>
              <span className="text-[#006A62] font-medium">
                {triage.openLeads ?? 0} owner onboarding leads
              </span>
            </div>
          </section>

          {/* Real Plan Billing Card (Paying vs Free Period separated) */}
          <section className="bg-white border border-[#DEE5E1] rounded-2xl p-4 sm:p-5 flex flex-col gap-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-[#52655F]">
                  Plan money really collected (free-period owners excluded)
                </p>
                <div className="font-heading text-2xl sm:text-[26px] font-bold text-[#006A62] mt-0.5 tabular-nums">
                  {formatINR(m.planRevenueThisMonthPaise ?? 0)}{' '}
                  <span className="text-xs font-normal text-[#52655F]">
                    this month · {formatINR(m.planRevenueTotalPaise ?? m.subscriptionRevenuePaise ?? 0)} total
                  </span>
                </div>
              </div>
              <Link
                to="/admin/expenses"
                className="text-xs font-semibold text-[#006A62] hover:underline shrink-0"
              >
                Expenses &amp; profit →
              </Link>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs tabular-nums">
              <div className="rounded-xl bg-[#E6F7F2] p-2.5">
                <div className="text-[11px] text-[#52655F]">Paid invoices</div>
                <div className="font-heading text-lg font-bold text-[#006A62]">{payingOwnersCount}</div>
              </div>
              <div className="rounded-xl bg-[#FFF4DB] p-2.5">
                <div className="text-[11px] text-[#79510E]">In free period</div>
                <div className="font-heading text-lg font-bold text-[#79510E]">{freePeriodOwnersCount}</div>
              </div>
              <div className="rounded-xl bg-[#F8FAF9] border border-[#DEE5E1] p-2.5">
                <div className="text-[11px] text-[#52655F]">Ending 30d / 7d</div>
                <div className="font-heading text-lg font-bold text-[#06281F]">
                  {m.freePeriodEndingIn30d ?? 0} / {m.freePeriodEndingIn7d ?? 0}
                </div>
              </div>
              <div className="rounded-xl bg-[#F8FAF9] border border-[#DEE5E1] p-2.5">
                <div className="text-[11px] text-[#52655F]">Free→paid · Cancelled</div>
                <div className="font-heading text-lg font-bold text-[#06281F]">
                  {m.freeToPaidConversionPercent ?? 0}% · {m.cancelledPlansCount ?? 0}
                </div>
              </div>
            </div>

            {/* Tappable Plan Breakdown Pills */}
            <div className="flex flex-wrap items-center gap-2">
              {planBreakdown.map((item) => (
                <Link
                  key={item.tier}
                  to="/admin/subscriptions"
                  className={`min-h-[36px] px-3 rounded-full border text-xs font-medium inline-flex items-center gap-1.5 transition tabular-nums ${
                    item.tier === mostPopularPlan
                      ? 'bg-[#06281F] border-[#06281F] text-white'
                      : 'bg-[#E6F7F2] border-[#D2E7DF] text-[#06281F] hover:border-[#006A62]'
                  }`}
                >
                  <span>{item.tier}</span>
                  <strong className={item.tier === mostPopularPlan ? 'text-[#02D8B4]' : 'text-[#006A62]'}>
                    {item.count}
                  </strong>
                  {item.tier === mostPopularPlan && (
                    <span className="text-[10px] text-[#02D8B4]">Most popular</span>
                  )}
                </Link>
              ))}
            </div>

            {/* AutoPay Coverage Row */}
            <div className="pt-3 border-t border-[#DEE5E1] flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-[#52655F] tabular-nums">
                AutoPay active{' '}
                <strong className="text-[#06281F]">
                  {autopayActiveCount} of {paidOwnersCount}
                </strong>{' '}
                paid-plan owners (incl. free period)
              </span>
              {autopayMissing.length > 0 ? (
                <button
                  type="button"
                  onClick={() => setAutopayOpen(true)}
                  className="text-xs font-semibold text-[#B42318] hover:underline cursor-pointer tabular-nums"
                >
                  {autopayMissing.length} missing →
                </button>
              ) : (
                <span className="text-xs font-medium text-[#006B58]">All covered</span>
              )}
            </div>
          </section>
        </div>

        {/* Owner Value (2x2 Tappable Conversion Tiles) */}
        <section className="lg:col-span-5 bg-white border border-[#DEE5E1] rounded-2xl p-4 sm:p-5 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-heading text-base font-semibold text-[#06281F]">
              Owner value
            </h2>
            <span className="text-xs text-[#52655F]">
              {dateRange === '7D'
                ? '7 days'
                : dateRange === 'MONTH'
                  ? 'This month'
                  : dateRange === '90D'
                    ? '90 days'
                    : dateRange === 'ALL'
                      ? 'All time'
                      : '30 days'}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {valueTiles.map((tile) => {
              const active = selectedStat === tile.key;
              return (
                <button
                  key={tile.key}
                  type="button"
                  onClick={() => setSelectedStat(tile.key)}
                  className={`text-left rounded-xl p-3.5 border transition-colors cursor-pointer flex flex-col gap-1 ${
                    active
                      ? 'bg-[#E6F7F2] border-[#006A62]'
                      : 'bg-[#F8FAF9] border-[#DEE5E1] hover:border-[#006A62]'
                  }`}
                >
                  <span className="text-xs text-[#52655F]">{tile.label}</span>
                  <span className="font-heading text-2xl font-bold text-[#06281F] tabular-nums">
                    {Number(tile.value || 0).toLocaleString('en-IN')}
                  </span>
                </button>
              );
            })}
          </div>

          <p className="text-xs text-[#52655F] leading-relaxed">
            {STAT_NOTES[selectedStat]}
          </p>
        </section>

        {/* Platform Revenue Chart (Desktop & Tablet) */}
        <section className="lg:col-span-7 bg-white border border-[#DEE5E1] rounded-2xl p-4 sm:p-5 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-heading text-base font-semibold text-[#06281F]">
                Plan revenue vs expenses
              </h2>
              <p className="text-xs text-[#52655F]">
                Real plan collections vs Hostelzzz operating costs (INR)
              </p>
            </div>
            <Link
              to="/admin/expenses"
              className="text-xs font-semibold text-[#006A62] hover:underline shrink-0"
            >
              Expenses &amp; profit →
            </Link>
          </div>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={series}>
                <CartesianGrid strokeDasharray="3 3" stroke="#DEE5E1" />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#52655F' }} />
                <YAxis tick={{ fontSize: 11, fill: '#52655F' }} />
                <Tooltip />
                <Legend />
                <Bar
                  dataKey="subscriptionRupees"
                  name="Plan collected (₹)"
                  fill="#006A62"
                  radius={[6, 6, 0, 0]}
                />
                <Bar
                  dataKey="expensesRupees"
                  name="Expenses (₹)"
                  fill="#06281F"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Hostels per Owner + Hostels & Leads by Area */}
        <section className="lg:col-span-6 bg-white border border-[#DEE5E1] rounded-2xl p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-heading text-base font-semibold text-[#06281F]">Hostels per owner</h2>
            <Link to="/admin/owners" className="text-xs font-semibold text-[#006A62] hover:underline">
              All owners →
            </Link>
          </div>
          {hostelsPerOwner.length === 0 ? (
            <p className="text-xs text-[#52655F] py-3">No owners onboarded yet.</p>
          ) : (
            <div className="divide-y divide-[#DEE5E1] text-xs">
              {hostelsPerOwner.slice(0, 6).map((row) => (
                <div key={row.organizationId} className="py-2 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-semibold text-[#06281F] truncate">{row.ownerName}</div>
                    <div className="text-[#52655F] truncate">{row.organizationName} · {row.city}</div>
                  </div>
                  <div className="text-right shrink-0 tabular-nums">
                    <div className="font-semibold text-[#006A62]">
                      {row.liveHostels}/{row.totalHostels} live
                    </div>
                    <div className="text-[#52655F]">{row.totalBeds} beds</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="lg:col-span-6 bg-white border border-[#DEE5E1] rounded-2xl p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-heading text-base font-semibold text-[#06281F]">Hostels &amp; leads by area</h2>
            <Link to="/admin/properties" className="text-xs font-semibold text-[#006A62] hover:underline">
              Properties →
            </Link>
          </div>
          {areaBreakdown.length === 0 ? (
            <p className="text-xs text-[#52655F] py-3">No areas recorded yet.</p>
          ) : (
            <div className="divide-y divide-[#DEE5E1] text-xs">
              {areaBreakdown.slice(0, 6).map((row) => (
                <div key={`${row.city}-${row.locality}`} className="py-2 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-semibold text-[#06281F] truncate">{row.locality}</div>
                    <div className="text-[#52655F] truncate">{row.city}</div>
                  </div>
                  <div className="text-right shrink-0 tabular-nums">
                    <div className="font-semibold text-[#06281F]">
                      {row.hostelsCount} hostel{row.hostelsCount === 1 ? '' : 's'} ({row.liveHostelsCount} live)
                    </div>
                    <div className="text-[#006A62]">{row.leadsCount} leads</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Users Summary Card */}
        <section className="lg:col-span-5 bg-white border border-[#DEE5E1] rounded-2xl p-4 sm:p-5 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-heading text-base font-semibold text-[#06281F] flex items-center gap-2">
              <Users className="w-4 h-4 text-[#008B80]" />
              Users
            </h2>
            <Link
              to="/admin/customers"
              className="text-xs font-semibold text-[#006A62] hover:underline"
            >
              View users →
            </Link>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Link
              to="/admin/customers"
              className="rounded-xl bg-[#F8FAF9] border border-[#DEE5E1] hover:border-[#006A62] p-3.5 transition"
            >
              <div className="text-xs text-[#52655F]">Customers</div>
              <div className="font-heading text-2xl font-bold text-[#06281F] mt-0.5 tabular-nums">
                {m.activeCustomers ?? 0}
              </div>
            </Link>
            <Link
              to="/admin/residents"
              className="rounded-xl bg-[#E6F7F2] border border-[#D2E7DF] hover:border-[#006A62] p-3.5 transition"
            >
              <div className="text-xs text-[#006A62]">Active residents</div>
              <div className="font-heading text-2xl font-bold text-[#06281F] mt-0.5 tabular-nums">
                {m.activeResidents ?? 0}
              </div>
            </Link>
          </div>
        </section>

        {/* Recent Activity Card */}
        <section className="lg:col-span-7 bg-white border border-[#DEE5E1] rounded-2xl p-4 sm:p-5 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-heading text-base font-semibold text-[#06281F] flex items-center gap-2">
              <Activity className="w-4 h-4 text-[#008B80]" />
              Recent activity
            </h2>
            <Link
              to="/admin/audit-logs"
              className="text-xs font-semibold text-[#006A62] hover:underline"
            >
              Audit log →
            </Link>
          </div>

          <div className="divide-y divide-[#DEE5E1]">
            {recentActivities.map((act) => (
              <div
                key={act._id}
                className="py-2.5 flex items-start justify-between gap-3 text-xs"
              >
                <div className="min-w-0">
                  <div className="font-medium text-[#06281F] truncate">
                    {act.description || act.action}
                  </div>
                  <div className="text-[#52655F] truncate mt-0.5">
                    {act.actor?.fullName || act.actorEmail || act.resourceType || 'System'}
                  </div>
                </div>
                <span className="text-[#52655F] shrink-0 tabular-nums">
                  {formatDateIN(act.createdAt)}
                </span>
              </div>
            ))}
            {recentActivities.length === 0 && (
              <div className="py-6 text-center text-xs text-[#52655F]">
                All platform events are synchronized.
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Quick Triage Sheet */}
      <AdminSheet
        open={Boolean(triageKey && activeTriageRow)}
        onClose={() => setTriageKey(null)}
        title={activeTriageRow?.label || 'Queue item'}
        subtitle={activeTriageRow?.subtitle || ''}
        maxWidth="max-w-md"
      >
        <div className="flex flex-col gap-4">
          {activeTriageRow && activeTriageRow.count > 0 ? (
            <div className="p-4 rounded-xl bg-[#F8FAF9] border border-[#DEE5E1] flex flex-col gap-1">
              <div className="text-sm font-semibold text-[#06281F]">
                {activeTriagePreview?.title || `${activeTriageRow.count} pending item(s)`}
              </div>
              <div className="text-xs text-[#52655F]">
                {activeTriagePreview?.meta || 'Open the queue to review and take action.'}
              </div>
            </div>
          ) : (
            <div className="p-4 rounded-xl bg-[#E6F7F2] border border-[#D2E7DF] text-sm text-[#06281F]">
              Queue is clear — nothing needs action here right now.
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-2">
            <Link
              to={activeTriagePreview?.href || activeTriageRow?.href || '/admin/dashboard'}
              onClick={() => setTriageKey(null)}
              className="flex-1 min-h-[44px] px-4 rounded-lg bg-[#006A62] text-white text-sm font-medium inline-flex items-center justify-center hover:bg-[#005142] transition"
            >
              Open queue →
            </Link>
            <button
              type="button"
              onClick={() => setTriageKey(null)}
              className="min-h-[44px] px-4 rounded-lg border border-[#DEE5E1] bg-white text-[#06281F] text-sm font-medium hover:bg-[#F8FAF9] cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      </AdminSheet>

      {/* AutoPay Missing Sheet */}
      <AdminSheet
        open={autopayOpen}
        onClose={() => setAutopayOpen(false)}
        title="AutoPay missing"
        subtitle={`${autopayMissing.length} paid owner${autopayMissing.length === 1 ? '' : 's'} haven't linked AutoPay yet`}
        maxWidth="max-w-md"
      >
        <div className="flex flex-col gap-3">
          {autopayMissing.map((entry) => {
            const sent = Boolean(remindedIds[entry.subscriptionId]);
            return (
              <div
                key={entry.subscriptionId}
                className="p-3.5 rounded-xl bg-[#F8FAF9] border border-[#DEE5E1] flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[#06281F] truncate">
                    {entry.ownerName} · {entry.orgName}
                  </div>
                  <div className="text-xs text-[#52655F] truncate mt-0.5 tabular-nums">
                    {entry.planName} · {formatINR(entry.monthlyPaise)}/mo
                    {entry.periodEnd ? ` · Ends ${formatDateIN(entry.periodEnd)}` : ''}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={sent || remindMut.isPending}
                  onClick={() => remindMut.mutate(entry)}
                  className={`min-h-[36px] px-3 rounded-lg text-xs font-medium shrink-0 transition cursor-pointer ${
                    sent
                      ? 'bg-white border border-[#DEE5E1] text-[#52655F]'
                      : 'bg-[#006A62] text-white hover:bg-[#005142]'
                  }`}
                >
                  {sent ? 'Sent' : 'Remind'}
                </button>
              </div>
            );
          })}
          <Link
            to="/admin/subscriptions"
            onClick={() => setAutopayOpen(false)}
            className="text-xs font-semibold text-[#006A62] hover:underline text-center pt-1"
          >
            View all subscriptions →
          </Link>
        </div>
      </AdminSheet>
    </div>
  );
}
