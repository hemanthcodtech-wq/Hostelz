import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  BedDouble,
  Bell,
  Briefcase,
  Building2,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Clock,
  Info,
  Layers,
  Lock,
  Mail,
  Phone,
  ShieldCheck,
  Ticket,
  User,
} from 'lucide-react';
import { toast } from 'sonner';
import { propertyService } from '../../services/property.service';
import { bookingService } from '../../services/booking.service';
import { useAuthStore } from '../../store/useAuthStore';
import { ErrorState, PageSkeleton } from '../../components/common/StateFeedback';
import { formatDateIN, formatINR, getErrorMessage } from '../../utils/format';

function TopViewBedIcon({ selected, available, held }) {
  const stroke = selected ? '#02D8B4' : available ? '#008B80' : held ? '#B45309' : '#81958E';
  const fill = selected ? '#003732' : '#FFFFFF';
  const pillowFill = selected ? '#16362C' : available ? '#E6F7F2' : held ? '#FEF3C7' : '#F3FFF9';
  return (
    <svg className="w-14 h-18" viewBox="0 0 64 80" fill="none" aria-hidden="true">
      <rect x="10" y="6" width="44" height="68" rx="8" fill={fill} stroke={stroke} strokeWidth="1.6" />
      <rect x="16" y="12" width="32" height="14" rx="5" fill={pillowFill} stroke={stroke} strokeWidth="1.3" />
      <path d="M10 38H54" stroke={stroke} strokeWidth="1.3" />
      <path d="M14 44H50" stroke={selected ? '#2D4D42' : '#D2E7DF'} strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

const BED_STATUS_LABEL = {
  AVAILABLE: 'Available',
  HELD: 'Temporarily held',
  PENDING_APPROVAL: 'Pending approval',
  CONFIRMED: 'Confirmed',
  OCCUPIED: 'Occupied',
  NOTICE_PERIOD: 'Notice period',
  MAINTENANCE: 'Maintenance',
  BLOCKED: 'Unavailable',
};

export default function BedBookingPage() {
  const { propertyId } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);

  const [selectedBuildingId, setSelectedBuildingId] = useState('');
  const [selectedFloorId, setSelectedFloorId] = useState('');
  const [selectedBed, setSelectedBed] = useState(null);
  const [moveInDate, setMoveInDate] = useState(() => {
    const d = new Date(Date.now() + 3 * 86400000);
    return d.toISOString().slice(0, 10);
  });
  const [intendedStayMonths, setIntendedStayMonths] = useState(3);
  const [couponCode, setCouponCode] = useState('');
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [fullName, setFullName] = useState(user?.fullName || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [email, setEmail] = useState(user?.email || '');
  const [occupation, setOccupation] = useState('');

  const detailQuery = useQuery({
    queryKey: ['property', propertyId],
    queryFn: () => propertyService.getDetails(propertyId),
  });

  const bookMutation = useMutation({
    mutationFn: (payload) =>
      bookingService.create(payload, `WEB-${propertyId}-${selectedBed?._id}-${Date.now()}`),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['property', propertyId] });
      queryClient.invalidateQueries({ queryKey: ['bookings'] });
      toast.success('Bed held & booking request sent to owner!');
      navigate(`/bookings/${res.booking._id}`, { replace: true });
    },
    onError: (err) => {
      toast.error(getErrorMessage(err, 'Could not complete booking hold'));
      queryClient.invalidateQueries({ queryKey: ['property', propertyId] });
    },
  });

  const inventory = detailQuery.data?.inventory;
  const property = detailQuery.data?.property;

  const buildings = inventory?.buildings || [];
  const activeBuildingId = selectedBuildingId || buildings[0]?._id || '';
  const floors = useMemo(
    () => (inventory?.floors || []).filter((f) => !activeBuildingId || f.building === activeBuildingId),
    [inventory, activeBuildingId]
  );
  const activeFloorId = selectedFloorId || floors[0]?._id || '';
  const rooms = useMemo(
    () => (inventory?.rooms || []).filter((r) => !activeFloorId || r.floor === activeFloorId),
    [inventory, activeFloorId]
  );
  const beds = inventory?.beds || [];
  const totalAvailableBeds = beds.filter((b) => b.status === 'AVAILABLE').length;

  if (detailQuery.isLoading) {
    return (
      <div className="max-w-5xl mx-auto p-4">
        <PageSkeleton rows={4} />
      </div>
    );
  }

  if (detailQuery.isError || !property) {
    return (
      <div className="max-w-3xl mx-auto p-6">
        <ErrorState message="Could not load property bed map." onRetry={() => detailQuery.refetch()} />
      </div>
    );
  }

  const handleConfirmBooking = (e) => {
    e.preventDefault();
    if (!selectedBed) return toast.error('Please select an available bed from the floor plan');
    if (!termsAccepted) return toast.error('Please accept the booking & cancellation terms');
    if (!fullName.trim() || !phone.trim()) return toast.error('Enter resident full name and phone number');

    bookMutation.mutate({
      propertyId: property._id,
      bedId: selectedBed._id,
      moveInDate,
      intendedStayMonths: Number(intendedStayMonths),
      couponCode: couponCode.trim() || undefined,
      termsAccepted,
      residentDetails: {
        fullName: fullName.trim(),
        phone: phone.trim(),
        email: email.trim(),
        occupation: occupation.trim(),
      },
    });
  };

  const advanceDue =
    property.bookingPaymentPolicy === 'FIRST_MONTH_AND_DEPOSIT'
      ? (selectedBed?.monthlyRentPaise || 0) + (selectedBed?.depositPaise || property.securityDepositPaise || 0)
      : property.bookingPaymentPolicy === 'PAY_AT_PROPERTY'
        ? 0
        : property.bookingAdvancePaise || selectedBed?.monthlyRentPaise || 0;

  const progressSteps = [
    { num: 1, label: 'Choose bed', active: true },
    { num: 2, label: 'Request booking', active: Boolean(selectedBed) },
    { num: 3, label: 'Approval', active: false },
    { num: 4, label: 'Pay advance', active: false },
  ];

  return (
    <div className="bg-white md:bg-[#F3FFF9] min-h-full">
      {/* 1. SIGNATURE PREMIUM BOOKING HEADER */}
      <header className="bg-[#06281F] text-white relative overflow-hidden pt-4 pb-6 md:pt-7 md:pb-8 rounded-b-[28px] md:rounded-b-none">
        <svg
          className="absolute -right-6 -top-4 w-44 h-44 md:w-72 md:h-72 text-[#2D4D42] opacity-35 pointer-events-none"
          viewBox="0 0 180 180"
          fill="none"
          aria-hidden="true"
        >
          <path d="M24 160V78L90 26L156 78V160" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M60 160V104H120V160" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>

        <div className="relative z-10 max-w-[1280px] mx-auto px-4 md:px-6 lg:px-8 space-y-5">
          {/* Top Row */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => navigate(-1)}
                aria-label={`Go back to ${property.name}`}
                className="w-11 h-11 rounded-full bg-[#16362C] border border-[#2D4D42] flex items-center justify-center text-white shrink-0 hover:bg-[#003732] transition cursor-pointer"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              <div className="min-w-0">
                <h1 className="font-headline text-xl font-semibold text-white leading-tight">Book your bed</h1>
                <span className="text-xs text-[#ABCEC0] truncate block">{property.name}</span>
              </div>
            </div>

            <Link
              to="/notifications"
              aria-label="Notifications"
              className="relative w-11 h-11 rounded-full bg-[#16362C] border border-[#2D4D42] flex items-center justify-center text-white shrink-0 hover:bg-[#003732] transition md:hidden"
            >
              <Bell className="w-5 h-5" />
              <span className="absolute top-2.5 right-2.5 w-2 h-2 rounded-full bg-[#02D8B4]" />
            </Link>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:items-end">
            <div className="lg:col-span-6 space-y-1">
              <span className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#02D8B4] block">
                YOUR NEXT HOME STARTS HERE
              </span>
              <h2 className="font-headline text-xl sm:text-2xl font-semibold text-white">
                Find your <span className="text-[#02D8B4]">perfect spot.</span>
              </h2>
              <p className="text-xs sm:text-sm text-[#ABCEC0]">
                Choose the room and bed that feel right for you.
              </p>
            </div>

            {/* 2. Four-Step Booking Progress Indicator */}
            <div className="lg:col-span-6 grid grid-cols-4 gap-1.5 pt-1" aria-label="Booking progress">
              {progressSteps.map((s) => (
                <div key={s.num} className="flex flex-col items-center text-center gap-1">
                  <span
                    className={`w-7 h-7 rounded-full text-xs font-semibold flex items-center justify-center tabular-nums ${
                      s.active
                        ? 'bg-[#02D8B4] text-[#06281F] font-headline'
                        : 'bg-[#16362C] border border-[#2D4D42] text-[#ABCEC0]'
                    }`}
                  >
                    {s.num}
                  </span>
                  <span className={`text-[10px] sm:text-xs leading-tight ${s.active ? 'text-[#02D8B4] font-medium' : 'text-[#ABCEC0]'}`}>
                    {s.label}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </header>

      {/* MAIN CONTENT */}
      <form
        onSubmit={handleConfirmBooking}
        className="max-w-[1280px] mx-auto px-4 md:px-6 lg:px-8 pt-5 pb-12"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* LEFT COLUMN: Building, Floor & Visual Bed Map */}
          <div className="lg:col-span-7 space-y-6">
            {/* 3. Selected Property Context */}
            <Link
              to={`/properties/${property.slug || property._id}`}
              className="block bg-white border border-[#DEE5E1] rounded-2xl p-4 space-y-2.5 hover:bg-[#F3FFF9] transition"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-11 h-11 rounded-xl bg-[#E6F7F2] text-[#006A62] flex items-center justify-center shrink-0">
                    <Building2 className="w-5 h-5" />
                  </span>
                  <div className="min-w-0">
                    <span className="block font-headline text-sm sm:text-base font-semibold text-[#06281F] truncate">
                      {property.name}
                    </span>
                    <span className="block text-xs text-[#52655F] truncate">
                      {property.locality}, {property.city}
                    </span>
                  </div>
                </div>
                <ChevronRight className="w-5 h-5 text-[#52655F] shrink-0" />
              </div>
              <div className="border-t border-[#DEE5E1] pt-2 text-xs text-[#52655F]">
                Choose your building, floor and bed.
              </div>
            </Link>

            {/* 4. Building Selector */}
            <section aria-labelledby="building-heading" className="space-y-3">
              <div>
                <span className="text-[11px] font-medium uppercase tracking-wider text-[#006A62] block">
                  STEP 01 — BUILDING
                </span>
                <h2 id="building-heading" className="font-headline text-lg sm:text-xl font-semibold text-[#06281F]">
                  Choose your building
                </h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {buildings.map((b) => {
                  const active = activeBuildingId === b._id;
                  return (
                    <button
                      key={b._id}
                      type="button"
                      onClick={() => {
                        setSelectedBuildingId(b._id);
                        setSelectedFloorId('');
                      }}
                      className={`rounded-2xl p-4 flex items-center justify-between gap-3 text-left border transition cursor-pointer ${
                        active
                          ? 'bg-[#E6F7F2] border-[#008B80]'
                          : 'bg-white border-[#DEE5E1] hover:bg-[#F3FFF9]'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-10 h-10 rounded-xl bg-white border border-[#D2E7DF] text-[#006A62] flex items-center justify-center shrink-0">
                          <Building2 className="w-5 h-5" />
                        </span>
                        <div className="min-w-0">
                          <span className="block font-headline text-sm font-semibold text-[#06281F] truncate">
                            {b.name}
                          </span>
                          <span className="block text-xs text-[#006A62]">{b.code}</span>
                        </div>
                      </div>
                      {active && <CheckCircle2 className="w-5 h-5 text-[#006A62] shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </section>

            {/* 5. Floor Selector */}
            <section aria-labelledby="floor-heading" className="space-y-3">
              <div>
                <span className="text-[11px] font-medium uppercase tracking-wider text-[#006A62] block">
                  STEP 02 — FLOOR
                </span>
                <h2 id="floor-heading" className="font-headline text-lg sm:text-xl font-semibold text-[#06281F]">
                  Choose your floor
                </h2>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5" role="radiogroup" aria-label="Select floor">
                {floors.map((f) => {
                  const active = activeFloorId === f._id;
                  return (
                    <button
                      key={f._id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => setSelectedFloorId(f._id)}
                      className={`min-h-14 rounded-2xl px-4 py-3 flex items-center gap-2.5 border transition cursor-pointer ${
                        active
                          ? 'bg-[#06281F] border-[#06281F] text-white'
                          : 'bg-white border-[#DEE5E1] text-[#06281F] hover:bg-[#F3FFF9]'
                      }`}
                    >
                      <Layers className={`w-5 h-5 shrink-0 ${active ? 'text-[#02D8B4]' : 'text-[#006A62]'}`} />
                      <span className="font-headline text-sm font-medium truncate">{f.label}</span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* 6. Visual Bed-Selection Section & Legend */}
            <section aria-labelledby="bed-heading" className="space-y-4">
              <div>
                <span className="text-[11px] font-medium uppercase tracking-wider text-[#006A62] block">
                  STEP 03 — YOUR BED
                </span>
                <h2 id="bed-heading" className="font-headline text-lg sm:text-xl font-semibold text-[#06281F]">
                  Choose your bed
                </h2>
                <p className="text-xs text-[#52655F]">
                  Explore available spaces and select the bed you prefer.
                </p>
              </div>

              {/* Reported Availability Banner */}
              <div className="bg-[#F3FFF9] border border-[#DEE5E1] rounded-2xl px-4 py-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Info className="w-5 h-5 text-[#006A62] shrink-0" />
                  <div className="min-w-0">
                    <span className="block font-headline text-xs font-semibold text-[#06281F]">Reported availability</span>
                    <span className="block text-xs text-[#52655F] tabular-nums">
                      {totalAvailableBeds} bed{totalAvailableBeds === 1 ? '' : 's'} reported free
                    </span>
                  </div>
                </div>
                <span className="rounded-full bg-[#E6F7F2] border border-[#D2E7DF] px-2.5 py-0.5 text-[11px] font-medium text-[#006A62] shrink-0">
                  Live inventory
                </span>
              </div>

              {/* Simplified Bed-Status Legend */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                <div className="bg-[#E6F7F2] border border-[#008B80] rounded-xl px-2.5 py-2 flex items-center gap-1.5 text-[#06281F]">
                  <BedDouble className="w-4 h-4 text-[#006A62] shrink-0" />
                  <span>Available</span>
                </div>
                <div className="bg-[#06281F] rounded-xl px-2.5 py-2 flex items-center gap-1.5 text-white">
                  <CheckCircle2 className="w-4 h-4 text-[#02D8B4] shrink-0" />
                  <span>Selected</span>
                </div>
                <div className="bg-[#F3FFF9] border border-[#DEE5E1] rounded-xl px-2.5 py-2 flex items-center gap-1.5 text-[#B45309]">
                  <Clock className="w-4 h-4 shrink-0" />
                  <span>Temp held</span>
                </div>
                <div className="bg-[#F3FFF9] border border-[#DEE5E1] rounded-xl px-2.5 py-2 flex items-center gap-1.5 text-[#52655F]">
                  <Lock className="w-4 h-4 shrink-0" />
                  <span>Unavailable</span>
                </div>
              </div>

              {/* 7. Visual Room Cards */}
              <div className="space-y-4">
                {rooms.map((room) => {
                  const roomBeds = beds.filter((b) => b.room === room._id);
                  const freeCount = roomBeds.filter((b) => b.status === 'AVAILABLE').length;
                  return (
                    <article
                      key={room._id}
                      className="bg-white border border-[#DEE5E1] rounded-2xl p-4 sm:p-5 space-y-3.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="font-headline text-base sm:text-lg font-semibold text-[#06281F]">
                            Room {room.roomNumber}
                          </h3>
                          <span className="text-xs text-[#52655F]">
                            {room.sharingType} sharing · {room.isAc ? 'Air conditioned' : 'Non-AC'} ·{' '}
                            {room.hasAttachedBath ? 'Attached bath' : 'Common bath'}
                          </span>
                        </div>
                        <span className="rounded-full bg-[#E6F7F2] border border-[#D2E7DF] px-2.5 py-1 text-[11px] font-medium text-[#006A62] tabular-nums shrink-0">
                          {freeCount} free
                        </span>
                      </div>

                      <div className="border-t border-[#DEE5E1] pt-3.5 grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-3">
                        {roomBeds.map((bed) => {
                          const selectable = bed.status === 'AVAILABLE';
                          const isSelected = selectedBed?._id === bed._id;
                          const isHeld = bed.status === 'HELD' || bed.status === 'PENDING_APPROVAL';
                          const statusLabel = isSelected
                            ? 'Selected'
                            : BED_STATUS_LABEL[bed.status] || 'Unavailable';

                          return (
                            <button
                              key={bed._id}
                              type="button"
                              disabled={!selectable}
                              onClick={() => selectable && setSelectedBed(bed)}
                              aria-pressed={isSelected}
                              className={`rounded-2xl p-3 flex flex-col items-center text-center gap-1.5 border transition ${
                                isSelected
                                  ? 'bg-[#06281F] border-[#02D8B4] text-white cursor-pointer'
                                  : selectable
                                    ? 'bg-[#E6F7F2] border-[#008B80] text-[#06281F] hover:bg-[#D2E7DF] cursor-pointer'
                                    : isHeld
                                      ? 'bg-[#F3FFF9] border-[#B45309]/40 text-[#B45309] opacity-85 cursor-not-allowed'
                                      : 'bg-[#F3FFF9] border-[#DEE5E1] text-[#52655F] opacity-75 cursor-not-allowed'
                              }`}
                            >
                              <TopViewBedIcon selected={isSelected} available={selectable} held={isHeld} />
                              <span className={`font-headline text-sm font-semibold ${isSelected ? 'text-white' : 'text-[#06281F]'}`}>
                                {bed.bedNumber}
                              </span>
                              <span className={`text-[11px] font-medium ${isSelected ? 'text-[#02D8B4]' : selectable ? 'text-[#006A62]' : isHeld ? 'text-[#B45309]' : 'text-[#52655F]'}`}>
                                {statusLabel}
                              </span>
                              <span className={`font-headline text-xs font-semibold tabular-nums ${isSelected ? 'text-white' : 'text-[#06281F]'}`}>
                                {formatINR(bed.monthlyRentPaise)} / mo
                              </span>
                              {bed.availableFrom && !selectable && (
                                <span className="text-[10px] opacity-80">Avail: {formatDateIN(bed.availableFrom)}</span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          </div>

          {/* RIGHT COLUMN: Summary, Form, Promo, Dark Cost Summary & CTA */}
          <div className="lg:col-span-5 space-y-5 lg:sticky lg:top-20">
            {/* 8. Selected-Bed Summary */}
            <section aria-labelledby="selected-bed-heading">
              {selectedBed ? (
                <div className="bg-[#E6F7F2] border border-[#008B80] rounded-2xl p-4 flex items-center justify-between gap-3">
                  <div>
                    <span id="selected-bed-heading" className="text-[11px] font-medium uppercase tracking-wider text-[#006A62] block">
                      Your selected bed
                    </span>
                    <div className="font-headline text-lg font-semibold text-[#06281F]">
                      Bed {selectedBed.bedNumber}
                    </div>
                    <span className="text-xs text-[#52655F]">{selectedBed.bedLabel || 'Standard berth'}</span>
                  </div>
                  <div className="text-right">
                    <div className="font-headline text-lg font-semibold text-[#006A62] tabular-nums">
                      {formatINR(selectedBed.monthlyRentPaise)}/mo
                    </div>
                    <div className="text-[11px] text-[#52655F] tabular-nums">
                      Deposit: {formatINR(selectedBed.depositPaise ?? property.securityDepositPaise)}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="bg-white border border-[#DEE5E1] rounded-2xl p-5 flex flex-col items-center text-center gap-2">
                  <span className="w-12 h-12 rounded-full bg-[#E6F7F2] text-[#006A62] flex items-center justify-center">
                    <BedDouble className="w-6 h-6" />
                  </span>
                  <span id="selected-bed-heading" className="text-[11px] font-medium uppercase tracking-wider text-[#006A62]">
                    Your selected bed
                  </span>
                  <h3 className="font-headline text-base font-semibold text-[#06281F]">
                    Your perfect spot is waiting.
                  </h3>
                  <p className="text-xs text-[#52655F]">
                    Select an eligible available bed to see your booking details.
                  </p>
                </div>
              )}
            </section>

            {/* 9. Move-in Preferences */}
            <section aria-labelledby="movein-pref-heading" className="space-y-2.5">
              <div>
                <h2 id="movein-pref-heading" className="font-headline text-lg font-semibold text-[#06281F]">
                  Make it your stay
                </h2>
                <p className="text-xs text-[#52655F]">Tell us when you would like to move in.</p>
              </div>

              <div className="bg-white border border-[#DEE5E1] rounded-2xl p-4 space-y-3">
                <div className="space-y-1.5">
                  <label htmlFor="move-in-date" className="block text-xs font-medium text-[#06281F]">
                    Move-in date
                  </label>
                  <div className="min-h-12 bg-[#F3FFF9] border border-[#DEE5E1] rounded-xl px-3 flex items-center gap-2.5">
                    <Calendar className="w-4 h-4 text-[#006A62] shrink-0" />
                    <input
                      id="move-in-date"
                      type="date"
                      required
                      value={moveInDate}
                      onChange={(e) => setMoveInDate(e.target.value)}
                      className="w-full bg-transparent border-0 p-0 text-sm text-[#06281F] focus:ring-0"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="stay-duration" className="block text-xs font-medium text-[#06281F]">
                    Stay duration
                  </label>
                  <div className="min-h-12 bg-[#F3FFF9] border border-[#DEE5E1] rounded-xl px-3 flex items-center gap-2.5">
                    <Clock className="w-4 h-4 text-[#006A62] shrink-0" />
                    <select
                      id="stay-duration"
                      value={intendedStayMonths}
                      onChange={(e) => setIntendedStayMonths(Number(e.target.value))}
                      className="w-full bg-transparent border-0 p-0 text-sm text-[#06281F] focus:ring-0"
                    >
                      {[1, 2, 3, 6, 11, 12].map((m) => (
                        <option key={m} value={m}>
                          {m} {m === 1 ? 'month' : 'months'}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            </section>

            {/* 10. Resident Details Form */}
            <section aria-labelledby="resident-details-heading" className="space-y-2.5">
              <div>
                <h2 id="resident-details-heading" className="font-headline text-lg font-semibold text-[#06281F]">
                  Who&apos;s moving in?
                </h2>
                <p className="text-xs text-[#52655F]">Confirm your details for the booking request.</p>
              </div>

              <div className="bg-white border border-[#DEE5E1] rounded-2xl p-4 space-y-3">
                <div className="space-y-1">
                  <label htmlFor="res-name" className="block text-xs font-medium text-[#06281F]">Full name</label>
                  <div className="min-h-12 bg-[#F3FFF9] border border-[#DEE5E1] rounded-xl px-3 flex items-center gap-2.5">
                    <User className="w-4 h-4 text-[#006A62] shrink-0" />
                    <input
                      id="res-name"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Full name"
                      className="w-full bg-transparent border-0 p-0 text-sm text-[#06281F] focus:ring-0"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label htmlFor="res-mobile" className="block text-xs font-medium text-[#06281F]">Mobile number</label>
                  <div className="min-h-12 bg-[#F3FFF9] border border-[#DEE5E1] rounded-xl px-3 flex items-center gap-2.5">
                    <Phone className="w-4 h-4 text-[#006A62] shrink-0" />
                    <input
                      id="res-mobile"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+91 98765 00000"
                      className="w-full bg-transparent border-0 p-0 text-sm text-[#06281F] tabular-nums focus:ring-0"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label htmlFor="res-email" className="block text-xs font-medium text-[#06281F]">Email address</label>
                  <div className="min-h-12 bg-[#F3FFF9] border border-[#DEE5E1] rounded-xl px-3 flex items-center gap-2.5">
                    <Mail className="w-4 h-4 text-[#006A62] shrink-0" />
                    <input
                      id="res-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full bg-transparent border-0 p-0 text-sm text-[#06281F] focus:ring-0"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <label htmlFor="res-occupation" className="font-medium text-[#06281F]">Occupation</label>
                    <span className="text-[#52655F]">Optional</span>
                  </div>
                  <div className="min-h-12 bg-[#F3FFF9] border border-[#DEE5E1] rounded-xl px-3 flex items-center gap-2.5">
                    <Briefcase className="w-4 h-4 text-[#006A62] shrink-0" />
                    <input
                      id="res-occupation"
                      value={occupation}
                      onChange={(e) => setOccupation(e.target.value)}
                      placeholder="Student / Working professional"
                      className="w-full bg-transparent border-0 p-0 text-sm text-[#06281F] focus:ring-0"
                    />
                  </div>
                </div>
              </div>
            </section>

            {/* 11. Coupon & Offer Component */}
            <section aria-labelledby="promo-heading">
              <div className="bg-[#E6F7F2] border border-[#D2E7DF] rounded-2xl p-4 space-y-2.5">
                <div className="flex items-center gap-2">
                  <Ticket className="w-5 h-5 text-[#006A62]" />
                  <h3 id="promo-heading" className="font-headline text-sm font-semibold text-[#06281F]">
                    Have a promo code?
                  </h3>
                </div>
                <div className="bg-white border border-[#DEE5E1] rounded-xl p-1.5 pl-3 flex items-center gap-2">
                  <input
                    type="text"
                    value={couponCode}
                    onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                    placeholder="Enter promo code (e.g. WELCOME1000)"
                    className="w-full bg-transparent border-0 p-0 text-xs sm:text-sm text-[#06281F] uppercase placeholder:normal-case placeholder:text-[#52655F] focus:ring-0"
                  />
                  <button
                    type="button"
                    disabled={!couponCode.trim()}
                    onClick={() => toast.success(`Promo code ${couponCode} will be applied after approval!`)}
                    className={`min-h-9 px-3.5 rounded-lg text-xs font-medium shrink-0 transition ${
                      couponCode.trim()
                        ? 'bg-[#06281F] text-white cursor-pointer'
                        : 'bg-[#F3FFF9] text-[#52655F] cursor-not-allowed'
                    }`}
                  >
                    Apply
                  </button>
                </div>
                <Link to="/offers" className="text-xs font-medium text-[#006A62] hover:underline inline-block">
                  View eligible offers
                </Link>
              </div>
            </section>

            {/* 12. Flagship Booking Cost Summary */}
            <section aria-labelledby="booking-summary-heading">
              <div className="bg-[#06281F] text-white rounded-2xl p-5 space-y-3">
                <div>
                  <span className="text-[11px] font-medium uppercase tracking-wider text-[#02D8B4] block">
                    NO CONFUSION. JUST CLARITY.
                  </span>
                  <h2 id="booking-summary-heading" className="font-headline text-lg font-semibold text-white">
                    Your booking summary
                  </h2>
                </div>

                <div className="flex items-center justify-between text-sm">
                  <span className="text-[#ABCEC0]">Monthly rent</span>
                  <span className="font-headline font-semibold text-[#02D8B4] tabular-nums">
                    {selectedBed ? formatINR(selectedBed.monthlyRentPaise) : 'Select a bed'}
                  </span>
                </div>

                <div className="flex items-center justify-between text-sm">
                  <span className="text-[#ABCEC0]">Listed security deposit</span>
                  <span className="font-headline font-semibold text-white tabular-nums">
                    {formatINR(selectedBed?.depositPaise ?? property.securityDepositPaise)}
                  </span>
                </div>

                <div className="flex items-center justify-between text-sm">
                  <span className="text-[#ABCEC0]">Listed booking advance</span>
                  <span className="font-headline font-semibold text-white tabular-nums">
                    {formatINR(property.bookingAdvancePaise || 0)}
                  </span>
                </div>

                <div className="border-t border-[#2D4D42] pt-3 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-headline text-sm font-semibold text-white">Amount payable after approval</span>
                    <span className="font-headline text-base font-semibold text-[#02D8B4] tabular-nums">
                      {selectedBed ? formatINR(advanceDue) : 'To be confirmed'}
                    </span>
                  </div>
                  <p className="text-xs text-[#ABCEC0]">
                    Your final booking amount is confirmed once the property approves your request.
                  </p>
                </div>
              </div>
            </section>

            {/* 13. Approval & Payment Information */}
            <div className="bg-[#E6F7F2] border border-[#D2E7DF] rounded-2xl p-4 flex items-start gap-3">
              <span className="w-10 h-10 rounded-xl bg-white border border-[#D2E7DF] text-[#006A62] flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </span>
              <div className="space-y-0.5">
                <h3 className="font-headline text-sm font-semibold text-[#06281F]">
                  Request first. Pay after approval.
                </h3>
                <p className="text-xs text-[#52655F]">
                  Submit your booking request. Once approved, review the confirmed amount and complete the booking advance.
                </p>
              </div>
            </div>

            {/* 14. Terms & Acceptance */}
            <div className="bg-white border border-[#DEE5E1] rounded-2xl p-4 space-y-2.5">
              <h3 className="font-headline text-sm font-semibold text-[#06281F]">Before you continue</h3>
              <label className="flex items-start gap-2.5 cursor-pointer text-xs text-[#52655F]">
                <input
                  type="checkbox"
                  checked={termsAccepted}
                  onChange={(e) => setTermsAccepted(e.target.checked)}
                  className="mt-0.5 w-4 h-4 rounded border-[#DEE5E1] text-[#006A62] focus:ring-[#008B80] shrink-0"
                />
                <span>
                  I have read and accept the applicable property house rules, {property.noticePeriodDays}-day notice period, and Hostelzzz{' '}
                  <Link to="/terms" className="text-[#006A62] underline">cancellation terms</Link>.
                </span>
              </label>
            </div>

            {/* 15. Booking Request CTA */}
            <div className="space-y-2">
              <button
                type="submit"
                disabled={!selectedBed || !termsAccepted || bookMutation.isPending}
                className={`w-full min-h-14 rounded-xl px-4 flex items-center justify-center gap-2 font-headline text-sm font-semibold transition ${
                  !selectedBed || !termsAccepted || bookMutation.isPending
                    ? 'bg-[#DEE5E1] text-[#52655F] cursor-not-allowed'
                    : 'bg-[#02D8B4] text-[#06281F] hover:opacity-90 cursor-pointer'
                }`}
              >
                <ShieldCheck className="w-5 h-5" />
                <span>
                  {bookMutation.isPending ? 'Locking bed...' : 'Hold bed & request booking'}
                </span>
              </button>
              <p className="text-xs text-[#52655F] text-center">
                {selectedBed
                  ? 'Accept terms and tap above to send your request.'
                  : 'Select a bed and complete the required details to continue.'}
              </p>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
}
