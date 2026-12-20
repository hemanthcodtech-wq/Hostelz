import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowLeft,
  BedDouble,
  Ban,
  Calendar,
  CheckCircle2,
  Clock,
  Lock,
  ShieldCheck,
  UserCheck,
  Wrench,
} from 'lucide-react';
import { toast } from 'sonner';
import { propertyService } from '../../services/property.service';
import { bookingService } from '../../services/booking.service';
import { useAuthStore } from '../../store/useAuthStore';
import { ErrorState, PageSkeleton } from '../../components/common/StateFeedback';
import { formatDateIN, formatINR, getErrorMessage } from '../../utils/format';

const BED_STATE_META = {
  AVAILABLE: { label: 'Available', icon: CheckCircle2, cls: 'bg-[#E6F7F2] border-[#006A62] text-[#06281F] hover:bg-[#D2E7DF] cursor-pointer' },
  HELD: { label: 'Temp Held', icon: Clock, cls: 'bg-amber-50 border-amber-300 text-amber-800 opacity-80 cursor-not-allowed' },
  PENDING_APPROVAL: { label: 'Pending', icon: Clock, cls: 'bg-sky-50 border-sky-300 text-sky-800 opacity-80 cursor-not-allowed' },
  CONFIRMED: { label: 'Confirmed', icon: Lock, cls: 'bg-indigo-50 border-indigo-200 text-indigo-800 opacity-75 cursor-not-allowed' },
  OCCUPIED: { label: 'Occupied', icon: UserCheck, cls: 'bg-slate-100 border-slate-300 text-slate-500 opacity-75 cursor-not-allowed' },
  NOTICE_PERIOD: { label: 'Notice Period', icon: AlertTriangle, cls: 'bg-orange-50 border-orange-300 text-orange-800 opacity-80 cursor-not-allowed' },
  MAINTENANCE: { label: 'Maintenance', icon: Wrench, cls: 'bg-slate-100 border-slate-300 text-slate-500 opacity-70 cursor-not-allowed' },
  BLOCKED: { label: 'Blocked', icon: Ban, cls: 'bg-rose-50 border-rose-200 text-rose-700 opacity-70 cursor-not-allowed' },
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
  const [termsAccepted, setTermsAccepted] = useState(true);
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

  return (
    <div className="max-w-[1440px] mx-auto px-4 md:px-6 lg:px-8 py-5 space-y-6">
      {/* Stitch HZ-RES-016-V5 Deep Forest Bed Selector Header */}
      <div className="bg-[#06281F] text-white rounded-2xl p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#ABCEC0] hover:text-white cursor-pointer mb-2"
          >
            <ArrowLeft className="w-4 h-4" /> Back to {property.name}
          </button>
          <h1 className="font-heading text-xl sm:text-2xl font-semibold">
            Select your bed — <span className="text-[#02D8B4]">{property.name}</span>
          </h1>
          <p className="text-xs text-[#ABCEC0] mt-0.5">
            Building → Floor → Room → Exact Bed with atomic reservation lock.
          </p>
        </div>
        <span className="text-xs font-medium px-3 py-1 rounded-full bg-[#16362C] border border-[#2D4D42] text-[#02D8B4]">
          Live Bed Availability
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Interactive Visual Bed Map */}
        <div className="lg:col-span-7 space-y-4">
          <div className="bg-white rounded-2xl border border-[#D2E7DF] p-5 space-y-4">

            {/* Building & Floor Selectors */}
            <div className="flex flex-wrap gap-2">
              {buildings.map((b) => (
                <button
                  key={b._id}
                  type="button"
                  onClick={() => {
                    setSelectedBuildingId(b._id);
                    setSelectedFloorId('');
                  }}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                    activeBuildingId === b._id
                      ? 'bg-[#06281F] text-white border-[#06281F]'
                      : 'bg-white text-[#06281F] border-slate-200'
                  }`}
                >
                  {b.name} ({b.code})
                </button>
              ))}
            </div>

            <div className="flex flex-wrap gap-2">
              {floors.map((f) => (
                <button
                  key={f._id}
                  type="button"
                  onClick={() => setSelectedFloorId(f._id)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition cursor-pointer ${
                    activeFloorId === f._id
                      ? 'bg-[#008B80] text-white border-[#008B80]'
                      : 'bg-[#F3FFF9] text-[#52655F] border-slate-200'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {/* Accessible Legend */}
            <div className="flex flex-wrap gap-3 pt-1 pb-2 border-b border-slate-100 text-[11px]">
              {Object.entries(BED_STATE_META).map(([status, meta]) => {
                const Icon = meta.icon;
                return (
                  <span key={status} className="inline-flex items-center gap-1 text-[#52655F] font-medium">
                    <Icon className="w-3.5 h-3.5" />
                    {meta.label}
                  </span>
                );
              })}
            </div>

            {/* Room -> Visual Bed Layout */}
            <div className="space-y-4">
              {rooms.map((room) => {
                const roomBeds = beds.filter((b) => b.room === room._id);
                return (
                  <div key={room._id} className="p-4 rounded-2xl border border-slate-200 bg-[#F8FAFC] space-y-3">
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <div>
                        <h3 className="font-heading font-bold text-sm text-[#06281F]">
                          Room {room.roomNumber} • {room.sharingType} Sharing
                        </h3>
                        <p className="text-[11px] text-[#52655F]">
                          {room.isAc ? 'Air Conditioned' : 'Non-AC'} • {room.hasAttachedBath ? 'Attached Bath' : 'Common Bath'}
                        </p>
                      </div>
                      <span className="text-xs font-bold text-[#008B80]">
                        {roomBeds.filter((b) => b.status === 'AVAILABLE').length} of {roomBeds.length} Free
                      </span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                      {roomBeds.map((bed) => {
                        const meta = BED_STATE_META[bed.status] || BED_STATE_META.BLOCKED;
                        const Icon = meta.icon;
                        const isSelected = selectedBed?._id === bed._id;
                        const selectable = bed.status === 'AVAILABLE';

                        return (
                          <button
                            key={bed._id}
                            type="button"
                            disabled={!selectable}
                            onClick={() => selectable && setSelectedBed(bed)}
                            aria-label={`Bed ${bed.bedNumber}, ${meta.label}, ${formatINR(bed.monthlyRentPaise)} per month`}
                            className={`relative p-3 rounded-2xl border-2 text-left transition flex flex-col gap-1.5 ${
                              isSelected
                                ? 'bg-[#06281F] border-[#006A62] text-white shadow-lg scale-[1.02] cursor-pointer'
                                : meta.cls
                            }`}
                          >
                            <div className="flex items-center justify-between">
                              <span className="inline-flex items-center gap-1.5 font-heading font-extrabold text-sm">
                                <BedDouble className="w-4 h-4" />
                                {bed.bedNumber}
                              </span>
                              <Icon className="w-4 h-4 shrink-0" />
                            </div>
                            <div className={`text-[11px] font-medium ${isSelected ? 'text-white/80' : 'opacity-80'}`}>
                              {meta.label} {bed.position?.isWindowSide ? '• Window' : ''}
                            </div>
                            <div className={`text-xs font-extrabold ${isSelected ? 'text-[#A3E635]' : 'text-[#006A62]'}`}>
                              {formatINR(bed.monthlyRentPaise)}/mo
                            </div>
                            {bed.availableFrom && bed.status !== 'AVAILABLE' && (
                              <div className="text-[10px] opacity-75">
                                Avail: {formatDateIN(bed.availableFrom)}
                              </div>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right: Booking Details & Summary Form */}
        <form onSubmit={handleConfirmBooking} className="lg:col-span-5 hz-card p-5 space-y-4 lg:sticky lg:top-20">
          <h2 className="font-heading font-bold text-lg text-[#06281F]">Booking Summary</h2>

          {selectedBed ? (
            <div className="p-3.5 rounded-2xl bg-[#E6F7F2] border border-[#02D8B4]/40 flex items-center justify-between">
              <div>
                <div className="text-xs font-bold text-[#008B80]">Selected Bed</div>
                <div className="font-heading font-extrabold text-base text-[#06281F]">
                  Bed {selectedBed.bedNumber} ({selectedBed.bedLabel || 'Standard'})
                </div>
              </div>
              <div className="text-right">
                <div className="font-heading font-extrabold text-base text-[#006A62]">
                  {formatINR(selectedBed.monthlyRentPaise)}/mo
                </div>
                <div className="text-[11px] text-[#52655F]">
                  Deposit: {formatINR(selectedBed.depositPaise ?? property.securityDepositPaise)}
                </div>
              </div>
            </div>
          ) : (
            <div className="p-4 rounded-2xl bg-slate-50 border border-dashed border-slate-300 text-xs text-[#52655F] text-center">
              Tap an available green bed on the left to continue.
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#52655F] mb-1">
                <Calendar className="w-3.5 h-3.5 inline mr-1" /> Move-in Date
              </label>
              <input
                type="date"
                required
                value={moveInDate}
                onChange={(e) => setMoveInDate(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#52655F] mb-1">Stay Duration</label>
              <select
                value={intendedStayMonths}
                onChange={(e) => setIntendedStayMonths(Number(e.target.value))}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm"
              >
                {[1, 2, 3, 6, 11, 12].map((m) => (
                  <option key={m} value={m}>
                    {m} {m === 1 ? 'Month' : 'Months'}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-2.5">
            <h3 className="text-xs font-bold uppercase text-[#06281F]">Resident Details</h3>
            <input
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Resident Full Name"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <input
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Mobile Number"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
              />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <input
              value={occupation}
              onChange={(e) => setOccupation(e.target.value)}
              placeholder="Student / Working Professional (Optional)"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#52655F] mb-1">Coupon / Promo Code</label>
            <input
              value={couponCode}
              onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
              placeholder="e.g. WELCOME1000"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm uppercase font-semibold"
            />
          </div>

          <div className="p-3.5 rounded-2xl bg-[#F3FFF9] space-y-1.5 text-xs">
            <div className="flex justify-between">
              <span className="text-[#52655F]">Monthly Rent</span>
              <span className="font-bold">{formatINR(selectedBed?.monthlyRentPaise || property.startingRentPaise)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#52655F]">Security Deposit</span>
              <span className="font-bold">{formatINR(selectedBed?.depositPaise ?? property.securityDepositPaise)}</span>
            </div>
            <div className="flex justify-between pt-1.5 border-t border-slate-200 text-sm">
              <span className="font-bold text-[#06281F]">Advance Payable After Approval</span>
              <span className="font-extrabold text-[#006A62]">{formatINR(advanceDue)}</span>
            </div>
          </div>

          <label className="flex items-start gap-2.5 text-xs text-[#52655F] cursor-pointer">
            <input
              type="checkbox"
              checked={termsAccepted}
              onChange={(e) => setTermsAccepted(e.target.checked)}
              className="mt-0.5 accent-[#008B80]"
            />
            <span>
              I accept the property house rules, {property.noticePeriodDays}-day notice period, and Hostelzzz cancellation terms.
            </span>
          </label>

          <button
            type="submit"
            disabled={!selectedBed || bookMutation.isPending}
            className="w-full py-3.5 rounded-[14px] hz-primary-gradient text-white font-heading font-bold text-sm shadow-lg disabled:opacity-50 inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <ShieldCheck className="w-4 h-4" />
            {bookMutation.isPending ? 'Locking Bed...' : 'Hold Bed & Request Booking'}
          </button>
        </form>
      </div>
    </div>
  );
}
