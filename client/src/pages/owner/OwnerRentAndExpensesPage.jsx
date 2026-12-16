import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { IndianRupee, Plus, Receipt } from 'lucide-react';
import { toast } from 'sonner';
import { ownerService } from '../../services/owner.service';
import { paymentService } from '../../services/payment.service';
import { PageSkeleton } from '../../components/common/StateFeedback';
import { formatDateIN, formatINR, getErrorMessage } from '../../utils/format';

export function OwnerRentPage() {
  const queryClient = useQueryClient();
  const [billingMonth, setBillingMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [offlineTarget, setOfflineTarget] = useState(null);
  const [offlineForm, setOfflineForm] = useState({ method: 'UPI', amountRupees: '', offlineReference: '' });

  const q = useQuery({ queryKey: ['owner', 'rent'], queryFn: () => ownerService.listRentAndCollections() });

  const genMut = useMutation({
    mutationFn: () => ownerService.generateRentInvoices({ billingMonth }),
    onSuccess: (res) => {
      toast.success(`Generated ${res.createdCount} invoices for ${res.billingMonth}`);
      queryClient.invalidateQueries({ queryKey: ['owner', 'rent'] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const offlineMut = useMutation({
    mutationFn: (payload) => paymentService.recordOffline(payload),
    onSuccess: () => {
      toast.success('Offline payment recorded & receipt issued!');
      setOfflineTarget(null);
      queryClient.invalidateQueries({ queryKey: ['owner', 'rent'] });
      queryClient.invalidateQueries({ queryKey: ['owner', 'dashboard'] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  if (q.isLoading) return <PageSkeleton rows={4} />;
  const { invoices: allInvoices = [], payments = [] } = q.data || {};
  const invoices = statusFilter === 'ALL' ? allInvoices : allInvoices.filter((i) => i.status === statusFilter);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-extrabold text-[#101820]">Rent & Collections</h1>
          <div className="flex flex-wrap gap-1.5 mt-2">
            {['ALL', 'ISSUED', 'PARTIAL', 'PAID'].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1 rounded-full text-[11px] font-bold cursor-pointer ${
                  statusFilter === st ? 'bg-[#06281F] text-white' : 'bg-white border border-slate-200 text-[#64748B]'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <input type="month" value={billingMonth} onChange={(e) => setBillingMonth(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200 text-xs" />
          <button type="button" onClick={() => genMut.mutate()} className="px-4 py-2 rounded-xl hz-primary-gradient text-white text-xs font-bold cursor-pointer">
            Generate Monthly Invoices
          </button>
        </div>
      </div>

      <div className="hz-card overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 border-b border-slate-200 text-[#64748B] uppercase">
            <tr>
              <th className="p-3.5">Invoice #</th>
              <th className="p-3.5">Resident</th>
              <th className="p-3.5">Month</th>
              <th className="p-3.5">Total</th>
              <th className="p-3.5">Balance</th>
              <th className="p-3.5">Status</th>
              <th className="p-3.5 text-right">Collection</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {invoices.map((inv) => (
              <tr key={inv._id}>
                <td className="p-3.5 font-bold text-[#06281F]">{inv.invoiceNumber}</td>
                <td className="p-3.5">{inv.resident?.fullName}</td>
                <td className="p-3.5">{inv.billingMonth}</td>
                <td className="p-3.5 font-semibold">{formatINR(inv.totalAmountPaise)}</td>
                <td className="p-3.5 font-bold text-rose-600">{formatINR(inv.balanceAmountPaise)}</td>
                <td className="p-3.5"><span className="px-2.5 py-0.5 rounded-full bg-[#E6F7F2] font-bold">{inv.status}</span></td>
                <td className="p-3.5 text-right space-x-1.5">
                  {inv.balanceAmountPaise > 0 && (
                    <>
                      <button
                        type="button"
                        onClick={() => toast.success(`Rent due reminder sent to ${inv.resident?.fullName || 'resident'}!`)}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-[#06281F] font-bold cursor-pointer"
                      >
                        Remind
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setOfflineTarget(inv);
                          setOfflineForm({ method: 'UPI', amountRupees: String(inv.balanceAmountPaise / 100), offlineReference: '' });
                        }}
                        className="px-3 py-1.5 rounded-lg bg-[#06281F] text-white font-bold cursor-pointer"
                      >
                        Record Cash / UPI
                      </button>
                    </>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="hz-card p-5 space-y-3">
        <h2 className="font-heading font-bold text-base">Recent Collections</h2>
        <div className="space-y-2">
          {payments.slice(0, 10).map((p) => (
            <div key={p._id} className="p-3 rounded-xl bg-slate-50 flex items-center justify-between text-xs">
              <div>
                <div className="font-bold">{p.paymentReference} • {p.method} ({p.channel})</div>
                <div className="text-[#64748B]">Ref: {p.offlineReference || p.razorpayPaymentId || '—'} • Recorded by: {p.recordedBy?.fullName || 'Online'} • {formatDateIN(p.paidAt)}</div>
              </div>
              <span className="font-extrabold text-[#006A62] text-sm">{formatINR(p.amountPaise)}</span>
            </div>
          ))}
        </div>
      </div>

      {offlineTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              offlineMut.mutate({
                purpose: 'RENT_INVOICE',
                rentInvoiceId: offlineTarget._id,
                amountPaise: Math.round(Number(offlineForm.amountRupees) * 100),
                method: offlineForm.method,
                offlineReference: offlineForm.offlineReference,
              });
            }}
            className="bg-white rounded-3xl p-5 max-w-sm w-full space-y-3 shadow-2xl"
          >
            <h3 className="font-heading font-bold text-lg flex items-center gap-2">
              <IndianRupee className="w-5 h-5 text-[#006A62]" /> Record Offline Payment
            </h3>
            <p className="text-xs text-[#64748B]">{offlineTarget.invoiceNumber} • {offlineTarget.resident?.fullName}</p>
            <select value={offlineForm.method} onChange={(e) => setOfflineForm({ ...offlineForm, method: e.target.value })} className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm">
              <option value="UPI">UPI</option>
              <option value="CASH">Cash</option>
              <option value="BANK_TRANSFER">Bank Transfer (IMPS/NEFT)</option>
              <option value="CARD">POS Card</option>
            </select>
            <input required type="number" placeholder="Amount (INR)" value={offlineForm.amountRupees} onChange={(e) => setOfflineForm({ ...offlineForm, amountRupees: e.target.value })} className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm" />
            <input placeholder="Transaction / Receipt Reference" value={offlineForm.offlineReference} onChange={(e) => setOfflineForm({ ...offlineForm, offlineReference: e.target.value })} className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm" />
            <div className="flex gap-2 justify-end pt-2">
              <button type="button" onClick={() => setOfflineTarget(null)} className="px-4 py-2 rounded-xl border text-xs font-bold cursor-pointer">Cancel</button>
              <button type="submit" className="px-4 py-2 rounded-xl hz-primary-gradient text-white text-xs font-bold cursor-pointer">Confirm Collection</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export function OwnerExpensesPage() {
  const queryClient = useQueryClient();
  const propsQuery = useQuery({ queryKey: ['owner', 'properties'], queryFn: ownerService.listProperties });
  const q = useQuery({ queryKey: ['owner', 'expenses'], queryFn: ownerService.listExpenses });
  const properties = propsQuery.data?.properties || [];

  const [form, setForm] = useState({
    propertyId: '',
    category: 'Food',
    title: '',
    amountRupees: '',
    paymentMethod: 'UPI',
  });

  const createMut = useMutation({
    mutationFn: (payload) => ownerService.createExpense(payload),
    onSuccess: () => {
      toast.success('Expense logged to ledger!');
      setForm({ ...form, title: '', amountRupees: '' });
      queryClient.invalidateQueries({ queryKey: ['owner', 'expenses'] });
      queryClient.invalidateQueries({ queryKey: ['owner', 'dashboard'] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  if (q.isLoading) return <PageSkeleton rows={3} />;
  const expenses = q.data?.expenses || [];

  return (
    <div className="space-y-5">
      <h1 className="font-heading text-2xl font-extrabold text-[#101820]">Property Expenses</h1>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          createMut.mutate({
            propertyId: form.propertyId || properties[0]?._id,
            category: form.category,
            title: form.title,
            amountPaise: Math.round(Number(form.amountRupees) * 100),
            paymentMethod: form.paymentMethod,
          });
        }}
        className="hz-card p-4 grid grid-cols-1 sm:grid-cols-5 gap-2.5"
      >
        <select value={form.propertyId || properties[0]?._id || ''} onChange={(e) => setForm({ ...form, propertyId: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-200 text-xs">
          {properties.map((p) => <option key={p._id} value={p._id}>{p.name}</option>)}
        </select>
        <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-200 text-xs">
          {['Food', 'Electricity', 'Water', 'Property Rent', 'Internet', 'Staff Salaries', 'Maintenance', 'Cleaning', 'Other'].map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <input required placeholder="Expense title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-200 text-xs" />
        <input required type="number" placeholder="Amount (INR)" value={form.amountRupees} onChange={(e) => setForm({ ...form, amountRupees: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-200 text-xs" />
        <button type="submit" className="px-4 py-2 rounded-xl hz-primary-gradient text-white text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer">
          <Plus className="w-3.5 h-3.5" /> Log Expense
        </button>
      </form>

      <div className="space-y-2.5">
        {expenses.map((e) => (
          <div key={e._id} className="hz-card p-4 flex items-center justify-between text-xs">
            <div className="flex items-center gap-3">
              <Receipt className="w-4 h-4 text-[#008B80]" />
              <div>
                <div className="font-bold text-sm text-[#101820]">{e.title}</div>
                <div className="text-[#64748B]">{e.property?.name} • {e.category} • {e.paymentMethod} • {formatDateIN(e.expenseDate)}</div>
              </div>
            </div>
            <div className="font-heading font-extrabold text-sm text-[#DC2626]">{formatINR(e.amountPaise)}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
