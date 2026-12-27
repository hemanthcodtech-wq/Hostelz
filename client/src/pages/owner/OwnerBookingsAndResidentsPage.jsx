import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowRight,
  Building2,
  Calendar,
  Check,
  Clock,
  IndianRupee,
  MoreVertical,
  Phone,
  Search,
  Timer,
  UserPlus,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { ownerService } from '../../services/owner.service';
import { paymentService } from '../../services/payment.service';
import { useAuthStore } from '../../store/useAuthStore';
import { PageSkeleton } from '../../components/common/StateFeedback';
import { formatDateIN, formatINR, getErrorMessage, getInitials } from '../../utils/format';
import {
  OwnerFilterTabs,
  OwnerSheet,
  OwnerStatusBadge,
} from '../../components/owner/OwnerStitchUI';

function formatHoldRemaining(holdExpiresAt) {
  if (!holdExpiresAt) return null;
  const diffMs = new Date(holdExpiresAt).getTime() - Date.now();
  if (diffMs <= 0) return { label: 'Hold expired', pct: 0 };
  const mins = Math.round(diffMs / 60000);
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  const timeStr = new Date(holdExpiresAt).toLocaleTimeString('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
  });
  const leftText = hrs > 0 ? `${hrs}h ${rem}m left` : `${mins}m left`;
  return {
    label: `Hold ends ${timeStr} · ${leftText}`,
    pct: Math.max(8, Math.min(100, Math.round((diffMs / (24 * 60 * 60 * 1000)) * 100))),
  };
}

export function OwnerBookingsPage() {
  const queryClient = useQueryClient();
  const { activeOrganizationId, activePropertyId } = useAuthStore();
  const [mainTab, setMainTab] = useState('action');
  const [actionFilter, setActionFilter] = useState('all');

  const [payTarget, setPayTarget] = useState(null);
  const [payAmountRupees, setPayAmountRupees] = useState('');
  const [payMode, setPayMode] = useState('UPI');
  const [payRef, setPayRef] = useState('');
  const [payConfirmed, setPayConfirmed] = useState(true);

  const q = useQuery({
    queryKey: ['owner', 'bookings', activeOrganizationId],
    queryFn: () => ownerService.listBookings(),
    enabled: Boolean(activeOrganizationId),
  });

  const invalidateBookings = () => {
    queryClient.invalidateQueries({ queryKey: ['owner', 'bookings'] });
    queryClient.invalidateQueries({ queryKey: ['owner', 'residents'] });
    queryClient.invalidateQueries({ queryKey: ['owner', 'inventory'] });
    queryClient.invalidateQueries({ queryKey: ['owner', 'dashboard'] });
  };

  const decideMut = useMutation({
    mutationFn: ({ id, decision, reason }) => ownerService.decideBooking(id, { decision, reason }),
    onSuccess: () => {
      toast.success('Booking decision saved');
      invalidateBookings();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const checkInMut = useMutation({
    mutationFn: (id) => ownerService.checkInBooking(id),
    onSuccess: () => {
      toast.success('Resident checked in! My Stay activated & commission logged.');
      invalidateBookings();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const offlinePayMut = useMutation({
    mutationFn: (payload) => paymentService.recordOffline(payload),
    onSuccess: () => {
      toast.success('Payment recorded & booking confirmed!');
      setPayTarget(null);
      setPayRef('');
      invalidateBookings();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const openPaymentSheet = (booking) => {
    const remaining = Math.max(
      0,
      (booking.pricing?.payableNowPaise || booking.pricing?.monthlyRentPaise || 0) -
        (booking.pricing?.paidPaise || 0)
    );
    setPayTarget(booking);
    setPayAmountRupees(String(Math.round(remaining / 100) || Math.round((booking.pricing?.monthlyRentPaise || 0) / 100)));
    setPayMode('UPI');
    setPayRef('');
    setPayConfirmed(true);
  };

  if (q.isLoading) return <PageSkeleton rows={4} />;

  const allBookings = (q.data?.bookings || []).filter((b) => {
    if (!activePropertyId) return true;
    return (b.property?._id || b.property) === activePropertyId;
  });

  const actionBookings = allBookings.filter((b) =>
    ['HOLD', 'PENDING_APPROVAL', 'APPROVED'].includes(b.status)
  );
  const confirmedBookings = allBookings.filter((b) =>
    ['CONFIRMED', 'CHECKED_IN'].includes(b.status)
  );
  const closedBookings = allBookings.filter(
    (b) => !['HOLD', 'PENDING_APPROVAL', 'APPROVED', 'CONFIRMED', 'CHECKED_IN'].includes(b.status)
  );

  const visibleAction =
    actionFilter === 'all'
      ? actionBookings
      : actionBookings.filter((b) => {
          if (actionFilter === 'on_hold') return b.status === 'HOLD';
          if (actionFilter === 'requested') return b.status === 'PENDING_APPROVAL';
          if (actionFilter === 'accepted') return b.status === 'APPROVED';
          return true;
        });

  const listToRender =
    mainTab === 'action' ? visibleAction : mainTab === 'confirmed' ? confirmedBookings : closedBookings;

  const statusBadge = (b) => {
    if (b.status === 'HOLD') {
      return (
        <OwnerStatusBadge tone="warning">
          <Timer className="w-3 h-3" /> On hold
        </OwnerStatusBadge>
      );
    }
    if (b.status === 'PENDING_APPROVAL') return <OwnerStatusBadge tone="mint">Requested</OwnerStatusBadge>;
    if (b.status === 'APPROVED') return <OwnerStatusBadge tone="warning">Accepted · pay pending</OwnerStatusBadge>;
    if (b.status === 'CONFIRMED') {
      return (
        <OwnerStatusBadge tone="mint">
          <Check className="w-3 h-3" /> Confirmed
        </OwnerStatusBadge>
      );
    }
    if (b.status === 'CHECKED_IN') return <OwnerStatusBadge tone="mint">Checked in</OwnerStatusBadge>;
    return <OwnerStatusBadge tone="neutral">{b.status.replace('_', ' ')}</OwnerStatusBadge>;
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="hidden md:flex items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-semibold text-[#06281F]">Booking requests</h1>
          <p className="text-xs text-[#52655F] mt-0.5">
            Review bed holds, approve new requests, confirm offline payments &amp; send guests to check-in
          </p>
        </div>
      </div>

      {/* A) Segmented Main Tabs */}
      <div
        role="tablist"
        aria-label="Booking request status tabs"
        className="bg-white rounded-xl border border-[#DEE5E1] p-1 grid grid-cols-3 gap-1"
      >
        {[
          { key: 'action', label: `Action needed (${actionBookings.length})` },
          { key: 'confirmed', label: `Confirmed (${confirmedBookings.length})` },
          { key: 'closed', label: `Closed (${closedBookings.length})` },
        ].map((t) => {
          const active = mainTab === t.key;
          return (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setMainTab(t.key)}
              className={`min-h-[44px] rounded-lg px-2 text-xs font-medium inline-flex items-center justify-center tabular-nums transition-colors cursor-pointer ${
                active ? 'bg-[#006A62] text-white' : 'text-[#06281F] hover:bg-[#F8FAF9]'
              }`}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      {/* B) Sub-filter Chips */}
      {mainTab === 'action' && (
        <OwnerFilterTabs
          ariaLabel="Filter action needed requests"
          activeKey={actionFilter}
          onChange={setActionFilter}
          items={[
            { key: 'all', label: 'All', count: actionBookings.length },
            {
              key: 'on_hold',
              label: 'On hold',
              count: actionBookings.filter((b) => b.status === 'HOLD').length,
            },
            {
              key: 'requested',
              label: 'Requested',
              count: actionBookings.filter((b) => b.status === 'PENDING_APPROVAL').length,
            },
            {
              key: 'accepted',
              label: 'Accepted',
              count: actionBookings.filter((b) => b.status === 'APPROVED').length,
            },
          ]}
        />
      )}

      {/* C) Booking Cards Grid */}
      {listToRender.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {listToRender.map((b) => {
            const name = b.residentDetails?.fullName || b.customer?.fullName || 'Guest';
            const phone = b.residentDetails?.phone || b.customer?.phone || '';
            const holdInfo = b.status === 'HOLD' ? formatHoldRemaining(b.holdExpiresAt) : null;
            const canCheckInDirectly =
              b.status === 'CONFIRMED' ||
              (b.status === 'APPROVED' &&
                (b.paymentStatus === 'PAID' || b.paymentPolicy === 'PAY_AT_PROPERTY'));

            return (
              <article
                key={b._id}
                className="bg-white rounded-2xl border border-[#DEE5E1] p-4 flex flex-col gap-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-10 h-10 rounded-full bg-[#E6F7F2] text-[#006A62] font-heading text-sm font-semibold inline-flex items-center justify-center shrink-0">
                      {getInitials(name, 'BK')}
                    </span>
                    <div className="flex flex-col min-w-0">
                      <h2 className="font-heading text-sm font-semibold text-[#06281F] truncate">
                        {name}
                      </h2>
                      <span className="text-xs text-[#52655F] tabular-nums truncate">
                        {b.bookingNumber}
                      </span>
                    </div>
                  </div>
                  {statusBadge(b)}
                </div>

                {holdInfo && (
                  <div className="bg-[#FFF4DB] rounded-xl px-3 py-2 flex flex-col gap-1.5">
                    <span className="text-xs font-medium text-[#79510E] tabular-nums">
                      {holdInfo.label}
                    </span>
                    <div className="w-full h-1.5 rounded-full bg-white/80 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#79510E]"
                        style={{ width: `${holdInfo.pct}%` }}
                      />
                    </div>
                  </div>
                )}

                {/* Soft Mint 3-col detail strip */}
                <div className="bg-[#E6F7F2] rounded-xl p-3 grid grid-cols-3 gap-2">
                  <div className="flex flex-col gap-0.5 min-w-0">
                    <span className="text-[11px] text-[#52655F]">Bed</span>
                    <span className="text-xs font-medium text-[#06281F] truncate tabular-nums">
                      {b.property?.name || 'Property'}
                      {b.bed?.bedNumber ? ` · ${b.bed.bedNumber}` : ''}
                    </span>
                  </div>
                  <div className="flex flex-col gap-0.5 min-w-0">
                    <span className="text-[11px] text-[#52655F]">Move-in</span>
                    <span className="text-xs font-medium text-[#06281F] tabular-nums">
                      {formatDateIN(b.moveInDate)}
                    </span>
                  </div>
                  <div className="flex flex-col gap-0.5 min-w-0">
                    <span className="text-[11px] text-[#52655F]">Rent</span>
                    <span className="text-xs font-medium text-[#06281F] tabular-nums">
                      {formatINR(b.pricing?.monthlyRentPaise)}/mo
                    </span>
                  </div>
                </div>

                <p className="text-xs text-[#52655F] tabular-nums">
                  Room {b.room?.roomNumber || '—'} · Payment {b.paymentStatus || 'PENDING'} ·{' '}
                  {formatDateIN(b.createdAt)}
                </p>

                {/* Action bar */}
                <div className="flex items-center gap-2 pt-0.5 flex-wrap">
                  {['PENDING_APPROVAL', 'HOLD'].includes(b.status) && (
                    <>
                      <button
                        type="button"
                        disabled={decideMut.isPending}
                        onClick={() => decideMut.mutate({ id: b._id, decision: 'ACCEPT' })}
                        className="flex-1 min-h-[46px] px-3 rounded-xl bg-[#006A62] hover:bg-[#005142] text-white text-xs font-medium inline-flex items-center justify-center cursor-pointer disabled:opacity-60"
                      >
                        Accept
                      </button>
                      <button
                        type="button"
                        disabled={decideMut.isPending}
                        onClick={() =>
                          decideMut.mutate({
                            id: b._id,
                            decision: 'REJECT',
                            reason: 'No matching bed availability',
                          })
                        }
                        className="min-h-[46px] px-4 rounded-xl border border-[#B42318] bg-white text-[#B42318] text-xs font-medium inline-flex items-center justify-center hover:bg-[#FCEDEA] cursor-pointer disabled:opacity-60"
                      >
                        Decline
                      </button>
                    </>
                  )}

                  {b.status === 'APPROVED' && (
                    <button
                      type="button"
                      onClick={() => openPaymentSheet(b)}
                      className="flex-1 min-h-[46px] px-3 rounded-xl bg-[#006A62] hover:bg-[#005142] text-white text-xs font-medium inline-flex items-center justify-center cursor-pointer"
                    >
                      Confirm payment
                    </button>
                  )}

                  {canCheckInDirectly && b.status === 'CONFIRMED' && (
                    <>
                      <button
                        type="button"
                        disabled={checkInMut.isPending}
                        onClick={() => checkInMut.mutate(b._id)}
                        className="flex-1 min-h-[46px] px-3 rounded-xl bg-[#006A62] hover:bg-[#005142] text-white text-xs font-medium inline-flex items-center justify-center cursor-pointer disabled:opacity-60"
                      >
                        Check in now
                      </button>
                      <Link
                        to="/owner/check-ins"
                        className="min-h-[46px] px-3 text-xs font-medium text-[#006A62] inline-flex items-center gap-1 hover:underline"
                      >
                        Go to check-in <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </>
                  )}

                  {b.status === 'CHECKED_IN' && (
                    <Link
                      to="/owner/residents"
                      className="min-h-[42px] px-3.5 rounded-xl border border-[#DEE5E1] text-xs font-medium text-[#06281F] inline-flex items-center hover:bg-[#F8FAF9]"
                    >
                      View resident
                    </Link>
                  )}

                  {phone && ['PENDING_APPROVAL', 'HOLD', 'APPROVED'].includes(b.status) && (
                    <a
                      href={`tel:${phone}`}
                      aria-label={`Call ${name}`}
                      className="w-11 h-11 rounded-xl border border-[#DEE5E1] bg-white text-[#006A62] inline-flex items-center justify-center hover:bg-[#E6F7F2] shrink-0"
                    >
                      <Phone className="w-4 h-4" />
                    </a>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-[#DEE5E1] p-8 flex flex-col items-center text-center gap-2">
          <span className="w-11 h-11 rounded-full bg-[#E6F7F2] text-[#006A62] inline-flex items-center justify-center">
            <Users className="w-5 h-5" />
          </span>
          <p className="font-heading text-base font-semibold text-[#06281F]">
            {mainTab === 'closed'
              ? 'No closed requests right now'
              : mainTab === 'confirmed'
              ? 'No confirmed bookings yet'
              : 'No bookings waiting for action'}
          </p>
          <p className="text-xs text-[#52655F] max-w-sm">
            {mainTab === 'closed'
              ? 'Declined, expired, or cancelled requests will appear here.'
              : 'New customer bed holds and booking requests appear here in real time.'}
          </p>
        </div>
      )}

      {/* D) Confirm Payment Bottom Sheet (OW-BKG-01) */}
      <OwnerSheet
        open={Boolean(payTarget)}
        onClose={() => setPayTarget(null)}
        title="Confirm payment"
        subtitle={
          payTarget
            ? `${payTarget.residentDetails?.fullName || payTarget.customer?.fullName || 'Guest'} · ${
                payTarget.property?.name || ''
              }${payTarget.bed?.bedNumber ? ` · ${payTarget.bed.bedNumber}` : ''}`
            : ''
        }
        maxWidth="max-w-sm"
      >
        {payTarget && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!payConfirmed) {
                toast.error('Please confirm you received the payment');
                return;
              }
              const amt = Number(payAmountRupees);
              if (!Number.isFinite(amt) || amt <= 0) {
                toast.error('Enter a valid received amount');
                return;
              }
              offlinePayMut.mutate({
                purpose: 'BOOKING_ADVANCE',
                bookingId: payTarget._id,
                amountPaise: Math.round(amt * 100),
                method: payMode,
                offlineReference: payRef.trim() || `BKG-${Date.now().toString().slice(-4)}`,
              });
            }}
            className="flex flex-col gap-3.5 text-xs"
          >
            <label className="flex flex-col gap-1">
              <span className="font-medium text-[#06281F]">Amount received (₹)</span>
              <input
                type="number"
                min={1}
                required
                value={payAmountRupees}
                onChange={(e) => setPayAmountRupees(e.target.value)}
                className="w-full h-12 rounded-xl border border-[#DEE5E1] bg-white px-3.5 text-base font-semibold text-[#06281F] tabular-nums focus:outline-none focus:border-[#006A62]"
              />
              <span className="text-[#52655F]">
                Payable now: {formatINR(payTarget.pricing?.payableNowPaise || 0)}
              </span>
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-medium text-[#06281F]">Payment mode</span>
              <select
                value={payMode}
                onChange={(e) => setPayMode(e.target.value)}
                className="w-full h-12 rounded-xl border border-[#DEE5E1] bg-white px-3 text-sm text-[#06281F] focus:outline-none focus:border-[#006A62]"
              >
                <option value="UPI">UPI / QR</option>
                <option value="CASH">Cash</option>
                <option value="BANK_TRANSFER">Bank transfer</option>
              </select>
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-medium text-[#06281F]">Reference / UTR (optional)</span>
              <input
                type="text"
                placeholder="e.g. 435912884012"
                value={payRef}
                onChange={(e) => setPayRef(e.target.value)}
                className="w-full h-12 rounded-xl border border-[#DEE5E1] bg-white px-3.5 text-sm text-[#06281F] tabular-nums focus:outline-none focus:border-[#006A62]"
              />
            </label>

            <label className="flex items-start gap-2.5 cursor-pointer pt-0.5">
              <input
                type="checkbox"
                checked={payConfirmed}
                onChange={(e) => setPayConfirmed(e.target.checked)}
                className="mt-0.5 w-4 h-4 accent-[#006A62]"
              />
              <span className="text-[#06281F]">
                Customer has paid at the property or to my UPI
              </span>
            </label>

            <p className="text-[#52655F] bg-[#F8FAF9] rounded-xl border border-[#DEE5E1] p-3">
              Hostelzzz does not collect this offline payment; this records it for your books and
              confirms the bed.
            </p>

            <button
              type="submit"
              disabled={offlinePayMut.isPending}
              className="w-full min-h-[48px] rounded-xl bg-[#006A62] hover:bg-[#005142] text-white text-sm font-medium cursor-pointer disabled:opacity-60"
            >
              {offlinePayMut.isPending ? 'Confirming...' : 'Confirm booking'}
            </button>
          </form>
        )}
      </OwnerSheet>
    </div>
  );
}

const EMPTY_WALK_IN = {
  propertyId: '',
  bedId: '',
  fullName: '',
  phone: '',
  email: '',
  gender: 'MALE',
  occupation: '',
  emergencyContactPhone: '',
};

export function OwnerResidentsPage() {
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const { activeOrganizationId, activePropertyId } = useAuthStore();

  const initialTab = ['requests', 'active', 'notices', 'past'].includes(searchParams.get('tab'))
    ? searchParams.get('tab')
    : 'active';

  const [activeTab, setActiveTab] = useState(initialTab);
  const [searchText, setSearchText] = useState('');
  const isWalkInAction = searchParams.get('action') === 'walk-in';
  const [showWalkIn, setShowWalkIn] = useState(isWalkInAction);
  const [moreTarget, setMoreTarget] = useState(null);
  const [transferTarget, setTransferTarget] = useState(null);
  const [transferBedId, setTransferBedId] = useState('');
  const [walkIn, setWalkIn] = useState(() => ({
    ...EMPTY_WALK_IN,
    propertyId: searchParams.get('propertyId') || EMPTY_WALK_IN.propertyId,
    bedId: searchParams.get('bedId') || EMPTY_WALK_IN.bedId,
  }));

  useEffect(() => {
    if (isWalkInAction) {
      const next = new URLSearchParams(searchParams);
      next.delete('action');
      setSearchParams(next, { replace: true });
    }
  }, [isWalkInAction, searchParams, setSearchParams]);

  const q = useQuery({
    queryKey: ['owner', 'residents', activeOrganizationId],
    queryFn: () => ownerService.listResidents(),
    enabled: Boolean(activeOrganizationId),
  });

  const bookingsQuery = useQuery({
    queryKey: ['owner', 'bookings', activeOrganizationId],
    queryFn: () => ownerService.listBookings(),
    enabled: Boolean(activeOrganizationId),
    retry: false,
  });

  const propsQuery = useQuery({
    queryKey: ['owner', 'properties', activeOrganizationId],
    queryFn: ownerService.listProperties,
    enabled: Boolean(activeOrganizationId),
  });

  const properties = propsQuery.data?.properties || [];
  const chosenPropId = walkIn.propertyId || activePropertyId || properties[0]?._id || '';

  const invQuery = useQuery({
    queryKey: ['owner', 'inventory', transferTarget?.property?._id || chosenPropId],
    queryFn: () => ownerService.getInventory(transferTarget?.property?._id || chosenPropId),
    enabled: (showWalkIn && Boolean(chosenPropId)) || Boolean(transferTarget),
  });

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ['owner', 'residents'] });
    queryClient.invalidateQueries({ queryKey: ['owner', 'bookings'] });
    queryClient.invalidateQueries({ queryKey: ['owner', 'inventory'] });
    queryClient.invalidateQueries({ queryKey: ['owner', 'dashboard'] });
  };

  const transferMut = useMutation({
    mutationFn: ({ stayId, newBedId }) =>
      ownerService.transferResident(stayId, { newBedId, reason: 'Owner bed transfer' }),
    onSuccess: () => {
      toast.success('Resident transferred to new bed cleanly!');
      setTransferTarget(null);
      setTransferBedId('');
      invalidateAll();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const walkInMut = useMutation({
    mutationFn: ownerService.createWalkIn,
    onSuccess: () => {
      toast.success('Walk-in resident allocated & stay activated!');
      setShowWalkIn(false);
      setWalkIn(EMPTY_WALK_IN);
      if (searchParams.get('action')) {
        const next = new URLSearchParams(searchParams);
        next.delete('action');
        next.delete('bedId');
        setSearchParams(next, { replace: true });
      }
      invalidateAll();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const decideMut = useMutation({
    mutationFn: ({ id, decision, reason }) => ownerService.decideBooking(id, { decision, reason }),
    onSuccess: () => {
      toast.success('Booking decision saved');
      invalidateAll();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const checkoutMut = useMutation({
    mutationFn: ({ id }) => ownerService.completeCheckout(id, { deductionsPaise: 0 }),
    onSuccess: () => {
      toast.success('Checkout completed & bed released!');
      invalidateAll();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const extMut = useMutation({
    mutationFn: ({ id, decision }) => ownerService.decideExtension(id, decision),
    onSuccess: () => {
      toast.success('Extension updated');
      invalidateAll();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  if (q.isLoading) return <PageSkeleton rows={4} />;

  const { stays = [], pendingExtensions = [], checkoutNotices = [] } = q.data || {};
  const allBookings = bookingsQuery.data?.bookings || [];
  const freeBeds = (invQuery.data?.beds || []).filter((b) => b.status === 'AVAILABLE');

  const scopedStays = activePropertyId
    ? stays.filter((s) => (s.property?._id || s.property) === activePropertyId)
    : stays;

  const activeStays = scopedStays.filter((s) => ['ACTIVE', 'NOTICE_PERIOD'].includes(s.status));
  const pastStays = scopedStays.filter((s) => ['COMPLETED', 'CHECKED_OUT', 'CANCELLED'].includes(s.status));

  const pendingRequests = allBookings.filter((b) => {
    if (!['PENDING_APPROVAL', 'HOLD'].includes(b.status)) return false;
    if (!activePropertyId) return true;
    return (b.property?._id || b.property) === activePropertyId;
  });

  const openNotices = checkoutNotices.filter((n) => {
    if (n.status === 'COMPLETED' || n.status === 'CANCELLED') return false;
    if (!activePropertyId) return true;
    return (n.property?._id || n.property) === activePropertyId;
  });

  const qLower = searchText.trim().toLowerCase();
  const matchesSearch = (...parts) => {
    if (!qLower) return true;
    return parts.some((p) => String(p || '').toLowerCase().includes(qLower));
  };

  const filteredActive = activeStays.filter((s) =>
    matchesSearch(
      s.resident?.fullName,
      s.resident?.phone,
      s.stayNumber,
      s.property?.name,
      s.bed?.bedNumber
    )
  );
  const filteredRequests = pendingRequests.filter((b) =>
    matchesSearch(
      b.residentDetails?.fullName,
      b.residentDetails?.phone,
      b.bookingNumber,
      b.property?.name,
      b.bed?.bedNumber
    )
  );
  const filteredPast = pastStays.filter((s) =>
    matchesSearch(
      s.resident?.fullName,
      s.resident?.phone,
      s.stayNumber,
      s.property?.name,
      s.bed?.bedNumber
    )
  );

  const tabItems = [
    { key: 'requests', label: `Requests (${pendingRequests.length})` },
    { key: 'active', label: `Active (${activeStays.length})` },
    { key: 'notices', label: `Notices (${openNotices.length + pendingExtensions.length})` },
    { key: 'past', label: 'Past' },
  ];

  const firstNotice = openNotices[0];

  return (
    <div className="flex flex-col gap-4">
      {/* Desktop title */}
      <div className="hidden md:flex items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-semibold text-[#06281F]">Residents</h1>
          <p className="text-xs text-[#52655F] mt-0.5">
            Manage incoming booking requests, active stays, extensions &amp; checkout notices
          </p>
        </div>
      </div>

      {/* A) Search Field + Add Walk-In Button */}
      <div className="flex items-center gap-2">
        <label className="flex-1 min-h-[48px] rounded-xl bg-white border border-[#DEE5E1] px-3.5 flex items-center gap-2.5 focus-within:border-[#006A62]">
          <Search className="w-4 h-4 text-[#52655F] shrink-0" />
          <input
            type="search"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder="Search name, phone or stay ID"
            aria-label="Search name, phone or stay ID"
            className="w-full border-0 bg-transparent p-0 text-sm text-[#06281F] placeholder:text-[#52655F] focus:outline-none focus:ring-0"
          />
        </label>

        <button
          type="button"
          onClick={() => setShowWalkIn(true)}
          aria-label="Add walk-in resident"
          title="Add walk-in resident"
          className="min-h-[48px] px-3.5 md:px-4 rounded-xl bg-[#006A62] hover:bg-[#005142] text-white text-sm font-medium inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer transition-colors"
        >
          <UserPlus className="w-4 h-4" />
          <span className="hidden md:inline">Add walk-in</span>
        </button>
      </div>

      {/* B) Segmented Tabs */}
      <OwnerFilterTabs
        items={tabItems}
        activeKey={activeTab}
        onChange={setActiveTab}
        ariaLabel="Resident lifecycle tabs"
      />

      {/* ACTIVE TAB */}
      {activeTab === 'active' && (
        <div className="flex flex-col gap-4">
          {firstNotice && (
            <div className="bg-[#FFF4DB] rounded-xl p-3.5 flex items-center justify-between gap-3">
              <div className="flex items-start gap-2.5 min-w-0">
                <Clock className="w-4 h-4 text-[#79510E] shrink-0 mt-0.5" />
                <p className="text-xs text-[#79510E] tabular-nums">
                  {firstNotice.resident?.fullName || 'Resident'} leaves on{' '}
                  {formatDateIN(firstNotice.requestedCheckoutDate)}
                  {openNotices.length > 1 ? ` (+${openNotices.length - 1} more)` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('notices')}
                className="min-h-[38px] px-3 rounded-lg border border-[#79510E] text-[#79510E] text-[11px] font-medium inline-flex items-center justify-center shrink-0 hover:bg-white/60 transition-colors cursor-pointer"
              >
                Start settlement
              </button>
            </div>
          )}

          {filteredActive.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredActive.map((s) => {
                const isNotice = s.status === 'NOTICE_PERIOD';
                const phone = s.resident?.phone || '';
                return (
                  <article
                    key={s._id}
                    className="bg-white rounded-xl border border-[#DEE5E1] p-4 flex flex-col gap-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-11 h-11 rounded-full bg-[#E6F7F2] text-[#006A62] font-heading text-sm font-semibold inline-flex items-center justify-center shrink-0">
                          {getInitials(s.resident?.fullName, 'RS')}
                        </div>
                        <div className="flex flex-col gap-0.5 min-w-0">
                          <h2 className="font-heading text-sm font-semibold text-[#06281F] truncate">
                            {s.resident?.fullName || 'Resident'}
                          </h2>
                          <span className="text-xs text-[#52655F] tabular-nums truncate">
                            {s.stayNumber}
                          </span>
                        </div>
                      </div>
                      <OwnerStatusBadge tone={isNotice ? 'warning' : 'mint'}>
                        {isNotice ? 'Notice given' : 'Checked in'}
                      </OwnerStatusBadge>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[#52655F]">
                      <span className="inline-flex items-center gap-1.5 tabular-nums">
                        <Building2 className="w-3.5 h-3.5 shrink-0" />
                        {s.property?.name || 'Property'}
                        {s.room?.roomNumber ? ` · R-${s.room.roomNumber}` : ''}
                        {s.bed?.bedNumber ? ` · ${s.bed.bedNumber}` : ''}
                      </span>
                      <span className="inline-flex items-center gap-1.5 tabular-nums">
                        <Calendar className="w-3.5 h-3.5 shrink-0" />
                        Since {formatDateIN(s.checkInDate)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-0.5">
                      <span className="text-sm font-semibold text-[#06281F] tabular-nums">
                        {formatINR(s.monthlyRentPaise)}/mo
                      </span>
                      <OwnerStatusBadge tone={isNotice ? 'warning' : 'neutral'}>
                        {isNotice && s.expectedCheckoutDate
                          ? `Leaving ${formatDateIN(s.expectedCheckoutDate)}`
                          : `KYC ${s.resident?.kycStatus || 'PENDING'}`}
                      </OwnerStatusBadge>
                    </div>

                    <div className="flex items-center gap-2 pt-2 border-t border-[#DEE5E1]">
                      {phone ? (
                        <a
                          href={`tel:${phone}`}
                          aria-label={`Call ${s.resident?.fullName || 'resident'}`}
                          className="min-h-[44px] px-3.5 rounded-lg border border-[#DEE5E1] text-[#06281F] text-xs font-medium inline-flex items-center justify-center gap-1.5 hover:bg-[#F8FAF9] transition-colors"
                        >
                          <Phone className="w-4 h-4 text-[#006A62]" />
                          Call
                        </a>
                      ) : (
                        <span className="min-h-[44px] px-3.5 rounded-lg border border-[#DEE5E1] text-[#81958E] text-xs inline-flex items-center gap-1.5">
                          <Phone className="w-4 h-4" />
                          No phone
                        </span>
                      )}

                      <Link
                        to="/owner/rent"
                        className="flex-1 min-h-[44px] px-3.5 rounded-lg bg-[#006A62] hover:bg-[#005142] text-white text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors"
                      >
                        <IndianRupee className="w-3.5 h-3.5" />
                        Record payment
                      </Link>

                      <button
                        type="button"
                        onClick={() => setMoreTarget(s)}
                        aria-label={`More options for ${s.resident?.fullName || 'resident'}`}
                        className="w-11 h-11 rounded-lg border border-[#DEE5E1] text-[#52655F] inline-flex items-center justify-center shrink-0 hover:bg-[#F8FAF9] cursor-pointer"
                      >
                        <MoreVertical className="w-4 h-4" />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="bg-white rounded-xl border border-[#DEE5E1] p-8 text-center">
              <p className="font-heading text-base font-semibold text-[#06281F]">
                No active residents found
              </p>
              <p className="text-xs text-[#52655F] mt-1">
                Check in an approved booking or add a walk-in resident to get started.
              </p>
            </div>
          )}
        </div>
      )}

      {/* REQUESTS TAB */}
      {activeTab === 'requests' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredRequests.map((b) => {
            const name = b.residentDetails?.fullName || b.customer?.fullName || 'Guest';
            const phone = b.residentDetails?.phone || b.customer?.phone || '';
            return (
              <article
                key={b._id}
                className="bg-white rounded-xl border border-[#DEE5E1] p-4 flex flex-col gap-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-11 h-11 rounded-full bg-[#E6F7F2] text-[#006A62] font-heading text-sm font-semibold inline-flex items-center justify-center shrink-0">
                      {getInitials(name, 'BK')}
                    </div>
                    <div className="flex flex-col gap-0.5 min-w-0">
                      <h2 className="font-heading text-sm font-semibold text-[#06281F] truncate">
                        {name}
                      </h2>
                      <span className="text-xs text-[#52655F] tabular-nums truncate">
                        {b.property?.name || 'Property'}
                        {b.bed?.bedNumber ? ` · ${b.bed.bedNumber}` : ''}
                      </span>
                    </div>
                  </div>
                  <OwnerStatusBadge tone="warning">
                    {b.status === 'HOLD' ? 'Bed hold' : 'Request'}
                  </OwnerStatusBadge>
                </div>

                <p className="text-xs text-[#52655F] tabular-nums">
                  Move-in {formatDateIN(b.moveInDate)} · {formatINR(b.pricing?.monthlyRentPaise)}/mo
                </p>

                <div className="flex items-center gap-2 pt-2 border-t border-[#DEE5E1]">
                  <button
                    type="button"
                    disabled={decideMut.isPending}
                    onClick={() => decideMut.mutate({ id: b._id, decision: 'ACCEPT' })}
                    className="flex-1 min-h-[44px] px-3 rounded-lg bg-[#006A62] hover:bg-[#005142] text-white text-xs font-medium cursor-pointer disabled:opacity-60"
                  >
                    Accept
                  </button>
                  <button
                    type="button"
                    disabled={decideMut.isPending}
                    onClick={() =>
                      decideMut.mutate({
                        id: b._id,
                        decision: 'REJECT',
                        reason: 'No matching bed availability',
                      })
                    }
                    className="flex-1 min-h-[44px] px-3 rounded-lg border border-[#B42318] text-[#B42318] text-xs font-medium hover:bg-[#FCEDEA] cursor-pointer disabled:opacity-60"
                  >
                    Decline
                  </button>
                  {phone && (
                    <a
                      href={`tel:${phone}`}
                      aria-label={`Call ${name}`}
                      className="w-11 h-11 rounded-lg border border-[#DEE5E1] text-[#006A62] inline-flex items-center justify-center shrink-0 hover:bg-[#F8FAF9]"
                    >
                      <Phone className="w-4 h-4" />
                    </a>
                  )}
                </div>
              </article>
            );
          })}

          {filteredRequests.length === 0 && (
            <div className="md:col-span-2 bg-white rounded-xl border border-[#DEE5E1] p-8 text-center">
              <p className="font-heading text-base font-semibold text-[#06281F]">
                No pending requests
              </p>
              <p className="text-xs text-[#52655F] mt-1">
                New marketplace booking requests will appear here for approval.
              </p>
            </div>
          )}
        </div>
      )}

      {/* NOTICES TAB */}
      {activeTab === 'notices' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {openNotices.map((n) => (
            <article
              key={n._id}
              className="bg-white rounded-xl border border-[#DEE5E1] p-4 flex flex-col gap-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-full bg-[#E6F7F2] text-[#006A62] font-heading text-sm font-semibold inline-flex items-center justify-center shrink-0">
                    {getInitials(n.resident?.fullName, 'CO')}
                  </div>
                  <div className="min-w-0">
                    <h2 className="font-heading text-sm font-semibold text-[#06281F] truncate">
                      {n.resident?.fullName || 'Resident'}
                    </h2>
                    <span className="text-xs text-[#52655F] tabular-nums">
                      {n.stay?.stayNumber || ''}
                    </span>
                  </div>
                </div>
                <OwnerStatusBadge tone="warning">Notice given</OwnerStatusBadge>
              </div>
              <p className="text-xs text-[#52655F] tabular-nums">
                Requested checkout: {formatDateIN(n.requestedCheckoutDate)}
              </p>
              <button
                type="button"
                disabled={checkoutMut.isPending}
                onClick={() => checkoutMut.mutate({ id: n._id })}
                className="min-h-[44px] px-4 rounded-lg bg-[#006A62] hover:bg-[#005142] text-white text-xs font-medium cursor-pointer disabled:opacity-60"
              >
                Settle &amp; release bed
              </button>
            </article>
          ))}

          {pendingExtensions.map((ext) => (
            <article
              key={ext._id}
              className="bg-white rounded-xl border border-[#DEE5E1] p-4 flex flex-col gap-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-heading text-sm font-semibold text-[#06281F]">
                    Extension · {ext.stay?.stayNumber}
                  </h2>
                  <p className="text-xs text-[#52655F] mt-0.5 tabular-nums">
                    Requested until {formatDateIN(ext.requestedCheckoutDate)}
                  </p>
                </div>
                <OwnerStatusBadge tone="mint">Extension</OwnerStatusBadge>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={extMut.isPending}
                  onClick={() => extMut.mutate({ id: ext._id, decision: 'APPROVE' })}
                  className="flex-1 min-h-[44px] rounded-lg bg-[#006A62] text-white text-xs font-medium cursor-pointer disabled:opacity-60"
                >
                  Approve
                </button>
                <button
                  type="button"
                  disabled={extMut.isPending}
                  onClick={() => extMut.mutate({ id: ext._id, decision: 'REJECT' })}
                  className="flex-1 min-h-[44px] rounded-lg border border-[#B42318] text-[#B42318] text-xs font-medium hover:bg-[#FCEDEA] cursor-pointer disabled:opacity-60"
                >
                  Decline
                </button>
              </div>
            </article>
          ))}

          {openNotices.length === 0 && pendingExtensions.length === 0 && (
            <div className="md:col-span-2 bg-white rounded-xl border border-[#DEE5E1] p-8 text-center">
              <p className="font-heading text-base font-semibold text-[#06281F]">
                No open notices or extensions
              </p>
              <p className="text-xs text-[#52655F] mt-1">
                Checkout requests and stay extensions will appear here.
              </p>
            </div>
          )}
        </div>
      )}

      {/* PAST TAB */}
      {activeTab === 'past' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredPast.map((s) => (
            <article
              key={s._id}
              className="bg-white rounded-xl border border-[#DEE5E1] p-4 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-11 h-11 rounded-full bg-[#F8FAF9] border border-[#DEE5E1] text-[#52655F] font-heading text-sm font-semibold inline-flex items-center justify-center shrink-0">
                  {getInitials(s.resident?.fullName, 'RS')}
                </div>
                <div className="min-w-0">
                  <h2 className="font-heading text-sm font-semibold text-[#06281F] truncate">
                    {s.resident?.fullName || 'Resident'}
                  </h2>
                  <p className="text-xs text-[#52655F] truncate tabular-nums">
                    {s.stayNumber} · {s.property?.name || 'Property'}
                  </p>
                </div>
              </div>
              <OwnerStatusBadge tone="neutral">{s.status}</OwnerStatusBadge>
            </article>
          ))}

          {filteredPast.length === 0 && (
            <div className="md:col-span-2 bg-white rounded-xl border border-[#DEE5E1] p-8 text-center">
              <p className="font-heading text-base font-semibold text-[#06281F]">
                No past residents yet
              </p>
              <p className="text-xs text-[#52655F] mt-1">
                Checked-out stays will appear here once a settlement is completed.
              </p>
            </div>
          )}
        </div>
      )}

      {/* Resident Overflow Sheet */}
      <OwnerSheet
        open={Boolean(moreTarget)}
        onClose={() => setMoreTarget(null)}
        title={moreTarget?.resident?.fullName || 'Resident'}
        subtitle={
          moreTarget
            ? `${moreTarget.stayNumber} · ${moreTarget.property?.name || ''} · ${
                moreTarget.bed?.bedNumber || ''
              }`
            : ''
        }
        maxWidth="max-w-sm"
      >
        {moreTarget && (
          <div className="flex flex-col gap-1">
            <button
              type="button"
              onClick={() => {
                const target = moreTarget;
                setMoreTarget(null);
                setTransferTarget(target);
              }}
              className="min-h-[48px] px-3 rounded-lg hover:bg-[#F8FAF9] text-sm text-[#06281F] text-left cursor-pointer"
            >
              Transfer bed
            </button>
            <Link
              to="/owner/rent"
              onClick={() => setMoreTarget(null)}
              className="min-h-[48px] px-3 rounded-lg hover:bg-[#F8FAF9] text-sm text-[#06281F] flex items-center"
            >
              Rent &amp; dues
            </Link>
            <Link
              to="/owner/checkouts"
              onClick={() => setMoreTarget(null)}
              className="min-h-[48px] px-3 rounded-lg hover:bg-[#FCEDEA] text-sm font-medium text-[#B42318] flex items-center"
            >
              Checkout notices &amp; settlement
            </Link>
          </div>
        )}
      </OwnerSheet>

      {/* Add Walk-In Resident Sheet */}
      <OwnerSheet
        open={showWalkIn}
        onClose={() => setShowWalkIn(false)}
        title="Add walk-in resident"
        subtitle="Allocate a vacant bed immediately and activate My Stay access"
        maxWidth="max-w-lg"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            walkInMut.mutate({ ...walkIn, propertyId: chosenPropId });
          }}
          className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs"
        >
          <label className="flex flex-col gap-1">
            <span className="text-[#52655F] font-medium">Property</span>
            <select
              value={chosenPropId}
              onChange={(e) => setWalkIn({ ...walkIn, propertyId: e.target.value, bedId: '' })}
              className="min-h-[42px] px-3 rounded-lg border border-[#DEE5E1] text-sm text-[#06281F] bg-white focus:outline-none focus:border-[#006A62]"
            >
              {properties.map((p) => (
                <option key={p._id} value={p._id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1">
            <span className="text-[#52655F] font-medium">Available bed ({freeBeds.length})</span>
            <select
              required
              value={walkIn.bedId}
              onChange={(e) => setWalkIn({ ...walkIn, bedId: e.target.value })}
              className="min-h-[42px] px-3 rounded-lg border border-[#DEE5E1] text-sm text-[#06281F] bg-white focus:outline-none focus:border-[#006A62]"
            >
              <option value="">Select bed</option>
              {freeBeds.map((b) => (
                <option key={b._id} value={b._id}>
                  {b.bedNumber} — {formatINR(b.monthlyRentPaise)}/mo
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1">
            <span className="text-[#52655F] font-medium">Full name</span>
            <input
              required
              placeholder="Resident full name"
              value={walkIn.fullName}
              onChange={(e) => setWalkIn({ ...walkIn, fullName: e.target.value })}
              className="min-h-[42px] px-3 rounded-lg border border-[#DEE5E1] text-sm text-[#06281F] focus:outline-none focus:border-[#006A62]"
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="text-[#52655F] font-medium">Mobile number</span>
            <input
              required
              placeholder="+91 98..."
              value={walkIn.phone}
              onChange={(e) => setWalkIn({ ...walkIn, phone: e.target.value })}
              className="min-h-[42px] px-3 rounded-lg border border-[#DEE5E1] text-sm text-[#06281F] tabular-nums focus:outline-none focus:border-[#006A62]"
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="text-[#52655F] font-medium">Email (for My Stay)</span>
            <input
              type="email"
              placeholder="resident@example.com"
              value={walkIn.email}
              onChange={(e) => setWalkIn({ ...walkIn, email: e.target.value })}
              className="min-h-[42px] px-3 rounded-lg border border-[#DEE5E1] text-sm text-[#06281F] focus:outline-none focus:border-[#006A62]"
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="text-[#52655F] font-medium">Gender</span>
            <select
              value={walkIn.gender}
              onChange={(e) => setWalkIn({ ...walkIn, gender: e.target.value })}
              className="min-h-[42px] px-3 rounded-lg border border-[#DEE5E1] text-sm text-[#06281F] bg-white focus:outline-none focus:border-[#006A62]"
            >
              <option value="MALE">Male</option>
              <option value="FEMALE">Female</option>
              <option value="OTHER">Other</option>
            </select>
          </label>

          <label className="flex flex-col gap-1">
            <span className="text-[#52655F] font-medium">Occupation / College</span>
            <input
              placeholder="KYC note"
              value={walkIn.occupation}
              onChange={(e) => setWalkIn({ ...walkIn, occupation: e.target.value })}
              className="min-h-[42px] px-3 rounded-lg border border-[#DEE5E1] text-sm text-[#06281F] focus:outline-none focus:border-[#006A62]"
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="text-[#52655F] font-medium">Emergency contact</span>
            <input
              placeholder="Parent / guardian phone"
              value={walkIn.emergencyContactPhone}
              onChange={(e) => setWalkIn({ ...walkIn, emergencyContactPhone: e.target.value })}
              className="min-h-[42px] px-3 rounded-lg border border-[#DEE5E1] text-sm text-[#06281F] tabular-nums focus:outline-none focus:border-[#006A62]"
            />
          </label>

          <div className="sm:col-span-2 flex justify-end gap-2 pt-2 border-t border-[#DEE5E1]">
            <button
              type="button"
              onClick={() => setShowWalkIn(false)}
              className="min-h-[44px] px-4 rounded-lg border border-[#DEE5E1] text-[#06281F] font-medium cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={walkInMut.isPending}
              className="min-h-[44px] px-5 rounded-lg bg-[#006A62] hover:bg-[#005142] text-white font-medium cursor-pointer disabled:opacity-60"
            >
              {walkInMut.isPending ? 'Allocating...' : 'Allocate bed & activate stay'}
            </button>
          </div>
        </form>
      </OwnerSheet>

      {/* Transfer Bed Sheet */}
      <OwnerSheet
        open={Boolean(transferTarget)}
        onClose={() => {
          setTransferTarget(null);
          setTransferBedId('');
        }}
        title={
          transferTarget
            ? `Transfer ${transferTarget.resident?.fullName || 'resident'}`
            : 'Transfer bed'
        }
        subtitle={
          transferTarget
            ? `Current bed: ${transferTarget.bed?.bedNumber || '—'} (${
                transferTarget.property?.name || ''
              })`
            : ''
        }
        maxWidth="max-w-sm"
      >
        {transferTarget && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              transferMut.mutate({ stayId: transferTarget._id, newBedId: transferBedId });
            }}
            className="space-y-3 text-xs"
          >
            <label className="flex flex-col gap-1">
              <span className="text-[#52655F] font-medium">
                Target available bed ({freeBeds.length})
              </span>
              <select
                required
                value={transferBedId}
                onChange={(e) => setTransferBedId(e.target.value)}
                className="min-h-[44px] px-3 rounded-lg border border-[#DEE5E1] text-sm text-[#06281F] bg-white focus:outline-none focus:border-[#006A62]"
              >
                <option value="">Choose bed</option>
                {freeBeds.map((b) => (
                  <option key={b._id} value={b._id}>
                    {b.bedNumber} — {formatINR(b.monthlyRentPaise)}/mo
                  </option>
                ))}
              </select>
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setTransferTarget(null);
                  setTransferBedId('');
                }}
                className="min-h-[44px] px-4 rounded-lg border border-[#DEE5E1] text-[#06281F] font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={transferMut.isPending}
                className="min-h-[44px] px-4 rounded-lg bg-[#006A62] hover:bg-[#005142] text-white font-medium cursor-pointer disabled:opacity-60"
              >
                {transferMut.isPending ? 'Transferring...' : 'Confirm transfer'}
              </button>
            </div>
          </form>
        )}
      </OwnerSheet>
    </div>
  );
}
