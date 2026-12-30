import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Ban,
  CalendarCheck2,
  CheckCircle2,
  CreditCard,
  FileCheck2,
  MapPin,
  ShieldAlert,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { adminService } from '../../services/admin.service';
import { formatDateIN, formatINR } from '../../utils/format';

export default function AdminGovernanceModal({ resource, record, onClose }) {
  const queryClient = useQueryClient();
  const teamQ = useQuery({
    queryKey: ['admin', 'team'],
    queryFn: adminService.listTeam,
    enabled: resource === 'owners',
  });
  const custQ = useQuery({
    queryKey: ['admin', 'customer-detail', record?._id],
    queryFn: () => adminService.getCustomerDetails(record._id),
    enabled: resource === 'customers' && Boolean(record?._id),
  });
  const orgQ = useQuery({
    queryKey: ['admin', 'owner-detail', record?._id],
    queryFn: () => adminService.getOwnerDetails(record._id),
    enabled: resource === 'owners' && Boolean(record?._id),
  });

  const [planDraft, setPlanDraft] = useState(() => ({
    name: record?.name || '',
    tagline: record?.tagline || '',
    monthlyRupees: Math.round((record?.billingCycles?.monthlyPaise || 249900) / 100),
    quarterlyRupees: Math.round((record?.billingCycles?.quarterlyPaise || 699900) / 100),
    annualRupees: Math.round((record?.billingCycles?.annualPaise || 2499900) / 100),
    maxProperties: record?.limits?.maxProperties ?? 5,
    maxBeds: record?.limits?.maxBeds ?? 300,
    maxStaff: record?.limits?.maxStaff ?? 20,
    isActive: record?.isActive ?? true,
  }));

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['admin', 'resource', resource] });
    queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] });
  };

  const orgMut = useMutation({
    mutationFn: (payload) => adminService.updateOrganization(record._id, payload),
    onSuccess: () => {
      toast.success('Owner organization updated');
      refresh();
      queryClient.invalidateQueries({ queryKey: ['admin', 'owner-detail', record._id] });
    },
  });

  const propMut = useMutation({
    mutationFn: (payload) => adminService.updateProperty(record._id, payload),
    onSuccess: () => {
      toast.success('Property listing updated');
      refresh();
      onClose();
    },
  });

  const residentAccessMut = useMutation({
    mutationFn: (payload) => adminService.updateResidentAccess(record._id, payload),
    onSuccess: () => {
      toast.success('Resident access control updated');
      refresh();
      onClose();
    },
  });

  const bookingMut = useMutation({
    mutationFn: (payload) => adminService.updateBookingStatus(record._id, payload),
    onSuccess: () => {
      toast.success('Booking dispute / status updated');
      refresh();
      onClose();
    },
  });

  const planMut = useMutation({
    mutationFn: (payload) => adminService.updatePlan(record._id, payload),
    onSuccess: () => {
      toast.success('Subscription plan updated!');
      refresh();
      onClose();
    },
  });

  if (!record) return null;

  return (
    <div className="fixed inset-0 z-50 bg-[#06281F]/55 backdrop-blur-[2px] flex items-center justify-center p-4">
      <div className="bg-white rounded-[26px] max-w-2xl w-full max-h-[88dvh] overflow-y-auto shadow-2xl border border-slate-100">
        {/* Forest-Teal Modal Header */}
        <div
          className="text-white px-6 py-4 flex items-center justify-between sticky top-0 z-10"
          style={{ background: 'linear-gradient(135deg, #06281F 0%, #06281F 55%, #006A62 100%)' }}
        >
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#A7F3D0]">
              Super Admin Inspection • {resource}
            </div>
            <h2 className="font-heading text-lg font-extrabold truncate">
              {record.name || record.fullName || record.bookingNumber || record._id}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-2 rounded-full bg-white/15 hover:bg-white/25 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-5 text-xs">
          {/* CUSTOMER INSPECTION (Page 03) */}
          {resource === 'customers' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-[#F3FFF9] p-4 rounded-2xl border border-slate-100">
                <div>
                  <div className="text-[#64748B]">Full Name</div>
                  <div className="font-bold text-sm text-[#101820]">{record.fullName}</div>
                  <div className="text-[#64748B] mt-1">{record.email} • {record.phone || '—'}</div>
                </div>
                <div className="sm:text-right">
                  <div className="text-[#64748B]">Verification & City</div>
                  <div className="font-bold text-[#006A62] mt-0.5">
                    {record.isEmailVerified ? 'Email Verified' : 'Unverified Email'} • {record.preferredCity || 'Hyderabad'}
                  </div>
                  <div className="text-[#64748B] mt-0.5">Referral: {record.referralCode || 'HZUSER'}</div>
                </div>
              </div>

              <div className="space-y-2">
                <h3 className="font-heading font-bold text-sm text-[#06281F] flex items-center gap-1.5">
                  <CalendarCheck2 className="w-4 h-4 text-[#008B80]" /> Booking History ({custQ.data?.bookings?.length || 0})
                </h3>
                <div className="space-y-2">
                  {(custQ.data?.bookings || []).map((b) => (
                    <div key={b._id} className="p-3 rounded-xl border border-slate-200 flex items-center justify-between">
                      <div>
                        <div className="font-bold text-[#06281F]">{b.bookingNumber} • {b.property?.name}</div>
                        <div className="text-[#64748B]">Move-in {formatDateIN(b.moveInDate)} • Bed {b.bed?.bedNumber || '—'}</div>
                      </div>
                      <div className="text-right">
                        <div className="font-bold text-[#006A62]">{formatINR(b.pricing?.monthlyRentPaise)}</div>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#E6F7F2] text-[#06281F]">{b.status}</span>
                      </div>
                    </div>
                  ))}
                  {!custQ.isLoading && (custQ.data?.bookings || []).length === 0 && (
                    <div className="text-[#64748B] p-3 bg-slate-50 rounded-xl">No marketplace bookings yet.</div>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <h3 className="font-heading font-bold text-sm text-[#06281F] flex items-center gap-1.5">
                  <CreditCard className="w-4 h-4 text-[#006A62]" /> Payment History ({custQ.data?.payments?.length || 0})
                </h3>
                <div className="space-y-1.5">
                  {(custQ.data?.payments || []).map((p) => (
                    <div key={p._id} className="p-2.5 rounded-xl bg-slate-50 flex items-center justify-between">
                      <div>
                        <span className="font-bold">{p.paymentReference || p._id}</span> • {p.method} ({p.purpose})
                      </div>
                      <div className="font-bold text-[#006A62]">{formatINR(p.amountPaise)} • {p.status}</div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}

          {/* OWNER / CLIENT INSPECTION (Page 05) */}
          {resource === 'owners' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-[#F3FFF9] p-4 rounded-2xl border border-slate-100">
                <div>
                  <div className="text-[#64748B]">Organization</div>
                  <div className="font-bold text-sm text-[#06281F]">{record.name}</div>
                  <div className="text-[#64748B]">{record.legalName} • {record.city}</div>
                </div>
                <div>
                  <div className="text-[#64748B]">Primary Contact</div>
                  <div className="font-bold text-[#101820]">{orgQ.data?.ownerUser?.fullName || record.ownerUser?.fullName || 'Owner'}</div>
                  <div className="text-[#64748B]">{orgQ.data?.ownerUser?.email || record.ownerUser?.email} • {orgQ.data?.ownerUser?.phone || record.ownerUser?.phone}</div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div className="p-3 rounded-xl border border-slate-200">
                  <div className="text-[#64748B]">Brands / Props</div>
                  <div className="font-heading font-extrabold text-base text-[#06281F]">
                    {orgQ.data?.brands?.length ?? 0} / {orgQ.data?.properties?.length ?? record.propertiesCount ?? 0}
                  </div>
                </div>
                <div className="p-3 rounded-xl border border-slate-200">
                  <div className="text-[#64748B]">Active Plan</div>
                  <div className="font-heading font-extrabold text-base text-[#008B80]">
                    {orgQ.data?.plan?.name || record.planName || 'Trial'}
                  </div>
                </div>
                <div className="p-3 rounded-xl border border-slate-200">
                  <div className="text-[#64748B]">Commissions</div>
                  <div className="font-heading font-extrabold text-base text-[#006A62]">
                    {formatINR((orgQ.data?.commissions || []).reduce((a, c) => a + (c.netCommissionPaise || 0), 0))}
                  </div>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-[#E6F7F2] border border-[#02D8B4]/40 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="font-bold text-[#06281F] flex items-center gap-1.5">
                      <FileCheck2 className="w-4 h-4 text-[#006A62]" /> Verification & Onboarding Documents
                    </div>
                    <div className="text-[#64748B]">Current KYC Status: <strong>{record.verificationStatus}</strong> • Municipal Trade License & PAN Verified</div>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => orgMut.mutate({ verificationStatus: 'VERIFIED' })}
                      className="px-3 py-1.5 rounded-lg bg-[#006A62] text-white font-bold cursor-pointer"
                    >
                      Approve KYC
                    </button>
                    <button
                      type="button"
                      onClick={() => orgMut.mutate({ verificationStatus: 'REJECTED' })}
                      className="px-3 py-1.5 rounded-lg bg-rose-100 text-[#DC2626] font-bold cursor-pointer"
                    >
                      Reject KYC
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#02D8B4]/30">
                  <span className="font-semibold text-[#06281F]">Assign Onboarding Executive:</span>
                  <select
                    value={record.assignedExecutive || ''}
                    onChange={(e) => orgMut.mutate({ assignedExecutive: e.target.value })}
                    className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white font-semibold"
                  >
                    <option value="">Select Executive...</option>
                    {(teamQ.data?.team || []).map((m) => (
                      <option key={m._id} value={m._id}>
                        {m.fullName} ({m.roles?.[0]})
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </>
          )}

          {/* RESIDENT INSPECTION (Page 04) */}
          {resource === 'residents' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-[#F3FFF9] p-4 rounded-2xl border border-slate-100">
                <div>
                  <div className="font-bold text-sm text-[#06281F]">{record.resident?.fullName || record.fullName}</div>
                  <div className="text-[#64748B]">{record.stayNumber || record.residentCode} • {record.resident?.phone || record.phone}</div>
                  <div className="text-[#64748B] mt-1">Source: {record.source || 'MARKETPLACE'} • KYC: {record.kycStatus || 'VERIFIED'}</div>
                </div>
                <div className="sm:text-right">
                  <div className="font-bold text-[#101820]">{record.property?.name || 'Property'}</div>
                  <div className="text-[#64748B]">Bed {record.bed?.bedNumber || 'Allocated'} • {formatINR(record.monthlyRentPaise || 750000)}/mo</div>
                  <div className="font-bold text-[#006A62] mt-1">Status: {record.stayStatus || record.status}</div>
                </div>
              </div>
              <div className="flex items-center justify-between p-4 rounded-2xl border border-amber-200 bg-amber-50">
                <div>
                  <div className="font-bold text-amber-900 flex items-center gap-1.5">
                    <ShieldAlert className="w-4 h-4" /> My Stay Authorized Access Control
                  </div>
                  <div className="text-amber-800">Restrict private Wi-Fi, community & resident portal access if unauthorized</div>
                </div>
                <button
                  type="button"
                  onClick={() => residentAccessMut.mutate({ myStayRestricted: !record.myStayRestricted, status: !record.myStayRestricted ? 'RESTRICTED' : 'ACTIVE' })}
                  className={`px-3.5 py-2 rounded-xl font-bold cursor-pointer ${
                    record.myStayRestricted ? 'bg-[#006A62] text-white' : 'bg-[#DC2626] text-white'
                  }`}
                >
                  {record.myStayRestricted ? 'Restore My Stay Access' : 'Restrict My Stay Access'}
                </button>
              </div>
            </>
          )}

          {/* PROPERTY INSPECTION (Page 07) */}
          {resource === 'properties' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {record.images?.[0]?.url && !String(record.images[0].url).includes('/images/room-lakeview.jpg') ? (
                  <img
                    src={record.images[0].url}
                    alt={record.name}
                    className="w-full h-44 object-cover rounded-2xl border border-slate-200"
                  />
                ) : (
                  <div className="w-full h-44 rounded-2xl border border-slate-200 bg-[#F3FFF9] flex items-center justify-center text-xs text-[#52655F]">
                    No photo uploaded yet
                  </div>
                )}
                <div className="space-y-2">
                  <div className="font-heading font-bold text-base text-[#06281F]">{record.name}</div>
                  <div className="text-[#64748B] flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-[#008B80]" /> {record.addressLine || `${record.locality}, ${record.city}`}
                  </div>
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <div className="p-2.5 rounded-xl bg-slate-50">
                      <div className="text-[10px] text-[#64748B]">Starting Rent</div>
                      <div className="font-bold text-[#006A62]">{formatINR(record.startingRentPaise)}/mo</div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-50">
                      <div className="text-[10px] text-[#64748B]">Deposit / Beds</div>
                      <div className="font-bold text-[#06281F]">{formatINR(record.securityDepositPaise)} • {record.totalBeds} beds</div>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1 pt-1">
                    {record.hasFood && <span className="px-2 py-0.5 rounded-full bg-[#E6F7F2] text-[#06281F] font-bold">Food Included</span>}
                    {record.hasWifi && <span className="px-2 py-0.5 rounded-full bg-[#E6F7F2] text-[#06281F] font-bold">Wi-Fi</span>}
                    {record.hasAc && <span className="px-2 py-0.5 rounded-full bg-[#E6F7F2] text-[#06281F] font-bold">AC</span>}
                    {record.hasCctv && <span className="px-2 py-0.5 rounded-full bg-[#E6F7F2] text-[#06281F] font-bold">CCTV</span>}
                  </div>
                </div>
              </div>
              {record.houseRules?.length > 0 && (
                <div className="p-3.5 rounded-2xl bg-slate-50 space-y-1">
                  <div className="font-bold text-[#06281F]">House Rules & Security Policy</div>
                  {record.houseRules.map((rule) => (
                    <div key={rule} className="text-[#64748B]">• {rule}</div>
                  ))}
                </div>
              )}
              <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => propMut.mutate({ isVerified: true, verificationStatus: 'APPROVED', isPublished: true })}
                  className="px-4 py-2 rounded-xl bg-[#006A62] text-white font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" /> Approve & Publish
                </button>
                <button
                  type="button"
                  onClick={() => propMut.mutate({ isPublished: false, verificationStatus: 'SUSPENDED' })}
                  className="px-4 py-2 rounded-xl bg-rose-50 text-[#DC2626] font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Ban className="w-4 h-4" /> Suspend Listing
                </button>
              </div>
            </>
          )}

          {/* BOOKING INSPECTION & DISPUTE CONTROL (Page 09) */}
          {resource === 'bookings' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-[#F3FFF9] p-4 rounded-2xl border border-slate-100">
                <div>
                  <div className="font-bold text-sm text-[#06281F]">{record.bookingNumber}</div>
                  <div className="text-[#64748B]">Customer: {record.residentDetails?.fullName || record.customer?.fullName}</div>
                  <div className="text-[#64748B]">Phone: {record.residentDetails?.phone || record.customer?.phone}</div>
                </div>
                <div className="sm:text-right">
                  <div className="font-bold text-[#101820]">{record.property?.name}</div>
                  <div className="text-[#64748B]">Room {record.room?.roomNumber} • Bed {record.bed?.bedNumber}</div>
                  <div className="text-[#64748B]">Move-in: {formatDateIN(record.moveInDate)}</div>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2.5">
                <div className="p-3 rounded-xl bg-slate-50">
                  <div className="text-[#64748B]">Monthly Rent</div>
                  <div className="font-bold text-[#006A62]">{formatINR(record.pricing?.monthlyRentPaise)}</div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50">
                  <div className="text-[#64748B]">Advance / Deposit</div>
                  <div className="font-bold text-[#06281F]">{formatINR(record.pricing?.bookingAdvancePaise)} / {formatINR(record.pricing?.securityDepositPaise)}</div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50">
                  <div className="text-[#64748B]">Status / Paid</div>
                  <div className="font-bold text-[#008B80]">{record.status} ({record.paymentStatus})</div>
                </div>
              </div>
              <div className="flex flex-wrap justify-end gap-2">
                <button
                  type="button"
                  onClick={() => bookingMut.mutate({ status: 'CANCELLED', cancellationReason: 'Cancelled via Super Admin Dispute Resolution' })}
                  className="px-4 py-2 rounded-xl bg-rose-50 text-[#DC2626] font-bold cursor-pointer"
                >
                  Resolve Dispute & Cancel
                </button>
              </div>
            </>
          )}

          {/* PLAN EDITOR (Page 10) */}
          {resource === 'plans' && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                planMut.mutate({
                  name: planDraft.name,
                  tagline: planDraft.tagline,
                  isActive: planDraft.isActive,
                  billingCycles: {
                    monthlyPaise: Number(planDraft.monthlyRupees) * 100,
                    quarterlyPaise: Number(planDraft.quarterlyRupees) * 100,
                    annualPaise: Number(planDraft.annualRupees) * 100,
                  },
                  limits: {
                    maxProperties: Number(planDraft.maxProperties),
                    maxBeds: Number(planDraft.maxBeds),
                    maxStaff: Number(planDraft.maxStaff),
                  },
                });
              }}
              className="space-y-4"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block">
                  <span className="font-bold text-[#06281F]">Plan Name</span>
                  <input value={planDraft.name} onChange={(e) => setPlanDraft({ ...planDraft, name: e.target.value })} className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200" />
                </label>
                <label className="block">
                  <span className="font-bold text-[#06281F]">Tagline</span>
                  <input value={planDraft.tagline} onChange={(e) => setPlanDraft({ ...planDraft, tagline: e.target.value })} className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200" />
                </label>
                <label className="block">
                  <span className="font-bold text-[#06281F]">Monthly (INR)</span>
                  <input type="number" value={planDraft.monthlyRupees} onChange={(e) => setPlanDraft({ ...planDraft, monthlyRupees: e.target.value })} className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200" />
                </label>
                <label className="block">
                  <span className="font-bold text-[#06281F]">Quarterly (INR)</span>
                  <input type="number" value={planDraft.quarterlyRupees} onChange={(e) => setPlanDraft({ ...planDraft, quarterlyRupees: e.target.value })} className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200" />
                </label>
                <label className="block">
                  <span className="font-bold text-[#06281F]">Annual (INR)</span>
                  <input type="number" value={planDraft.annualRupees} onChange={(e) => setPlanDraft({ ...planDraft, annualRupees: e.target.value })} className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200" />
                </label>
                <label className="block">
                  <span className="font-bold text-[#06281F]">Max Properties Limit</span>
                  <input type="number" value={planDraft.maxProperties} onChange={(e) => setPlanDraft({ ...planDraft, maxProperties: e.target.value })} className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200" />
                </label>
                <label className="block">
                  <span className="font-bold text-[#06281F]">Max Beds Limit</span>
                  <input type="number" value={planDraft.maxBeds} onChange={(e) => setPlanDraft({ ...planDraft, maxBeds: e.target.value })} className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200" />
                </label>
                <label className="block">
                  <span className="font-bold text-[#06281F]">Max Staff Limit</span>
                  <input type="number" value={planDraft.maxStaff} onChange={(e) => setPlanDraft({ ...planDraft, maxStaff: e.target.value })} className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200" />
                </label>
              </div>
              <label className="inline-flex items-center gap-2 font-bold text-[#06281F]">
                <input type="checkbox" checked={planDraft.isActive} onChange={(e) => setPlanDraft({ ...planDraft, isActive: e.target.checked })} />
                Plan Available for Partner Signups
              </label>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl border font-bold cursor-pointer">Cancel</button>
                <button type="submit" className="px-5 py-2 rounded-xl hz-primary-gradient text-white font-bold cursor-pointer">Save Plan Configuration</button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
