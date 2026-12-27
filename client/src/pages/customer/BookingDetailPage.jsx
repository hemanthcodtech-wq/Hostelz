import { useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, CheckCircle2, CreditCard, Star } from 'lucide-react';
import { toast } from 'sonner';
import { bookingService } from '../../services/booking.service';
import { paymentService } from '../../services/payment.service';
import { propertyService } from '../../services/property.service';
import { useAuthStore } from '../../store/useAuthStore';
import { openRazorpayCheckout } from '../../utils/razorpayCheckout';
import { ErrorState, IntegrationNotice, PageSkeleton } from '../../components/common/StateFeedback';
import { formatDateIN, formatINR, getErrorMessage } from '../../utils/format';

export default function BookingDetailPage() {
  const { bookingId } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const [gatewayMessage, setGatewayMessage] = useState('');
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const attemptRef = useRef(0);

  const detailQuery = useQuery({
    queryKey: ['bookings', bookingId],
    queryFn: () => bookingService.getMine(bookingId),
  });

  const payMutation = useMutation({
    mutationFn: () => {
      attemptRef.current += 1;
      return paymentService.createOrder(
        { purpose: 'BOOKING_ADVANCE', targetId: bookingId },
        `PAY-BKG-${bookingId}-${attemptRef.current}`
      );
    },
    onSuccess: async (order) => {
      if (order.demoCompleted) {
        await paymentService.verifyOrder({
          orderId: order.orderId,
          paymentId: `pay_demo_${Date.now()}`,
          signature: 'demo_sig',
        });
        toast.success('Payment verified and booking confirmed!');
        queryClient.invalidateQueries({ queryKey: ['bookings', bookingId] });
        queryClient.invalidateQueries({ queryKey: ['bookings'] });
        return;
      }
      await openRazorpayCheckout({
        order,
        name: 'Hostelzzz',
        description: 'Booking Advance Payment',
        prefill: {
          name: user?.fullName || '',
          email: user?.email || '',
          contact: user?.phone || '',
        },
        onVerify: async (response) => {
          try {
            await paymentService.verifyOrder({
              orderId: response.razorpay_order_id,
              paymentId: response.razorpay_payment_id,
              signature: response.razorpay_signature,
            });
            toast.success('Payment verified and booking confirmed!');
            queryClient.invalidateQueries({ queryKey: ['bookings', bookingId] });
            queryClient.invalidateQueries({ queryKey: ['bookings'] });
          } catch (verifyErr) {
            toast.error(getErrorMessage(verifyErr, 'Payment verification failed.'));
          }
        },
        onFailure: (message) => {
          toast.error(message);
        },
      });
    },
    onError: (err) => {
      const msg = getErrorMessage(err);
      if (err.response?.data?.code === 'RAZORPAY_NOT_CONFIGURED') {
        setGatewayMessage(msg);
      } else {
        toast.error(msg);
      }
    },
  });

  const reviewMutation = useMutation({
    mutationFn: (payload) => propertyService.createReview(payload),
    onSuccess: () => {
      toast.success('Review submitted!');
      setComment('');
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  if (detailQuery.isLoading) return <div className="max-w-4xl mx-auto p-4"><PageSkeleton rows={4} /></div>;
  if (detailQuery.isError || !detailQuery.data?.booking) {
    return <div className="max-w-3xl mx-auto p-6"><ErrorState message="Booking not found." onRetry={() => detailQuery.refetch()} /></div>;
  }

  const { booking, payments } = detailQuery.data;

  return (
    <div className="max-w-4xl mx-auto px-4 py-6 space-y-5">
      <button
        type="button"
        onClick={() => navigate('/bookings')}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-[#06281F] hover:text-[#006A62] cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" /> Back to My Bookings
      </button>

      {/* Stitch HZ-RES-028: Digital Stay Pass when Confirmed */}
      {booking.status === 'CONFIRMED' && (
        <div className="rounded-2xl bg-[#06281F] text-white p-5 sm:p-6 border border-[#16362C] space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#02D8B4]">
                BOOKING CONFIRMED
              </p>
              <h2 className="font-heading text-xl font-semibold mt-0.5">Digital Stay Pass</h2>
            </div>
            <span className="px-3 py-1 rounded-full bg-[#16362C] border border-[#2D4D42] text-xs font-medium text-[#8CF4E7]">
              {booking.bookingNumber}
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-3.5 rounded-xl bg-[#16362C] border border-[#2D4D42] text-xs">
            <div>
              <div className="text-[#ABCEC0]">Property</div>
              <div className="font-semibold text-white mt-0.5">{booking.property?.name}</div>
            </div>
            <div>
              <div className="text-[#ABCEC0]">Room / Bed</div>
              <div className="font-semibold text-white mt-0.5">
                {booking.room?.roomNumber} • Bed {booking.bed?.bedNumber}
              </div>
            </div>
            <div>
              <div className="text-[#ABCEC0]">Move-in date</div>
              <div className="font-semibold text-[#02D8B4] mt-0.5">{formatDateIN(booking.moveInDate)}</div>
            </div>
          </div>
        </div>
      )}

      <div className="bg-white rounded-2xl border border-[#D2E7DF] p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="text-xs font-medium text-[#006A62]">{booking.bookingNumber}</span>
            <h1 className="font-heading text-2xl font-semibold text-[#06281F]">{booking.property?.name}</h1>
            <p className="text-xs text-[#52655F]">{booking.property?.addressLine}</p>
          </div>
          <span className="px-3 py-1 rounded-full bg-[#E6F7F2] text-[#006A62] text-xs font-medium">
            {booking.status} • {booking.paymentStatus}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs bg-[#F3FFF9] border border-[#D2E7DF] p-4 rounded-xl">
          <div>
            <div className="text-[#52655F]">Bed / Room</div>
            <div className="font-semibold text-[#06281F] mt-0.5">
              {booking.bed?.bedNumber} / {booking.room?.roomNumber}
            </div>
          </div>
          <div>
            <div className="text-[#52655F]">Move-in date</div>
            <div className="font-semibold text-[#06281F] mt-0.5">{formatDateIN(booking.moveInDate)}</div>
          </div>
          <div>
            <div className="text-[#52655F]">Monthly rent</div>
            <div className="font-semibold text-[#006A62] mt-0.5">{formatINR(booking.pricing?.monthlyRentPaise)}</div>
          </div>
          <div>
            <div className="text-[#52655F]">Advance payable</div>
            <div className="font-semibold text-[#06281F] mt-0.5">{formatINR(booking.pricing?.payableNowPaise)}</div>
          </div>
        </div>

        {gatewayMessage && (
          <IntegrationNotice
            title="Online Payment Gateway Not Configured"
            message={`${gatewayMessage} Property owners can still record offline UPI/Cash/Bank advance receipts in the Owner Portal.`}
          />
        )}

        {['APPROVED', 'HOLD'].includes(booking.status) && booking.paymentStatus !== 'PAID' && (
          <div className="p-4 rounded-xl bg-[#E6F7F2] border border-[#D2E7DF] space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[#06281F]">Your payment plan</span>
              <span className="text-[#52655F]">UPI • Card • Net banking</span>
            </div>
            <button
              type="button"
              onClick={() => payMutation.mutate()}
              disabled={payMutation.isPending}
              className="w-full sm:w-auto px-6 py-3 rounded-full bg-[#006A62] hover:bg-[#005049] text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition cursor-pointer"
            >
              <CreditCard className="w-4 h-4" />
              {payMutation.isPending ? 'Preparing payment...' : `Pay ${formatINR(booking.pricing?.payableNowPaise)}`}
            </button>
          </div>
        )}

        {booking.status === 'CONFIRMED' && (
          <div className="p-3.5 rounded-xl bg-[#E6F7F2] border border-[#D2E7DF] text-xs text-[#06281F] flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#006A62]" />
              Your bed is confirmed! Complete pre-arrival steps before move-in.
            </span>
            <button
              type="button"
              onClick={() => navigate(`/bookings/${booking._id}/move-in`)}
              className="px-3.5 py-1.5 rounded-full bg-[#006A62] text-white text-xs font-medium cursor-pointer"
            >
              Prepare for move-in →
            </button>
          </div>
        )}
      </div>

      {/* Payments History */}
      <div className="bg-white rounded-2xl border border-[#D2E7DF] p-5 space-y-3">
        <h2 className="font-heading font-semibold text-base text-[#06281F]">Payment History</h2>
        {payments.length === 0 ? (
          <p className="text-xs text-[#52655F]">No payments recorded yet for this booking.</p>
        ) : (
          <div className="space-y-2">
            {payments.map((p) => (
              <div key={p._id} className="p-3 rounded-xl bg-[#F3FFF9] border border-[#D2E7DF] flex items-center justify-between text-xs">
                <div>
                  <div className="font-semibold text-[#06281F]">{p.paymentReference}</div>
                  <div className="text-[#52655F]">{p.method} • {p.channel} • {formatDateIN(p.paidAt || p.createdAt)}</div>
                </div>
                <div className="text-right">
                  <div className="font-semibold text-[#006A62]">{formatINR(p.amountPaise)}</div>
                  <div className="text-[11px] text-[#52655F]">{p.status}</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Review form for completed stays */}
      {['COMPLETED', 'CHECKED_IN'].includes(booking.status) && (
        <div className="hz-card p-5 space-y-3">
          <h2 className="font-heading font-bold text-base text-[#06281F]">Share Your Stay Review</h2>
          <div className="flex items-center gap-1">
            {[1, 2, 3, 4, 5].map((num) => (
              <button key={num} type="button" onClick={() => setRating(num)} className="p-1 cursor-pointer">
                <Star className={`w-5 h-5 ${num <= rating ? 'fill-amber-400 text-amber-400' : 'text-slate-300'}`} />
              </button>
            ))}
          </div>
          <textarea
            rows={3}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Describe room cleanliness, food quality, Wi-Fi & safety..."
            className="w-full p-3 rounded-xl border border-slate-200 text-sm"
          />
          <button
            type="button"
            disabled={reviewMutation.isPending || comment.trim().length === 0}
            onClick={() => {
              if (!comment.trim()) {
                toast.error('Please write a short comment before submitting your review.');
                return;
              }
              reviewMutation.mutate({
                propertyId: booking.property._id,
                bookingId: booking._id,
                rating,
                comment: comment.trim(),
              });
            }}
            className="px-5 py-2.5 rounded-xl bg-[#06281F] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
          >
            {reviewMutation.isPending ? 'Submitting...' : 'Submit Review'}
          </button>
        </div>
      )}
    </div>
  );
}
