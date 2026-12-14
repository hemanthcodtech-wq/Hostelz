import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, UserPlus, X } from 'lucide-react';
import { toast } from 'sonner';
import { ownerService } from '../../services/owner.service';
import { PageSkeleton } from '../../components/common/StateFeedback';
import { formatDateIN, formatINR, getErrorMessage } from '../../utils/format';

export function OwnerBookingsPage() {
  const queryClient = useQueryClient();
  const q = useQuery({ queryKey: ['owner', 'bookings'], queryFn: () => ownerService.listBookings() });

  const decideMut = useMutation({
    mutationFn: ({ id, decision, reason }) => ownerService.decideBooking(id, { decision, reason }),
    onSuccess: () => {
      toast.success('Booking decision saved');
      queryClient.invalidateQueries({ queryKey: ['owner', 'bookings'] });
      queryClient.invalidateQueries({ queryKey: ['owner', 'dashboard'] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const checkInMut = useMutation({
    mutationFn: (id) => ownerService.checkInBooking(id),
    onSuccess: () => {
      toast.success('Resident checked in! My Stay activated & commission logged.');
      queryClient.invalidateQueries({ queryKey: ['owner', 'bookings'] });
      queryClient.invalidateQueries({ queryKey: ['owner', 'residents'] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  if (q.isLoading) return <PageSkeleton rows={4} />;
  const bookings = q.data?.bookings || [];

  return (
    <div className="space-y-5">
      <h1 className="font-heading text-2xl font-extrabold text-[#101820]">Bookings & Approvals</h1>

      <div className="hz-card overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 border-b border-slate-200 text-[#64748B] uppercase">
            <tr>
              <th className="p-3.5">Booking #</th>
              <th className="p-3.5">Property / Bed</th>
              <th className="p-3.5">Resident</th>
              <th className="p-3.5">Move-In</th>
              <th className="p-3.5">Rent</th>
              <th className="p-3.5">Status</th>
              <th className="p-3.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {bookings.map((b) => (
              <tr key={b._id} className="hover:bg-slate-50/70">
                <td className="p-3.5 font-bold text-[#063B49]">{b.bookingNumber}</td>
                <td className="p-3.5">
                  <div className="font-semibold text-[#101820]">{b.property?.name}</div>
                  <div className="text-[#64748B]">Room {b.room?.roomNumber} • Bed {b.bed?.bedNumber}</div>
                </td>
                <td className="p-3.5">
                  <div className="font-semibold">{b.residentDetails?.fullName}</div>
                  <div className="text-[#64748B]">{b.residentDetails?.phone}</div>
                </td>
                <td className="p-3.5">{formatDateIN(b.moveInDate)}</td>
                <td className="p-3.5 font-bold text-[#19B84B]">{formatINR(b.pricing?.monthlyRentPaise)}</td>
                <td className="p-3.5">
                  <span className="px-2.5 py-0.5 rounded-full bg-[#EAF9F6] text-[#063B49] font-bold">
                    {b.status} • {b.paymentStatus}
                  </span>
                </td>
                <td className="p-3.5 text-right space-x-1.5">
                  {['PENDING_APPROVAL', 'HOLD'].includes(b.status) && (
                    <>
                      <button
                        type="button"
                        onClick={() => decideMut.mutate({ id: b._id, decision: 'ACCEPT' })}
                        className="px-2.5 py-1.5 rounded-lg bg-[#19B84B] text-white font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Check className="w-3 h-3" /> Accept
                      </button>
                      <button
                        type="button"
                        onClick={() => decideMut.mutate({ id: b._id, decision: 'REJECT', reason: 'No matching bed availability' })}
                        className="px-2.5 py-1.5 rounded-lg bg-rose-50 text-[#DC2626] font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <X className="w-3 h-3" /> Reject
                      </button>
                    </>
                  )}
                  {['CONFIRMED', 'APPROVED'].includes(b.status) && (
                    <button
                      type="button"
                      onClick={() => checkInMut.mutate(b._id)}
                      className="px-3 py-1.5 rounded-lg bg-[#063B49] text-white font-bold cursor-pointer"
                    >
                      Check-In Resident
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function OwnerResidentsPage() {
  const queryClient = useQueryClient();
  const [showWalkIn, setShowWalkIn] = useState(false);
  const [walkIn, setWalkIn] = useState({ propertyId: '', bedId: '', fullName: '', phone: '', email: '' });

  const q = useQuery({ queryKey: ['owner', 'residents'], queryFn: () => ownerService.listResidents() });
  const propsQuery = useQuery({ queryKey: ['owner', 'properties'], queryFn: ownerService.listProperties });
  const properties = propsQuery.data?.properties || [];
  const chosenPropId = walkIn.propertyId || properties[0]?._id || '';

  const invQuery = useQuery({
    queryKey: ['owner', 'inventory', chosenPropId],
    queryFn: () => ownerService.getInventory(chosenPropId),
    enabled: showWalkIn && Boolean(chosenPropId),
  });

  const walkInMut = useMutation({
    mutationFn: ownerService.createWalkIn,
    onSuccess: () => {
      toast.success('Walk-in resident allocated & stay activated!');
      setShowWalkIn(false);
      queryClient.invalidateQueries({ queryKey: ['owner', 'residents'] });
      queryClient.invalidateQueries({ queryKey: ['owner', 'inventory'] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const checkoutMut = useMutation({
    mutationFn: ({ id }) => ownerService.completeCheckout(id, { deductionsPaise: 0 }),
    onSuccess: () => {
      toast.success('Checkout completed & bed released!');
      queryClient.invalidateQueries({ queryKey: ['owner', 'residents'] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const extMut = useMutation({
    mutationFn: ({ id, decision }) => ownerService.decideExtension(id, decision),
    onSuccess: () => {
      toast.success('Extension updated');
      queryClient.invalidateQueries({ queryKey: ['owner', 'residents'] });
    },
  });

  if (q.isLoading) return <PageSkeleton rows={4} />;
  const { stays = [], pendingExtensions = [], checkoutNotices = [] } = q.data || {};
  const freeBeds = (invQuery.data?.beds || []).filter((b) => b.status === 'AVAILABLE');

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="font-heading text-2xl font-extrabold text-[#101820]">Residents, Stays & Checkouts</h1>
        <button
          type="button"
          onClick={() => setShowWalkIn((s) => !s)}
          className="px-4 py-2.5 rounded-xl hz-primary-gradient text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <UserPlus className="w-4 h-4" /> Add Walk-In Resident
        </button>
      </div>

      {showWalkIn && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            walkInMut.mutate({ ...walkIn, propertyId: chosenPropId });
          }}
          className="hz-card p-5 grid grid-cols-1 sm:grid-cols-3 gap-3"
        >
          <select value={chosenPropId} onChange={(e) => setWalkIn({ ...walkIn, propertyId: e.target.value, bedId: '' })} className="px-3 py-2 rounded-xl border border-slate-200 text-sm">
            {properties.map((p) => <option key={p._id} value={p._id}>{p.name}</option>)}
          </select>
          <select required value={walkIn.bedId} onChange={(e) => setWalkIn({ ...walkIn, bedId: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-200 text-sm">
            <option value="">Select Available Bed ({freeBeds.length})</option>
            {freeBeds.map((b) => <option key={b._id} value={b._id}>{b.bedNumber} — {formatINR(b.monthlyRentPaise)}</option>)}
          </select>
          <input required placeholder="Full Name" value={walkIn.fullName} onChange={(e) => setWalkIn({ ...walkIn, fullName: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-200 text-sm" />
          <input required placeholder="Phone" value={walkIn.phone} onChange={(e) => setWalkIn({ ...walkIn, phone: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-200 text-sm" />
          <input type="email" placeholder="Email (for My Stay access)" value={walkIn.email} onChange={(e) => setWalkIn({ ...walkIn, email: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-200 text-sm" />
          <button type="submit" className="px-4 py-2 rounded-xl bg-[#063B49] text-white text-xs font-bold cursor-pointer">
            Allocate Bed & Activate Stay
          </button>
        </form>
      )}

      {/* Checkout Notices & Extensions */}
      {(checkoutNotices.length > 0 || pendingExtensions.length > 0) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {checkoutNotices.map((n) => (
            <div key={n._id} className="hz-card p-4 flex items-center justify-between">
              <div>
                <div className="text-xs font-bold text-amber-700">Checkout Notice • {n.status}</div>
                <div className="font-bold text-sm">{n.resident?.fullName} ({n.stay?.stayNumber})</div>
                <div className="text-xs text-[#64748B]">Requested Date: {formatDateIN(n.requestedCheckoutDate)}</div>
              </div>
              {n.status !== 'COMPLETED' && (
                <button
                  type="button"
                  onClick={() => checkoutMut.mutate({ id: n._id })}
                  className="px-3 py-2 rounded-xl bg-[#063B49] text-white text-xs font-bold cursor-pointer"
                >
                  Settle & Release Bed
                </button>
              )}
            </div>
          ))}
          {pendingExtensions.map((ext) => (
            <div key={ext._id} className="hz-card p-4 flex items-center justify-between">
              <div>
                <div className="text-xs font-bold text-[#007F80]">Extension Request • {ext.stay?.stayNumber}</div>
                <div className="text-xs text-[#64748B]">Requested Until: {formatDateIN(ext.requestedCheckoutDate)}</div>
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={() => extMut.mutate({ id: ext._id, decision: 'APPROVE' })} className="px-3 py-1.5 rounded-lg bg-[#19B84B] text-white text-xs font-bold cursor-pointer">
                  Approve
                </button>
                <button type="button" onClick={() => extMut.mutate({ id: ext._id, decision: 'REJECT' })} className="px-3 py-1.5 rounded-lg bg-rose-50 text-rose-700 text-xs font-bold cursor-pointer">
                  Decline
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Active & Past Stays Table */}
      <div className="hz-card overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 border-b border-slate-200 text-[#64748B] uppercase">
            <tr>
              <th className="p-3.5">Stay #</th>
              <th className="p-3.5">Resident</th>
              <th className="p-3.5">Property / Room / Bed</th>
              <th className="p-3.5">Check-In</th>
              <th className="p-3.5">Rent</th>
              <th className="p-3.5">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {stays.map((s) => (
              <tr key={s._id}>
                <td className="p-3.5 font-bold text-[#063B49]">{s.stayNumber}</td>
                <td className="p-3.5">
                  <div className="font-semibold">{s.resident?.fullName}</div>
                  <div className="text-[#64748B]">{s.resident?.phone}</div>
                </td>
                <td className="p-3.5">
                  <div>{s.property?.name}</div>
                  <div className="text-[#64748B]">Room {s.room?.roomNumber} • Bed {s.bed?.bedNumber}</div>
                </td>
                <td className="p-3.5">{formatDateIN(s.checkInDate)}</td>
                <td className="p-3.5 font-bold text-[#19B84B]">{formatINR(s.monthlyRentPaise)}</td>
                <td className="p-3.5">
                  <span className="px-2.5 py-0.5 rounded-full bg-[#EAF9F6] text-[#063B49] font-bold">{s.status}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
