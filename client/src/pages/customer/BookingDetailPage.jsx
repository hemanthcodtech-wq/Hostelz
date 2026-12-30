import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  CheckCircle2,
  Navigation,
  Phone,
  ShieldCheck,
  Timer,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { bookingService } from '../../services/booking.service';
import { ErrorState, PageSkeleton } from '../../components/common/StateFeedback';
import {
  formatDateIN,
  formatHoldCountdown,
  formatINR,
  formatISTDateTime,
  getErrorMessage,
} from '../../utils/format';

export default function BookingDetailPage() {
  const { bookingId } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const holdQuery = useQuery({
    queryKey: ['holds', bookingId],
    queryFn: async () => {
      try {
        const res = await bookingService.getMyHold(bookingId);
        return { kind: 'hold', data: res.hold };
      } catch (err) {
        if (err?.response?.status === 404) {
          const fallback = await bookingService.getMine(bookingId);
          return { kind: 'legacy', data: fallback.booking };
        }
        throw err;
      }
    },
  });

  const cancelMut = useMutation({
    mutationFn: (id) => bookingService.cancelMyHold(id, 'Cancelled by customer'),
    onSuccess: () => {
      toast.success('Hold cancelled and bed released.');
      queryClient.invalidateQueries({ queryKey: ['holds'] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  if (holdQuery.isLoading) {
    return (
      <div className="max-w-4xl mx-auto p-4">
        <PageSkeleton rows={4} />
      </div>
    );
  }
  if (holdQuery.isError || !holdQuery.data?.data) {
    return (
      <div className="max-w-3xl mx-auto p-6">
        <ErrorState message="Hold not found." onRetry={() => holdQuery.refetch()} />
      </div>
    );
  }

  const isHold = holdQuery.data.kind === 'hold';
  const item = holdQuery.data.data;

  if (isHold) {
    const ownerPhone = item.ownerContact?.phone || '';
    const ownerWaRaw = String(item.ownerContact?.whatsappPhone || ownerPhone).replace(/\D/g, '');
    const waDigits = ownerWaRaw.length === 10 ? `91${ownerWaRaw}` : ownerWaRaw;
    const mapsUrl = item.ownerContact?.addressLine
      ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(item.ownerContact.addressLine)}`
      : '';

    return (
      <div className="max-w-3xl mx-auto px-4 py-6 space-y-5">
        <button
          type="button"
          onClick={() => navigate('/bookings')}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#06281F] hover:text-[#006A62] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" /> Back to My Holds
        </button>

        <div className="bg-white rounded-3xl border border-[#DEE5E1] p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-xs font-mono text-[#006A62]">{item.holdNumber}</span>
              <h1 className="font-heading text-2xl font-semibold text-[#06281F]">
                {item.property?.name}
              </h1>
              <p className="text-xs text-[#52655F]">
                {item.property?.locality}, {item.property?.city}
              </p>
            </div>
            <span className="px-3 py-1 rounded-full bg-[#E6F7F2] text-[#006A62] text-xs font-semibold">
              {item.status === 'ACTIVE' ? 'Bed held' : item.status === 'CONVERTED' ? 'Joined' : item.status}
            </span>
          </div>

          {item.status === 'ACTIVE' && (
            <div className="rounded-2xl bg-[#06281F] text-white p-5 flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="text-xs text-[#ABCEC0] inline-flex items-center gap-1.5">
                  <Timer className="w-4 h-4 text-[#02D8B4]" /> Free 3-hour hold (8 AM–9 PM IST)
                </div>
                <div className="text-xs text-[#ABCEC0]">
                  Ends at <strong className="text-white">{formatISTDateTime(item.expiresAt)}</strong>
                </div>
              </div>
              <div className="font-headline text-2xl font-semibold text-[#02D8B4] tabular-nums">
                {formatHoldCountdown(item.expiresAt, nowMs)}
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs bg-[#F3FFF9] border border-[#D2E7DF] p-4 rounded-2xl">
            <div>
              <div className="text-[#52655F]">Room / Bed</div>
              <div className="font-semibold text-[#06281F] mt-0.5">
                {item.room?.roomNumber || '—'} / Bed {item.bed?.bedNumber || '—'}
              </div>
            </div>
            <div>
              <div className="text-[#52655F]">Monthly rent</div>
              <div className="font-semibold text-[#006A62] mt-0.5 tabular-nums">
                {formatINR(item.bed?.monthlyRentPaise)}/mo
              </div>
            </div>
            <div>
              <div className="text-[#52655F]">Started</div>
              <div className="font-semibold text-[#06281F] mt-0.5">
                {formatISTDateTime(item.startedAt || item.createdAt)}
              </div>
            </div>
          </div>

          <p className="text-xs text-[#52655F]">
            Hostelzzz does not collect online advance payments. Pay directly at the hostel after verifying the bed.
          </p>

          <div className="flex flex-wrap gap-2.5">
            {ownerPhone && (
              <a
                href={`tel:${ownerPhone}`}
                className="min-h-11 px-4 rounded-xl bg-[#06281F] text-white text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Phone className="w-4 h-4 text-[#02D8B4]" /> Call hostel
              </a>
            )}
            {waDigits && (
              <a
                href={`https://wa.me/${waDigits}?text=${encodeURIComponent(`Hi, checking on my hold ${item.holdNumber} at ${item.property?.name}.`)}`}
                target="_blank"
                rel="noreferrer"
                className="min-h-11 px-4 rounded-xl bg-[#E6F7F2] border border-[#008B80] text-[#006A62] text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <ShieldCheck className="w-4 h-4" /> WhatsApp
              </a>
            )}
            {mapsUrl && (
              <a
                href={mapsUrl}
                target="_blank"
                rel="noreferrer"
                className="min-h-11 px-4 rounded-xl border border-[#DEE5E1] text-[#06281F] text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Navigation className="w-4 h-4 text-[#006A62]" /> Directions
              </a>
            )}
            {item.status === 'ACTIVE' && (
              <button
                type="button"
                disabled={cancelMut.isPending}
                onClick={() => cancelMut.mutate(item._id)}
                className="min-h-11 px-4 rounded-xl border border-[#B42318] text-[#B42318] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <XCircle className="w-4 h-4" /> Cancel hold
              </button>
            )}
          </div>

          {item.status === 'CONVERTED' && (
            <div className="p-3.5 rounded-xl bg-[#E6F7F2] border border-[#D2E7DF] text-xs text-[#06281F] flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#006A62]" /> Checked in to this hostel!
              </span>
              <Link to="/my-stay" className="text-[#006A62] font-semibold hover:underline">
                Open My Stay →
              </Link>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 py-6 space-y-5">
      <button
        type="button"
        onClick={() => navigate('/bookings')}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-[#06281F] hover:text-[#006A62] cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" /> Back to My Holds
      </button>

      <div className="bg-white rounded-3xl border border-[#DEE5E1] p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="text-xs font-mono text-[#006A62]">{item.bookingNumber}</span>
            <h1 className="font-heading text-2xl font-semibold text-[#06281F]">{item.property?.name}</h1>
          </div>
          <span className="px-3 py-1 rounded-full bg-[#E6F7F2] text-[#006A62] text-xs font-semibold">
            {item.status}
          </span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs bg-[#F3FFF9] border border-[#D2E7DF] p-4 rounded-2xl">
          <div>
            <div className="text-[#52655F]">Room / Bed</div>
            <div className="font-semibold text-[#06281F] mt-0.5">
              {item.room?.roomNumber} / {item.bed?.bedNumber}
            </div>
          </div>
          <div>
            <div className="text-[#52655F]">Date</div>
            <div className="font-semibold text-[#06281F] mt-0.5">{formatDateIN(item.moveInDate)}</div>
          </div>
          <div>
            <div className="text-[#52655F]">Monthly rent</div>
            <div className="font-semibold text-[#006A62] mt-0.5 tabular-nums">
              {formatINR(item.pricing?.monthlyRentPaise)}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
