import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  BedDouble,
  Calendar,
  CalendarCheck2,
  ChevronRight,
  Clock,
  IndianRupee,
  Info,
  LogOut,
  MessageSquareWarning,
  Tag,
  UserPlus,
  Utensils,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ownerService } from '../../services/owner.service';
import { useAuthStore } from '../../store/useAuthStore';
import { ErrorState, PageSkeleton } from '../../components/common/StateFeedback';
import { getInitials } from '../../utils/format';
import { formatDateIN, formatINR } from '../../utils/format';

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function formatShortToday() {
  try {
    return new Intl.DateTimeFormat('en-IN', {
      weekday: 'short',
      day: '2-digit',
      month: 'short',
    }).format(new Date());
  } catch {
    return '';
  }
}

export default function OwnerDashboardPage() {
  const { user, activeOrganizationId, activePropertyId } = useAuthStore();
  const [showVacantInfo, setShowVacantInfo] = useState(false);

  const dashQuery = useQuery({
    queryKey: ['owner', 'dashboard', activeOrganizationId, activePropertyId],
    queryFn: () =>
      ownerService.getDashboard(
        activePropertyId ? { propertyId: activePropertyId } : undefined
      ),
    enabled: Boolean(activeOrganizationId),
  });

  const bookingsQuery = useQuery({
    queryKey: ['owner', 'bookings', activeOrganizationId],
    queryFn: () => ownerService.listBookings(),
    enabled: Boolean(activeOrganizationId),
    retry: false,
  });

  const residentsQuery = useQuery({
    queryKey: ['owner', 'residents', activeOrganizationId],
    queryFn: () => ownerService.listResidents(),
    enabled: Boolean(activeOrganizationId),
    retry: false,
  });

  const rentQuery = useQuery({
    queryKey: ['owner', 'rent', activeOrganizationId],
    queryFn: () => ownerService.listRentAndCollections(),
    enabled: Boolean(activeOrganizationId),
    retry: false,
  });

  const todayIso = new Date().toISOString().slice(0, 10);
  const foodQuery = useQuery({
    queryKey: ['owner', 'food', activeOrganizationId, todayIso],
    queryFn: () => ownerService.getFoodDashboard(todayIso),
    enabled: Boolean(activeOrganizationId),
    retry: false,
  });

  const allBookings = useMemo(() => {
    const raw = bookingsQuery.data?.bookings || [];
    if (!activePropertyId) return raw;
    return raw.filter((b) => (b.property?._id || b.property) === activePropertyId);
  }, [bookingsQuery.data, activePropertyId]);

  const openNotices = useMemo(() => {
    const raw = residentsQuery.data?.checkoutNotices || [];
    return raw.filter((n) => {
      if (n.status === 'COMPLETED' || n.status === 'CANCELLED') return false;
      if (!activePropertyId) return true;
      return (n.property?._id || n.property) === activePropertyId;
    });
  }, [residentsQuery.data, activePropertyId]);

  const unpaidInvoices = useMemo(() => {
    const raw = rentQuery.data?.invoices || [];
    return raw.filter((inv) => {
      if (inv.status === 'PAID' || inv.status === 'VOID') return false;
      if ((inv.balanceAmountPaise || 0) <= 0) return false;
      if (!activePropertyId) return true;
      return (inv.property?._id || inv.property) === activePropertyId;
    });
  }, [rentQuery.data, activePropertyId]);

  const mealCounts = useMemo(() => {
    const productions = foodQuery.data?.productions || [];
    const scoped = activePropertyId
      ? productions.filter((p) => (p.property?._id || p.property) === activePropertyId)
      : productions;
    return scoped.reduce(
      (acc, p) => ({
        eating: acc.eating + (p.yesCount || 0),
        maybe: acc.maybe + (p.maybeCount || 0),
        skipping: acc.skipping + (p.noCount || 0),
      }),
      { eating: 0, maybe: 0, skipping: 0 }
    );
  }, [foodQuery.data, activePropertyId]);

  const recentActivity = useMemo(() => {
    const bookingEvents = allBookings.slice(0, 4).map((b) => {
      const name = b.residentDetails?.fullName || b.customer?.fullName || 'Guest';
      const propLabel = b.property?.name || 'Property';
      const bedLabel = b.bed?.bedNumber ? ` · ${b.bed.bedNumber}` : '';
      const action =
        b.status === 'CHECKED_IN'
          ? `${name} checked in`
          : b.status === 'CONFIRMED' || b.status === 'APPROVED'
          ? `${name} booking confirmed`
          : `New request from ${name}`;
      return {
        id: `bkg-${b._id}`,
        initials: getInitials(name, 'BK'),
        title: action,
        subtitle: `${propLabel}${bedLabel}`,
        date: b.createdAt || b.moveInDate,
      };
    });

    const paymentsRaw = rentQuery.data?.payments || [];
    const scopedPayments = activePropertyId
      ? paymentsRaw.filter((p) => (p.property?._id || p.property) === activePropertyId)
      : paymentsRaw;
    const paymentEvents = scopedPayments.slice(0, 4).map((p) => ({
      id: `pay-${p._id}`,
      initials: getInitials(p.recordedBy?.fullName || p.property?.name || 'PM', '₹'),
      title: `Payment ${formatINR(p.amountPaise)} received`,
      subtitle: p.property?.name || p.paymentMethod || 'Rent collection',
      date: p.paidAt || p.createdAt,
    }));

    return [...bookingEvents, ...paymentEvents]
      .sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0))
      .slice(0, 5);
  }, [allBookings, rentQuery.data, activePropertyId]);

  if (dashQuery.isLoading) return <PageSkeleton rows={4} />;
  if (dashQuery.isError) {
    return (
      <ErrorState
        message="Could not load owner analytics."
        onRetry={() => dashQuery.refetch()}
      />
    );
  }

  const s = dashQuery.data?.summary || {};
  const charts = dashQuery.data?.charts || {};
  const monthlySeries = charts.monthlySeries || [];

  const billed = s.monthlyRentBilledPaise || 0;
  const collected = s.rentCollectedPaise || 0;
  const outstanding = s.outstandingRentPaise || 0;
  const occupancyPct = Math.min(100, Math.round(s.occupancyPercent ?? 0));
  const collectionPct = billed > 0 ? Math.min(100, Math.round((collected / billed) * 100)) : 0;
  const vacancyLossPaise = s.vacancyRevenueOpportunity?.amountPaise || 0;

  const heldBookings = allBookings.filter((b) => b.status === 'HOLD');
  const pendingBookingsCount = s.pendingBookings ?? allBookings.filter((b) => b.status === 'PENDING_APPROVAL').length;
  const firstNotice = openNotices[0];
  const overdueCount = unpaidInvoices.length;
  const overdueResidentsText =
    overdueCount > 0
      ? `${overdueCount} invoice${overdueCount === 1 ? '' : 's'} · ${formatINR(outstanding)}`
      : outstanding > 0
      ? formatINR(outstanding)
      : 'All settled';

  const bc = s.bedCounts || {};
  const occupiedBeds = bc.occupied ?? s.occupiedBeds ?? 0;
  const bookedBeds = bc.booked ?? s.bookedBeds ?? 0;
  const onHoldBeds = bc.onHold ?? s.onHoldBeds ?? 0;
  const vacantBeds = bc.vacant ?? s.availableBeds ?? 0;
  const blockedBeds = bc.blocked ?? s.blockedBeds ?? 0;
  const totalBeds = bc.total ?? s.totalBeds ?? (occupiedBeds + bookedBeds + onHoldBeds + vacantBeds + blockedBeds);
  const statusTotal = Math.max(1, totalBeds);
  const mb = s.moneyBreakdown || {};
  const rentReceivedPaise = mb.rent?.receivedPaise ?? collected;
  const rentPendingPaise = mb.rent?.pendingPaise ?? outstanding;
  const advReceivedPaise = mb.advance?.receivedPaise ?? s.advanceCollectedPaise ?? 0;
  const advPendingPaise = mb.advance?.pendingPaise ?? 0;
  const depReceivedPaise = mb.deposit?.receivedPaise ?? s.depositCollectedPaise ?? 0;
  const depHeldPaise = mb.deposit?.heldPaise ?? s.depositsHeldPaise ?? 0;
  const depPendingPaise = mb.deposit?.pendingPaise ?? 0;

  const firstName = user?.fullName?.trim()?.split(/\s+/)[0] || 'Owner';

  const actionRows = [
    {
      to: '/owner/bookings',
      icon: CalendarCheck2,
      iconWrap: 'bg-[#E6F7F2] text-[#008B80]',
      label: 'Booking requests',
      sub: pendingBookingsCount > 0 ? `${pendingBookingsCount} pending review` : 'All caught up',
      subTone: 'text-[#52655F]',
    },
    {
      to: '/owner/check-ins',
      icon: Clock,
      iconWrap:
        heldBookings.length > 0
          ? 'bg-[#FFF4DB] text-[#79510E]'
          : 'bg-[#E6F7F2] text-[#008B80]',
      label: 'Bed holds & check-ins',
      sub:
        heldBookings.length > 0
          ? `${heldBookings.length} bed hold${heldBookings.length === 1 ? '' : 's'} active`
          : `${s.upcomingCheckIns ?? 0} check-ins next 7 days`,
      subTone: heldBookings.length > 0 ? 'text-[#79510E]' : 'text-[#52655F]',
    },
    {
      to: '/owner/checkouts',
      icon: LogOut,
      iconWrap: 'bg-[#E6F7F2] text-[#008B80]',
      label: 'Checkout notices',
      sub: firstNotice
        ? `${openNotices.length} · ${firstNotice.resident?.fullName || 'Resident'}, ${formatDateIN(
            firstNotice.requestedCheckoutDate
          )}`
        : `${s.upcomingCheckouts ?? 0} upcoming`,
      subTone: 'text-[#52655F]',
    },
    {
      to: '/owner/dues',
      icon: AlertCircle,
      iconWrap:
        outstanding > 0 ? 'bg-[#FCEDEA] text-[#B42318]' : 'bg-[#E6F7F2] text-[#008B80]',
      label: 'Overdue rent',
      sub: overdueResidentsText,
      subTone: outstanding > 0 ? 'text-[#B42318]' : 'text-[#52655F]',
    },
    {
      to: '/owner/complaints',
      icon: MessageSquareWarning,
      iconWrap: 'bg-[#E6F7F2] text-[#008B80]',
      label: 'Open complaints',
      sub: `${s.openComplaints ?? 0}`,
      subTone: 'text-[#52655F]',
    },
  ];

  const quickActions = [
    { to: '/owner/residents?action=walk-in', label: 'Add resident', icon: UserPlus },
    { to: '/owner/rent', label: 'Record payment', icon: IndianRupee },
    { to: '/owner/inventory', label: 'Manage beds', icon: BedDouble },
    { to: '/owner/offers', label: 'Create offer', icon: Tag },
  ];

  return (
    <div className="flex flex-col gap-4">
      {/* Desktop Deep Forest Greeting Strip (mobile already renders greeting in OwnerLayout header) */}
      <section className="hidden md:flex items-center justify-between gap-4 bg-[#06281F] text-white rounded-2xl px-6 py-5 border border-[#153D32]">
        <div className="min-w-0">
          <h1 className="font-heading text-2xl font-semibold text-white truncate">
            {getGreeting()}, {firstName}
          </h1>
          <p className="text-sm text-[#ABCEC0] mt-0.5">
            Today&apos;s overview across your stays
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#153D32] border border-[#31574B] px-3 py-1.5 shrink-0">
          <Calendar className="w-4 h-4 text-[#02D8B4]" />
          <span className="text-xs font-medium text-[#ABCEC0] tabular-nums">
            {formatShortToday()}
          </span>
        </span>
      </section>

      {/* Row 1: KPI Grid (2x2 on mobile, 4 across on desktop) */}
      <section aria-label="Key performance indicators" className="grid grid-cols-2 lg:grid-cols-4 gap-3 items-stretch">
        <Link
          to="/owner/inventory"
          className="bg-white rounded-xl border border-[#DEE5E1] p-4 flex flex-col justify-between gap-2.5 hover:border-[#008B80] transition-colors"
        >
          <div className="flex flex-col gap-1">
            <span className="text-xs text-[#52655F]">Occupancy</span>
            <span className="font-heading text-2xl font-semibold text-[#06281F] tabular-nums">
              {occupancyPct}%
            </span>
            <span className="text-xs text-[#52655F] tabular-nums">
              {occupiedBeds} of {s.totalBeds ?? 0} beds
            </span>
          </div>
          <div className="w-full h-1.5 rounded-full bg-[#E6F7F2] overflow-hidden" aria-hidden="true">
            <div
              className="h-full rounded-full bg-[#008B80] transition-all"
              style={{ width: `${occupancyPct}%` }}
            />
          </div>
        </Link>

        <Link
          to="/owner/finance"
          className="bg-white rounded-xl border border-[#DEE5E1] p-4 flex flex-col justify-between gap-2.5 hover:border-[#008B80] transition-colors"
        >
          <div className="flex flex-col gap-1">
            <span className="text-xs text-[#52655F]">Rent collected</span>
            <span className="font-heading text-2xl font-semibold text-[#06281F] tabular-nums truncate">
              {formatINR(collected)}
            </span>
            <span className="text-xs text-[#52655F] tabular-nums truncate">
              of {formatINR(billed)} billed
            </span>
          </div>
          <div className="w-full h-1.5 rounded-full bg-[#E6F7F2] overflow-hidden" aria-hidden="true">
            <div
              className="h-full rounded-full bg-[#008B80] transition-all"
              style={{ width: `${collectionPct}%` }}
            />
          </div>
        </Link>

        <Link
          to="/owner/dues"
          className="bg-white rounded-xl border border-[#DEE5E1] p-4 flex flex-col justify-between gap-1 hover:border-[#008B80] transition-colors"
        >
          <span className="text-xs text-[#52655F]">Outstanding</span>
          <span
            className={`font-heading text-2xl font-semibold tabular-nums truncate ${
              outstanding > 0 ? 'text-[#B42318]' : 'text-[#06281F]'
            }`}
          >
            {formatINR(outstanding)}
          </span>
          <span className="text-xs text-[#52655F] tabular-nums">
            {overdueCount > 0
              ? `${overdueCount} unpaid invoice${overdueCount === 1 ? '' : 's'}`
              : 'All settled'}
          </span>
        </Link>

        <div className="bg-white rounded-xl border border-[#DEE5E1] p-4 flex flex-col justify-between gap-1 relative">
          <div className="flex items-center justify-between gap-1">
            <span className="text-xs text-[#52655F]">Vacant beds</span>
            <button
              type="button"
              onClick={() => setShowVacantInfo((v) => !v)}
              aria-label="Estimate at configured rent; excludes blocked beds"
              className="w-6 h-6 -mr-1 rounded-full inline-flex items-center justify-center text-[#52655F] hover:text-[#06281F] cursor-pointer"
            >
              <Info className="w-3.5 h-3.5" />
            </button>
          </div>
          <span className="font-heading text-2xl font-semibold text-[#06281F] tabular-nums">
            {vacantBeds}
          </span>
          <span className="text-[11px] leading-snug text-[#52655F] tabular-nums">
            Est. {formatINR(vacancyLossPaise)}/mo unbilled
          </span>
          {showVacantInfo && (
            <div
              role="tooltip"
              className="mt-1.5 p-2 rounded-lg bg-[#06281F] text-white text-[11px] leading-snug"
            >
              Estimate at configured rent; excludes blocked beds.
            </div>
          )}
        </div>
      </section>

      {/* Quick Actions (4 tiles) */}
      <section aria-label="Quick actions" className="grid grid-cols-4 gap-2 sm:gap-3 items-stretch">
        {quickActions.map((act) => {
          const Icon = act.icon;
          return (
            <Link
              key={act.to}
              to={act.to}
              className="bg-white rounded-xl border border-[#DEE5E1] px-2 py-3 min-h-[78px] flex flex-col items-center justify-center gap-1.5 text-center hover:border-[#008B80] transition-colors"
            >
              <span className="w-9 h-9 rounded-lg bg-[#E6F7F2] text-[#008B80] inline-flex items-center justify-center shrink-0">
                <Icon className="w-4 h-4" />
              </span>
              <span className="text-[11px] sm:text-xs font-medium text-[#06281F] leading-tight">
                {act.label}
              </span>
            </Link>
          );
        })}
      </section>

      {/* Separate Money Summary (Rent vs Advance vs Deposit) */}
      <section
        aria-label="Money separation summary"
        className="bg-white rounded-xl border border-[#DEE5E1] p-4 space-y-2.5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-heading text-sm font-semibold text-[#06281F]">
            Money recorded separately
          </h2>
          <span className="text-[11px] text-[#52655F]">
            Records entered by owner · Hostelzzz does not collect this money.
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
          <div className="rounded-lg bg-[#F8FAF9] border border-[#DEE5E1] p-3">
            <div className="text-[#52655F]">Monthly Rent</div>
            <div className="font-heading text-base font-semibold text-[#006A62] tabular-nums mt-0.5">
              {formatINR(rentReceivedPaise)} received
            </div>
            <div className="text-[11px] text-[#52655F] tabular-nums mt-0.5">
              {formatINR(rentPendingPaise)} pending
            </div>
          </div>
          <div className="rounded-lg bg-[#F8FAF9] border border-[#DEE5E1] p-3">
            <div className="text-[#52655F]">Booking Advance</div>
            <div className="font-heading text-base font-semibold text-[#06281F] tabular-nums mt-0.5">
              {formatINR(advReceivedPaise)} received
            </div>
            <div className="text-[11px] text-[#52655F] tabular-nums mt-0.5">
              {formatINR(advPendingPaise)} pending
            </div>
          </div>
          <div className="rounded-lg bg-[#F8FAF9] border border-[#DEE5E1] p-3">
            <div className="text-[#52655F]">Security Deposit (refundable)</div>
            <div className="font-heading text-base font-semibold text-[#06281F] tabular-nums mt-0.5">
              {formatINR(depHeldPaise)} held
            </div>
            <div className="text-[11px] text-[#52655F] tabular-nums mt-0.5">
              {formatINR(depReceivedPaise)} received this mo · {formatINR(depPendingPaise)} pending
            </div>
          </div>
        </div>
      </section>

      {/* Main Responsive Two-Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left Column: Needs Your Action + Today's Meals */}
        <div className="lg:col-span-5 flex flex-col gap-4">
          <section
            aria-label="Needs your action"
            className="bg-white rounded-xl border border-[#DEE5E1] overflow-hidden"
          >
            <div className="px-4 pt-4 pb-2">
              <h2 className="font-heading text-lg font-semibold text-[#06281F]">
                Needs your action
              </h2>
            </div>

            <div className="divide-y divide-[#DEE5E1]">
              {actionRows.map((row) => {
                const Icon = row.icon;
                return (
                  <Link
                    key={row.label}
                    to={row.to}
                    className="min-h-[56px] px-4 py-2.5 flex items-center justify-between gap-3 hover:bg-[#F8FAF9] transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`w-9 h-9 rounded-lg inline-flex items-center justify-center shrink-0 ${row.iconWrap}`}
                      >
                        <Icon className="w-4 h-4" />
                      </span>
                      <div className="flex flex-col min-w-0">
                        <span className="text-sm font-medium text-[#06281F] truncate">
                          {row.label}
                        </span>
                        <span className={`text-xs tabular-nums truncate ${row.subTone}`}>
                          {row.sub}
                        </span>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-[#52655F] shrink-0" />
                  </Link>
                );
              })}
            </div>
          </section>

          {/* Today's Meals Card */}
          <section
            aria-label="Today's meals"
            className="bg-white rounded-xl border border-[#DEE5E1] p-4 flex flex-col gap-3"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="w-8 h-8 rounded-lg bg-[#E6F7F2] text-[#008B80] inline-flex items-center justify-center shrink-0">
                  <Utensils className="w-4 h-4" />
                </span>
                <h2 className="font-heading text-lg font-semibold text-[#06281F]">
                  Today&apos;s meals
                </h2>
              </div>
              <Link
                to="/owner/food"
                className="text-xs font-medium text-[#006A62] hover:underline shrink-0"
              >
                Manage RSVP →
              </Link>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-lg bg-[#E6F7F2] p-3 flex flex-col items-center justify-center gap-0.5 text-center">
                <span className="font-heading text-xl font-semibold text-[#06281F] tabular-nums">
                  {mealCounts.eating}
                </span>
                <span className="text-xs text-[#52655F]">Eating</span>
              </div>
              <div className="rounded-lg bg-[#FFF4DB] p-3 flex flex-col items-center justify-center gap-0.5 text-center">
                <span className="font-heading text-xl font-semibold text-[#79510E] tabular-nums">
                  {mealCounts.maybe}
                </span>
                <span className="text-xs text-[#79510E]">Maybe</span>
              </div>
              <div className="rounded-lg bg-[#F8FAF9] border border-[#DEE5E1] p-3 flex flex-col items-center justify-center gap-0.5 text-center">
                <span className="font-heading text-xl font-semibold text-[#52655F] tabular-nums">
                  {mealCounts.skipping}
                </span>
                <span className="text-xs text-[#52655F]">Skipping</span>
              </div>
            </div>
          </section>
        </div>

        {/* Right Column: Bed Status + Collected vs Expenses + Recent Activity */}
        <div className="lg:col-span-7 flex flex-col gap-4">
          {/* Bed Status Card */}
          <section
            aria-label="Bed status"
            className="bg-white rounded-xl border border-[#DEE5E1] p-4 flex flex-col gap-3"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-heading text-lg font-semibold text-[#06281F]">Bed status</h2>
              <Link
                to="/owner/inventory"
                className="text-xs font-medium text-[#006A62] hover:underline py-1"
              >
                View beds →
              </Link>
            </div>

            <div
              className="w-full h-3 rounded-full bg-[#E6F7F2] overflow-hidden flex gap-0.5"
              role="img"
              aria-label={`Bed status distribution: Occupied ${occupiedBeds}, Booked ${bookedBeds}, On hold ${onHoldBeds}, Vacant ${vacantBeds}, Blocked ${blockedBeds}`}
            >
              {occupiedBeds > 0 && (
                <div
                  className="h-full bg-[#008B80]"
                  style={{ width: `${(occupiedBeds / statusTotal) * 100}%` }}
                />
              )}
              {bookedBeds > 0 && (
                <div
                  className="h-full bg-[#0F766E]"
                  style={{ width: `${(bookedBeds / statusTotal) * 100}%` }}
                />
              )}
              {onHoldBeds > 0 && (
                <div
                  className="h-full bg-[#79510E]"
                  style={{ width: `${(onHoldBeds / statusTotal) * 100}%` }}
                />
              )}
              {vacantBeds > 0 && (
                <div
                  className="h-full bg-[#02D8B4]"
                  style={{ width: `${(vacantBeds / statusTotal) * 100}%` }}
                />
              )}
              {blockedBeds > 0 && (
                <div
                  className="h-full bg-[#52655F]"
                  style={{ width: `${(blockedBeds / statusTotal) * 100}%` }}
                />
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-5 gap-y-2 pt-1">
              {[
                { label: 'Occupied', count: occupiedBeds, dot: 'bg-[#008B80]' },
                { label: 'Booked', count: bookedBeds, dot: 'bg-[#0F766E]' },
                { label: 'On hold', count: onHoldBeds, dot: 'bg-[#79510E]' },
                { label: 'Vacant', count: vacantBeds, dot: 'bg-[#02D8B4]' },
                { label: 'Blocked', count: blockedBeds, dot: 'bg-[#52655F]' },
              ].map((item) => (
                <div key={item.label} className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2">
                    <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${item.dot}`} aria-hidden="true" />
                    <span className="text-xs text-[#52655F]">{item.label}</span>
                  </span>
                  <span className="text-xs font-semibold text-[#06281F] tabular-nums">
                    {item.count}
                  </span>
                </div>
              ))}
            </div>
          </section>

          {/* Collected vs Expenses Grouped Bar Chart (No gradients) */}
          <Link
            to="/owner/finance"
            aria-label="Collected vs expenses cashflow, last 6 months"
            className="bg-white rounded-xl border border-[#DEE5E1] p-4 flex flex-col gap-3 hover:border-[#008B80] transition-colors"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-heading text-lg font-semibold text-[#06281F]">
                Collected vs expenses
              </h2>
              <span className="text-[11px] font-medium bg-[#E6F7F2] text-[#006A62] px-2.5 py-1 rounded-full shrink-0">
                Last 6 months
              </span>
            </div>

            <div className="w-full h-48 pt-1">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlySeries} barGap={4}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#DEE5E1" vertical={false} />
                  <XAxis
                    dataKey="month"
                    axisLine={{ stroke: '#DEE5E1' }}
                    tickLine={false}
                    tick={{ fontSize: 11, fill: '#52655F' }}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 11, fill: '#52655F' }}
                    tickFormatter={(v) => (v >= 1000 ? `₹${Math.round(v / 1000)}K` : `₹${v}`)}
                    width={46}
                  />
                  <Tooltip
                    formatter={(value) => [`₹${Number(value).toLocaleString('en-IN')}`, '']}
                    contentStyle={{
                      borderRadius: '10px',
                      borderColor: '#DEE5E1',
                      fontSize: '12px',
                    }}
                  />
                  <Bar
                    dataKey="incomeRupees"
                    name="Collected"
                    fill="#008B80"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={18}
                  />
                  <Bar
                    dataKey="expenseRupees"
                    name="Expenses"
                    fill="#153D32"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={18}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="flex items-center gap-4">
              <span className="flex items-center gap-1.5 text-xs text-[#52655F]">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#008B80]" aria-hidden="true" />
                Collected
              </span>
              <span className="flex items-center gap-1.5 text-xs text-[#52655F]">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#153D32]" aria-hidden="true" />
                Expenses
              </span>
            </div>
          </Link>

          {/* Recent Activity Card */}
          <section
            aria-label="Recent activity"
            className="bg-white rounded-xl border border-[#DEE5E1] p-4 flex flex-col gap-2"
          >
            <div className="flex items-center justify-between gap-2 pb-1">
              <h2 className="font-heading text-lg font-semibold text-[#06281F]">
                Recent activity
              </h2>
              <Link
                to="/owner/bookings"
                className="text-xs font-medium text-[#006A62] hover:underline py-1"
              >
                View all →
              </Link>
            </div>

            {recentActivity.length > 0 ? (
              <div className="divide-y divide-[#DEE5E1]">
                {recentActivity.map((item) => (
                  <div key={item.id} className="py-2.5 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-9 h-9 rounded-full bg-[#E6F7F2] text-[#006A62] text-xs font-semibold inline-flex items-center justify-center shrink-0">
                        {item.initials}
                      </span>
                      <div className="flex flex-col min-w-0">
                        <span className="text-sm text-[#06281F] truncate">{item.title}</span>
                        <span className="text-xs text-[#52655F] truncate">{item.subtitle}</span>
                      </div>
                    </div>
                    <span className="text-xs text-[#52655F] shrink-0 tabular-nums">
                      {formatDateIN(item.date)}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-6 text-center text-xs text-[#52655F]">
                No booking or payment activity recorded yet.
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
