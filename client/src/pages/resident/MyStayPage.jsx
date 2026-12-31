import { useState } from 'react';
import { Link, useNavigate, useOutletContext } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeftRight,
  ArrowRight,
  BadgeCheck,
  BedDouble,
  Bell,
  Building2,
  Calendar,
  CalendarCheck,
  CalendarPlus,
  Check,
  CheckCircle2,
  ChevronRight,
  Copy,
  CreditCard,
  DoorOpen,
  Eye,
  EyeOff,
  FileText,
  History,
  Home,
  LogOut,
  MapPin,
  Megaphone,
  MessageCircle,
  MessageSquare,
  Phone,
  Utensils,
  Wifi,
  Wrench,
} from 'lucide-react';
import { residentService } from '../../services/resident.service';
import { useAuthStore } from '../../store/useAuthStore';
import { EmptyState, ErrorState, PageSkeleton } from '../../components/common/StateFeedback';
import HostelChannelPanel from '../../components/resident/HostelChannelPanel';
import { formatDateIN, formatINR, isRealPropertyPhoto, resolveMediaUrl } from '../../utils/format';

export default function MyStayPage() {
  const navigate = useNavigate();
  const outletCtx = useOutletContext() || {};
  const unreadCount = outletCtx.unreadCount || 0;
  const user = useAuthStore((s) => s.user);
  const firstName = (user?.fullName || user?.name || '').split(' ')[0] || 'there';

  const [tab, setTab] = useState('CURRENT');
  const [showWifiPwd, setShowWifiPwd] = useState(false);
  const [copiedWifi, setCopiedWifi] = useState(false);

  const stayQuery = useQuery({
    queryKey: ['my-stay'],
    queryFn: residentService.getMyStay,
  });

  if (stayQuery.isLoading) {
    return (
      <div className="max-w-5xl mx-auto p-4">
        <PageSkeleton rows={4} />
      </div>
    );
  }

  if (stayQuery.isError) {
    return (
      <div className="max-w-3xl mx-auto p-6">
        <ErrorState message="Could not load My Stay dashboard." onRetry={() => stayQuery.refetch()} />
      </div>
    );
  }

  const data = stayQuery.data || {};
  const active = data.activeStayDetails;
  const upcoming = data.upcomingBookings || [];
  const past = data.pastStays || [];
  const counts = data.counts || { current: 0, upcoming: 0, past: 0 };

  const handleCopyWifi = async (text) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedWifi(true);
      window.setTimeout(() => setCopiedWifi(false), 1800);
    } catch {
      setCopiedWifi(false);
    }
  };

  const statusTabs = [
    { key: 'CURRENT', label: 'Current stay', count: counts.current, icon: Home },
    { key: 'UPCOMING', label: 'Upcoming', count: counts.upcoming, icon: CalendarCheck },
    { key: 'PAST', label: 'Past stays', count: counts.past, icon: History },
  ];

  const essentials = [
    { label: 'Food menu', icon: Utensils, to: '/my-stay/food-menu', sub: 'Daily RSVP' },
    { label: 'Service requests', icon: Wrench, to: '/my-stay/complaints', sub: 'Raise & track' },
    { label: 'Leave & visitors', icon: Calendar, to: '/my-stay/leave-visitors', sub: 'Passes & log' },
    { label: 'Documents', icon: FileText, to: '/my-stay/documents', sub: 'Agreement & KYC' },
    { label: 'Payments', icon: CreditCard, to: '/my-stay/payments', sub: 'Rent & receipts' },
    { label: 'Contact host', icon: MessageCircle, to: '/my-stay/community', sub: 'Direct chat' },
  ];

  const manageRows = [
    { label: 'Extend your stay', desc: 'Renew for upcoming months', icon: CalendarPlus, to: '/my-stay/extend' },
    { label: 'Request room change', desc: 'Ask property team to switch bed', icon: ArrowLeftRight, to: '/my-stay/community' },
    { label: 'Plan your move-out', desc: 'Submit checkout notice digitally', icon: LogOut, to: '/my-stay/checkout' },
  ];

  const hasDues = Number(active?.outstandingDuesPaise || 0) > 0;

  return (
    <div className="bg-[#FFFFFF] md:bg-[#F3FFF9] min-h-full">
      {/* 1. SIGNATURE DEEP FOREST MY STAY HEADER */}
      <header className="bg-[#06281F] text-white relative overflow-hidden pt-5 pb-6 md:pt-8 md:pb-8 rounded-b-[28px] md:rounded-b-none">
        {/* Subtle architectural brand linework */}
        <svg
          className="absolute -right-6 -top-4 w-56 h-56 md:w-80 md:h-80 text-[#02D8B4] opacity-10 pointer-events-none"
          viewBox="0 0 220 220"
          fill="none"
          aria-hidden="true"
        >
          <path d="M35 190V88L110 32L185 88V190" stroke="currentColor" strokeWidth="1.5" />
          <rect x="82" y="124" width="56" height="66" stroke="currentColor" strokeWidth="1.2" />
          <circle cx="110" cy="82" r="14" stroke="currentColor" strokeWidth="1.2" />
        </svg>

        <div className="relative z-10 max-w-[1280px] mx-auto px-4 md:px-6 lg:px-8">
          {/* Mobile Top Row: Title + Notification Bell */}
          <div className="flex items-center justify-between gap-2 mb-4 md:hidden">
            <div className="flex flex-col">
              <span className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#02D8B4]">
                YOUR HOME. YOUR SPACE.
              </span>
              <h1 className="font-headline text-2xl font-semibold text-white leading-tight">
                My Stay
              </h1>
            </div>

            <Link
              to="/notifications"
              aria-label={unreadCount > 0 ? `Notifications, ${unreadCount} unread` : 'Notifications'}
              className="relative w-11 h-11 rounded-full bg-[#16362C] border border-[#2D4D42] flex items-center justify-center text-white shrink-0 hover:bg-[#003732] transition"
            >
              <Bell className="w-5 h-5" />
              {unreadCount > 0 && (
                <span className="absolute top-2.5 right-2.5 w-2 h-2 rounded-full bg-[#02D8B4]" />
              )}
            </Link>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-8 lg:items-end">
            {/* Welcome + Status Selector Tabs */}
            <div className="lg:col-span-7 flex flex-col gap-4">
              <div className="flex flex-col gap-1">
                <span className="hidden md:inline-block text-[11px] font-medium uppercase tracking-[0.08em] text-[#02D8B4]">
                  YOUR HOME. YOUR SPACE.
                </span>
                <p className="text-xs md:text-sm text-[#ABCEC0]">
                  Welcome home, {firstName}.
                </p>
                <h2 className="font-headline text-xl sm:text-2xl md:text-3xl font-semibold text-white leading-snug text-balance">
                  Life feels better <span className="text-[#02D8B4]">when you&apos;re home.</span>
                </h2>
                <p className="text-xs md:text-sm text-[#ABCEC0]">
                  Everything about your everyday living, right here.
                </p>
              </div>

              {/* 3-Column Status Selector Cards */}
              <div className="grid grid-cols-3 gap-2 sm:gap-3 items-stretch" role="tablist" aria-label="Stay status filter">
                {statusTabs.map((item) => {
                  const Icon = item.icon;
                  const isSelected = tab === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      role="tab"
                      aria-selected={isSelected}
                      onClick={() => setTab(item.key)}
                      className={`h-full rounded-xl p-2.5 sm:p-3.5 flex flex-col items-start justify-between gap-1.5 text-left transition cursor-pointer ${
                        isSelected
                          ? 'bg-[#02D8B4] text-[#06281F]'
                          : 'bg-[#16362C] border border-[#2D4D42] text-[#E6F7F2] hover:bg-[#003732]'
                      }`}
                    >
                      <div className="w-full flex items-center justify-between gap-1">
                        <span className={`font-headline text-lg sm:text-xl font-semibold tabular-nums ${isSelected ? 'text-[#06281F]' : 'text-white'}`}>
                          {item.count}
                        </span>
                        <Icon className={`w-4 h-4 sm:w-5 sm:h-5 ${isSelected ? 'text-[#06281F]' : 'text-[#02D8B4]'}`} />
                      </div>
                      <span className={`text-[11px] sm:text-xs font-medium leading-tight ${isSelected ? 'text-[#06281F]' : 'text-[#E6F7F2]'}`}>
                        {item.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Digital Resident ID Preview Card */}
            <div className="lg:col-span-5">
              {active ? (
                <Link
                  to="/my-stay/resident-id"
                  className="bg-[#003732] border border-[#2D4D42] rounded-2xl p-4 sm:p-5 relative overflow-hidden flex flex-col gap-2.5 hover:bg-[#16362C] transition block"
                >
                  <svg
                    className="absolute -right-3 -bottom-3 w-24 h-24 text-[#02D8B4] opacity-15 pointer-events-none"
                    viewBox="0 0 96 96"
                    fill="none"
                    aria-hidden="true"
                  >
                    <rect x="16" y="22" width="64" height="44" rx="8" stroke="currentColor" strokeWidth="1.5" />
                    <circle cx="34" cy="42" r="7" stroke="currentColor" strokeWidth="1.5" />
                    <path d="M48 38H68M48 48H62" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                  </svg>

                  <div className="flex items-center justify-between gap-2 relative z-10">
                    <div className="flex items-center gap-1.5">
                      <BadgeCheck className="w-4 h-4 text-[#02D8B4]" />
                      <span className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#02D8B4]">
                        DIGITAL RESIDENT ID
                      </span>
                    </div>
                    <span className="text-[11px] font-medium bg-[#16362C] text-[#02D8B4] border border-[#2D4D42] rounded-full px-2.5 py-0.5">
                      Active resident
                    </span>
                  </div>

                  <div className="relative z-10">
                    <h3 className="font-headline text-base sm:text-lg font-semibold text-white">
                      Your resident identity.
                    </h3>
                    <p className="text-xs text-[#ABCEC0] mt-0.5">
                      {active.property?.name} · Room {active.room?.roomNumber} · Bed {active.bed?.bedNumber}
                    </p>
                  </div>

                  <div className="inline-flex items-center gap-1.5 text-[#02D8B4] text-xs font-medium pt-0.5 relative z-10">
                    <span>View Resident ID</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </div>
                </Link>
              ) : (
                <Link
                  to="/my-stay/join"
                  className="bg-[#003732] border border-[#2D4D42] rounded-2xl p-4 sm:p-5 flex flex-col gap-2 hover:bg-[#16362C] transition"
                >
                  <span className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#02D8B4]">
                    ALREADY LIVING IN A HOSTEL?
                  </span>
                  <h3 className="font-headline text-base sm:text-lg font-semibold text-white">
                    Connect your existing stay.
                  </h3>
                  <p className="text-xs text-[#ABCEC0]">
                    Enter your property invitation code to unlock menus, complaints, Wi-Fi &amp; community chat.
                  </p>
                  <div className="inline-flex items-center gap-1.5 text-[#02D8B4] text-xs font-medium pt-0.5">
                    <span>Join your property</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </div>
                </Link>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* MAIN CONTENT */}
      <div className="max-w-[1280px] mx-auto px-4 md:px-6 lg:px-8 pt-5 pb-10 space-y-6">
        {tab === 'CURRENT' && (
          <>
            {!active ? (
              <div className="bg-white border border-[#DEE5E1] rounded-2xl p-6">
                <EmptyState
                  icon={BedDouble}
                  title="No Active Stay Yet"
                  description="Once you book a bed and check in at a Hostelzzz property, your stay dashboard, Wi-Fi, food menu, and rent receipts unlock here."
                  actionLabel="Explore Stays"
                  onAction={() => navigate('/explore')}
                />
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* LEFT COLUMN */}
                <div className="lg:col-span-7 space-y-6">
                  {/* 5. YOUR CURRENT HOME + 6. ROOM ALLOCATION + 7. TIMELINE */}
                  <section aria-labelledby="current-home-heading" className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <h2 id="current-home-heading" className="font-headline text-lg sm:text-xl font-semibold text-[#06281F]">
                        Your current home
                      </h2>
                      <span className="text-xs font-medium bg-[#E6F7F2] text-[#06281F] px-2.5 py-1 rounded-full">
                        Active stay
                      </span>
                    </div>

                    <article className="bg-white border border-[#DEE5E1] rounded-2xl overflow-hidden flex flex-col">
                      <div className="relative aspect-video sm:aspect-[16/9] bg-[#F3FFF9] overflow-hidden">
                        {isRealPropertyPhoto(active.property?.images?.[0]?.url) ? (
                          <img
                            src={resolveMediaUrl(active.property.images[0].url, '')}
                            alt={active.property?.name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-xs text-[#52655F]">
                            No photo yet
                          </div>
                        )}
                        <span className="absolute top-3 left-3 inline-flex items-center gap-1 bg-[#06281F] text-white rounded-full px-2.5 py-1 text-xs font-medium">
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#02D8B4]" />
                          Active stay
                        </span>
                      </div>

                      <div className="p-4 sm:p-5 flex flex-col gap-4">
                        <div className="flex flex-col gap-1">
                          <h3 className="font-headline text-lg sm:text-xl font-semibold text-[#06281F]">
                            {active.property?.name}
                          </h3>
                          <p className="flex items-center gap-1 text-xs sm:text-sm text-[#52655F]">
                            <MapPin className="w-4 h-4 text-[#006A62] shrink-0" />
                            <span>{active.property?.locality}, {active.property?.city}</span>
                          </p>
                        </div>

                        {/* Room Allocation Details (3 equal soft-mint tiles) */}
                        <div className="grid grid-cols-3 gap-2 sm:gap-3 items-stretch">
                          <div className="bg-[#E6F7F2] rounded-xl p-3 flex flex-col gap-1">
                            <BedDouble className="w-4 h-4 text-[#006A62]" />
                            <span className="font-headline text-sm sm:text-base font-semibold text-[#06281F] tabular-nums">
                              {active.bed?.bedNumber}
                            </span>
                            <span className="text-[11px] font-medium text-[#52655F]">Bed</span>
                          </div>
                          <div className="bg-[#E6F7F2] rounded-xl p-3 flex flex-col gap-1">
                            <DoorOpen className="w-4 h-4 text-[#006A62]" />
                            <span className="font-headline text-sm sm:text-base font-semibold text-[#06281F] tabular-nums">
                              {active.room?.roomNumber}
                            </span>
                            <span className="text-[11px] font-medium text-[#52655F]">Room</span>
                          </div>
                          <div className="bg-[#E6F7F2] rounded-xl p-3 flex flex-col gap-1">
                            <Building2 className="w-4 h-4 text-[#006A62]" />
                            <span className="font-headline text-sm sm:text-base font-semibold text-[#06281F]">
                              {active.floor?.label?.replace(' Floor', '') || '2nd'}
                            </span>
                            <span className="text-[11px] font-medium text-[#52655F]">Floor</span>
                          </div>
                        </div>

                        {/* Compact Facility Indicators */}
                        <div className="flex items-center gap-4 flex-wrap">
                          <span className="inline-flex items-center gap-1.5 text-xs sm:text-sm text-[#06281F]">
                            <Wifi className="w-4 h-4 text-[#006A62]" />
                            {active.property?.hasWifi ? 'Wi-Fi available' : 'Wi-Fi unavailable'}
                          </span>
                          <span className="inline-flex items-center gap-1.5 text-xs sm:text-sm text-[#06281F]">
                            <Utensils className="w-4 h-4 text-[#006A62]" />
                            {active.property?.hasFood ? 'Food available' : 'Self-catering'}
                          </span>
                        </div>

                        {/* Accommodation Timeline */}
                        <div className="pt-3 border-t border-[#DEE5E1] space-y-2.5">
                          <div className="grid grid-cols-2 gap-3 text-xs sm:text-sm">
                            <div>
                              <span className="block text-[11px] text-[#52655F]">Check-in date</span>
                              <span className="font-medium text-[#06281F]">{formatDateIN(active.checkInDate)}</span>
                            </div>
                            <div className="text-right">
                              <span className="block text-[11px] text-[#52655F]">Scheduled check-out</span>
                              <span className="font-medium text-[#06281F]">{formatDateIN(active.expectedCheckoutDate)}</span>
                            </div>
                          </div>

                          <div className="bg-[#E6F7F2] rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
                            <span className="text-[#06281F] font-medium">
                              {active.remainingDays} days remaining in current cycle
                            </span>
                            <Link
                              to="/my-stay/resident-id"
                              className="inline-flex items-center gap-1 text-[#006A62] font-semibold shrink-0 hover:underline"
                            >
                              View details <ArrowRight className="w-3.5 h-3.5" />
                            </Link>
                          </div>
                        </div>
                      </div>
                    </article>
                  </section>

                  {/* 4. YOUR EVERYDAY ESSENTIALS 3x2 GRID (Elite only) */}
                  {active.eliteEnabled !== false ? (
                    <>
                      <section aria-labelledby="essentials-heading" className="space-y-3">
                        <h2 id="essentials-heading" className="font-headline text-lg sm:text-xl font-semibold text-[#06281F]">
                          Your everyday essentials
                        </h2>
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-3">
                          {essentials.map((item) => {
                            const Icon = item.icon;
                            return (
                              <Link
                                key={item.label}
                                to={item.to}
                                className="bg-white border border-[#DEE5E1] rounded-2xl p-3.5 flex flex-col gap-2 hover:border-[#008B80] hover:bg-[#F3FFF9] transition"
                              >
                                <span className="w-10 h-10 rounded-xl bg-[#E6F7F2] text-[#006A62] flex items-center justify-center">
                                  <Icon className="w-5 h-5" />
                                </span>
                                <div>
                                  <div className="text-sm font-medium text-[#06281F] leading-snug">{item.label}</div>
                                  <div className="text-[11px] text-[#52655F]">{item.sub}</div>
                                </div>
                              </Link>
                            );
                          })}
                        </div>
                      </section>

                      {/* 5. HOSTEL COMMUNITY CHANNEL + CONNECT */}
                      <section aria-label="Hostelzzz Connect" className="space-y-3">
                        <HostelChannelPanel compact />
                        <div className="bg-[#E6F7F2] border border-[#D2E7DF] rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                          <div className="flex items-start gap-3">
                            <span className="w-11 h-11 rounded-xl bg-[#06281F] text-[#02D8B4] flex items-center justify-center shrink-0">
                              <MessageSquare className="w-5 h-5" />
                            </span>
                            <div>
                              <span className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#006A62]">
                                HOSTELZZZ CONNECT
                              </span>
                              <h3 className="font-headline text-base sm:text-lg font-semibold text-[#06281F]">
                                Full hostel channel in Connect.
                              </h3>
                              <p className="text-xs sm:text-sm text-[#52655F] mt-0.5">
                                View all posts, pinned updates, and report anything unsafe directly from Connect.
                              </p>
                            </div>
                          </div>
                          <Link
                            to="/my-stay/community"
                            className="w-full sm:w-auto shrink-0 min-h-11 px-5 rounded-xl bg-[#06281F] text-white text-sm font-medium inline-flex items-center justify-center gap-1.5 hover:opacity-95 transition"
                          >
                            Open Connect <ArrowRight className="w-4 h-4 text-[#02D8B4]" />
                          </Link>
                        </div>
                      </section>
                    </>
                  ) : (
                    <section className="bg-[#E6F7F2] border border-[#D2E7DF] rounded-2xl p-5 space-y-2">
                      <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#006A62]">
                        Plan notice · {active.currentPlanName || 'Standard'}
                      </div>
                      <h2 className="font-headline text-base font-semibold text-[#06281F]">
                        My Stay features require the Elite plan
                      </h2>
                      <p className="text-sm text-[#52655F] leading-relaxed">
                        {active.myStayLockedMessage ||
                          'Food menu & RSVP, Wi-Fi details, announcements, complaints, and the hostel community channel open when your hostel is on the Elite plan.'}
                      </p>
                      {active.hostContactPhone && (
                        <a
                          href={`tel:${active.hostContactPhone}`}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#006A62] hover:underline pt-1"
                        >
                          <Phone className="w-3.5 h-3.5" /> Contact host: {active.hostContactPhone}
                        </a>
                      )}
                    </section>
                  )}
                </div>

                {/* RIGHT COLUMN */}
                <div className="lg:col-span-5 space-y-6">
                  {/* 3. YOUR RENT & PAYMENTS DARK CARD */}
                  <section aria-labelledby="rent-heading">
                    <div className="bg-[#06281F] text-white rounded-2xl p-5 border border-[#16362C] space-y-4">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <span id="rent-heading" className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#02D8B4]">
                          YOUR RENT &amp; RECEIPTS
                        </span>
                        <span
                          className={`text-[11px] font-medium rounded-full px-2.5 py-0.5 text-white ${
                            hasDues ? 'bg-[#B45309]' : 'bg-[#006B58]'
                          }`}
                        >
                          {hasDues ? 'Balance recorded' : 'All settled'}
                        </span>
                      </div>

                      <div>
                        <p className="text-xs text-[#ABCEC0]">Recorded dues</p>
                        <p className="font-headline text-3xl font-semibold text-white tabular-nums mt-0.5">
                          {formatINR(active.outstandingDuesPaise)}
                        </p>
                      </div>

                      <div className="grid grid-cols-2 gap-2.5">
                        <div className="bg-[#16362C] border border-[#2D4D42] rounded-xl p-3">
                          <span className="block text-[11px] text-[#ABCEC0]">Monthly rent</span>
                          <span className="font-headline text-base font-semibold text-white tabular-nums">
                            {formatINR(active.monthlyRentPaise)}
                          </span>
                        </div>
                        <div className="bg-[#16362C] border border-[#2D4D42] rounded-xl p-3">
                          <span className="block text-[11px] text-[#ABCEC0]">Deposit held</span>
                          <span className="font-headline text-base font-semibold text-[#02D8B4] tabular-nums">
                            {formatINR(active.deposit?.amountHeldPaise || active.securityDepositPaise)}
                          </span>
                        </div>
                      </div>

                      <div className="space-y-2">
                        <Link
                          to="/my-stay/payments"
                          className="w-full min-h-12 rounded-xl bg-[#02D8B4] text-[#06281F] font-headline text-sm font-semibold inline-flex items-center justify-center gap-1.5 hover:opacity-90 transition"
                        >
                          View rent &amp; receipts <ArrowRight className="w-4 h-4" />
                        </Link>
                        <Link
                          to="/my-stay/payments"
                          className="w-full py-1 text-center text-xs font-medium text-[#ABCEC0] hover:text-white inline-flex items-center justify-center gap-1 transition"
                        >
                          Settled directly with hostel owner
                        </Link>
                      </div>
                    </div>
                  </section>

                  {/* 6. MANAGE YOUR STAY */}
                  <section aria-labelledby="manage-stay-heading" className="space-y-3">
                    <h2 id="manage-stay-heading" className="font-headline text-lg font-semibold text-[#06281F]">
                      Manage your stay
                    </h2>
                    <div className="bg-white border border-[#DEE5E1] rounded-2xl divide-y divide-[#DEE5E1] overflow-hidden">
                      {manageRows.map((row) => {
                        const Icon = row.icon;
                        return (
                          <Link
                            key={row.label}
                            to={row.to}
                            className="p-3.5 sm:p-4 flex items-center justify-between gap-3 hover:bg-[#F3FFF9] transition"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <span className="w-10 h-10 rounded-xl bg-[#E6F7F2] text-[#006A62] flex items-center justify-center shrink-0">
                                <Icon className="w-5 h-5" />
                              </span>
                              <div className="min-w-0">
                                <div className="text-sm font-medium text-[#06281F]">{row.label}</div>
                                <div className="text-xs text-[#52655F] truncate">{row.desc}</div>
                              </div>
                            </div>
                            <ChevronRight className="w-4 h-4 text-[#81958E] shrink-0" />
                          </Link>
                        );
                      })}
                    </div>
                  </section>

                  {active.eliteEnabled !== false && (
                    <>
                      {/* 7. STAY CONNECTED (Wi-Fi & CONTACTS) */}
                      <section aria-labelledby="wifi-heading" className="space-y-3">
                        <h2 id="wifi-heading" className="font-headline text-lg font-semibold text-[#06281F]">
                          Stay connected
                        </h2>
                        <div className="bg-white border border-[#DEE5E1] rounded-2xl p-4 space-y-3">
                          <div className="flex items-center gap-2 text-sm font-medium text-[#06281F]">
                            <Wifi className="w-4 h-4 text-[#006A62]" />
                            <span>Wi-Fi &amp; property contacts</span>
                          </div>

                          {active.wifiCredentials?.networkName ? (
                            <div className="bg-[#F3FFF9] border border-[#D2E7DF] rounded-xl p-3 space-y-2 text-xs">
                              <div className="flex items-center justify-between gap-2">
                                <div className="min-w-0">
                                  <span className="block text-[11px] text-[#52655F]">Network</span>
                                  <span className="font-semibold text-[#06281F] truncate block">
                                    {active.wifiCredentials.networkName}
                                  </span>
                                </div>
                              </div>

                              <div className="pt-2 border-t border-[#D2E7DF] flex items-center justify-between gap-2">
                                <div className="min-w-0">
                                  <span className="block text-[11px] text-[#52655F]">Password</span>
                                  <span className="font-semibold text-[#06281F] font-mono">
                                    {showWifiPwd ? active.wifiCredentials.password : '••••••••••'}
                                  </span>
                                </div>
                                <div className="flex items-center gap-1.5 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => handleCopyWifi(active.wifiCredentials.password)}
                                    className="px-2.5 py-1.5 rounded-lg bg-white border border-[#D2E7DF] text-[#006A62] font-medium inline-flex items-center gap-1 hover:bg-[#E6F7F2] transition cursor-pointer shrink-0"
                                  >
                                    {copiedWifi ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                                    {copiedWifi ? 'Copied' : 'Copy'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setShowWifiPwd((v) => !v)}
                                    className="px-2.5 py-1.5 rounded-lg bg-white border border-[#D2E7DF] text-[#006A62] font-medium inline-flex items-center gap-1 hover:bg-[#E6F7F2] transition cursor-pointer shrink-0"
                                  >
                                    {showWifiPwd ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                                    {showWifiPwd ? 'Hide' : 'Reveal'}
                                  </button>
                                </div>
                              </div>
                            </div>
                          ) : (
                            <p className="text-xs text-[#52655F]">Ask the property warden for Wi-Fi credentials.</p>
                          )}

                          <div className="space-y-2 pt-1">
                            {(active.property?.emergencyContacts || []).map((c, idx) => (
                              <a
                                key={idx}
                                href={`tel:${c.phone}`}
                                className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-white border border-[#DEE5E1] hover:bg-[#F3FFF9] transition text-xs"
                              >
                                <span className="text-[#52655F] font-medium">{c.label}</span>
                                <span className="font-semibold text-[#006A62] inline-flex items-center gap-1">
                                  <Phone className="w-3.5 h-3.5" />
                                  {c.phone}
                                </span>
                              </a>
                            ))}
                          </div>
                        </div>
                      </section>

                      {/* 8. AROUND YOUR HOME (ANNOUNCEMENTS) */}
                      <section aria-labelledby="announcements-heading" className="space-y-3">
                        <div className="flex items-center justify-between">
                          <h2 id="announcements-heading" className="font-headline text-lg font-semibold text-[#06281F]">
                            Around your home
                          </h2>
                          <Link to="/my-stay/announcements" className="text-xs font-medium text-[#006A62] hover:underline">
                            View all →
                          </Link>
                        </div>

                        <div className="space-y-2.5">
                          {(active.announcements || []).slice(0, 2).map((ann) => (
                            <Link
                              key={ann._id}
                              to="/my-stay/announcements"
                              className="block bg-white border border-[#DEE5E1] rounded-2xl p-3.5 hover:border-[#008B80] transition"
                            >
                              <div className="flex items-start gap-2.5">
                                <span className="w-8 h-8 rounded-lg bg-[#E6F7F2] text-[#006A62] flex items-center justify-center shrink-0 mt-0.5">
                                  <Megaphone className="w-4 h-4" />
                                </span>
                                <div className="min-w-0">
                                  <div className="text-sm font-medium text-[#06281F]">{ann.title}</div>
                                  <div className="text-xs text-[#52655F] line-clamp-2 mt-0.5">{ann.body}</div>
                                </div>
                              </div>
                            </Link>
                          ))}
                          {(!active.announcements || active.announcements.length === 0) && (
                            <div className="bg-white border border-[#DEE5E1] rounded-2xl p-4 text-xs text-[#52655F]">
                              No recent property announcements.
                            </div>
                          )}
                        </div>
                      </section>
                    </>
                  )}
                </div>
              </div>
            )}

            {/* 9. YOUR STAY JOURNEY (PAST HISTORY) */}
            <section aria-labelledby="journey-heading" className="space-y-3 pt-1">
              <div className="flex items-center justify-between">
                <h2 id="journey-heading" className="font-headline text-lg sm:text-xl font-semibold text-[#06281F]">
                  Your stay journey
                </h2>
                <Link to="/my-stay/history" className="text-xs font-medium text-[#006A62] hover:underline">
                  View all →
                </Link>
              </div>

              {past.length === 0 ? (
                <div className="bg-white border border-[#DEE5E1] rounded-2xl p-4 text-xs text-[#52655F]">
                  No past stays completed yet.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {past.slice(0, 2).map((s) => {
                    const days = Math.max(
                      1,
                      Math.round((new Date(s.actualCheckoutDate || s.expectedCheckoutDate) - new Date(s.checkInDate)) / 86400000)
                    );
                    const totalPaidEst = Math.max(1, Math.round(days / 30)) * s.monthlyRentPaise;
                    return (
                      <Link
                        key={s._id}
                        to="/my-stay/history"
                        className="bg-white border border-[#DEE5E1] rounded-2xl p-3.5 flex items-center gap-3 hover:border-[#008B80] transition"
                      >
                        <img
                          src={s.property?.images?.[0]?.url || '/images/room-staybuddy.jpg'}
                          alt={s.property?.name}
                          className="w-20 h-16 rounded-xl object-cover shrink-0"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="font-headline font-semibold text-sm text-[#06281F] truncate">
                            {s.property?.name}
                          </div>
                          <div className="text-[11px] text-[#52655F] truncate">
                            {s.property?.locality}, {s.property?.city}
                          </div>
                          <div className="text-[11px] text-[#52655F] mt-0.5">
                            {formatDateIN(s.checkInDate)} – {formatDateIN(s.actualCheckoutDate || s.expectedCheckoutDate)} ({days} days)
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#E6F7F2] text-[#006B58] text-[10px] font-medium">
                            <Check className="w-3 h-3" /> Completed
                          </span>
                          <div className="font-headline font-semibold text-sm text-[#06281F] tabular-nums mt-1">
                            {formatINR(totalPaidEst)}
                          </div>
                        </div>
                        <ChevronRight className="w-4 h-4 text-[#81958E] shrink-0" />
                      </Link>
                    );
                  })}
                </div>
              )}
            </section>
          </>
        )}

        {tab === 'UPCOMING' && (
          <div className="space-y-3">
            {upcoming.length === 0 ? (
              <div className="bg-white border border-[#DEE5E1] rounded-2xl p-6">
                <EmptyState
                  icon={CalendarCheck}
                  title="No upcoming stays"
                  description="Your confirmed bookings ready for check-in appear here."
                  actionLabel="Explore Stays"
                  onAction={() => navigate('/explore')}
                />
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {upcoming.map((b) => (
                  <Link
                    key={b._id}
                    to={`/bookings/${b._id}`}
                    className="bg-white border border-[#DEE5E1] rounded-2xl p-4 flex items-center justify-between gap-3 hover:border-[#008B80] transition"
                  >
                    <div className="min-w-0">
                      <h3 className="font-headline font-semibold text-base text-[#06281F] truncate">
                        {b.property?.name}
                      </h3>
                      <p className="text-xs text-[#52655F] mt-0.5">
                        Bed {b.bed?.bedNumber} · Room {b.room?.roomNumber} · Move-in {formatDateIN(b.moveInDate)}
                      </p>
                    </div>
                    <span className="px-3 py-1 rounded-full bg-[#E6F7F2] text-[#006A62] text-xs font-medium shrink-0">
                      {b.status}
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'PAST' && (
          <div className="space-y-3">
            {past.length === 0 ? (
              <div className="bg-white border border-[#DEE5E1] rounded-2xl p-6">
                <EmptyState icon={History} title="No past stays" description="Completed stays will appear in your history here." />
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {past.map((s) => (
                  <div
                    key={s._id}
                    className="bg-white border border-[#DEE5E1] rounded-2xl p-4 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <h3 className="font-headline font-semibold text-base text-[#06281F] truncate">
                        {s.property?.name}
                      </h3>
                      <p className="text-xs text-[#52655F] mt-0.5">
                        {s.stayNumber} · {formatDateIN(s.checkInDate)} – {formatDateIN(s.actualCheckoutDate || s.expectedCheckoutDate)}
                      </p>
                    </div>
                    <span className="font-headline font-semibold text-sm text-[#006A62] tabular-nums shrink-0">
                      {formatINR(s.monthlyRentPaise)}/mo
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* 10. BRAND FOOTER (Stitch HZ-RES-030-V5) */}
        <footer className="py-6 flex flex-col items-center text-center gap-2">
          <svg className="w-8 h-8 text-[#006A62]" viewBox="0 0 32 32" fill="none" aria-hidden="true">
            <path d="M5 14.5L16 5l11 9.5V26a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V14.5z" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M16 22.5s-4.2-2.6-4.2-5.4a2.4 2.4 0 0 1 4.2-1.5 2.4 2.4 0 0 1 4.2 1.5c0 2.8-4.2 5.4-4.2 5.4z" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <div>
            <p className="font-headline text-lg sm:text-xl font-semibold text-[#06281F] leading-snug">
              More than a place to stay.
            </p>
            <p className="font-headline text-lg sm:text-xl font-semibold text-[#006A62] leading-snug">
              A place to belong.
            </p>
          </div>
          <span className="text-xs text-[#52655F]">Hostelzzz · Your everyday living companion.</span>
        </footer>
      </div>
    </div>
  );
}
