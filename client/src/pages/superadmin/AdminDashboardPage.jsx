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
  ShieldCheck,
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
      color: 'text-[#008B80]',
      bg: 'bg-[#E6F7F2]',
      to: '/admin/customers',
    },
    {
      label: 'Partner Clients & Plans',
      value: m.totalOwners ?? 0,
      sub: `${m.activeSubscriptions ?? 0} Active • ${m.expiredSubscriptions ?? 0} Expired`,
      icon: CreditCard,
      color: 'text-[#06281F]',
      bg: 'bg-slate-100',
      to: '/admin/owners',
    },
    {
      label: 'Properties & Brands',
      value: `${m.totalProperties ?? m.verifiedProperties ?? 0} / ${m.totalBrands ?? 2}`,
      sub: `${m.verifiedProperties ?? 0} Verified • ${m.pendingVerifications ?? 0} Pending Verify`,
      icon: Building2,
      color: 'text-[#006A62]',
      bg: 'bg-[#DCFCE7]',
      to: '/admin/properties',
    },
    {
      label: 'Rooms & Bed Capacity',
      value: `${m.totalRooms ?? 0} / ${m.totalBeds ?? 0}`,
      sub: `${m.occupiedBeds ?? 0} Occupied • ${m.availableBeds ?? 0} Free • ${m.blockedBeds ?? 0} Blocked`,
      icon: BedDouble,
      color: 'text-[#008B80]',
      bg: 'bg-[#E6F7F2]',
      to: '/admin/inventory',
    },
    {
      label: 'Marketplace Bookings',
      value: m.totalMarketplaceBookings ?? 0,
      sub: `${m.pendingBookings ?? 0} Pending • Conversion ${m.bookingConversionRate ?? 0}%`,
      icon: TrendingUp,
      color: 'text-sky-600',
      bg: 'bg-sky-50',
      to: '/admin/bookings',
    },
    {
      label: 'Platform Revenue & Dues',
      value: formatINR(m.monthlyPlatformRevenuePaise),
      sub: `Sub: ${formatINR(m.subscriptionRevenuePaise)} • Comm: ${formatINR(m.commissionRevenuePaise)}`,
      icon: Landmark,
      color: 'text-[#006A62]',
      bg: 'bg-[#DCFCE7]',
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
      {/* Executive Forest-Teal Platform Hero */}
      <section
        className="rounded-[24px] text-white p-5 sm:p-7 relative overflow-hidden shadow-md"
        style={{
          background: 'linear-gradient(135deg, #06281F 0%, #06281F 55%, #006A62 100%)',
        }}
      >
        <svg
          viewBox="0 0 600 180"
          preserveAspectRatio="none"
          aria-hidden="true"
          className="absolute inset-0 w-full h-full pointer-events-none opacity-35"
        >
          <path d="M360 0 C430 45, 490 95, 600 40 L600 180 L280 180 C340 120, 390 60, 360 0 Z" fill="#02D8B4" />
          <path d="M430 180 C470 110, 520 85, 600 100 L600 180 Z" fill="#006A62" fillOpacity="0.65" />
        </svg>

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 border border-white/20 text-[11px] font-bold text-[#A7F3D0]">
              <ShieldCheck className="w-3.5 h-3.5 text-[#006A62]" />
              Central Governance & Platform Control
            </span>
            <h1 className="font-heading text-2xl sm:text-3xl font-extrabold tracking-tight">
              Platform Executive Overview
            </h1>
            <p className="text-xs sm:text-sm text-white/80 max-w-2xl">
              Real-time supervision across users, partner clients, properties, bed inventory, marketplace bookings & finances.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 border border-white/20 text-xs">
              <MapPin className="w-3.5 h-3.5 text-[#A3E635]" />
              <select
                aria-label="Filter dashboard by city"
                value={cityFilter}
                onChange={(e) => setCityFilter(e.target.value)}
                className="bg-transparent font-semibold text-white cursor-pointer focus:outline-none [&>option]:text-[#101820]"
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
              className="px-3 py-2 rounded-xl bg-white/10 border border-white/20 text-xs font-semibold text-white cursor-pointer [&>option]:text-[#101820]"
            >
              <option value="7D">Last 7 Days</option>
              <option value="30D">Last 30 Days</option>
              <option value="90D">Quarter</option>
              <option value="ALL">All Time</option>
            </select>
            <Link
              to="/admin/verifications"
              className="px-4 py-2 rounded-xl bg-white text-[#06281F] hover:bg-[#E6F7F2] text-xs font-bold inline-flex items-center gap-1.5 shadow-sm transition"
            >
              <BadgeCheck className="w-4 h-4 text-[#006A62]" />
              Verify ({m.pendingVerifications ?? 0})
            </Link>
            <Link
              to="/admin/reports"
              className="px-4 py-2 rounded-xl hz-primary-gradient text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-sm transition"
            >
              <FileBarChart className="w-4 h-4" />
              Reports
            </Link>
          </div>
        </div>

        {/* Live Executive Metrics Strip inside Hero */}
        <div className="relative z-10 grid grid-cols-2 lg:grid-cols-4 gap-3 mt-5">
          <div className="rounded-2xl bg-white/10 border border-white/15 backdrop-blur-xs p-3.5">
            <div className="flex items-center justify-between text-[11px] text-white/75 font-semibold">
              <span>Booking Conversion</span>
              <span className="text-[#A3E635] font-bold">{m.bookingConversionRate ?? 0}%</span>
            </div>
            <div className="mt-2 h-2 rounded-full bg-white/15 overflow-hidden">
              <div className="h-full rounded-full bg-[#006A62]" style={{ width: `${Math.min(100, m.bookingConversionRate ?? 0)}%` }} />
            </div>
            <div className="text-[11px] text-white/70 mt-1.5">{m.totalMarketplaceBookings ?? 0} total bookings</div>
          </div>

          <div className="rounded-2xl bg-white/10 border border-white/15 backdrop-blur-xs p-3.5">
            <div className="flex items-center justify-between text-[11px] text-white/75 font-semibold">
              <span>Platform Occupancy</span>
              <span className="text-[#02D8B4] font-bold">{m.platformOccupancyPercent ?? 0}%</span>
            </div>
            <div className="mt-2 h-2 rounded-full bg-white/15 overflow-hidden">
              <div className="h-full rounded-full bg-[#02D8B4]" style={{ width: `${Math.min(100, m.platformOccupancyPercent ?? 0)}%` }} />
            </div>
            <div className="text-[11px] text-white/70 mt-1.5">{m.occupiedBeds ?? 0}/{m.totalBeds ?? 0} beds occupied</div>
          </div>

          <div className="rounded-2xl bg-white/10 border border-white/15 backdrop-blur-xs p-3.5">
            <div className="text-[11px] text-white/75 font-semibold">Outstanding Dues & Refunds</div>
            <div className="font-heading text-lg font-extrabold text-white mt-0.5">
              {formatINR(m.outstandingCommissionsPaise)}
            </div>
            <div className="text-[10px] text-[#A7F3D0] mt-0.5">
              {m.pendingSettlementsCount ?? 0} settlements • {m.pendingRefundsCount ?? 0} pending refunds
            </div>
          </div>

          <div className="rounded-2xl bg-white/10 border border-white/15 backdrop-blur-xs p-3.5">
            <div className="text-[11px] text-white/75 font-semibold">Active Ecosystem</div>
            <div className="font-heading text-lg font-extrabold text-white mt-0.5">
              {m.totalUsers ?? 0} Users • {m.totalOwners ?? 0} Clients
            </div>
            <div className="text-[10px] text-white/70 mt-0.5">{m.activeSubscriptions ?? 0} active partner plans</div>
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
              className="hz-card p-4 flex items-start justify-between hover:shadow-md hover:-translate-y-0.5 transition group"
            >
              <div>
                <div className="text-xs font-semibold text-[#64748B] flex items-center gap-1">
                  {c.label}
                  <ArrowUpRight className="w-3 h-3 opacity-0 group-hover:opacity-100 text-[#008B80] transition-opacity" />
                </div>
                <div className="font-heading text-2xl font-extrabold text-[#101820] mt-1">{c.value}</div>
                <div className="text-[11px] text-[#64748B] mt-1">{c.sub}</div>
              </div>
              <div className={`w-11 h-11 rounded-2xl ${c.bg} ${c.color} flex items-center justify-center shrink-0`}>
                <Icon className="w-5 h-5" />
              </div>
            </Link>
          );
        })}
      </div>

      {/* Synchronized Bed Status Strip across Marketplace & Owner Portal */}
      <div className="hz-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <BedDouble className="w-5 h-5 text-[#008B80]" />
          <div>
            <div className="font-heading font-bold text-sm text-[#101820]">Live Bed Inventory States</div>
            <div className="text-[11px] text-[#64748B]">Synchronized between Customer Marketplace & Owner Portal</div>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {bedPills.map((bp) => (
            <Link
              key={bp.label}
              to="/admin/inventory"
              className={`px-3 py-1.5 rounded-full text-xs font-bold ${bp.cls} hover:opacity-90 transition`}
            >
              {bp.label}: {bp.val}
            </Link>
          ))}
        </div>
      </div>

      {/* Charts Grid: Revenue Streams + Users/Clients Cohorts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 hz-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-heading font-bold text-base text-[#101820]">Platform Revenue Streams (INR)</h2>
              <p className="text-[11px] text-[#64748B]">Partner subscription collections vs 1st-month commissions</p>
            </div>
            <Link to="/admin/finance" className="text-[11px] font-bold text-[#008B80] hover:underline">
              Finance Dashboard →
            </Link>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={series}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="subscriptionRupees" name="Plan Subscriptions (₹)" fill="#06281F" radius={[8, 8, 0, 0]} />
                <Bar dataKey="commissionRupees" name="First-Month Commissions (₹)" fill="#006A62" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 hz-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-heading font-bold text-base text-[#101820]">Ecosystem Account Breakdown</h2>
              <p className="text-[11px] text-[#64748B]">Registered users, residents, clients & internal staff</p>
            </div>
            <Link to="/admin/reports" className="text-[11px] font-bold text-[#008B80] hover:underline">
              Full Report →
            </Link>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={cohorts} layout="vertical" margin={{ left: 12, right: 16 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                <YAxis type="category" dataKey="name" width={105} tick={{ fontSize: 11 }} />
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
        <div className="hz-card p-5 space-y-3.5">
          <div className="flex items-center justify-between">
            <h2 className="font-heading font-bold text-sm text-[#101820] flex items-center gap-1.5">
              <Building2 className="w-4 h-4 text-[#008B80]" /> Partner Clients
            </h2>
            <Link to="/admin/owners" className="text-xs font-bold text-[#008B80] hover:underline">
              View All →
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {recentClients.map((org) => (
              <div key={org._id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <div className="font-bold text-[#101820] truncate">{org.name}</div>
                  <div className="text-[11px] text-[#64748B] truncate">
                    {org.ownerUser?.fullName || 'Owner'} • {org.city || 'India'}
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-[#E6F7F2] text-[#06281F] text-[10px] font-bold shrink-0">
                  {org.planName || org.verificationStatus}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Registered Users */}
        <div className="hz-card p-5 space-y-3.5">
          <div className="flex items-center justify-between">
            <h2 className="font-heading font-bold text-sm text-[#101820] flex items-center gap-1.5">
              <UserCheck className="w-4 h-4 text-[#006A62]" /> Registered Users
            </h2>
            <Link to="/admin/customers" className="text-xs font-bold text-[#008B80] hover:underline">
              View All →
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {recentUsers.map((u) => (
              <div key={u._id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <div className="font-bold text-[#101820] truncate">{u.fullName}</div>
                  <div className="text-[11px] text-[#64748B] truncate">{u.email}</div>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-[#DCFCE7] text-[#15803D] text-[10px] font-bold shrink-0">
                  {u.preferredCity || 'India'}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Recent Governance Activities */}
        <div className="hz-card p-5 space-y-3.5">
          <div className="flex items-center justify-between">
            <h2 className="font-heading font-bold text-sm text-[#101820] flex items-center gap-1.5">
              <Activity className="w-4 h-4 text-sky-600" /> Recent Platform Activity
            </h2>
            <Link to="/admin/audit-logs" className="text-xs font-bold text-[#008B80] hover:underline">
              Audit Logs →
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {recentActivities.map((act) => (
              <div key={act._id} className="py-2.5 text-xs">
                <div className="font-bold text-[#06281F] truncate">{act.action}</div>
                <div className="text-[11px] text-[#64748B] truncate">{act.description}</div>
                <div className="text-[10px] text-slate-400 mt-0.5">{formatDateIN(act.createdAt)}</div>
              </div>
            ))}
            {recentActivities.length === 0 && (
              <div className="py-6 text-center text-xs text-[#64748B]">All platform activity synchronized.</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
