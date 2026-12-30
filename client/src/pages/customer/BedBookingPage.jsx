import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  BedDouble,
  Building2,
  CheckCircle2,
  ChevronRight,
  Clock,
  Info,
  Layers,
  Lock,
  Phone,
  ShieldCheck,
  Timer,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { propertyService } from '../../services/property.service';
import { bookingService } from '../../services/booking.service';
import { ErrorState, PageSkeleton } from '../../components/common/StateFeedback';
import {
  formatDateIN,
  formatHoldCountdown,
  formatINR,
  formatISTDateTime,
  getErrorMessage,
} from '../../utils/format';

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
  HELD: 'On hold',
  PENDING_APPROVAL: 'On hold',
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

  const [selectedBuildingId, setSelectedBuildingId] = useState('');
  const [selectedFloorId, setSelectedFloorId] = useState('');
  const [selectedBed, setSelectedBed] = useState(null);
  const [createdHold, setCreatedHold] = useState(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [contactLoading, setContactLoading] = useState('');

  useEffect(() => {
    if (!createdHold || createdHold.status !== 'ACTIVE') return undefined;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [createdHold]);

  const detailQuery = useQuery({
    queryKey: ['property', propertyId],
    queryFn: () => propertyService.getDetails(propertyId),
  });

  const holdMutation = useMutation({
    mutationFn: () =>
      bookingService.createHold({
        propertyId: detailQuery.data.property._id,
        bedId: selectedBed._id,
      }),
    onSuccess: (res) => {
      setCreatedHold(res.hold);
      setNowMs(Date.now());
      queryClient.invalidateQueries({ queryKey: ['property', propertyId] });
      queryClient.invalidateQueries({ queryKey: ['holds'] });
      toast.success('Bed held for 3 hours (8 AM–9 PM IST)!');
    },
    onError: (err) => {
      toast.error(getErrorMessage(err, 'Could not hold this bed'));
      queryClient.invalidateQueries({ queryKey: ['property', propertyId] });
    },
  });

  const cancelMutation = useMutation({
    mutationFn: (holdId) => bookingService.cancelMyHold(holdId, 'Cancelled by customer'),
    onSuccess: () => {
      toast.success('Hold cancelled and bed released.');
      setCreatedHold(null);
      setSelectedBed(null);
      queryClient.invalidateQueries({ queryKey: ['property', propertyId] });
      queryClient.invalidateQueries({ queryKey: ['holds'] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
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

  const handleFallbackContact = async (action) => {
    setContactLoading(action);
    try {
      const res = await propertyService.revealContact(property._id, action);
      if (action === 'CALL') {
        if (!res.phone) toast.info('Phone number is not listed yet.');
        else window.location.href = `tel:${res.phone}`;
      } else if (action === 'WHATSAPP') {
        const rawWa = String(res.whatsappPhone || res.phone || '').replace(/\D/g, '');
        if (!rawWa) toast.info('WhatsApp number is not listed yet.');
        else {
          const waDigits = rawWa.length === 10 ? `91${rawWa}` : rawWa;
          window.open(
            `https://wa.me/${waDigits}?text=${encodeURIComponent(`Hi, I want to enquire about ${property.name} on Hostelzzz.`)}`,
            '_blank',
            'noopener,noreferrer'
          );
        }
      }
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setContactLoading('');
    }
  };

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

  const holdEnabled = Boolean(property.planCapabilities?.holdEnabled);

  if (createdHold) {
    const ownerPhone = createdHold.ownerContact?.phone || '';
    const ownerWaRaw = String(createdHold.ownerContact?.whatsappPhone || ownerPhone).replace(/\D/g, '');
    const waDigits = ownerWaRaw.length === 10 ? `91${ownerWaRaw}` : ownerWaRaw;
    return (
      <div className="bg-[#F3FFF9] min-h-full py-8 px-4">
        <div className="max-w-lg mx-auto bg-white border border-[#DEE5E1] rounded-3xl p-6 space-y-5 shadow-sm">
          <div className="flex flex-col items-center text-center gap-2">
            <span className="w-14 h-14 rounded-full bg-[#E6F7F2] text-[#006A62] flex items-center justify-center">
              <CheckCircle2 className="w-8 h-8" />
            </span>
            <h1 className="font-headline text-2xl font-bold text-[#06281F]">Bed held</h1>
            <p className="text-sm text-[#52655F]">
              Hold <strong>{createdHold.holdNumber}</strong> is active. No online payment required.
            </p>
          </div>

          <div className="bg-[#06281F] text-white rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between text-xs text-[#ABCEC0]">
              <span className="inline-flex items-center gap-1.5">
                <Timer className="w-4 h-4 text-[#02D8B4]" /> Time left
              </span>
              <span className="font-headline text-lg font-semibold text-[#02D8B4] tabular-nums">
                {formatHoldCountdown(createdHold.expiresAt, nowMs)}
              </span>
            </div>
            <div className="text-xs text-[#ABCEC0] border-t border-[#2D4D42] pt-2.5 flex justify-between">
              <span>Hold expires at</span>
              <span className="font-semibold text-white">{formatISTDateTime(createdHold.expiresAt)}</span>
            </div>
            <div className="text-xs text-[#ABCEC0] flex justify-between">
              <span>Bed</span>
              <span className="font-semibold text-white">
                Room {createdHold.room?.roomNumber || '—'} · Bed {createdHold.bed?.bedNumber || '—'}
              </span>
            </div>
            <div className="text-xs text-[#ABCEC0] flex justify-between">
              <span>Monthly rent (pay directly at hostel)</span>
              <span className="font-semibold text-white tabular-nums">
                {formatINR(createdHold.bed?.monthlyRentPaise)}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            {ownerPhone ? (
              <a
                href={`tel:${ownerPhone}`}
                className="min-h-12 rounded-xl bg-[#06281F] text-white text-sm font-semibold inline-flex items-center justify-center gap-1.5"
              >
                <Phone className="w-4 h-4 text-[#02D8B4]" /> Call hostel
              </a>
            ) : (
              <span className="min-h-12 rounded-xl bg-[#F3FFF9] text-[#52655F] text-xs inline-flex items-center justify-center">
                No phone listed
              </span>
            )}
            {waDigits ? (
              <a
                href={`https://wa.me/${waDigits}?text=${encodeURIComponent(`Hi, I just placed hold ${createdHold.holdNumber} on Bed ${createdHold.bed?.bedNumber || ''} at ${property.name}.`)}`}
                target="_blank"
                rel="noreferrer"
                className="min-h-12 rounded-xl bg-[#E6F7F2] border border-[#008B80] text-[#006A62] text-sm font-semibold inline-flex items-center justify-center gap-1.5"
              >
                <ShieldCheck className="w-4 h-4" /> WhatsApp
              </a>
            ) : (
              <span className="min-h-12 rounded-xl bg-[#F3FFF9] text-[#52655F] text-xs inline-flex items-center justify-center">
                No WhatsApp
              </span>
            )}
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
            <Link
              to="/bookings"
              className="flex-1 min-h-12 rounded-xl bg-[#006A62] text-white text-sm font-semibold inline-flex items-center justify-center"
            >
              View My Holds
            </Link>
            <button
              type="button"
              disabled={cancelMutation.isPending}
              onClick={() => cancelMutation.mutate(createdHold._id)}
              className="flex-1 min-h-12 rounded-xl border border-[#B42318] text-[#B42318] text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <XCircle className="w-4 h-4" />
              {cancelMutation.isPending ? 'Cancelling...' : 'Cancel hold'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white md:bg-[#F3FFF9] min-h-full">
      {/* Header */}
      <header className="bg-[#06281F] text-white relative overflow-hidden pt-4 pb-6 md:pt-7 md:pb-8 rounded-b-[28px] md:rounded-b-none">
        <div className="relative z-10 max-w-[1280px] mx-auto px-4 md:px-6 lg:px-8 space-y-4">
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
              <h1 className="font-headline text-xl font-semibold text-white leading-tight">Request for Hold</h1>
              <span className="text-xs text-[#ABCEC0] truncate block">{property.name}</span>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:items-end">
            <div className="lg:col-span-7 space-y-1">
              <span className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#02D8B4] block">
                FREE 3-HOUR BED HOLD
              </span>
              <h2 className="font-headline text-xl sm:text-2xl font-semibold text-white">
                Pick a bed. <span className="text-[#02D8B4]">Hold it instantly.</span>
              </h2>
              <p className="text-xs sm:text-sm text-[#ABCEC0]">
                No online payment needed. Hold clock runs only 8 AM–9 PM IST.
              </p>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-[1280px] mx-auto px-4 md:px-6 lg:px-8 pt-5 pb-12">
        {!holdEnabled ? (
          <div className="max-w-xl mx-auto bg-white border border-[#DEE5E1] rounded-3xl p-6 text-center space-y-4">
            <span className="w-12 h-12 rounded-full bg-[#E6F7F2] text-[#006A62] inline-flex items-center justify-center">
              <Phone className="w-6 h-6" />
            </span>
            <h2 className="font-headline text-lg font-semibold text-[#06281F]">
              Instant holds are not enabled for this hostel
            </h2>
            <p className="text-xs text-[#52655F]">
              Please call or WhatsApp the hostel directly to confirm availability. The hostel will see your name and number.
            </p>
            <div className="grid grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                disabled={contactLoading === 'CALL'}
                onClick={() => handleFallbackContact('CALL')}
                className="min-h-12 rounded-xl bg-[#06281F] text-white text-sm font-semibold cursor-pointer"
              >
                Call hostel
              </button>
              <button
                type="button"
                disabled={contactLoading === 'WHATSAPP'}
                onClick={() => handleFallbackContact('WHATSAPP')}
                className="min-h-12 rounded-xl bg-[#E6F7F2] border border-[#008B80] text-[#006A62] text-sm font-semibold cursor-pointer"
              >
                WhatsApp
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Step 1: Building / Floor / Room / Bed selector */}
            <div className="lg:col-span-7 space-y-6">
              <Link
                to={`/properties/${property.slug || property._id}`}
                className="block bg-white border border-[#DEE5E1] rounded-2xl p-4 hover:bg-[#F3FFF9] transition"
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
              </Link>

              {buildings.length > 0 && (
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
              )}

              {floors.length > 0 && (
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
              )}

              <section aria-labelledby="bed-heading" className="space-y-4">
                <div>
                  <span className="text-[11px] font-medium uppercase tracking-wider text-[#006A62] block">
                    STEP 03 — YOUR BED
                  </span>
                  <h2 id="bed-heading" className="font-headline text-lg sm:text-xl font-semibold text-[#06281F]">
                    Choose an available bed
                  </h2>
                </div>

                <div className="bg-[#F3FFF9] border border-[#DEE5E1] rounded-2xl px-4 py-3 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Info className="w-5 h-5 text-[#006A62] shrink-0" />
                    <span className="text-xs text-[#52655F] tabular-nums">
                      {totalAvailableBeds} bed{totalAvailableBeds === 1 ? '' : 's'} currently available
                    </span>
                  </div>
                  <span className="rounded-full bg-[#E6F7F2] border border-[#D2E7DF] px-2.5 py-0.5 text-[11px] font-medium text-[#006A62] shrink-0">
                    Live map
                  </span>
                </div>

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
                    <span>On hold</span>
                  </div>
                  <div className="bg-[#F3FFF9] border border-[#DEE5E1] rounded-xl px-2.5 py-2 flex items-center gap-1.5 text-[#52655F]">
                    <Lock className="w-4 h-4 shrink-0" />
                    <span>Unavailable</span>
                  </div>
                </div>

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
                              {room.sharingType} sharing · {room.isAc ? 'AC' : 'Non-AC'} ·{' '}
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

            {/* Step 2: Single Request for Hold action */}
            <aside className="lg:col-span-5 space-y-4 lg:sticky lg:top-20">
              <div className="bg-white border border-[#DEE5E1] rounded-2xl p-5 space-y-4">
                {selectedBed ? (
                  <div className="bg-[#E6F7F2] border border-[#008B80] rounded-2xl p-4 flex items-center justify-between gap-3">
                    <div>
                      <span className="text-[11px] font-medium uppercase tracking-wider text-[#006A62] block">
                        Selected bed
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
                  <div className="p-4 text-center space-y-1.5">
                    <span className="w-11 h-11 rounded-full bg-[#E6F7F2] text-[#006A62] inline-flex items-center justify-center">
                      <BedDouble className="w-5 h-5" />
                    </span>
                    <h3 className="font-headline text-base font-semibold text-[#06281F]">
                      Pick an available bed
                    </h3>
                    <p className="text-xs text-[#52655F]">
                      Tap a green bed on the room map to hold it instantly.
                    </p>
                  </div>
                )}

                <div className="rounded-xl bg-[#F3FFF9] border border-[#D2E7DF] p-3.5 text-xs text-[#52655F] space-y-1.5">
                  <div className="font-semibold text-[#06281F] flex items-center gap-1.5">
                    <Timer className="w-4 h-4 text-[#006A62]" /> How Request for Hold works
                  </div>
                  <p>• Your bed locks immediately for 3 hours (timer counts 8 AM–9 PM IST).</p>
                  <p>• No online payment — talk to the hostel and pay directly when you join.</p>
                  <p>• Max 1 active hold at a time. The hostel will see your name and number.</p>
                </div>

                <button
                  type="button"
                  disabled={!selectedBed || holdMutation.isPending}
                  onClick={() => holdMutation.mutate()}
                  className={`w-full min-h-14 rounded-xl px-4 flex items-center justify-center gap-2 font-headline text-sm font-semibold transition ${
                    !selectedBed || holdMutation.isPending
                      ? 'bg-[#DEE5E1] text-[#52655F] cursor-not-allowed'
                      : 'bg-[#02D8B4] text-[#06281F] hover:opacity-90 cursor-pointer'
                  }`}
                >
                  <ShieldCheck className="w-5 h-5" />
                  <span>{holdMutation.isPending ? 'Holding bed...' : 'Request for Hold'}</span>
                </button>
              </div>
            </aside>
          </div>
        )}
      </main>
    </div>
  );
}
