import { useQuery } from '@tanstack/react-query';
import { Download, Info, Receipt } from 'lucide-react';
import { paymentService } from '../../services/payment.service';
import { PageSkeleton } from '../../components/common/StateFeedback';
import { formatDateIN, formatINR } from '../../utils/format';

export default function ResidentPaymentsPage() {
  const q = useQuery({ queryKey: ['rent-account'], queryFn: paymentService.getMyRentAccount });

  if (q.isLoading) return <div className="max-w-4xl mx-auto p-4"><PageSkeleton rows={4} /></div>;
  const { invoices = [], payments = [], receipts = [], deposits = [] } = q.data || {};

  return (
    <div className="max-w-5xl mx-auto px-4 py-6 space-y-6">
      <div>
        <h1 className="font-heading text-2xl font-extrabold text-[#06281F]">Rent, Deposits &amp; Receipts</h1>
        <p className="text-xs text-[#52655F] mt-0.5">
          View rent records, deposit status, and receipts entered by your hostel owner.
        </p>
      </div>

      <div className="rounded-2xl bg-[#E6F7F2] border border-[#D2E7DF] p-4 flex items-start gap-2.5 text-xs text-[#06281F]">
        <Info className="w-4 h-4 text-[#006A62] shrink-0 mt-0.5" />
        <span>
          Rent, advance, and security deposits are settled directly with your hostel owner (UPI / Cash / Bank). Hostelzzz does not collect customer payments.
        </span>
      </div>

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
                <span className="px-2.5 py-1 rounded-full bg-[#E6F7F2] text-[#06281F] text-xs font-bold">
                  {inv.status}
                </span>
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
