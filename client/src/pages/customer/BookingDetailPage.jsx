import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, CheckCircle2, CreditCard, Star } from 'lucide-react';
import { toast } from 'sonner';
import { bookingService } from '../../services/booking.service';
import { paymentService } from '../../services/payment.service';
import { propertyService } from '../../services/property.service';
import { ErrorState, IntegrationNotice, PageSkeleton } from '../../components/common/StateFeedback';
import { formatDateIN, formatINR, getErrorMessage } from '../../utils/format';

export default function BookingDetailPage() {
  const { bookingId } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [gatewayMessage, setGatewayMessage] = useState('');
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');

  const detailQuery = useQuery({
    queryKey: ['bookings', bookingId],
    queryFn: () => bookingService.getMine(bookingId),
  });

  const payMutation = useMutation({
    mutationFn: () =>
      paymentService.createOrder(
        { purpose: 'BOOKING_ADVANCE', targetId: bookingId },
        `PAY-BKG-${bookingId}`
      ),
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
      if (window.Razorpay) {
        const rzp = new window.Razorpay({
          key: order.keyId,
          amount: order.amountPaise,
          currency: order.currency,
          order_id: order.orderId,
          name: 'Hostelzzz',
          description: 'Booking Advance Payment',
          handler: async (response) => {
            await paymentService.verifyOrder({
              orderId: response.razorpay_order_id,
              paymentId: response.razorpay_payment_id,
              signature: response.razorpay_signature,
            });
            toast.success('Payment verified and booking confirmed!');
            queryClient.invalidateQueries({ queryKey: ['bookings', bookingId] });
          },
        });
        rzp.open();
      } else {
        toast.info('Razorpay Checkout script not loaded in browser.');
      }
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
        onClick={() => navigate(-1)}
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#063B49] cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" /> Back to My Bookings
      </button>

      <div className="hz-card p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="text-xs font-bold text-[#007F80]">{booking.bookingNumber}</span>
            <h1 className="font-heading text-2xl font-extrabold text-[#101820]">{booking.property?.name}</h1>
            <p className="text-xs text-[#64748B]">{booking.property?.addressLine}</p>
          </div>
          <span className="px-3 py-1 rounded-full bg-[#EAF9F6] text-[#063B49] text-xs font-bold">
            {booking.status} • {booking.paymentStatus}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs bg-[#F7FAFC] p-4 rounded-2xl">
          <div>
            <div className="text-[#64748B]">Bed / Room</div>
            <div className="font-bold text-[#101820] mt-0.5">
              {booking.bed?.bedNumber} / {booking.room?.roomNumber}
            </div>
          </div>
          <div>
            <div className="text-[#64748B]">Move-In Date</div>
            <div className="font-bold text-[#101820] mt-0.5">{formatDateIN(booking.moveInDate)}</div>
          </div>
          <div>
            <div className="text-[#64748B]">Monthly Rent</div>
            <div className="font-bold text-[#19B84B] mt-0.5">{formatINR(booking.pricing?.monthlyRentPaise)}</div>
          </div>
          <div>
            <div className="text-[#64748B]">Advance Payable</div>
            <div className="font-bold text-[#063B49] mt-0.5">{formatINR(booking.pricing?.payableNowPaise)}</div>
          </div>
        </div>

        {gatewayMessage && (
          <IntegrationNotice
            title="Online Payment Gateway Not Configured"
            message={`${gatewayMessage} Property owners can still record offline UPI/Cash/Bank advance receipts in the Owner Portal.`}
          />
        )}

        {['APPROVED', 'HOLD'].includes(booking.status) && booking.paymentStatus !== 'PAID' && (
          <button
            type="button"
            onClick={() => payMutation.mutate()}
            disabled={payMutation.isPending}
            className="w-full sm:w-auto px-6 py-3 rounded-xl hz-primary-gradient text-white text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <CreditCard className="w-4 h-4" />
            {payMutation.isPending ? 'Preparing Payment...' : `Pay ${formatINR(booking.pricing?.payableNowPaise)} Online`}
          </button>
        )}

        {booking.status === 'CONFIRMED' && (
          <div className="p-3.5 rounded-2xl bg-[#ECFDF5] border border-emerald-200 text-xs text-[#063B49] flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#19B84B]" />
            Your bed is confirmed! My Stay will activate automatically once the host completes your check-in.
          </div>
        )}
      </div>

      {/* Payments History */}
      <div className="hz-card p-5 space-y-3">
        <h2 className="font-heading font-bold text-base text-[#101820]">Payment History</h2>
        {payments.length === 0 ? (
          <p className="text-xs text-[#64748B]">No payments recorded yet for this booking.</p>
        ) : (
          <div className="space-y-2">
            {payments.map((p) => (
              <div key={p._id} className="p-3 rounded-xl bg-slate-50 flex items-center justify-between text-xs">
                <div>
                  <div className="font-bold text-[#101820]">{p.paymentReference}</div>
                  <div className="text-[#64748B]">{p.method} • {p.channel} • {formatDateIN(p.paidAt || p.createdAt)}</div>
                </div>
                <div className="text-right">
                  <div className="font-bold text-[#19B84B]">{formatINR(p.amountPaise)}</div>
                  <div className="text-[11px] text-[#64748B]">{p.status}</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Review form for completed stays */}
      {['COMPLETED', 'CHECKED_IN'].includes(booking.status) && (
        <div className="hz-card p-5 space-y-3">
          <h2 className="font-heading font-bold text-base text-[#101820]">Share Your Stay Review</h2>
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
            onClick={() =>
              reviewMutation.mutate({
                propertyId: booking.property._id,
                bookingId: booking._id,
                rating,
                comment,
              })
            }
            className="px-5 py-2.5 rounded-xl bg-[#063B49] text-white text-xs font-bold cursor-pointer"
          >
            Submit Review
          </button>
        </div>
      )}
    </div>
  );
}
