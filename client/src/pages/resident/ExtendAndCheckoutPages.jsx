import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { residentService } from '../../services/resident.service';
import { PageSkeleton } from '../../components/common/StateFeedback';
import { formatDateIN, formatINR, getErrorMessage } from '../../utils/format';

export function ExtendStayPage() {
  const navigate = useNavigate();
  const q = useQuery({ queryKey: ['my-stay'], queryFn: residentService.getMyStay });
  const active = q.data?.activeStayDetails;
  const [additionalMonths, setAdditionalMonths] = useState(1);
  const [requestedCheckoutDate, setRequestedCheckoutDate] = useState(() => {
    const d = new Date(Date.now() + 60 * 86400000);
    return d.toISOString().slice(0, 10);
  });
  const [reason, setReason] = useState('');

  const extMut = useMutation({
    mutationFn: residentService.extendStay,
    onSuccess: () => {
      toast.success('Stay extension request sent to owner!');
      navigate('/my-stay');
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  if (q.isLoading) return <div className="max-w-3xl mx-auto p-4"><PageSkeleton rows={3} /></div>;
  if (!active) return <div className="max-w-3xl mx-auto p-6 text-sm text-[#64748B]">No active stay found.</div>;

  return (
    <div className="max-w-2xl mx-auto px-4 py-6 space-y-5">
      <h1 className="font-heading text-2xl font-extrabold text-[#101820]">Extend Your Stay</h1>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          extMut.mutate({ stayId: active._id, requestedCheckoutDate, additionalMonths: Number(additionalMonths), reason });
        }}
        className="hz-card p-5 space-y-4"
      >
        <div className="text-xs text-[#64748B]">
          Current expected checkout: <strong>{formatDateIN(active.expectedCheckoutDate)}</strong>
        </div>
        <div>
          <label className="block text-xs font-bold mb-1">Additional Months</label>
          <input type="number" min={1} max={24} value={additionalMonths} onChange={(e) => setAdditionalMonths(e.target.value)} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm" />
        </div>
        <div>
          <label className="block text-xs font-bold mb-1">New Expected Checkout Date</label>
          <input type="date" required value={requestedCheckoutDate} onChange={(e) => setRequestedCheckoutDate(e.target.value)} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm" />
        </div>
        <textarea rows={3} placeholder="Reason / Notes (optional)" value={reason} onChange={(e) => setReason(e.target.value)} className="w-full p-3 rounded-xl border border-slate-200 text-sm" />
        <button type="submit" className="w-full py-3 rounded-xl hz-primary-gradient text-white font-bold text-sm cursor-pointer">
          Submit Extension Request
        </button>
      </form>
    </div>
  );
}

export function CheckoutNoticePage() {
  const queryClient = useQueryClient();
  const q = useQuery({ queryKey: ['my-stay'], queryFn: residentService.getMyStay });
  const active = q.data?.activeStayDetails;
  const [requestedCheckoutDate, setRequestedCheckoutDate] = useState(() => {
    const d = new Date(Date.now() + 31 * 86400000);
    return d.toISOString().slice(0, 10);
  });
  const [reason, setReason] = useState('');

  const noticeMut = useMutation({
    mutationFn: residentService.submitCheckoutNotice,
    onSuccess: () => {
      toast.success('Checkout notice submitted!');
      queryClient.invalidateQueries({ queryKey: ['my-stay'] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  if (q.isLoading) return <div className="max-w-3xl mx-auto p-4"><PageSkeleton rows={3} /></div>;
  if (!active) return <div className="max-w-3xl mx-auto p-6 text-sm text-[#64748B]">No active stay found.</div>;

  const existing = active.checkoutNotice;

  return (
    <div className="max-w-2xl mx-auto px-4 py-6 space-y-5">
      <h1 className="font-heading text-2xl font-extrabold text-[#101820]">Checkout Notice & Settlement</h1>

      {existing ? (
        <div className="hz-card p-5 space-y-3">
          <div className="flex justify-between items-center">
            <span className="font-heading font-bold text-base">Checkout Notice Status</span>
            <span className="px-3 py-1 rounded-full bg-[#EAF9F6] text-[#063B49] text-xs font-bold">{existing.status}</span>
          </div>
          <div className="text-xs space-y-1.5 text-[#64748B]">
            <p>Requested Checkout: <strong>{formatDateIN(existing.requestedCheckoutDate)}</strong></p>
            <p>Notice Period Policy Met: <strong>{existing.meetsNoticePeriodPolicy ? 'Yes' : `No (${existing.noticePeriodDaysRequired} days required)`}</strong></p>
            <p>Deposit Held: <strong>{formatINR(existing.settlement?.depositHeldPaise)}</strong></p>
            <p>Pending Rent: <strong>{formatINR(existing.settlement?.pendingRentPaise)}</strong></p>
            <p>Estimated Net Refund: <strong className="text-[#19B84B]">{formatINR(existing.settlement?.netRefundablePaise)}</strong></p>
          </div>
        </div>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            noticeMut.mutate({ stayId: active._id, requestedCheckoutDate, reason });
          }}
          className="hz-card p-5 space-y-4"
        >
          <div className="p-3 rounded-xl bg-amber-50 text-xs text-amber-900">
            Property Notice Period Policy: <strong>{active.property?.noticePeriodDays ?? 30} days</strong> prior notice required.
          </div>
          <div>
            <label className="block text-xs font-bold mb-1">Requested Checkout Date</label>
            <input type="date" required value={requestedCheckoutDate} onChange={(e) => setRequestedCheckoutDate(e.target.value)} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm" />
          </div>
          <textarea rows={3} placeholder="Reason for leaving (optional)" value={reason} onChange={(e) => setReason(e.target.value)} className="w-full p-3 rounded-xl border border-slate-200 text-sm" />
          <button type="submit" className="w-full py-3 rounded-xl bg-[#063B49] text-white font-bold text-sm cursor-pointer">
            Submit Checkout Notice
          </button>
        </form>
      )}
    </div>
  );
}

export function AnnouncementsAndHistoryPage({ mode = 'announcements' }) {
  const q = useQuery({ queryKey: ['my-stay'], queryFn: residentService.getMyStay });
  if (q.isLoading) return <div className="max-w-4xl mx-auto p-4"><PageSkeleton rows={3} /></div>;

  const active = q.data?.activeStayDetails;
  const past = q.data?.pastStays || [];

  if (mode === 'history') {
    return (
      <div className="max-w-4xl mx-auto px-4 py-6 space-y-4">
        <h1 className="font-heading text-2xl font-extrabold text-[#101820]">Stay History</h1>
        {past.map((s) => (
          <div key={s._id} className="hz-card p-4 flex items-center justify-between">
            <div>
              <div className="font-heading font-bold text-base">{s.property?.name}</div>
              <div className="text-xs text-[#64748B]">
                {s.stayNumber} • {formatDateIN(s.checkInDate)} – {formatDateIN(s.actualCheckoutDate || s.expectedCheckoutDate)}
              </div>
            </div>
            <span className="font-bold text-sm text-[#19B84B]">{formatINR(s.monthlyRentPaise)}/mo</span>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 py-6 space-y-4">
      <h1 className="font-heading text-2xl font-extrabold text-[#101820]">Property Announcements</h1>
      {(active?.announcements || []).map((a) => (
        <div key={a._id} className="hz-card p-4 space-y-1">
          <div className="flex items-center justify-between">
            <h2 className="font-heading font-bold text-base text-[#063B49]">{a.title}</h2>
            <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#EAF9F6] text-[#007F80]">{a.priority}</span>
          </div>
          <p className="text-xs text-[#64748B]">{a.body}</p>
        </div>
      ))}
    </div>
  );
}
