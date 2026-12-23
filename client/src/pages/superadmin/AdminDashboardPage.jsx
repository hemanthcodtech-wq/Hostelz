import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  ArrowUpRight,
  BadgeCheck,
  BedDouble,
  Building2,
  CreditCard,
  FileBarChart,
  Landmark,
  MapPin,
  TrendingUp,
  UserCheck,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { adminService } from '../../services/admin.service';
import { ErrorState, PageSkeleton } from '../../components/common/StateFeedback';
import { formatDateIN, formatINR } from '../../utils/format';

export default function AdminDashboardPage() {
  const [cityFilter, setCityFilter] = useState('');
  const [dateRange, setDateRange] = useState('30D');

  const q = useQuery({
    queryKey: ['admin', 'overview', cityFilter, dateRange],
    queryFn: () => adminService.getOverview({ ...(cityFilter ? { city: cityFilter } : {}), range: dateRange }),
  });
  const ownersQ = useQuery({
    queryKey: ['admin', 'resource', 'owners'],
    queryFn: () => adminService.listResource('owners'),
    staleTime: 60000,
  });
  const customersQ = useQuery({
    queryKey: ['admin', 'resource', 'customers'],
    queryFn: () => adminService.listResource('customers'),
    staleTime: 60000,
  });

  if (q.isLoading) return <PageSkeleton rows={4} />;
  if (q.isError) return <ErrorState message="Could not load Super Admin overview." onRetry={() => q.refetch()} />;

  const m = q.data?.metrics || {};
  const bedStates = q.data?.bedBreakdown || {
    AVAILABLE: m.availableBeds ?? 0,
    HELD: 0,
    PENDING_APPROVAL: 0,
    CONFIRMED: 0,
    OCCUPIED: m.occupiedBeds ?? 0,
    BLOCKED: m.blockedBeds ?? 0,
    NOTICE_PERIOD: 0,
  };
  const series = q.data?.charts?.revenueSeries || [];
  const cohorts = q.data?.charts?.userCohorts || [
    { name: 'Customers', count: m.activeCustomers ?? 0, fill: '#008B80' },
    { name: 'Residents', count: m.activeResidents ?? 0, fill: '#006A62' },
    { name: 'Client Orgs', count: m.totalOwners ?? 0, fill: '#06281F' },
    { name: 'Verified Props', count: m.verifiedProperties ?? 0, fill: '#02D8B4' },
  ];

  const recentClients = (ownersQ.data?.items || q.data?.recentClients || []).slice(0, 5);
  const recentUsers = (customersQ.data?.items || q.data?.recentUsers || []).slice(0, 5);
  const recentActivities = q.data?.recentActivities || [];

  const cards = [
    {
      label: 'Registered Users',
      value: m.totalUsers ?? 0,
      sub: `${m.activeCustomers ?? 0} Customers • ${m.activeResidents ?? 0} Active Residents`,
      icon: Users,
      color: 'text-[#006A62]',
      bg: 'bg-[#E6F7F2]',
      to: '/admin/customers',
    },
    {
      label: 'Partner Clients & Plans',
      value: m.totalOwners ?? 0,
      sub: `${m.activeSubscriptions ?? 0} Active • ${m.expiredSubscriptions ?? 0} Expired`,
      icon: CreditCard,
      color: 'text-[#06281F]',
      bg: 'bg-[#F3FFF9]',
      to: '/admin/owners',
    },
    {
      label: 'Properties & Brands',
      value: `${m.totalProperties ?? m.verifiedProperties ?? 0} / ${m.totalBrands ?? 2}`,
      sub: `${m.verifiedProperties ?? 0} Verified • ${m.pendingVerifications ?? 0} Pending Verify`,
      icon: Building2,
      color: 'text-[#006A62]',
      bg: 'bg-[#E6F7F2]',
      to: '/admin/properties',
    },
    {
      label: 'Rooms & Bed Capacity',
      value: `${m.totalRooms ?? 0} / ${m.totalBeds ?? 0}`,
      sub: `${m.occupiedBeds ?? 0} Occupied • ${m.availableBeds ?? 0} Free • ${m.blockedBeds ?? 0} Blocked`,
      icon: BedDouble,
      color: 'text-[#006A62]',
      bg: 'bg-[#E6F7F2]',
      to: '/admin/inventory',
    },
    {
      label: 'Marketplace Bookings',
      value: m.totalMarketplaceBookings ?? 0,
      sub: `${m.pendingBookings ?? 0} Pending • Conversion ${m.bookingConversionRate ?? 0}%`,
      icon: TrendingUp,
      color: 'text-[#006A62]',
      bg: 'bg-[#E6F7F2]',
      to: '/admin/bookings',
    },
    {
      label: 'Platform Revenue & Dues',
      value: formatINR(m.monthlyPlatformRevenuePaise),
      sub: `Sub: ${formatINR(m.subscriptionRevenuePaise)} • Comm: ${formatINR(m.commissionRevenuePaise)}`,
      icon: Landmark,
      color: 'text-[#006A62]',
      bg: 'bg-[#E6F7F2]',
      to: '/admin/finance',
    },
  ];

  const bedPills = [
    { label: 'Available', val: bedStates.AVAILABLE ?? 0, cls: 'bg-[#DCFCE7] text-[#15803D]' },
    { label: 'Held', val: bedStates.HELD ?? 0, cls: 'bg-amber-50 text-amber-700' },
    { label: 'Pending', val: bedStates.PENDING_APPROVAL ?? 0, cls: 'bg-orange-50 text-orange-700' },
    { label: 'Confirmed', val: bedStates.CONFIRMED ?? 0, cls: 'bg-sky-50 text-sky-700' },
    { label: 'Occupied', val: bedStates.OCCUPIED ?? 0, cls: 'bg-[#E6F7F2] text-[#06281F]' },
    { label: 'Notice Period', val: bedStates.NOTICE_PERIOD ?? 0, cls: 'bg-purple-50 text-purple-700' },
    { label: 'Blocked', val: bedStates.BLOCKED ?? 0, cls: 'bg-slate-100 text-slate-700' },
  ];

  return (
    <div className="space-y-6">
      {/* Stitch Flagship Deep Forest Platform Governance Hero */}
      <section className="bg-[#06281F] text-white rounded-2xl sm:rounded-3xl p-5 sm:p-7 border border-[#16362C] relative overflow-hidden">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#02D8B4] block">
              PLATFORM GOVERNANCE
            </span>
            <h1 className="font-headline text-2xl sm:text-3xl font-semibold tracking-tight leading-tight">
              Marketplace health. <span className="text-[#02D8B4]">At a glance.</span>
            </h1>
            <p className="text-xs sm:text-sm text-[#ABCEC0] max-w-2xl">
              Real-time supervision across users, partner clients, properties, bed inventory, marketplace bookings &amp; finances.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#16362C] border border-[#2D4D42] text-xs">
              <MapPin className="w-3.5 h-3.5 text-[#02D8B4]" />
              <select
                aria-label="Filter dashboard by city"
                value={cityFilter}
                onChange={(e) => setCityFilter(e.target.value)}
                className="bg-transparent font-semibold text-white cursor-pointer focus:outline-none [&>option]:text-[#06281F]"
              >
                <option value="">All Cities</option>
                <option value="Hyderabad">Hyderabad</option>
                <option value="Bengaluru">Bengaluru</option>
                <option value="Chennai">Chennai</option>
              </select>
            </div>
            <select
              aria-label="Date range"
              value={dateRange}
              onChange={(e) => setDateRange(e.target.value)}
              className="px-3 py-2 rounded-xl bg-[#16362C] border border-[#2D4D42] text-xs font-semibold text-white cursor-pointer [&>option]:text-[#06281F]"
            >
              <option value="7D">Last 7 Days</option>
              <option value="30D">Last 30 Days</option>
              <option value="90D">Quarter</option>
              <option value="ALL">All Time</option>
            </select>
            <Link
              to="/admin/verifications"
              className="px-4 py-2 rounded-xl bg-[#02D8B4] hover:opacity-95 text-[#06281F] text-xs font-semibold inline-flex items-center gap-1.5 transition"
            >
              <BadgeCheck className="w-4 h-4" />
              Verify ({m.pendingVerifications ?? 0})
            </Link>
            <Link
              to="/admin/reports"
              className="px-4 py-2 rounded-xl bg-[#16362C] hover:bg-[#003732] border border-[#2D4D42] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition"
            >
              <FileBarChart className="w-4 h-4 text-[#02D8B4]" />
              Reports
            </Link>
          </div>
        </div>

        {/* Live Executive Metrics Strip inside Hero */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mt-5">
          <div className="rounded-xl bg-[#16362C] border border-[#2D4D42] p-3.5">
            <div className="flex items-center justify-between text-[11px] text-[#ABCEC0] font-medium">
              <span>Booking Conversion</span>
              <span className="text-[#02D8B4] font-semibold tabular-nums">{m.bookingConversionRate ?? 0}%</span>
            </div>
            <div className="mt-2 h-1.5 rounded-full bg-[#06281F] overflow-hidden">
              <div className="h-full rounded-full bg-[#02D8B4]" style={{ width: `${Math.min(100, m.bookingConversionRate ?? 0)}%` }} />
            </div>
            <div className="text-[11px] text-[#ABCEC0] mt-1.5 tabular-nums">{m.totalMarketplaceBookings ?? 0} total bookings</div>
          </div>

          <div className="rounded-xl bg-[#16362C] border border-[#2D4D42] p-3.5">
            <div className="flex items-center justify-between text-[11px] text-[#ABCEC0] font-medium">
              <span>Platform Occupancy</span>
              <span className="text-[#02D8B4] font-semibold tabular-nums">{m.platformOccupancyPercent ?? 0}%</span>
            </div>
            <div className="mt-2 h-1.5 rounded-full bg-[#06281F] overflow-hidden">
              <div className="h-full rounded-full bg-[#02D8B4]" style={{ width: `${Math.min(100, m.platformOccupancyPercent ?? 0)}%` }} />
            </div>
            <div className="text-[11px] text-[#ABCEC0] mt-1.5 tabular-nums">{m.occupiedBeds ?? 0}/{m.totalBeds ?? 0} beds occupied</div>
          </div>

          <div className="rounded-xl bg-[#16362C] border border-[#2D4D42] p-3.5">
            <div className="text-[11px] text-[#ABCEC0] font-medium">Outstanding Dues &amp; Refunds</div>
            <div className="font-headline text-lg font-semibold text-white mt-0.5 tabular-nums">
              {formatINR(m.outstandingCommissionsPaise)}
            </div>
            <div className="text-[11px] text-[#02D8B4] mt-0.5">
              {m.pendingSettlementsCount ?? 0} settlements • {m.pendingRefundsCount ?? 0} pending refunds
            </div>
          </div>

          <div className="rounded-xl bg-[#16362C] border border-[#2D4D42] p-3.5">
            <div className="text-[11px] text-[#ABCEC0] font-medium">Active Ecosystem</div>
            <div className="font-headline text-lg font-semibold text-white mt-0.5 tabular-nums">
              {m.totalUsers ?? 0} Users • {m.totalOwners ?? 0} Clients
            </div>
            <div className="text-[11px] text-[#ABCEC0] mt-0.5">{m.activeSubscriptions ?? 0} active partner plans</div>
          </div>
        </div>
      </section>

      {/* 6 Actionable KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <Link
              key={c.label}
              to={c.to}
              className="bg-white border border-[#DEE5E1] rounded-2xl p-4 flex items-start justify-between hover:border-[#006A62]/50 hover:shadow-sm transition group"
            >
              <div>
                <div className="text-xs font-medium text-[#52655F] flex items-center gap-1">
                  {c.label}
                  <ArrowUpRight className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 text-[#006A62] transition-opacity" />
                </div>
                <div className="font-heading text-2xl font-semibold text-[#06281F] mt-1 tabular-nums">{c.value}</div>
                <div className="text-[11px] text-[#52655F] mt-1">{c.sub}</div>
              </div>
              <div className={`w-11 h-11 rounded-2xl ${c.bg} ${c.color} flex items-center justify-center shrink-0`}>
                <Icon className="w-5 h-5" />
              </div>
            </Link>
          );
        })}
      </div>

      {/* Synchronized Bed Status Strip across Marketplace & Owner Portal */}
      <div className="bg-white border border-[#DEE5E1] rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="w-9 h-9 rounded-full bg-[#E6F7F2] text-[#006A62] flex items-center justify-center shrink-0">
            <BedDouble className="w-4 h-4" />
          </span>
          <div>
            <div className="font-heading font-semibold text-sm text-[#06281F]">Live Bed Inventory States</div>
            <div className="text-[11px] text-[#52655F]">Synchronized between Customer Marketplace &amp; Owner Portal</div>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {bedPills.map((bp) => (
            <Link
              key={bp.label}
              to="/admin/inventory"
              className={`px-3 py-1.5 rounded-full text-xs font-semibold ${bp.cls} hover:opacity-90 transition tabular-nums`}
            >
              {bp.label}: {bp.val}
            </Link>
          ))}
        </div>
      </div>

      {/* Charts Grid: Revenue Streams + Users/Clients Cohorts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-white border border-[#DEE5E1] rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-heading font-semibold text-base text-[#06281F]">Platform Revenue Streams (INR)</h2>
              <p className="text-[11px] text-[#52655F]">Partner subscription collections vs 1st-month commissions</p>
            </div>
            <Link to="/admin/finance" className="text-[11px] font-semibold text-[#006A62] hover:underline">
              Finance Dashboard →
            </Link>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={series}>
                <CartesianGrid strokeDasharray="3 3" stroke="#DEE5E1" />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#52655F' }} />
                <YAxis tick={{ fontSize: 11, fill: '#52655F' }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="subscriptionRupees" name="Plan Subscriptions (₹)" fill="#06281F" radius={[8, 8, 0, 0]} />
                <Bar dataKey="commissionRupees" name="First-Month Commissions (₹)" fill="#006A62" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-[#DEE5E1] rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-heading font-semibold text-base text-[#06281F]">Ecosystem Account Breakdown</h2>
              <p className="text-[11px] text-[#52655F]">Registered users, residents, clients &amp; internal staff</p>
            </div>
            <Link to="/admin/reports" className="text-[11px] font-semibold text-[#006A62] hover:underline">
              Full Report →
            </Link>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={cohorts} layout="vertical" margin={{ left: 12, right: 16 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#DEE5E1" />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#52655F' }} />
                <YAxis type="category" dataKey="name" width={105} tick={{ fontSize: 11, fill: '#52655F' }} />
                <Tooltip />
                <Bar dataKey="count" name="Accounts" radius={[0, 8, 8, 0]}>
                  {cohorts.map((entry, idx) => (
                    <Cell key={entry.name} fill={entry.fill || ['#008B80', '#006A62', '#06281F', '#02D8B4'][idx % 4]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Live Clients, Users & Audit Feed Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Partner Clients (Owner Organizations) */}
        <div className="bg-white border border-[#DEE5E1] rounded-2xl p-5 space-y-3.5">
          <div className="flex items-center justify-between">
            <h2 className="font-heading font-semibold text-sm text-[#06281F] flex items-center gap-1.5">
              <Building2 className="w-4 h-4 text-[#006A62]" /> Partner Clients
            </h2>
            <Link to="/admin/owners" className="text-xs font-semibold text-[#006A62] hover:underline">
              View All →
            </Link>
          </div>
          <div className="divide-y divide-[#DEE5E1]">
            {recentClients.map((org) => (
              <div key={org._id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <div className="font-semibold text-[#06281F] truncate">{org.name}</div>
                  <div className="text-[11px] text-[#52655F] truncate">
                    {org.ownerUser?.fullName || 'Owner'} • {org.city || 'India'}
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-[#E6F7F2] text-[#006A62] text-[10px] font-semibold shrink-0">
                  {org.planName || org.verificationStatus}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Registered Users */}
        <div className="bg-white border border-[#DEE5E1] rounded-2xl p-5 space-y-3.5">
          <div className="flex items-center justify-between">
            <h2 className="font-heading font-semibold text-sm text-[#06281F] flex items-center gap-1.5">
              <UserCheck className="w-4 h-4 text-[#006A62]" /> Registered Users
            </h2>
            <Link to="/admin/customers" className="text-xs font-semibold text-[#006A62] hover:underline">
              View All →
            </Link>
          </div>
          <div className="divide-y divide-[#DEE5E1]">
            {recentUsers.map((u) => (
              <div key={u._id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <div className="font-semibold text-[#06281F] truncate">{u.fullName}</div>
                  <div className="text-[11px] text-[#52655F] truncate">{u.email}</div>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-[#E6F7F2] text-[#006A62] text-[10px] font-semibold shrink-0">
                  {u.preferredCity || 'India'}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Recent Governance Activities */}
        <div className="bg-white border border-[#DEE5E1] rounded-2xl p-5 space-y-3.5">
          <div className="flex items-center justify-between">
            <h2 className="font-heading font-semibold text-sm text-[#06281F] flex items-center gap-1.5">
              <Activity className="w-4 h-4 text-[#006A62]" /> Recent Platform Activity
            </h2>
            <Link to="/admin/audit-logs" className="text-xs font-semibold text-[#006A62] hover:underline">
              Audit Logs →
            </Link>
          </div>
          <div className="divide-y divide-[#DEE5E1]">
            {recentActivities.map((act) => (
              <div key={act._id} className="py-2.5 text-xs">
                <div className="font-semibold text-[#06281F] truncate">{act.action}</div>
                <div className="text-[11px] text-[#52655F] truncate">{act.description}</div>
                <div className="text-[10px] text-[#81958E] mt-0.5">{formatDateIN(act.createdAt)}</div>
              </div>
            ))}
            {recentActivities.length === 0 && (
              <div className="py-6 text-center text-xs text-[#52655F]">All platform activity synchronized.</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
