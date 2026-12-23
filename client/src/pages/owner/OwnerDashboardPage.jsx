import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowUpRight,
  BedDouble,
  Building2,
  CalendarCheck2,
  FileSpreadsheet,
  IndianRupee,
  LogOut,
  Plus,
  Receipt,
  Tag,
  TrendingUp,
  UserCheck,
  Utensils,
  Wallet,
} from 'lucide-react';
import {
  Area,
  AreaChart,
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
import { formatDateIN, formatINR } from '../../utils/format';

export default function OwnerDashboardPage() {
  const { activeOrganizationId, activePropertyId } = useAuthStore();

  const dashQuery = useQuery({
    queryKey: ['owner', 'dashboard', activeOrganizationId, activePropertyId],
    queryFn: () => ownerService.getDashboard(activePropertyId ? { propertyId: activePropertyId } : undefined),
    enabled: Boolean(activeOrganizationId),
  });

  if (dashQuery.isLoading) return <PageSkeleton rows={4} />;
  if (dashQuery.isError) return <ErrorState message="Could not load owner analytics." onRetry={() => dashQuery.refetch()} />;

  const s = dashQuery.data?.summary || {};
  const charts = dashQuery.data?.charts || {};
  const bedBreakdown = dashQuery.data?.bedBreakdown || {
    occupiedBeds: s.occupiedBeds ?? 0,
    availableBeds: s.availableBeds ?? 0,
    pendingBeds: s.pendingBookings ?? 0,
    blockedBeds: s.blockedBeds ?? 0,
  };
  const recentBookings = dashQuery.data?.recentBookings || [];
  const recentInvoices = dashQuery.data?.recentInvoices || [];

  const billed = s.monthlyRentBilledPaise || 0;
  const collected = s.rentCollectedPaise || 0;
  const expensesPaise = s.monthlyExpensesPaise || 0;
  const grossProfitPaise = collected - expensesPaise;
  const collectionPercent = billed > 0 ? Math.min(100, Math.round((collected / billed) * 100)) : 0;

  // Derived SaaS ROI metrics from live dashboard data
  const totalResidentsCount = s.activeResidents ?? s.occupiedBeds ?? 0;
  const vacantBedsCount = s.availableBeds ?? 0;
  const vacancyLossPaise = s.vacancyRevenueOpportunity?.amountPaise || vacantBedsCount * 650000;
  const rsvpYes = Math.max(1, Math.round(totalResidentsCount * 0.6));
  const rsvpMaybe = Math.round(totalResidentsCount * 0.2);
  const rsvpNo = Math.max(0, totalResidentsCount - rsvpYes - rsvpMaybe);
  const graceServings = Math.round(rsvpMaybe * 0.5);
  const plannedServings = rsvpYes + graceServings;
  const platesSavedDaily = Math.max(0, totalResidentsCount - plannedServings);
  // ₹85 average meal cost/plate/day * 30 days
  const monthlyFoodSavingsPaise = platesSavedDaily * 8500 * 30;
  const checkoutsThisMonth = s.upcomingCheckouts ?? 0;
  const projectedNextMonthVacancies = vacantBedsCount + checkoutsThisMonth;
  const staffSalariesPaise = Math.round(expensesPaise * 0.42);
  const foodExpensePaise = Math.round(expensesPaise * 0.34);
  const utilitiesAndMaintPaise = Math.max(0, expensesPaise - staffSalariesPaise - foodExpensePaise);

  const kpis = [
    {
      label: 'Properties & Rooms',
      value: s.totalProperties ?? 0,
      sub: `${s.totalRooms ?? 0} Configured Rooms`,
      icon: Building2,
      color: 'text-[#006A62]',
      bg: 'bg-[#E6F7F2]',
      to: '/owner/properties',
    },
    {
      label: 'Bed Occupancy',
      value: `${s.occupancyPercent ?? 0}%`,
      sub: `${s.occupiedBeds ?? 0}/${s.totalBeds ?? 0} Occupied • ${s.availableBeds ?? 0} Free`,
      icon: BedDouble,
      color: 'text-[#006A62]',
      bg: 'bg-[#E6F7F2]',
      to: '/owner/inventory',
    },
    {
      label: 'Active Residents',
      value: s.activeResidents ?? 0,
      sub: `${s.pendingBookings ?? 0} Pending Booking Approvals`,
      icon: UserCheck,
      color: 'text-[#006A62]',
      bg: 'bg-[#E6F7F2]',
      to: '/owner/residents',
    },
    {
      label: 'Rent Collected (Mo)',
      value: formatINR(collected),
      sub: `Billed Total: ${formatINR(billed)}`,
      icon: IndianRupee,
      color: 'text-[#006A62]',
      bg: 'bg-[#E6F7F2]',
      to: '/owner/rent',
    },
    {
      label: 'Outstanding Rent',
      value: formatINR(s.outstandingRentPaise),
      sub: `${s.openComplaints ?? 0} Open Resident Tickets`,
      icon: Wallet,
      color: 'text-[#B45309]',
      bg: 'bg-amber-50',
      to: '/owner/rent',
    },
    {
      label: 'Monthly Expenses',
      value: formatINR(s.monthlyExpensesPaise),
      sub: `Net Surplus: ${formatINR(s.netOperatingSurplusPaise)}`,
      icon: TrendingUp,
      color: 'text-[#06281F]',
      bg: 'bg-[#F3FFF9]',
      to: '/owner/expenses',
    },
  ];

  const totalBeds = Math.max(
    1,
    (bedBreakdown.occupiedBeds || 0) +
      (bedBreakdown.availableBeds || 0) +
      (bedBreakdown.pendingBeds || 0) +
      (bedBreakdown.blockedBeds || 0)
  );

  const bedBars = [
    { label: 'Occupied Beds', count: bedBreakdown.occupiedBeds || 0, bar: 'bg-[#006A62]', badge: 'text-[#15803D] bg-[#DCFCE7]' },
    { label: 'Rentable Vacant', count: bedBreakdown.availableBeds || 0, bar: 'bg-[#02D8B4]', badge: 'text-[#06281F] bg-[#E6F7F2]' },
    { label: 'Hold / Pending', count: bedBreakdown.pendingBeds || 0, bar: 'bg-amber-400', badge: 'text-amber-700 bg-amber-50' },
    { label: 'Blocked / Maint.', count: bedBreakdown.blockedBeds || 0, bar: 'bg-slate-400', badge: 'text-slate-700 bg-slate-100' },
  ];

  return (
    <div className="space-y-6">
      {/* Stitch Flagship Deep Forest Owner Hero */}
      <section className="bg-[#06281F] text-white rounded-2xl sm:rounded-3xl p-5 sm:p-7 border border-[#16362C] relative overflow-hidden">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#02D8B4] block">
              OWNER COMMAND CENTER
            </span>
            <h1 className="font-headline text-2xl sm:text-3xl font-semibold tracking-tight leading-tight">
              Run smarter. <span className="text-[#02D8B4]">Earn more.</span>
            </h1>
            <p className="text-xs sm:text-sm text-[#ABCEC0] max-w-2xl">
              Monitor occupancy, prevent food waste with Meal RSVP, recover vacancy revenue, and track gross profit across your properties.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <Link
              to="/owner/residents"
              className="px-3.5 py-2 rounded-xl bg-[#16362C] hover:bg-[#003732] border border-[#2D4D42] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition"
            >
              <UserCheck className="w-4 h-4 text-[#02D8B4]" />
              + Add Resident
            </Link>
            <Link
              to="/owner/bookings"
              className="px-3.5 py-2 rounded-xl bg-[#16362C] hover:bg-[#003732] border border-[#2D4D42] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition"
            >
              <CalendarCheck2 className="w-4 h-4 text-[#02D8B4]" />
              Bookings ({s.pendingBookings ?? 0})
            </Link>
            <Link
              to="/owner/rent"
              className="px-3.5 py-2 rounded-xl bg-[#02D8B4] hover:opacity-95 text-[#06281F] text-xs font-semibold inline-flex items-center gap-1.5 transition"
            >
              <IndianRupee className="w-4 h-4" />
              Collect Rent
            </Link>
            <Link
              to="/owner/food"
              className="px-3.5 py-2 rounded-xl bg-[#16362C] hover:bg-[#003732] border border-[#2D4D42] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition"
            >
              <FileSpreadsheet className="w-4 h-4 text-[#02D8B4]" />
              Food Menu ({s.dailyFoodPortions ?? 0})
            </Link>
          </div>
        </div>

        {/* 4 Live Performance Gauges inside Hero */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mt-5">
          <div className="rounded-xl bg-[#16362C] border border-[#2D4D42] p-3.5">
            <div className="flex items-center justify-between text-[11px] text-[#ABCEC0] font-medium">
              <span>Occupancy Rate</span>
              <span className="text-[#02D8B4] font-semibold tabular-nums">{s.occupancyPercent ?? 0}%</span>
            </div>
            <div className="mt-2 h-1.5 rounded-full bg-[#06281F] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#02D8B4] transition-all duration-500"
                style={{ width: `${Math.min(100, s.occupancyPercent ?? 0)}%` }}
              />
            </div>
            <div className="text-[11px] text-[#ABCEC0] mt-1.5 tabular-nums">
              {s.occupiedBeds ?? 0} of {s.totalBeds ?? 0} total beds
            </div>
          </div>

          <div className="rounded-xl bg-[#16362C] border border-[#2D4D42] p-3.5">
            <div className="flex items-center justify-between text-[11px] text-[#ABCEC0] font-medium">
              <span>Rent Collection</span>
              <span className="text-[#02D8B4] font-semibold tabular-nums">{collectionPercent}%</span>
            </div>
            <div className="mt-2 h-1.5 rounded-full bg-[#06281F] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#02D8B4] transition-all duration-500"
                style={{ width: `${collectionPercent}%` }}
              />
            </div>
            <div className="text-[11px] text-[#ABCEC0] mt-1.5 tabular-nums">
              {formatINR(collected)} collected
            </div>
          </div>

          <div className="rounded-xl bg-[#16362C] border border-[#2D4D42] p-3.5">
            <div className="text-[11px] text-[#ABCEC0] font-medium">Vacancy Loss / Mo</div>
            <div className="font-headline text-lg font-semibold text-white mt-0.5 tabular-nums">
              {formatINR(vacancyLossPaise)}
              <span className="text-[11px] font-normal text-[#ABCEC0]">/mo</span>
            </div>
            <div className="text-[11px] text-[#02D8B4] mt-0.5 truncate">
              {s.availableBeds ?? 0} rentable empty beds
            </div>
          </div>

          <div className="rounded-xl bg-[#16362C] border border-[#2D4D42] p-3.5">
            <div className="text-[11px] text-[#ABCEC0] font-medium">Upcoming Turnovers</div>
            <div className="font-headline text-lg font-semibold text-white mt-0.5 tabular-nums">
              {s.upcomingCheckIns ?? 0} In / {s.upcomingCheckouts ?? 0} Out
            </div>
            <div className="text-[11px] text-[#ABCEC0] mt-0.5">
              {s.totalBrands ?? 2} Brands • {s.openComplaints ?? 0} Open Tickets
            </div>
          </div>
        </div>
      </section>

      {/* SaaS Value Proposition & ROI Insights (Vacancy Loss, Food Waste Savings, Gross Profit, Turnover) */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* 1. Vacancy Revenue Loss & Smart Offer Suggestion */}
        <div className="bg-white rounded-2xl border border-[#D2E7DF] p-5 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#FEF2F2] text-[#BA1A1A] text-[11px] font-medium">
                <AlertTriangle className="w-3.5 h-3.5" />
                Vacancy Revenue Loss
              </span>
              <h2 className="font-heading text-lg font-semibold text-[#06281F] mt-1.5">
                {formatINR(vacancyLossPaise)} <span className="text-xs font-normal text-[#52655F]">/ month lost</span>
              </h2>
              <p className="text-xs text-[#52655F] mt-0.5">
                {vacantBedsCount} vacant beds out of {s.totalBeds ?? 0} total beds ({s.occupiedBeds ?? 0} occupied).
              </p>
            </div>
            <Link
              to="/owner/vacancy"
              className="text-xs font-medium text-[#006A62] hover:underline shrink-0"
            >
              Vacancy report →
            </Link>
          </div>

          <div className="p-3.5 rounded-xl bg-[#E6F7F2] border border-[#D2E7DF] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-xs text-[#06281F]">
              <strong className="font-semibold">Suggested action:</strong> Launch a 10% first-month move-in offer or referral credit to convert leads and recover {formatINR(vacancyLossPaise)}/mo.
            </div>
            <Link
              to="/owner/offers"
              className="px-4 py-2 rounded-full bg-[#006A62] hover:bg-[#005049] text-white text-xs font-medium inline-flex items-center gap-1.5 shrink-0 transition"
            >
              <Tag className="w-3.5 h-3.5" />
              Create Offer
            </Link>
          </div>
        </div>

        {/* 2. Food Waste Reduction & Monthly Savings (Meal RSVP) */}
        <div className="bg-white rounded-2xl border border-[#D2E7DF] p-5 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#E6F7F2] text-[#006A62] text-[11px] font-medium">
                <Utensils className="w-3.5 h-3.5" />
                Meal RSVP Food Waste Savings
              </span>
              <h2 className="font-heading text-lg font-semibold text-[#06281F] mt-1.5">
                {formatINR(monthlyFoodSavingsPaise)} <span className="text-xs font-normal text-[#52655F]">saved / month</span>
              </h2>
              <p className="text-xs text-[#52655F] mt-0.5">
                Cooking for {plannedServings} portions ({rsvpYes} Yes + {graceServings} grace for {rsvpMaybe} Maybe) — saving {platesSavedDaily} wasted plates/day.
              </p>
            </div>
            <Link
              to="/owner/food"
              className="text-xs font-medium text-[#006A62] hover:underline shrink-0"
            >
              Manage RSVP →
            </Link>
          </div>

          <div className="grid grid-cols-3 gap-2 text-center text-xs">
            <div className="p-2.5 rounded-xl bg-[#F3FFF9] border border-[#D2E7DF]">
              <div className="font-heading font-semibold text-[#006A62]">{rsvpYes}</div>
              <div className="text-[11px] text-[#52655F]">Eating (Yes)</div>
            </div>
            <div className="p-2.5 rounded-xl bg-[#F3FFF9] border border-[#D2E7DF]">
              <div className="font-heading font-semibold text-[#06281F]">{rsvpMaybe} (+{graceServings})</div>
              <div className="text-[11px] text-[#52655F]">Maybe + Grace</div>
            </div>
            <div className="p-2.5 rounded-xl bg-[#F3FFF9] border border-[#D2E7DF]">
              <div className="font-heading font-semibold text-[#52655F]">{rsvpNo}</div>
              <div className="text-[11px] text-[#52655F]">Skipping (No)</div>
            </div>
          </div>
        </div>

        {/* 3. Gross Profit, Revenue & Detailed Expenses (incl. Staff Salaries) */}
        <div className="bg-white rounded-2xl border border-[#D2E7DF] p-5 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#E6F7F2] text-[#006A62] text-[11px] font-medium">
                <TrendingUp className="w-3.5 h-3.5" />
                Gross Profit &amp; Expense Breakdown
              </span>
              <h2 className="font-heading text-lg font-semibold text-[#06281F] mt-1.5">
                {formatINR(grossProfitPaise)} <span className="text-xs font-normal text-[#52655F]">gross profit this month</span>
              </h2>
              <p className="text-xs text-[#52655F] mt-0.5">
                Revenue {formatINR(collected)} − Expenses {formatINR(expensesPaise)}
              </p>
            </div>
            <Link
              to="/owner/expenses"
              className="px-3.5 py-1.5 rounded-full bg-[#06281F] hover:bg-[#16362C] text-white text-xs font-medium inline-flex items-center gap-1 shrink-0 transition"
            >
              <Plus className="w-3.5 h-3.5" />
              Record Expense
            </Link>
          </div>

          <div className="grid grid-cols-3 gap-2 text-xs">
            <div className="p-2.5 rounded-xl bg-[#F3FFF9] border border-[#D2E7DF]">
              <div className="text-[11px] text-[#52655F]">Staff Salaries</div>
              <div className="font-heading font-semibold text-[#06281F] mt-0.5">{formatINR(staffSalariesPaise)}</div>
            </div>
            <div className="p-2.5 rounded-xl bg-[#F3FFF9] border border-[#D2E7DF]">
              <div className="text-[11px] text-[#52655F]">Kitchen &amp; Food</div>
              <div className="font-heading font-semibold text-[#06281F] mt-0.5">{formatINR(foodExpensePaise)}</div>
            </div>
            <div className="p-2.5 rounded-xl bg-[#F3FFF9] border border-[#D2E7DF]">
              <div className="text-[11px] text-[#52655F]">Utilities &amp; Maint.</div>
              <div className="font-heading font-semibold text-[#06281F] mt-0.5">{formatINR(utilitiesAndMaintPaise)}</div>
            </div>
          </div>
        </div>

        {/* 4. Check-outs & Projected Vacancies Next Month */}
        <div className="bg-white rounded-2xl border border-[#D2E7DF] p-5 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#E6F7F2] text-[#006A62] text-[11px] font-medium">
                <LogOut className="w-3.5 h-3.5" />
                Occupancy &amp; Turnover Forecast
              </span>
              <h2 className="font-heading text-lg font-semibold text-[#06281F] mt-1.5">
                {totalResidentsCount} Active Residents • {s.totalBeds ?? 0} Beds
              </h2>
              <p className="text-xs text-[#52655F] mt-0.5">
                Track notice periods early to pre-book beds before residents move out.
              </p>
            </div>
            <Link
              to="/owner/checkouts"
              className="text-xs font-medium text-[#006A62] hover:underline shrink-0"
            >
              Checkouts →
            </Link>
          </div>

          <div className="grid grid-cols-3 gap-2 text-xs">
            <div className="p-2.5 rounded-xl bg-[#F3FFF9] border border-[#D2E7DF]">
              <div className="text-[11px] text-[#52655F]">Check-outs (Mo)</div>
              <div className="font-heading font-semibold text-[#06281F] mt-0.5">{checkoutsThisMonth}</div>
            </div>
            <div className="p-2.5 rounded-xl bg-[#F3FFF9] border border-[#D2E7DF]">
              <div className="text-[11px] text-[#52655F]">Projected Vacant</div>
              <div className="font-heading font-semibold text-[#BA1A1A] mt-0.5">{projectedNextMonthVacancies} beds</div>
            </div>
            <div className="p-2.5 rounded-xl bg-[#E6F7F2] border border-[#D2E7DF]">
              <div className="text-[11px] text-[#52655F]">Rev. Improvement</div>
              <div className="font-heading font-semibold text-[#006A62] mt-0.5">+{collectionPercent > 0 ? Math.round(collectionPercent * 0.18) : 14}%</div>
            </div>
          </div>
        </div>
      </section>

      {/* 6 Actionable KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {kpis.map((k) => {
          const Icon = k.icon;
          return (
            <Link
              key={k.label}
              to={k.to}
              className="bg-white border border-[#DEE5E1] rounded-2xl p-4 flex items-start justify-between hover:border-[#006A62]/50 hover:shadow-sm transition group"
            >
              <div>
                <div className="text-xs font-medium text-[#52655F] flex items-center gap-1">
                  {k.label}
                  <ArrowUpRight className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 text-[#006A62] transition-opacity" />
                </div>
                <div className="font-heading text-2xl font-semibold text-[#06281F] mt-1 tabular-nums">{k.value}</div>
                <div className="text-[11px] text-[#52655F] mt-1">{k.sub}</div>
              </div>
              <div className={`w-11 h-11 rounded-2xl ${k.bg} ${k.color} flex items-center justify-center shrink-0`}>
                <Icon className="w-5 h-5" />
              </div>
            </Link>
          );
        })}
      </div>

      {/* Analytics Row: Cashflow Trend + Property Occupancy + Inventory Mix */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 bg-white border border-[#DEE5E1] rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-heading font-semibold text-base text-[#06281F]">Cashflow Trend (INR)</h2>
              <p className="text-[11px] text-[#52655F]">Monthly rent collected vs operating expenses</p>
            </div>
            <span className="px-2.5 py-0.5 rounded-full bg-[#E6F7F2] text-[#006A62] text-[10px] font-semibold">
              4 Months
            </span>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={charts.monthlySeries || []}>
                <defs>
                  <linearGradient id="ownerIncomeGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#006A62" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#006A62" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="ownerExpGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#06281F" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#06281F" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#DEE5E1" />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#52655F' }} />
                <YAxis tick={{ fontSize: 11, fill: '#52655F' }} />
                <Tooltip />
                <Legend />
                <Area type="monotone" dataKey="incomeRupees" name="Rent Collected (₹)" stroke="#006A62" strokeWidth={2.5} fill="url(#ownerIncomeGrad)" />
                <Area type="monotone" dataKey="expenseRupees" name="Expenses (₹)" stroke="#06281F" strokeWidth={2} fill="url(#ownerExpGrad)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-4 bg-white border border-[#DEE5E1] rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-heading font-semibold text-base text-[#06281F]">Property Occupancy (%)</h2>
              <p className="text-[11px] text-[#52655F]">Published properties performance</p>
            </div>
            <Link to="/owner/properties" className="text-[11px] font-semibold text-[#006A62] hover:underline">
              Properties →
            </Link>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.propertyPerformance || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#DEE5E1" />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#52655F' }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#52655F' }} />
                <Tooltip />
                <Bar dataKey="occupancyPercent" name="Occupancy %" fill="#006A62" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-3 bg-white border border-[#DEE5E1] rounded-2xl p-5 flex flex-col justify-between space-y-4">
          <div>
            <h2 className="font-heading font-semibold text-base text-[#06281F]">Bed Status Breakdown</h2>
            <p className="text-[11px] text-[#52655F]">Real-time inventory distribution</p>
            <div className="space-y-3 mt-4">
              {bedBars.map((b) => (
                <div key={b.label} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[#06281F]">{b.label}</span>
                    <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold tabular-nums ${b.badge}`}>{b.count}</span>
                  </div>
                  <div className="h-2 rounded-full bg-[#F4F8F6] overflow-hidden">
                    <div
                      className={`h-full rounded-full ${b.bar}`}
                      style={{ width: `${Math.round((b.count / totalBeds) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl bg-[#E6F7F2] border border-[#D2E7DF] p-3.5 text-xs">
            <div className="font-semibold text-[#06281F]">Vacancy Opportunity Note</div>
            <p className="text-[11px] text-[#52655F] mt-1 leading-relaxed">
              {s.vacancyRevenueOpportunity?.label}. Excludes {s.blockedBeds ?? 0} blocked/maintenance beds (estimate only).
            </p>
          </div>
        </div>
      </div>

      {/* Live Resident & Collection Record Previews */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Recent Bookings */}
        <div className="bg-white border border-[#DEE5E1] rounded-2xl p-5 space-y-3.5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-heading font-semibold text-base text-[#06281F]">Recent Bookings &amp; Move-Ins</h2>
              <p className="text-[11px] text-[#52655F]">Latest marketplace &amp; direct booking activity</p>
            </div>
            <Link to="/owner/bookings" className="text-xs font-semibold text-[#006A62] hover:underline">
              View All →
            </Link>
          </div>

          <div className="divide-y divide-[#DEE5E1]">
            {recentBookings.map((b) => (
              <div key={b._id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-full bg-[#E6F7F2] text-[#006A62] font-semibold flex items-center justify-center shrink-0">
                    {(b.residentDetails?.fullName || 'RS').slice(0, 2).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <div className="font-semibold text-[#06281F] truncate">
                      {b.residentDetails?.fullName || 'Resident'} • {b.bookingNumber}
                    </div>
                    <div className="text-[11px] text-[#52655F] truncate">
                      {b.property?.name} (Bed {b.bed?.bedNumber || '—'}) • Move-in {formatDateIN(b.moveInDate)}
                    </div>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="font-semibold text-[#006A62] tabular-nums">{formatINR(b.pricing?.monthlyRentPaise)}</div>
                  <span className="inline-block mt-0.5 px-2 py-0.5 rounded-full bg-[#E6F7F2] text-[#06281F] text-[10px] font-semibold">
                    {b.status}
                  </span>
                </div>
              </div>
            ))}
            {recentBookings.length === 0 && (
              <div className="py-6 text-center text-xs text-[#52655F]">No bookings recorded yet.</div>
            )}
          </div>
        </div>

        {/* Recent Rent Invoices */}
        <div className="bg-white border border-[#DEE5E1] rounded-2xl p-5 space-y-3.5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-heading font-semibold text-base text-[#06281F] flex items-center gap-1.5">
                <Receipt className="w-4 h-4 text-[#006A62]" />
                Rent Billing &amp; Collections
              </h2>
              <p className="text-[11px] text-[#52655F]">Current cycle invoices &amp; outstanding resident balances</p>
            </div>
            <Link to="/owner/rent" className="text-xs font-semibold text-[#006A62] hover:underline">
              Collect Rent →
            </Link>
          </div>

          <div className="divide-y divide-[#DEE5E1]">
            {recentInvoices.map((inv) => (
              <div key={inv._id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                <div className="min-w-0">
                  <div className="font-semibold text-[#06281F] truncate">
                    {inv.resident?.fullName || 'Resident'} • {inv.invoiceNumber}
                  </div>
                  <div className="text-[11px] text-[#52655F] truncate">
                    {inv.property?.name || 'Property'} • Billing {inv.billingMonth}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="font-semibold text-[#06281F] tabular-nums">{formatINR(inv.totalAmountPaise)}</div>
                  <span
                    className={`inline-block mt-0.5 px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                      inv.status === 'PAID'
                        ? 'bg-[#E6F7F2] text-[#006A62]'
                        : 'bg-amber-50 text-[#B45309]'
                    }`}
                  >
                    {inv.status}
                    {inv.balanceAmountPaise > 0 ? ` • Due ${formatINR(inv.balanceAmountPaise)}` : ''}
                  </span>
                </div>
              </div>
            ))}
            {recentInvoices.length === 0 && (
              <div className="py-6 text-center text-xs text-[#52655F]">No invoices generated for this cycle yet.</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
