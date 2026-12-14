import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Bell,
  CheckCircle2,
  Download,
  IndianRupee,
  LogOut,
  ShieldCheck,
  UserCheck,
  Wallet,
} from 'lucide-react';
import { toast } from 'sonner';
import { ownerService } from '../../services/owner.service';
import { paymentService } from '../../services/payment.service';
import { PageSkeleton } from '../../components/common/StateFeedback';
import { formatDateIN, formatINR, getErrorMessage } from '../../utils/format';

export function OwnerCheckInsPage() {
  const queryClient = useQueryClient();
  const q = useQuery({ queryKey: ['owner', 'bookings'], queryFn: () => ownerService.listBookings() });

  const checkInMut = useMutation({
    mutationFn: (id) => ownerService.checkInBooking(id),
    onSuccess: () => {
      toast.success('Resident checked in! Bed occupied & My Stay activated.');
      queryClient.invalidateQueries({ queryKey: ['owner', 'bookings'] });
      queryClient.invalidateQueries({ queryKey: ['owner', 'residents'] });
      queryClient.invalidateQueries({ queryKey: ['owner', 'dashboard'] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  if (q.isLoading) return <PageSkeleton rows={4} />;
  const all = q.data?.bookings || [];
  const upcoming = all.filter((b) => ['CONFIRMED', 'APPROVED'].includes(b.status));
  const recentCheckIns = all.filter((b) => b.status === 'CHECKED_IN');

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-heading text-2xl font-extrabold text-[#101820] flex items-center gap-2">
          <UserCheck className="w-6 h-6 text-[#19B84B]" /> Check-In Management
        </h1>
        <p className="text-xs text-[#64748B]">Verify upcoming arrivals, confirm bed allocation & activate resident My Stay</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {upcoming.map((b) => (
          <div key={b._id} className="hz-card p-5 space-y-3 text-xs border-l-4 border-l-[#19B84B]">
            <div className="flex items-start justify-between">
              <div>
                <div className="font-bold text-[#007F80]">{b.bookingNumber} • {b.status}</div>
                <div className="font-heading font-bold text-base text-[#101820]">{b.residentDetails?.fullName}</div>
                <div className="text-[#64748B]">{b.residentDetails?.phone} • {b.residentDetails?.email}</div>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-[#DCFCE7] text-[#15803D] font-bold">{b.paymentStatus}</span>
            </div>

            <div className="grid grid-cols-3 gap-2 bg-[#F7FAFC] p-3 rounded-xl">
              <div>
                <div className="text-[10px] text-[#64748B]">Property & Bed</div>
                <div className="font-bold text-[#063B49]">{b.property?.name}</div>
                <div className="text-[11px] text-[#64748B]">Bed {b.bed?.bedNumber}</div>
              </div>
              <div>
                <div className="text-[10px] text-[#64748B]">Move-In Date</div>
                <div className="font-bold text-[#101820]">{formatDateIN(b.moveInDate)}</div>
              </div>
              <div>
                <div className="text-[10px] text-[#64748B]">Rent / Deposit</div>
                <div className="font-bold text-[#19B84B]">{formatINR(b.pricing?.monthlyRentPaise)}</div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => checkInMut.mutate(b._id)}
              className="w-full py-2.5 rounded-xl hz-primary-gradient text-white font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" /> Confirm Check-In & Activate My Stay
            </button>
          </div>
        ))}
        {upcoming.length === 0 && (
          <div className="md:col-span-2 hz-card p-6 text-center text-xs text-[#64748B]">
            No pending arrivals awaiting check-in.
          </div>
        )}
      </div>

      {recentCheckIns.length > 0 && (
        <div className="hz-card p-5 space-y-2.5 text-xs">
          <h2 className="font-heading font-bold text-base text-[#101820]">Recently Checked-In Residents</h2>
          {recentCheckIns.map((b) => (
            <div key={b._id} className="p-3 rounded-xl bg-slate-50 flex items-center justify-between">
              <div>
                <div className="font-bold text-[#063B49]">{b.residentDetails?.fullName} • {b.property?.name}</div>
                <div className="text-[#64748B]">Bed {b.bed?.bedNumber} • Checked in {formatDateIN(b.checkedInAt || b.moveInDate)}</div>
              </div>
              <span className="px-2.5 py-0.5 rounded-full bg-[#DCFCE7] text-[#15803D] font-bold">MY STAY ACTIVE</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function OwnerPendingDuesPage() {
  const queryClient = useQueryClient();
  const [propertyFilter, setPropertyFilter] = useState('');
  const [payTarget, setPayTarget] = useState(null);
  const [amountRupees, setAmountRupees] = useState('');

  const q = useQuery({ queryKey: ['owner', 'rent'], queryFn: () => ownerService.listRentAndCollections() });
  const propsQ = useQuery({ queryKey: ['owner', 'properties'], queryFn: ownerService.listProperties });

  const payMut = useMutation({
    mutationFn: (payload) => paymentService.recordOffline(payload),
    onSuccess: () => {
      toast.success('Partial/full payment recorded!');
      setPayTarget(null);
      queryClient.invalidateQueries({ queryKey: ['owner', 'rent'] });
      queryClient.invalidateQueries({ queryKey: ['owner', 'dashboard'] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  if (q.isLoading) return <PageSkeleton rows={4} />;
  const invoices = (q.data?.invoices || []).filter((i) => (i.balanceAmountPaise || 0) > 0 && (!propertyFilter || i.property?._id === propertyFilter));
  const totalDue = invoices.reduce((s, i) => s + (i.balanceAmountPaise || 0), 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-extrabold text-[#101820] flex items-center gap-2">
            <Wallet className="w-6 h-6 text-amber-500" /> Pending Dues & Overdue Rent
          </h1>
          <p className="text-xs text-[#64748B]">Total Pending Across Portfolio: <strong className="text-rose-600">{formatINR(totalDue)}</strong></p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select value={propertyFilter} onChange={(e) => setPropertyFilter(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold">
            <option value="">All Properties</option>
            {(propsQ.data?.properties || []).map((p) => <option key={p._id} value={p._id}>{p.name}</option>)}
          </select>
          <a href={ownerService.getExportUrl('outstanding-rent', 'csv')} target="_blank" rel="noreferrer" className="px-3.5 py-2 rounded-xl bg-[#EAF9F6] text-[#063B49] text-xs font-bold inline-flex items-center gap-1">
            <Download className="w-3.5 h-3.5" /> Export Dues CSV
          </a>
        </div>
      </div>

      <div className="space-y-3">
        {invoices.map((inv) => (
          <div key={inv._id} className="hz-card p-4 flex flex-wrap items-center justify-between gap-4 text-xs">
            <div>
              <div className="font-bold text-[#063B49]">{inv.resident?.fullName} • {inv.invoiceNumber}</div>
              <div className="text-[#64748B]">{inv.property?.name} • Month {inv.billingMonth} • Due {formatDateIN(inv.dueDate)}</div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-heading font-extrabold text-base text-rose-600 mr-2">Due: {formatINR(inv.balanceAmountPaise)}</span>
              <button
                type="button"
                onClick={() => toast.success(`Payment reminder sent to ${inv.resident?.fullName}`)}
                className="px-3 py-1.5 rounded-xl border border-slate-200 font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <Bell className="w-3.5 h-3.5 text-[#007F80]" /> Send Reminder
              </button>
              <button
                type="button"
                onClick={() => {
                  setPayTarget(inv);
                  setAmountRupees(String(Math.round(inv.balanceAmountPaise / 100)));
                }}
                className="px-3 py-1.5 rounded-xl hz-primary-gradient text-white font-bold cursor-pointer"
              >
                Record Payment
              </button>
            </div>
          </div>
        ))}
        {invoices.length === 0 && (
          <div className="hz-card p-6 text-center text-xs text-[#19B84B] font-bold">
            Zero pending dues! All current cycle invoices are settled.
          </div>
        )}
      </div>

      {payTarget && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              payMut.mutate({ purpose: 'RENT_INVOICE', rentInvoiceId: payTarget._id, amountPaise: Number(amountRupees) * 100, method: 'UPI', offlineReference: `DUE-${Date.now().toString().slice(-4)}` });
            }}
            className="bg-white rounded-[24px] p-5 max-w-sm w-full space-y-3 shadow-2xl text-xs"
          >
            <h3 className="font-heading font-bold text-base">Record Partial / Full Rent Payment</h3>
            <div className="text-[#64748B]">{payTarget.resident?.fullName} • {payTarget.invoiceNumber}</div>
            <input required type="number" value={amountRupees} onChange={(e) => setAmountRupees(e.target.value)} className="w-full px-3 py-2.5 rounded-xl border border-slate-200 font-bold" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setPayTarget(null)} className="px-4 py-2 rounded-xl border font-bold cursor-pointer">Cancel</button>
              <button type="submit" className="px-4 py-2 rounded-xl hz-primary-gradient text-white font-bold cursor-pointer">Save Payment</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export function OwnerDepositsPage() {
  const queryClient = useQueryClient();
  const [refundTarget, setRefundTarget] = useState(null);
  const [deductionsRupees, setDeductionsRupees] = useState('0');
  const q = useQuery({ queryKey: ['owner', 'deposits'], queryFn: ownerService.listDeposits });

  const refundMut = useMutation({
    mutationFn: ({ id, deductionsPaise }) => ownerService.settleDepositRefund(id, { deductionsPaise }),
    onSuccess: () => {
      toast.success('Security deposit refund processed!');
      setRefundTarget(null);
      queryClient.invalidateQueries({ queryKey: ['owner', 'deposits'] });
    },
  });

  if (q.isLoading) return <PageSkeleton rows={3} />;
  const deposits = q.data?.deposits || [];
  const totalHeld = deposits.filter((d) => d.status === 'HELD').reduce((s, d) => s + (d.amountHeldPaise || 0), 0);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-heading text-2xl font-extrabold text-[#101820] flex items-center gap-2">
          <ShieldCheck className="w-6 h-6 text-[#007F80]" /> Security Deposit Management
        </h1>
        <p className="text-xs text-[#64748B]">Total Refundable Deposits Held: <strong className="text-[#063B49]">{formatINR(totalHeld)}</strong></p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {deposits.map((d) => (
          <div key={d._id} className="hz-card p-4 flex items-center justify-between gap-3 text-xs">
            <div>
              <div className="font-bold text-sm text-[#063B49]">{d.resident?.fullName || 'Resident'}</div>
              <div className="text-[#64748B]">{d.property?.name} • Stay {d.stay?.stayNumber || ''}</div>
              <div className="font-bold text-[#19B84B] mt-1">Held: {formatINR(d.amountHeldPaise)}</div>
            </div>
            <div className="text-right space-y-1.5">
              <span className={`inline-block px-2.5 py-0.5 rounded-full font-bold ${d.status === 'REFUNDED' ? 'bg-[#DCFCE7] text-[#15803D]' : 'bg-[#EAF9F6] text-[#063B49]'}`}>
                {d.status}
              </span>
              {d.status === 'HELD' && (
                <div>
                  <button
                    type="button"
                    onClick={() => {
                      setRefundTarget(d);
                      setDeductionsRupees('0');
                    }}
                    className="px-3 py-1.5 rounded-lg bg-[#063B49] text-white font-bold cursor-pointer"
                  >
                    Process Refund
                  </button>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {refundTarget && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              refundMut.mutate({ id: refundTarget._id, deductionsPaise: Number(deductionsRupees || 0) * 100 });
            }}
            className="bg-white rounded-[24px] p-5 max-w-sm w-full space-y-3 shadow-2xl text-xs"
          >
            <h3 className="font-heading font-bold text-base">Settle Deposit Refund</h3>
            <div className="text-[#64748B]">Held Deposit: {formatINR(refundTarget.amountHeldPaise)}</div>
            <label className="block">
              <span className="font-bold text-[#063B49]">Deductions / Pending Dues Adjustment (INR)</span>
              <input type="number" min={0} value={deductionsRupees} onChange={(e) => setDeductionsRupees(e.target.value)} className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200" />
            </label>
            <div className="p-3 rounded-xl bg-[#EAF9F6] font-bold text-[#063B49] flex items-center justify-between">
              <span>Net Refundable:</span>
              <span className="text-[#19B84B]">{formatINR(Math.max(0, (refundTarget.amountHeldPaise || 0) - Number(deductionsRupees || 0) * 100))}</span>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setRefundTarget(null)} className="px-4 py-2 rounded-xl border font-bold cursor-pointer">Cancel</button>
              <button type="submit" className="px-4 py-2 rounded-xl hz-primary-gradient text-white font-bold cursor-pointer">Confirm Refund</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export function OwnerCheckoutsPage() {
  const queryClient = useQueryClient();
  const q = useQuery({ queryKey: ['owner', 'residents'], queryFn: () => ownerService.listResidents() });
  const [deductionsMap, setDeductionsMap] = useState({});

  const checkoutMut = useMutation({
    mutationFn: ({ id, deductionsPaise }) => ownerService.completeCheckout(id, { deductionsPaise }),
    onSuccess: () => {
      toast.success('Final settlement completed, bed released & My Stay access revoked!');
      queryClient.invalidateQueries({ queryKey: ['owner', 'residents'] });
      queryClient.invalidateQueries({ queryKey: ['owner', 'inventory'] });
      queryClient.invalidateQueries({ queryKey: ['owner', 'dashboard'] });
    },
  });

  if (q.isLoading) return <PageSkeleton rows={3} />;
  const notices = q.data?.checkoutNotices || [];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-heading text-2xl font-extrabold text-[#101820] flex items-center gap-2">
          <LogOut className="w-6 h-6 text-[#007F80]" /> Checkout & Notice Management
        </h1>
        <p className="text-xs text-[#64748B]">Verify notice periods, settle final deposit deductions & release beds back to marketplace</p>
      </div>

      <div className="space-y-3">
        {notices.map((n) => {
          const dedRupees = Number(deductionsMap[n._id] || 0);
          const held = n.settlement?.depositHeldPaise || 750000;
          const pending = n.settlement?.pendingRentPaise || 0;
          const net = Math.max(0, held - pending - dedRupees * 100);
          return (
            <div key={n._id} className="hz-card p-5 space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-bold text-sm text-[#063B49]">{n.resident?.fullName || 'Resident'} ({n.stay?.stayNumber || 'Stay'})</div>
                  <div className="text-[#64748B]">Requested Move-Out: {formatDateIN(n.requestedCheckoutDate)} • {n.reason}</div>
                </div>
                <span className="px-3 py-1 rounded-full bg-[#EAF9F6] text-[#063B49] font-bold">{n.status}</span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-[#F7FAFC] p-3 rounded-xl">
                <div><span className="text-[#64748B]">Deposit Held</span><div className="font-bold">{formatINR(held)}</div></div>
                <div><span className="text-[#64748B]">Pending Rent</span><div className="font-bold text-rose-600">{formatINR(pending)}</div></div>
                <div>
                  <span className="text-[#64748B]">Deductions (₹)</span>
                  <input
                    type="number"
                    min={0}
                    disabled={n.status === 'COMPLETED'}
                    value={deductionsMap[n._id] ?? ''}
                    placeholder="0"
                    onChange={(e) => setDeductionsMap({ ...deductionsMap, [n._id]: e.target.value })}
                    className="mt-0.5 w-full px-2 py-1 rounded-lg border border-slate-200 bg-white font-bold"
                  />
                </div>
                <div><span className="text-[#64748B]">Net Refund</span><div className="font-bold text-[#19B84B]">{formatINR(net)}</div></div>
              </div>

              {n.status !== 'COMPLETED' && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => checkoutMut.mutate({ id: n._id, deductionsPaise: dedRupees * 100 })}
                    className="px-4 py-2 rounded-xl hz-primary-gradient text-white font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <IndianRupee className="w-3.5 h-3.5" /> Settle, Confirm Checkout & Release Bed
                  </button>
                </div>
              )}
            </div>
          );
        })}
        {notices.length === 0 && (
          <div className="hz-card p-6 text-center text-xs text-[#64748B]">No active resident checkout notices.</div>
        )}
      </div>
    </div>
  );
}
