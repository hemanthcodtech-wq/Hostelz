import { useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CreditCard, Download, Receipt } from 'lucide-react';
import { toast } from 'sonner';
import { paymentService } from '../../services/payment.service';
import { useAuthStore } from '../../store/useAuthStore';
import { openRazorpayCheckout } from '../../utils/razorpayCheckout';
import { IntegrationNotice, PageSkeleton } from '../../components/common/StateFeedback';
import { formatDateIN, formatINR, getErrorMessage } from '../../utils/format';

export default function ResidentPaymentsPage() {
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const [gatewayMsg, setGatewayMsg] = useState('');
  const attemptRef = useRef(0);
  const q = useQuery({ queryKey: ['rent-account'], queryFn: paymentService.getMyRentAccount });

  const payMut = useMutation({
    mutationFn: (invoiceId) => {
      attemptRef.current += 1;
      return paymentService.createOrder(
        { purpose: 'RENT_INVOICE', targetId: invoiceId },
        `PAY-INV-${invoiceId}-${attemptRef.current}`
      );
    },
    onSuccess: async (order) => {
      if (order.demoCompleted) {
        await paymentService.verifyOrder({
          orderId: order.orderId,
          paymentId: `pay_demo_${Date.now()}`,
          signature: 'demo_sig',
        });
        toast.success('Rent payment confirmed & digital receipt issued!');
        queryClient.invalidateQueries({ queryKey: ['rent-account'] });
        queryClient.invalidateQueries({ queryKey: ['my-stay'] });
        return;
      }
      await openRazorpayCheckout({
        order,
        name: 'Hostelzzz Rent',
        description: 'Monthly Rent Payment',
        prefill: {
          name: user?.fullName || '',
          email: user?.email || '',
          contact: user?.phone || '',
        },
        onVerify: async (res) => {
          try {
            await paymentService.verifyOrder({
              orderId: res.razorpay_order_id,
              paymentId: res.razorpay_payment_id,
              signature: res.razorpay_signature,
            });
            toast.success('Rent payment confirmed!');
            queryClient.invalidateQueries({ queryKey: ['rent-account'] });
            queryClient.invalidateQueries({ queryKey: ['my-stay'] });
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
      if (err.response?.data?.code === 'RAZORPAY_NOT_CONFIGURED') setGatewayMsg(msg);
      else toast.error(msg);
    },
  });

  if (q.isLoading) return <div className="max-w-4xl mx-auto p-4"><PageSkeleton rows={4} /></div>;
  const { invoices = [], payments = [], receipts = [], deposits = [] } = q.data || {};

  return (
    <div className="max-w-5xl mx-auto px-4 py-6 space-y-6">
      <h1 className="font-heading text-2xl font-extrabold text-[#06281F]">Rent, Deposits & Receipts</h1>

      {gatewayMsg && (
        <IntegrationNotice
          title="Online Payment Gateway Not Configured"
          message={`${gatewayMsg} Contact your hostel manager to pay via UPI/Cash and get an instant digital receipt.`}
        />
      )}

      {/* Rent Invoices */}
      <div className="hz-card p-5 space-y-3">
        <h2 className="font-heading font-bold text-lg">Rent Invoices</h2>
        {invoices.length === 0 ? (
          <p className="text-xs text-[#52655F]">No rent invoices generated yet.</p>
        ) : (
          <div className="space-y-3">
            {invoices.map((inv) => (
              <div key={inv._id} className="p-4 rounded-2xl border border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-bold text-[#008B80]">{inv.invoiceNumber} • {inv.billingMonth}</div>
                  <div className="font-heading font-bold text-sm text-[#06281F]">{inv.property?.name}</div>
                  <div className="text-xs text-[#52655F]">
                    Due: {formatDateIN(inv.dueDate)} • Total: {formatINR(inv.totalAmountPaise)} • Balance:{' '}
                    <strong className="text-[#06281F]">{formatINR(inv.balanceAmountPaise)}</strong>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-1 rounded-full bg-[#E6F7F2] text-[#06281F] text-xs font-bold">
                    {inv.status}
                  </span>
                  {inv.balanceAmountPaise > 0 && (
                    <button
                      type="button"
                      disabled={payMut.isPending}
                      onClick={() => payMut.mutate(inv._id)}
                      className="px-4 py-2 rounded-xl hz-primary-gradient text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                    >
                      <CreditCard className="w-3.5 h-3.5" /> {payMut.isPending ? 'Opening...' : `Pay ${formatINR(inv.balanceAmountPaise)}`}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Security Deposits */}
      <div className="hz-card p-5 space-y-3">
        <h2 className="font-heading font-bold text-lg">Security Deposits</h2>
        {deposits.map((d) => (
          <div key={d._id} className="p-3.5 rounded-xl bg-slate-50 flex items-center justify-between text-xs">
            <div>
              <div className="font-bold text-[#06281F]">{d.property?.name}</div>
              <div className="text-[#52655F]">Status: {d.status} • Deductions: {formatINR(d.deductionsPaise)}</div>
            </div>
            <div className="font-heading font-extrabold text-sm text-[#006A62]">{formatINR(d.amountHeldPaise)}</div>
          </div>
        ))}
      </div>

      {/* Receipts & Payment History */}
      <div className="hz-card p-5 space-y-3">
        <h2 className="font-heading font-bold text-lg">Receipts & Payment History</h2>
        {receipts.map((r) => (
          <div key={r._id} className="p-3.5 rounded-xl border border-slate-100 flex items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2.5">
              <Receipt className="w-4 h-4 text-[#008B80]" />
              <div>
                <div className="font-bold text-[#06281F]">{r.receiptNumber}</div>
                <div className="text-[#52655F]">{r.property?.name} • {formatDateIN(r.issuedAt)}</div>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <span className="font-extrabold text-sm text-[#006A62]">{formatINR(r.amountPaise)}</span>
              <button
                type="button"
                onClick={() => paymentService.downloadReceiptPdf(r._id, `hostelzzz-receipt-${r.receiptNumber || r._id}.pdf`)}
                className="px-3 py-1.5 rounded-lg bg-[#06281F] text-white font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" /> PDF
              </button>
            </div>
          </div>
        ))}
        {receipts.length === 0 && payments.length === 0 && (
          <p className="text-xs text-[#52655F]">No payment receipts yet.</p>
        )}
      </div>
    </div>
  );
}
