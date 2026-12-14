import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  BedDouble,
  Building2,
  CalendarCheck2,
  IndianRupee,
  TrendingUp,
  UserCheck,
  Utensils,
  Wallet,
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
import { ownerService } from '../../services/owner.service';
import { useAuthStore } from '../../store/useAuthStore';
import { ErrorState, PageSkeleton } from '../../components/common/StateFeedback';
import { formatINR } from '../../utils/format';

export default function OwnerDashboardPage() {
  const { activeOrganizationId, activePropertyId } = useAuthStore();

  const dashQuery = useQuery({
    queryKey: ['owner', 'dashboard', activeOrganizationId, activePropertyId],
    queryFn: () => ownerService.getDashboard(),
    enabled: Boolean(activeOrganizationId),
  });

  if (dashQuery.isLoading) return <PageSkeleton rows={4} />;
  if (dashQuery.isError) return <ErrorState message="Could not load owner analytics." onRetry={() => dashQuery.refetch()} />;

  const s = dashQuery.data?.summary || {};
  const charts = dashQuery.data?.charts || {};

  const kpis = [
    { label: 'Properties', value: s.totalProperties ?? 0, sub: `${s.totalRooms ?? 0} Rooms`, icon: Building2, color: 'text-[#007F80]', bg: 'bg-[#EAF9F6]' },
    { label: 'Bed Occupancy', value: `${s.occupancyPercent ?? 0}%`, sub: `${s.occupiedBeds ?? 0}/${s.totalBeds ?? 0} Occupied (${s.availableBeds ?? 0} Free)`, icon: BedDouble, color: 'text-[#19B84B]', bg: 'bg-[#DCFCE7]' },
    { label: 'Active Residents', value: s.activeResidents ?? 0, sub: `${s.pendingBookings ?? 0} Pending Approvals`, icon: UserCheck, color: 'text-sky-600', bg: 'bg-sky-50' },
    { label: 'Rent Collected (Mo)', value: formatINR(s.rentCollectedPaise), sub: `Billed: ${formatINR(s.monthlyRentBilledPaise)}`, icon: IndianRupee, color: 'text-[#19B84B]', bg: 'bg-[#DCFCE7]' },
    { label: 'Outstanding Rent', value: formatINR(s.outstandingRentPaise), sub: `${s.openComplaints ?? 0} Open Complaints`, icon: Wallet, color: 'text-amber-600', bg: 'bg-amber-50' },
    { label: 'Monthly Expenses', value: formatINR(s.monthlyExpensesPaise), sub: `Net Surplus: ${formatINR(s.netOperatingSurplusPaise)}`, icon: TrendingUp, color: 'text-[#063B49]', bg: 'bg-slate-100' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-extrabold text-[#101820]">Owner SaaS Dashboard</h1>
          <p className="text-xs text-[#64748B]">Real-time multi-property occupancy, collections, expenses & food analytics</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/owner/bookings" className="px-4 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold text-[#063B49]">
            Review Bookings ({s.pendingBookings ?? 0})
          </Link>
          <Link to="/owner/inventory" className="px-4 py-2 rounded-xl hz-primary-gradient text-white text-xs font-bold">
            Manage Rooms & Beds
          </Link>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {kpis.map((k) => {
          const Icon = k.icon;
          return (
            <div key={k.label} className="hz-card p-4 flex items-start justify-between">
              <div>
                <div className="text-xs font-semibold text-[#64748B]">{k.label}</div>
                <div className="font-heading text-2xl font-extrabold text-[#101820] mt-1">{k.value}</div>
                <div className="text-[11px] text-[#64748B] mt-1">{k.sub}</div>
              </div>
              <div className={`w-10 h-10 rounded-xl ${k.bg} ${k.color} flex items-center justify-center shrink-0`}>
                <Icon className="w-5 h-5" />
              </div>
            </div>
          );
        })}
      </div>

      {/* Vacancy Revenue Opportunity Estimate + Quick Ops */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="hz-card p-4 border-l-4 border-l-[#00CFC1]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#007F80]">Vacancy Revenue Opportunity (Estimate)</span>
            <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 text-[10px] font-bold">Estimated</span>
          </div>
          <div className="font-heading text-2xl font-extrabold text-[#101820] mt-1">
            {formatINR(s.vacancyRevenueOpportunity?.amountPaise)}
            <span className="text-xs font-medium text-[#64748B]">/month</span>
          </div>
          <p className="text-[11px] text-[#64748B] mt-1">
            {s.vacancyRevenueOpportunity?.label} ({s.blockedBeds ?? 0} blocked/maintenance beds excluded).
          </p>
        </div>

        <div className="hz-card p-4 flex items-center justify-between">
          <div>
            <div className="text-xs font-bold text-[#063B49]">Upcoming Check-ins (7 Days)</div>
            <div className="font-heading text-2xl font-extrabold text-[#19B84B] mt-1">{s.upcomingCheckIns ?? 0}</div>
          </div>
          <CalendarCheck2 className="w-8 h-8 text-[#19B84B]/40" />
        </div>

        <div className="hz-card p-4 flex items-center justify-between">
          <div>
            <div className="text-xs font-bold text-[#063B49]">Upcoming Checkouts (7 Days)</div>
            <div className="font-heading text-2xl font-extrabold text-amber-600 mt-1">{s.upcomingCheckouts ?? 0}</div>
          </div>
          <Utensils className="w-8 h-8 text-amber-500/40" />
        </div>
      </div>

      {/* Recharts Visual Analytics */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="hz-card p-5 space-y-3">
          <h2 className="font-heading font-bold text-base text-[#101820]">Income vs Expenses (INR)</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.monthlySeries || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="incomeRupees" name="Rent Collected (₹)" fill="#19B84B" radius={[6, 6, 0, 0]} />
                <Bar dataKey="expenseRupees" name="Expenses (₹)" fill="#063B49" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="hz-card p-5 space-y-3">
          <h2 className="font-heading font-bold text-base text-[#101820]">Property-Wise Occupancy (%)</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.propertyPerformance || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="occupancyPercent" name="Occupancy %" fill="#007F80" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
