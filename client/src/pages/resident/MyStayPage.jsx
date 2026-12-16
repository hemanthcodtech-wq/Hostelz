import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  BedDouble,
  Building2,
  Calendar,
  CalendarPlus,
  Check,
  ChevronRight,
  CreditCard,
  DoorOpen,
  FileText,
  LogOut,
  MapPin,
  Megaphone,
  MessageCircle,
  Phone,
  Utensils,
  Wifi,
  Wrench,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { residentService } from '../../services/resident.service';
import { EmptyState, ErrorState, PageSkeleton } from '../../components/common/StateFeedback';
import { formatDateIN, formatINR } from '../../utils/format';

export default function MyStayPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [tab, setTab] = useState('CURRENT');
  const [showWifiPwd, setShowWifiPwd] = useState(false);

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

  const primaryActions = [
    { label: 'Pay Rent', icon: CreditCard, to: '/my-stay/payments' },
    { label: 'Extend Stay', icon: CalendarPlus, to: '/my-stay/extend' },
    { label: 'Raise Request', icon: Wrench, to: '/my-stay/complaints' },
    { label: 'Contact Host', icon: MessageCircle, to: '/my-stay/community' },
    { label: 'Check-out', icon: LogOut, to: '/my-stay/checkout' },
  ];

  const quickTiles = [
    { label: 'Food Menu', icon: Utensils, bg: 'bg-[#E6F7F2]', color: 'text-[#006A62]', to: '/my-stay/food-menu' },
    { label: 'Documents', icon: FileText, bg: 'bg-[#E6F7F2]', color: 'text-[#006A62]', to: '/my-stay/documents' },
    { label: 'Leave & Visit', icon: Calendar, bg: 'bg-[#E6F7F2]', color: 'text-[#006A62]', to: '/my-stay/leave-visitors' },
    { label: 'Complaints', icon: Wrench, bg: 'bg-[#E6F7F2]', color: 'text-[#006A62]', to: '/my-stay/complaints' },
    { label: 'Payments', icon: CreditCard, bg: 'bg-[#E6F7F2]', color: 'text-[#006A62]', to: '/my-stay/payments' },
  ];

  return (
    <div className="bg-[#F3FFF9] min-h-full">
      <div className="max-w-[1440px] mx-auto px-4 md:px-6 lg:px-8 pt-3 md:pt-8 space-y-5 pb-8">
        {/* Desktop Title */}
        <div className="hidden md:flex items-center justify-between">
          <div>
            <h1 className="font-heading text-2xl font-semibold text-[#06281F]">{t('myStay')}</h1>
            <p className="text-sm text-[#52655F]">{t('myStaySub')}</p>
          </div>
          {active && (
            <div className="flex items-center gap-2">
              <Link to="/my-stay/food-menu" className="px-4 py-2 rounded-full bg-white border border-[#D2E7DF] text-xs font-medium text-[#06281F]">
                Food &amp; Weekly Menu
              </Link>
              <Link to="/my-stay/community" className="px-4 py-2 rounded-full bg-[#006A62] text-white text-xs font-medium">
                Resident Community
              </Link>
            </div>
          )}
        </div>

        {/* Segment Tabs */}
        <div className="grid grid-cols-3 gap-2">
          {[
            { key: 'CURRENT', label: `Current Stay (${counts.current})`, icon: BedDouble },
            { key: 'UPCOMING', label: `Upcoming (${counts.upcoming})`, icon: Calendar },
            { key: 'PAST', label: `Past Stays (${counts.past})`, icon: Check },
          ].map((item) => {
            const Icon = item.icon;
            const isSelected = tab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setTab(item.key)}
                className={`py-2.5 px-2 rounded-full text-[11px] sm:text-xs font-medium inline-flex items-center justify-center gap-1.5 transition cursor-pointer ${
                  isSelected
                    ? 'bg-[#006A62] text-white'
                    : 'bg-white text-[#06281F] border border-[#D2E7DF]'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </div>

        {tab === 'CURRENT' && (
          <>
            {!active ? (
              <EmptyState
                icon={BedDouble}
                title="No Active Stay Yet"
                description="Once you book a bed and check in at a Hostelzzz property, your stay dashboard, Wi-Fi, food menu, and rent receipts unlock here."
                actionLabel="Explore Stays"
                onAction={() => navigate('/explore')}
              />
            ) : (
              <div className="space-y-4">
                {/* Stitch HZ-RES-031: Digital Resident ID Banner */}
                <div className="rounded-2xl bg-[#06281F] text-white p-4 sm:p-5 border border-[#16362C] flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#02D8B4]">
                      DIGITAL RESIDENT ID
                    </p>
                    <div className="font-heading font-semibold text-base sm:text-lg mt-0.5">
                      {active.property?.name} • Room {active.room?.roomNumber}, Bed {active.bed?.bedNumber}
                    </div>
                  </div>
                  <Link
                    to="/my-stay/resident-id"
                    className="px-3 py-1 rounded-full bg-[#16362C] border border-[#2D4D42] text-xs font-medium text-[#8CF4E7] hover:bg-[#2D4D42] transition"
                  >
                    View Resident ID →
                  </Link>
                </div>

                {/* Active Stay Card */}
                <div className="bg-white rounded-2xl border border-[#D2E7DF] p-4 space-y-4">
                  <div className="flex flex-col sm:flex-row gap-3.5">
                    <div className="relative w-full sm:w-44 h-36 sm:h-32 rounded-xl overflow-hidden shrink-0 bg-[#E6F7F2]">
                      <img
                        src={active.property?.images?.[0]?.url || '/images/room-lakeview.jpg'}
                        alt={active.property?.name}
                        className="w-full h-full object-cover"
                      />
                      <span className="absolute top-2 left-2 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#006A62] text-white text-[11px] font-medium">
                        <Check className="w-3 h-3" /> Active Stay
                      </span>
                    </div>

                    <div className="flex-1 min-w-0 space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <h2 className="font-heading text-lg sm:text-xl font-semibold text-[#06281F] truncate">
                          {active.property?.name}
                        </h2>
                        <span className="px-2.5 py-0.5 rounded-full bg-[#E6F7F2] text-[#006A62] text-[11px] font-medium shrink-0">
                          {active.remainingDays} Days Left
                        </span>
                      </div>

                      <div className="text-xs text-[#52655F] flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-[#008B80]" />
                        {active.property?.locality}, {active.property?.city}
                      </div>

                      <div className="text-xs text-[#06281F] flex items-center gap-1.5">
                        <BedDouble className="w-3.5 h-3.5 text-[#006A62]" />
                        <span>
                          Bed: <strong>{active.bed?.bedNumber}</strong> | Room: <strong>{active.room?.roomNumber}</strong>
                        </span>
                      </div>

                      <div className="text-xs text-[#52655F] flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-[#006A62]" />
                        <span>Check-in: <strong className="text-[#06281F]">{formatDateIN(active.checkInDate)}</strong></span>
                      </div>

                      <div className="text-xs text-[#52655F] flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-[#008B80]" />
                        <span>
                          Check-out: <strong className="text-[#06281F]">{formatDateIN(active.expectedCheckoutDate)}</strong> ({active.remainingDays} Days)
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* 5 Quick Action Buttons inside Active Stay Card */}
                  <div className="grid grid-cols-5 gap-1.5 sm:gap-3 pt-1">
                    {primaryActions.map((act) => {
                      const Icon = act.icon;
                      return (
                        <Link
                          key={act.label}
                          to={act.to}
                          className="flex flex-col items-center justify-center p-2 rounded-xl border border-[#D2E7DF] bg-[#F3FFF9] hover:border-[#006A62] text-center transition"
                        >
                          <Icon className="w-5 h-5 text-[#006A62]" />
                          <span className="mt-1 text-[10px] sm:text-xs font-medium text-[#06281F] leading-tight">
                            {act.label}
                          </span>
                        </Link>
                      );
                    })}
                  </div>
                </div>

                {/* Stay Details 5-column Bar matching Reference Image 6 */}
                <div className="space-y-2">
                  <h3 className="font-heading font-bold text-base text-[#101820]">Stay Details</h3>
                  <div className="hz-card p-3.5 grid grid-cols-5 gap-2 text-center">
                    <div className="flex flex-col items-center">
                      <BedDouble className="w-5 h-5 text-[#006A62] mb-1" />
                      <div className="font-heading font-extrabold text-xs sm:text-sm text-[#101820]">
                        {active.bed?.bedNumber}
                      </div>
                      <div className="text-[10px] text-[#64748B]">Bed No.</div>
                    </div>
                    <div className="flex flex-col items-center">
                      <DoorOpen className="w-5 h-5 text-[#006A62] mb-1" />
                      <div className="font-heading font-extrabold text-xs sm:text-sm text-[#101820]">
                        {active.room?.roomNumber}
                      </div>
                      <div className="text-[10px] text-[#64748B]">Room No.</div>
                    </div>
                    <div className="flex flex-col items-center">
                      <Building2 className="w-5 h-5 text-[#006A62] mb-1" />
                      <div className="font-heading font-extrabold text-xs sm:text-sm text-[#101820]">
                        {active.floor?.label || '2nd Floor'}
                      </div>
                      <div className="text-[10px] text-[#64748B]">Floor</div>
                    </div>
                    <div className="flex flex-col items-center">
                      <Wifi className="w-5 h-5 text-[#006A62] mb-1" />
                      <div className="font-heading font-extrabold text-xs sm:text-sm text-[#101820]">
                        {active.property?.hasWifi ? 'Yes' : 'No'}
                      </div>
                      <div className="text-[10px] text-[#64748B]">Wi-Fi</div>
                    </div>
                    <div className="flex flex-col items-center">
                      <Utensils className="w-5 h-5 text-[#006A62] mb-1" />
                      <div className="font-heading font-extrabold text-xs sm:text-sm text-[#101820]">
                        {active.property?.hasFood ? 'Yes' : 'No'}
                      </div>
                      <div className="text-[10px] text-[#64748B]">Food</div>
                    </div>
                  </div>
                </div>

                {/* Quick Actions 5 Pastel Square Tiles matching Reference Image 6 */}
                <div className="space-y-2">
                  <h3 className="font-heading font-bold text-base text-[#101820]">Quick Actions</h3>
                  <div className="grid grid-cols-5 gap-2 sm:gap-3">
                    {quickTiles.map((tile) => {
                      const Icon = tile.icon;
                      return (
                        <Link
                          key={tile.label}
                          to={tile.to}
                          className={`${tile.bg} rounded-2xl p-2 sm:p-3.5 flex flex-col items-center justify-center text-center hover:scale-[1.03] transition shadow-2xs`}
                        >
                          <Icon className={`w-6 h-6 ${tile.color} mb-1`} />
                          <span className="text-[10px] sm:text-xs font-bold text-[#101820] leading-tight">
                            {tile.label}
                          </span>
                        </Link>
                      );
                    })}
                  </div>
                </div>

                {/* Private Resident Info: Financials, Wi-Fi Credentials, Emergency Contacts, Announcements */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="hz-card p-4 space-y-2">
                    <div className="text-xs font-bold uppercase text-[#008B80]">Financial Summary</div>
                    <div className="flex justify-between text-sm">
                      <span className="text-[#64748B]">Monthly Rent</span>
                      <span className="font-bold">{formatINR(active.monthlyRentPaise)}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-[#64748B]">Outstanding Dues</span>
                      <span className="font-extrabold text-[#DC2626]">{formatINR(active.outstandingDuesPaise)}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-[#64748B]">Deposit Held</span>
                      <span className="font-bold text-[#006A62]">{formatINR(active.deposit?.amountHeldPaise || active.securityDepositPaise)}</span>
                    </div>
                  </div>

                  <div className="hz-card p-4 space-y-2">
                    <div className="text-xs font-bold uppercase text-[#008B80] flex items-center gap-1.5">
                      <Wifi className="w-4 h-4" /> Property Wi-Fi & Contacts
                    </div>
                    {active.wifiCredentials?.networkName ? (
                      <div className="text-xs space-y-1">
                        <div>Network: <strong>{active.wifiCredentials.networkName}</strong></div>
                        <div className="flex items-center justify-between">
                          <span>
                            Password:{' '}
                            <strong>{showWifiPwd ? active.wifiCredentials.password : '••••••••••'}</strong>
                          </span>
                          <button
                            type="button"
                            onClick={() => setShowWifiPwd((v) => !v)}
                            className="text-[#008B80] font-bold cursor-pointer"
                          >
                            {showWifiPwd ? 'Hide' : 'Reveal'}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <p className="text-xs text-[#64748B]">Ask warden for Wi-Fi credentials.</p>
                    )}
                    <div className="pt-1 border-t border-slate-100 space-y-1 text-xs">
                      {(active.property?.emergencyContacts || []).map((c, idx) => (
                        <div key={idx} className="flex items-center justify-between">
                          <span className="text-[#64748B]">{c.label}</span>
                          <span className="font-semibold text-[#101820] inline-flex items-center gap-1">
                            <Phone className="w-3 h-3 text-[#006A62]" /> {c.phone}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="hz-card p-4 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase text-[#008B80] flex items-center gap-1.5">
                        <Megaphone className="w-4 h-4" /> Announcements
                      </span>
                      <Link to="/my-stay/announcements" className="text-[11px] font-bold text-[#008B80]">
                        All →
                      </Link>
                    </div>
                    {(active.announcements || []).slice(0, 2).map((ann) => (
                      <div key={ann._id} className="p-2.5 rounded-xl bg-[#EAF9F6]/70 text-xs">
                        <div className="font-bold text-[#06281F]">{ann.title}</div>
                        <div className="text-[#64748B] line-clamp-2 mt-0.5">{ann.body}</div>
                      </div>
                    ))}
                    {(!active.announcements || active.announcements.length === 0) && (
                      <p className="text-xs text-[#64748B]">No recent property announcements.</p>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Stay History Section matching Reference Image 6 */}
            <div className="space-y-2.5 pt-1">
              <div className="flex items-center justify-between">
                <h3 className="font-heading font-bold text-base text-[#101820]">Stay History</h3>
                <Link to="/my-stay/history" className="text-xs font-bold text-[#008B80] hover:underline">
                  View All →
                </Link>
              </div>
              {past.length === 0 ? (
                <p className="text-xs text-[#64748B]">No past stays completed yet.</p>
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
                        className="hz-card p-3 flex items-center gap-3 hover:border-[#02D8B4] transition"
                      >
                        <img
                          src={s.property?.images?.[0]?.url || '/images/room-staybuddy.jpg'}
                          alt={s.property?.name}
                          className="w-20 h-16 rounded-xl object-cover shrink-0"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="font-heading font-bold text-sm text-[#101820] truncate">
                            {s.property?.name}
                          </div>
                          <div className="text-[11px] text-[#64748B] truncate">
                            {s.property?.locality}, {s.property?.city}
                          </div>
                          <div className="text-[11px] text-[#64748B] mt-0.5">
                            {formatDateIN(s.checkInDate)} – {formatDateIN(s.actualCheckoutDate || s.expectedCheckoutDate)} ({days} Days)
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#DCFCE7] text-[#15803D] text-[10px] font-bold">
                            <Check className="w-3 h-3" /> Completed
                          </span>
                          <div className="font-heading font-extrabold text-sm text-[#101820] mt-1">
                            {formatINR(totalPaidEst)}
                          </div>
                        </div>
                        <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          </>
        )}

        {tab === 'UPCOMING' && (
          <div className="space-y-3">
            {upcoming.length === 0 ? (
              <EmptyState icon={Calendar} title="No upcoming stays" description="Your confirmed bookings ready for check-in appear here." />
            ) : (
              upcoming.map((b) => (
                <Link key={b._id} to={`/bookings/${b._id}`} className="hz-card p-4 flex items-center justify-between gap-3">
                  <div>
                    <h3 className="font-heading font-bold text-base text-[#101820]">{b.property?.name}</h3>
                    <p className="text-xs text-[#64748B]">
                      Bed {b.bed?.bedNumber} • Room {b.room?.roomNumber} • Move-in {formatDateIN(b.moveInDate)}
                    </p>
                  </div>
                  <span className="px-3 py-1 rounded-full bg-[#EAF9F6] text-[#008B80] text-xs font-bold">
                    {b.status}
                  </span>
                </Link>
              ))
            )}
          </div>
        )}

        {tab === 'PAST' && (
          <div className="space-y-3">
            {past.length === 0 ? (
              <EmptyState icon={Check} title="No past stays" />
            ) : (
              past.map((s) => (
                <div key={s._id} className="hz-card p-4 flex items-center justify-between">
                  <div>
                    <h3 className="font-heading font-bold text-base text-[#101820]">{s.property?.name}</h3>
                    <p className="text-xs text-[#64748B]">
                      {s.stayNumber} • {formatDateIN(s.checkInDate)} – {formatDateIN(s.actualCheckoutDate || s.expectedCheckoutDate)}
                    </p>
                  </div>
                  <span className="font-bold text-sm text-[#006A62]">{formatINR(s.monthlyRentPaise)}/mo</span>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}
