import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Download, Eye, ShieldCheck, X } from 'lucide-react';
import { toast } from 'sonner';
import { adminService } from '../../services/admin.service';
import { PageSkeleton } from '../../components/common/StateFeedback';
import { formatDateIN, formatINR, getErrorMessage } from '../../utils/format';
import AdminGovernanceModal from './AdminGovernanceModals';

export function AdminVerificationsPage() {
  const queryClient = useQueryClient();
  const q = useQuery({
    queryKey: ['admin', 'verifications'],
    queryFn: () => adminService.listResource('verifications'),
  });

  const decideMut = useMutation({
    mutationFn: ({ id, decision, rejectionReason }) =>
      adminService.decideVerification(id, { decision, rejectionReason }),
    onSuccess: () => {
      toast.success('Property verification decision updated');
      queryClient.invalidateQueries({ queryKey: ['admin', 'verifications'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  if (q.isLoading) return <PageSkeleton rows={4} />;
  const items = q.data?.items || [];

  return (
    <div className="space-y-5">
      <h1 className="font-heading text-2xl font-extrabold text-[#101820]">Property Verification Queue</h1>
      <div className="space-y-3">
        {items.map((v) => (
          <div key={v._id} className="hz-card p-4 flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="text-xs font-bold text-[#007F80]">{v.organization?.name} • {v.status}</div>
              <div className="font-heading font-bold text-base text-[#101820]">
                {v.property?.name} ({v.property?.locality}, {v.property?.city})
              </div>
              <div className="text-xs text-[#64748B] mt-0.5">{v.notes || 'Verification submission'}</div>
            </div>
            {['PENDING', 'IN_REVIEW'].includes(v.status) && (
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => decideMut.mutate({ id: v._id, decision: 'APPROVE' })}
                  className="px-3.5 py-2 rounded-xl bg-[#19B84B] text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" /> Approve & Publish
                </button>
                <button
                  type="button"
                  onClick={() => decideMut.mutate({ id: v._id, decision: 'REJECT', rejectionReason: 'Incomplete compliance docs' })}
                  className="px-3.5 py-2 rounded-xl bg-rose-50 text-[#DC2626] text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" /> Reject
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

export function AdminTeamPage() {
  const queryClient = useQueryClient();
  const q = useQuery({ queryKey: ['admin', 'team'], queryFn: adminService.listTeam });
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    password: '',
    role: 'PLATFORM_OPERATIONS',
  });

  const addMut = useMutation({
    mutationFn: adminService.createTeamMember,
    onSuccess: () => {
      toast.success('Internal team member created!');
      setForm({ fullName: '', email: '', phone: '', password: '', role: 'PLATFORM_OPERATIONS' });
      queryClient.invalidateQueries({ queryKey: ['admin', 'team'] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const updateMut = useMutation({
    mutationFn: ({ id, payload }) => adminService.updateTeamMember(id, payload),
    onSuccess: () => {
      toast.success('Team member updated!');
      queryClient.invalidateQueries({ queryKey: ['admin', 'team'] });
    },
  });

  if (q.isLoading) return <PageSkeleton rows={3} />;
  const team = q.data?.team || [];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="font-heading text-2xl font-extrabold text-[#101820]">Hostelzzz Internal Team</h1>
          <p className="text-xs text-[#64748B]">Manage employee roles, access status & portal task responsibilities</p>
        </div>
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          addMut.mutate(form);
        }}
        className="hz-card p-4 grid grid-cols-1 sm:grid-cols-5 gap-2.5"
      >
        <input required placeholder="Full Name" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-200 text-xs" />
        <input required type="email" placeholder="Work Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-200 text-xs" />
        <input required placeholder="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-200 text-xs" />
        <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-200 text-xs">
          {['SUPER_ADMIN', 'PLATFORM_MANAGER', 'PLATFORM_SALES', 'PLATFORM_ONBOARDING', 'PLATFORM_OPERATIONS', 'PLATFORM_SUPPORT', 'PLATFORM_FINANCE'].map((r) => (
            <option key={r} value={r}>{r}</option>
          ))}
        </select>
        <div className="flex gap-2">
          <input required type="password" placeholder="Password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs" />
          <button type="submit" className="px-4 py-2 rounded-xl hz-primary-gradient text-white text-xs font-bold shrink-0 cursor-pointer">
            Add
          </button>
        </div>
      </form>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {team.map((m) => (
          <div key={m._id} className="hz-card p-4 text-xs space-y-2.5 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-[#007F80]">{m.roles?.join(', ')}</span>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${m.status === 'ACTIVE' ? 'bg-[#DCFCE7] text-[#15803D]' : 'bg-rose-50 text-[#DC2626]'}`}>
                  {m.status || 'ACTIVE'}
                </span>
              </div>
              <div className="font-heading font-bold text-base text-[#101820] mt-1">{m.fullName}</div>
              <div className="text-[#64748B]">{m.email} • {m.phone}</div>
            </div>
            <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
              <select
                aria-label={`Role for ${m.fullName}`}
                value={m.roles?.[0] || 'PLATFORM_OPERATIONS'}
                onChange={(e) => updateMut.mutate({ id: m._id, payload: { roles: [e.target.value] } })}
                className="px-2 py-1 rounded-lg border border-slate-200 bg-[#F7FAFC] font-semibold"
              >
                {['SUPER_ADMIN', 'PLATFORM_MANAGER', 'PLATFORM_SALES', 'PLATFORM_ONBOARDING', 'PLATFORM_OPERATIONS', 'PLATFORM_SUPPORT', 'PLATFORM_FINANCE'].map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => updateMut.mutate({ id: m._id, payload: { status: m.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE' } })}
                className="px-2.5 py-1 rounded-lg border border-slate-200 font-bold cursor-pointer"
              >
                {m.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function AdminSettingsPage() {
  const queryClient = useQueryClient();
  const q = useQuery({
    queryKey: ['admin', 'settings'],
    queryFn: () => adminService.listResource('settings'),
  });
  const [key, setKey] = useState('commission_rate_percent');
  const [value, setValue] = useState('15');
  const [categoryFilter, setCategoryFilter] = useState('ALL');

  const saveMut = useMutation({
    mutationFn: adminService.upsertSetting,
    onSuccess: () => {
      toast.success('Platform setting saved!');
      queryClient.invalidateQueries({ queryKey: ['admin', 'settings'] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  if (q.isLoading) return <PageSkeleton rows={3} />;
  const allItems = q.data?.items || [];
  const categories = ['ALL', ...Array.from(new Set(allItems.map((s) => s.category || 'GENERAL')))];
  const items = categoryFilter === 'ALL' ? allItems : allItems.filter((s) => (s.category || 'GENERAL') === categoryFilter);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-heading text-2xl font-extrabold text-[#101820] flex items-center gap-2">
          <ShieldCheck className="w-6 h-6 text-[#19B84B]" /> Platform General Settings & Rules
        </h1>
        <p className="text-xs text-[#64748B]">Configure branding, payment gateways, booking hold windows, verification & notifications</p>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategoryFilter(cat)}
            className={`px-3 py-1 rounded-full text-[11px] font-bold cursor-pointer ${
              categoryFilter === cat ? 'bg-[#063B49] text-white' : 'bg-white border border-slate-200 text-[#64748B]'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          const parsedVal = value === 'true' ? true : value === 'false' ? false : !Number.isNaN(Number(value)) ? Number(value) : value;
          saveMut.mutate({ key, value: parsedVal, category: categoryFilter === 'ALL' ? 'GENERAL' : categoryFilter });
        }}
        className="hz-card p-4 flex flex-wrap gap-3"
      >
        <input required placeholder="Setting Key" value={key} onChange={(e) => setKey(e.target.value)} className="flex-1 min-w-[200px] px-3 py-2 rounded-xl border border-slate-200 text-xs font-mono" />
        <input required placeholder="Value" value={value} onChange={(e) => setValue(e.target.value)} className="flex-1 min-w-[160px] px-3 py-2 rounded-xl border border-slate-200 text-xs" />
        <button type="submit" className="px-4 py-2 rounded-xl hz-primary-gradient text-white text-xs font-bold cursor-pointer">
          Save Setting
        </button>
      </form>

      <div className="hz-card divide-y divide-slate-100">
        {items.map((s) => (
          <div key={s._id} className="p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono font-bold text-[#063B49]">{s.key}</span>
                <span className="px-2 py-0.5 rounded bg-slate-100 text-[#64748B] text-[10px] font-bold">{s.category || 'GENERAL'}</span>
              </div>
              <div className="text-[#64748B] mt-0.5">{s.description || s.category}</div>
            </div>
            <div className="flex items-center gap-2">
              <span className="px-3 py-1 rounded-full bg-[#EAF9F6] font-bold text-[#007F80]">{String(s.value)}</span>
              <button
                type="button"
                onClick={() => {
                  setKey(s.key);
                  setValue(String(s.value));
                }}
                className="px-2.5 py-1 rounded-lg border border-slate-200 font-bold text-[#063B49] cursor-pointer"
              >
                Edit
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function AdminResourceExplorerPage({ resource, title }) {
  const queryClient = useQueryClient();
  const [searchText, setSearchText] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [quickTitle, setQuickTitle] = useState('');
  const [quickMeta, setQuickMeta] = useState('');
  const [quickNumber, setQuickNumber] = useState('2499');
  const [inspectRecord, setInspectRecord] = useState(null);

  const q = useQuery({
    queryKey: ['admin', 'resource', resource],
    queryFn: () => adminService.listResource(resource),
  });

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['admin', 'resource', resource] });
    queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] });
  };

  const propMut = useMutation({
    mutationFn: ({ id, payload }) => adminService.updateProperty(id, payload),
    onSuccess: () => {
      toast.success('Property updated');
      refresh();
    },
  });

  const orgMut = useMutation({
    mutationFn: ({ id, payload }) => adminService.updateOrganization(id, payload),
    onSuccess: () => {
      toast.success('Owner organization updated');
      refresh();
    },
  });

  const refundMut = useMutation({
    mutationFn: ({ id, decision }) => adminService.decideRefund(id, decision),
    onSuccess: () => {
      toast.success('Refund updated');
      refresh();
    },
  });

  const userMut = useMutation({
    mutationFn: ({ id, status }) => adminService.updateUserStatus(id, status),
    onSuccess: () => {
      toast.success('User status updated');
      refresh();
    },
  });

  const reviewMut = useMutation({
    mutationFn: ({ id, moderationStatus }) => adminService.moderateReview(id, moderationStatus),
    onSuccess: () => {
      toast.success('Review moderation updated');
      refresh();
    },
  });

  const ticketMut = useMutation({
    mutationFn: ({ id, status }) => adminService.updateTicket(id, { status }),
    onSuccess: () => {
      toast.success('Support ticket updated');
      refresh();
    },
  });

  const commissionInvoiceMut = useMutation({
    mutationFn: (commissionId) => adminService.generateCommissionInvoice({ commissionId }),
    onSuccess: () => {
      toast.success('Commission invoice issued to owner!');
      refresh();
    },
  });

  const brandMut = useMutation({
    mutationFn: ({ id, payload }) => adminService.updateBrand(id, payload),
    onSuccess: () => {
      toast.success('Brand status updated');
      refresh();
    },
  });

  const subMut = useMutation({
    mutationFn: ({ id, payload }) => adminService.updateSubscription(id, payload),
    onSuccess: (_, vars) => {
      toast.success(vars.payload.sendReminder ? 'Renewal reminder sent to owner!' : 'Subscription updated');
      refresh();
    },
  });

  const commMut = useMutation({
    mutationFn: ({ id, payload }) => adminService.updateCommission(id, payload),
    onSuccess: () => {
      toast.success('Commission updated');
      refresh();
    },
  });

  const settlementMut = useMutation({
    mutationFn: ({ id, payload }) => adminService.updateSettlement(id, payload),
    onSuccess: () => {
      toast.success('Settlement reconciled');
      refresh();
    },
  });

  const txMut = useMutation({
    mutationFn: ({ id, payload }) => adminService.updateTransaction(id, payload),
    onSuccess: () => {
      toast.success('Transaction verified');
      refresh();
    },
  });

  const catalogMut = useMutation({
    mutationFn: ({ kind, id, payload }) => adminService.updateCatalogItem(kind, id, payload),
    onSuccess: () => {
      toast.success('Catalog item updated');
      refresh();
    },
  });

  const quickCreateMut = useMutation({
    mutationFn: async () => {
      if (resource === 'settlements') {
        return adminService.createSettlement({
          organizationName: quickTitle || 'Deccan Stays Hospitality Pvt Ltd',
          amountPaise: Number(quickNumber || 1000) * 100,
          reference: quickMeta || 'UTR-SETTLEMENT',
        });
      }
      if (resource === 'plans') {
        return adminService.createCatalogItem('plans', {
          name: quickTitle,
          code: (quickMeta || quickTitle).toUpperCase().replace(/[^A-Z0-9]/g, ''),
          monthlyPaise: Number(quickNumber || 2499) * 100,
        });
      }
      return adminService.createCatalogItem(resource, {
        title: quickTitle,
        name: quickTitle,
        city: quickTitle,
        locality: quickMeta,
        subtitle: quickMeta,
        code: (quickMeta || quickTitle).toUpperCase().replace(/[^A-Z0-9]/g, ''),
      });
    },
    onSuccess: () => {
      toast.success(`Added to ${title}`);
      setQuickTitle('');
      setQuickMeta('');
      refresh();
    },
  });

  if (q.isLoading) return <PageSkeleton rows={4} />;

  const raw = q.data?.items;
  const allRows = Array.isArray(raw) ? raw : raw?.offers || [];

  const describeRow = (r) => {
    if (resource === 'customers') {
      return {
        avatar: (r.fullName || 'US').slice(0, 2).toUpperCase(),
        primary: r.fullName || 'Customer',
        primarySub: `Referral: ${r.referralCode || 'HZUSER'}`,
        secondary: r.email || '—',
        secondarySub: r.phone || '—',
        metric: (r.roles || ['CUSTOMER']).join(', '),
        metricSub: `${r.preferredCity || 'Hyderabad'} • ${r.isEmailVerified ? 'Email Verified' : 'Pending Verify'}`,
        status: r.status || 'ACTIVE',
      };
    }
    if (resource === 'owners') {
      return {
        avatar: (r.name || 'CL').slice(0, 2).toUpperCase(),
        primary: r.name || 'Client Org',
        primarySub: r.legalName || r.city || 'Owner Organization',
        secondary: r.ownerUser?.fullName || 'Owner Contact',
        secondarySub: `${r.ownerUser?.email || '—'} ${r.ownerUser?.phone ? `• ${r.ownerUser.phone}` : ''}`,
        metric: r.planName || 'Partner Plan',
        metricSub: `${r.city || 'India'} • ${r.propertiesCount ?? 0} properties • ${r.verificationStatus || 'VERIFIED'}`,
        status: r.status || 'ACTIVE',
      };
    }
    if (resource === 'residents') {
      const name = r.resident?.fullName || r.fullName || 'Resident';
      return {
        avatar: name.slice(0, 2).toUpperCase(),
        primary: name,
        primarySub: r.stayNumber || r.residentCode || 'RESIDENT',
        secondary: r.property?.name || 'Property',
        secondarySub: `${r.bed?.bedNumber ? `Bed ${r.bed.bedNumber} • ` : ''}${r.resident?.phone || r.phone || ''}`,
        metric: typeof r.monthlyRentPaise === 'number' ? `${formatINR(r.monthlyRentPaise)}/mo` : r.occupation || 'Active Stay',
        metricSub: `KYC: ${r.kycStatus || r.resident?.kycStatus || 'VERIFIED'}`,
        status: r.status || 'ACTIVE',
      };
    }
    if (resource === 'properties') {
      return {
        avatar: (r.name || 'PR').slice(0, 2).toUpperCase(),
        primary: r.name,
        primarySub: `${r.locality || ''}, ${r.city || ''} • ${r.propertyType || 'HOSTEL'}`,
        secondary: r.organization?.name || 'Owner Org',
        secondarySub: `${r.totalBeds ?? 0} Beds (${r.availableBeds ?? 0} Free) • ${r.isFeatured ? 'Featured' : 'Standard'}`,
        metric: typeof r.startingRentPaise === 'number' ? `${formatINR(r.startingRentPaise)}/mo` : '—',
        metricSub: r.isPublished ? 'Published Live' : 'Unpublished Draft',
        status: r.verificationStatus || (r.isPublished ? 'PUBLISHED' : 'DRAFT'),
      };
    }
    if (resource === 'bookings') {
      const guest = r.residentDetails?.fullName || r.customer?.fullName || 'Guest';
      return {
        avatar: guest.slice(0, 2).toUpperCase(),
        primary: r.bookingNumber || r._id,
        primarySub: `${guest} • ${r.residentDetails?.phone || ''}`,
        secondary: r.property?.name || 'Property',
        secondarySub: `Room ${r.room?.roomNumber || '—'} • Bed ${r.bed?.bedNumber || '—'} • Move-in ${formatDateIN(r.moveInDate)}`,
        metric: formatINR(r.pricing?.monthlyRentPaise),
        metricSub: `Payment: ${r.paymentStatus || 'UNPAID'}`,
        status: r.status || 'PENDING',
      };
    }
    const titleText =
      r.name ||
      r.bookingNumber ||
      r.commissionNumber ||
      r.settlementNumber ||
      r.paymentReference ||
      r.refundReference ||
      r.stayNumber ||
      r.ticketNumber ||
      r.fullName ||
      r.title ||
      r.city ||
      r.action ||
      r._id;
    const subText =
      r.subject ||
      r.email ||
      r.organization?.name ||
      r.property?.name ||
      r.locality ||
      r.resourceType ||
      r.description ||
      '';
    const moneyVal =
      r.netCommissionPaise ??
      r.amountPaise ??
      r.startingRentPaise ??
      r.monthlyRentPaise ??
      r.billingCycles?.monthlyPaise ??
      r.pricing?.monthlyRentPaise;
    const statusVal = r.status || r.verificationStatus || r.moderationStatus || (r.isActive ? 'ACTIVE' : 'RECORDED');
    return {
      avatar: String(titleText || 'HZ').slice(0, 2).toUpperCase(),
      primary: titleText,
      primarySub: r.code || r.category || r.billingCycle || r.actorEmail || '',
      secondary: subText || '—',
      secondarySub: r.user?.fullName || r.actor?.fullName || r.plan?.name || '',
      metric: typeof moneyVal === 'number' ? formatINR(moneyVal) : r.city || r.role || r.rating ? `${r.rating ? `★ ${r.rating}/5` : r.city || r.role}` : '—',
      metricSub: r.comment || r.reference || r.paymentMethod || '',
      status: statusVal,
    };
  };

  const describedRows = allRows.map((r) => ({ raw: r, meta: describeRow(r) }));
  const statuses = ['ALL', ...Array.from(new Set(describedRows.map((x) => x.meta.status).filter(Boolean)))];

  const rows = describedRows.filter(({ raw: r, meta }) => {
    const statusOk = statusFilter === 'ALL' || meta.status === statusFilter;
    if (!statusOk) return false;
    if (!searchText.trim()) return true;
    const needle = searchText.toLowerCase();
    return [
      meta.primary,
      meta.primarySub,
      meta.secondary,
      meta.secondarySub,
      meta.metric,
      meta.metricSub,
      meta.status,
      r.email,
      r.phone,
    ].some((v) => String(v || '').toLowerCase().includes(needle));
  });

  const colHeaders =
    resource === 'customers'
      ? ['User', 'Contact Details', 'Roles & City', 'Status']
      : resource === 'owners'
        ? ['Client Organization', 'Primary Owner', 'Plan & Portfolio', 'Status']
        : resource === 'residents'
          ? ['Resident', 'Property & Bed', 'Monthly Rent & KYC', 'Status']
          : ['Primary Record', 'Details & Organization', 'Amount / Metric', 'Status'];

  const canInspect = ['customers', 'owners', 'residents', 'properties', 'bookings', 'plans'].includes(resource);

  const renderGovernanceActions = (r) => (
    <div className="inline-flex flex-wrap justify-end gap-1.5">
      {canInspect && (
        <button
          type="button"
          onClick={() => setInspectRecord(r)}
          className="px-2.5 py-1 rounded-lg bg-[#EAF9F6] text-[#063B49] hover:bg-[#D1FAE5] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
        >
          <Eye className="w-3 h-3" /> {resource === 'plans' ? 'Edit' : 'Inspect'}
        </button>
      )}
      {resource === 'owners' && (
        <button
          type="button"
          onClick={() =>
            orgMut.mutate({
              id: r._id,
              payload: { status: r.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE' },
            })
          }
          className="px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-50 text-[11px] font-bold cursor-pointer"
        >
          {r.status === 'ACTIVE' ? 'Suspend' : 'Activate'}
        </button>
      )}
      {resource === 'brands' && (
        <button
          type="button"
          onClick={() =>
            brandMut.mutate({
              id: r._id,
              payload: { status: r.status === 'SUSPENDED' ? 'VERIFIED' : 'SUSPENDED' },
            })
          }
          className="px-2.5 py-1 rounded-lg border border-slate-200 text-[11px] font-bold cursor-pointer"
        >
          {r.status === 'SUSPENDED' ? 'Verify Brand' : 'Suspend'}
        </button>
      )}
      {resource === 'properties' && (
        <>
          <button
            type="button"
            onClick={() => propMut.mutate({ id: r._id, payload: { isFeatured: !r.isFeatured } })}
            className="px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-50 text-[11px] font-bold cursor-pointer"
          >
            {r.isFeatured ? 'Unfeature' : 'Feature'}
          </button>
          <button
            type="button"
            onClick={() => propMut.mutate({ id: r._id, payload: { isPublished: !r.isPublished } })}
            className="px-2.5 py-1 rounded-lg bg-[#EAF9F6] text-[#063B49] text-[11px] font-bold cursor-pointer"
          >
            {r.isPublished ? 'Unpublish' : 'Publish'}
          </button>
        </>
      )}
      {resource === 'customers' && (
        <button
          type="button"
          onClick={() =>
            userMut.mutate({ id: r._id, status: r.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE' })
          }
          className="px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-50 text-[11px] font-bold cursor-pointer"
        >
          {r.status === 'ACTIVE' ? 'Suspend' : 'Activate'}
        </button>
      )}
      {resource === 'subscriptions' && (
        <>
          <button
            type="button"
            onClick={() => subMut.mutate({ id: r._id, payload: { sendReminder: true } })}
            className="px-2.5 py-1 rounded-lg bg-[#EAF9F6] text-[#063B49] text-[11px] font-bold cursor-pointer"
          >
            Remind
          </button>
          <button
            type="button"
            onClick={() => subMut.mutate({ id: r._id, payload: { status: r.status === 'EXPIRED' ? 'ACTIVE' : 'EXPIRED' } })}
            className="px-2.5 py-1 rounded-lg border border-slate-200 text-[11px] font-bold cursor-pointer"
          >
            {r.status === 'EXPIRED' ? 'Reactivate' : 'Mark Expired'}
          </button>
        </>
      )}
      {resource === 'commissions' && (
        <>
          {r.status === 'ACCRUED' && (
            <button
              type="button"
              onClick={() => commissionInvoiceMut.mutate(r._id)}
              className="px-2.5 py-1 rounded-lg bg-[#063B49] text-white text-[11px] font-bold cursor-pointer"
            >
              Issue Invoice
            </button>
          )}
          {r.status !== 'SETTLED' && (
            <button
              type="button"
              onClick={() => commMut.mutate({ id: r._id, payload: { status: 'SETTLED' } })}
              className="px-2.5 py-1 rounded-lg bg-[#19B84B] text-white text-[11px] font-bold cursor-pointer"
            >
              Mark Settled
            </button>
          )}
        </>
      )}
      {resource === 'settlements' && r.status !== 'SETTLED' && (
        <button
          type="button"
          onClick={() => settlementMut.mutate({ id: r._id, payload: { status: 'SETTLED' } })}
          className="px-2.5 py-1 rounded-lg bg-[#19B84B] text-white text-[11px] font-bold cursor-pointer"
        >
          Reconcile Settled
        </button>
      )}
      {resource === 'transactions' && r.status !== 'RECONCILED' && (
        <button
          type="button"
          onClick={() => txMut.mutate({ id: r._id, payload: { reconciled: true, status: 'PAID' } })}
          className="px-2.5 py-1 rounded-lg border border-slate-200 text-[11px] font-bold cursor-pointer"
        >
          Verify Record
        </button>
      )}
      {resource === 'refunds' && r.status === 'REQUESTED' && (
        <>
          <button
            type="button"
            onClick={() => refundMut.mutate({ id: r._id, decision: 'APPROVE' })}
            className="px-2.5 py-1 rounded-lg bg-[#19B84B] text-white text-[11px] font-bold cursor-pointer"
          >
            Approve
          </button>
          <button
            type="button"
            onClick={() => refundMut.mutate({ id: r._id, decision: 'REJECT' })}
            className="px-2.5 py-1 rounded-lg bg-rose-50 text-[#DC2626] text-[11px] font-bold cursor-pointer"
          >
            Reject
          </button>
        </>
      )}
      {['offers', 'banners', 'locations', 'categories', 'amenities'].includes(resource) && (
        <button
          type="button"
          onClick={() => catalogMut.mutate({ kind: resource, id: r._id, payload: { isActive: !r.isActive } })}
          className="px-2.5 py-1 rounded-lg border border-slate-200 text-[11px] font-bold cursor-pointer"
        >
          {r.isActive === false ? 'Activate' : 'Deactivate'}
        </button>
      )}
      {resource === 'reviews' && (
        <button
          type="button"
          onClick={() =>
            reviewMut.mutate({
              id: r._id,
              moderationStatus: r.moderationStatus === 'APPROVED' ? 'HIDDEN' : 'APPROVED',
            })
          }
          className="px-2.5 py-1 rounded-lg border border-slate-200 text-[11px] font-bold cursor-pointer"
        >
          {r.moderationStatus === 'APPROVED' ? 'Hide' : 'Approve'}
        </button>
      )}
      {resource === 'support' && (
        <>
          <select
            aria-label="Priority"
            value={r.priority || 'MEDIUM'}
            onChange={(e) => ticketMut.mutate({ id: r._id, priority: e.target.value })}
            className="px-2 py-1 rounded-lg border border-slate-200 text-[11px] font-bold"
          >
            {['LOW', 'MEDIUM', 'HIGH', 'URGENT'].map((pr) => (
              <option key={pr} value={pr}>{pr}</option>
            ))}
          </select>
          {r.status !== 'RESOLVED' && (
            <button
              type="button"
              onClick={() => ticketMut.mutate({ id: r._id, status: 'RESOLVED' })}
              className="px-2.5 py-1 rounded-lg bg-[#19B84B] text-white text-[11px] font-bold cursor-pointer"
            >
              Resolve
            </button>
          )}
        </>
      )}
    </div>
  );

  const supportsQuickAdd = ['plans', 'settlements', 'locations', 'categories', 'amenities', 'banners', 'offers'].includes(resource);

  const activeCount = describedRows.filter((x) =>
    ['ACTIVE', 'VERIFIED', 'APPROVED', 'CHECKED_IN', 'PAID', 'SETTLED', 'PUBLISHED'].includes(x.meta.status)
  ).length;
  const pendingCount = describedRows.filter((x) =>
    ['PENDING', 'PENDING_APPROVAL', 'REQUESTED', 'OPEN', 'TRIAL', 'ACCRUED'].includes(x.meta.status)
  ).length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-extrabold text-[#101820]">{title}</h1>
          <p className="text-xs text-[#64748B]">{rows.length} of {allRows.length} records displayed</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <a href={adminService.getExportUrl(resource, 'csv')} target="_blank" rel="noreferrer" className="px-3 py-1.5 rounded-lg bg-[#EAF9F6] text-[#063B49] text-xs font-bold inline-flex items-center gap-1">
            <Download className="w-3.5 h-3.5" /> CSV
          </a>
          <a href={adminService.getExportUrl(resource, 'xlsx')} target="_blank" rel="noreferrer" className="px-3 py-1.5 rounded-lg bg-[#063B49] text-white text-xs font-bold inline-flex items-center gap-1">
            <Download className="w-3.5 h-3.5" /> Excel
          </a>
        </div>
      </div>

      {/* Record Summary Strip */}
      <div className="grid grid-cols-3 gap-3">
        <div className="hz-card p-3.5">
          <div className="text-[11px] font-semibold text-[#64748B]">Total Records</div>
          <div className="font-heading text-lg sm:text-xl font-extrabold text-[#101820]">{allRows.length}</div>
        </div>
        <div className="hz-card p-3.5">
          <div className="text-[11px] font-semibold text-[#64748B]">Active / Verified</div>
          <div className="font-heading text-lg sm:text-xl font-extrabold text-[#19B84B]">{activeCount}</div>
        </div>
        <div className="hz-card p-3.5">
          <div className="text-[11px] font-semibold text-[#64748B]">Pending / Review</div>
          <div className="font-heading text-lg sm:text-xl font-extrabold text-amber-600">{pendingCount}</div>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="hz-card p-3.5 flex flex-wrap items-center justify-between gap-2.5">
        <input
          type="search"
          placeholder={`Search ${title.toLowerCase()}...`}
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
          className="flex-1 min-w-[200px] max-w-md px-3.5 py-2 rounded-xl border border-slate-200 bg-[#F7FAFC] text-xs"
        />
        <div className="flex flex-wrap gap-1.5">
          {statuses.slice(0, 6).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1 rounded-full text-[11px] font-bold cursor-pointer ${
                statusFilter === st ? 'bg-[#063B49] text-white' : 'bg-[#F7FAFC] text-[#64748B] border border-slate-200'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {supportsQuickAdd && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            quickCreateMut.mutate();
          }}
          className="hz-card p-4 grid grid-cols-1 sm:grid-cols-4 gap-2.5 text-xs"
        >
          <input
            required
            placeholder={
              resource === 'settlements'
                ? 'Organization Name'
                : resource === 'locations'
                  ? 'City (e.g. Chennai)'
                  : 'Title / Name'
            }
            value={quickTitle}
            onChange={(e) => setQuickTitle(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-200"
          />
          <input
            placeholder={
              resource === 'settlements'
                ? 'UTR / Bank Reference'
                : resource === 'locations'
                  ? 'Locality (e.g. OMR)'
                  : 'Code / Subtitle'
            }
            value={quickMeta}
            onChange={(e) => setQuickMeta(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-200"
          />
          {['plans', 'settlements'].includes(resource) ? (
            <input
              type="number"
              placeholder={resource === 'plans' ? 'Monthly Price (INR)' : 'Settlement Amount (INR)'}
              value={quickNumber}
              onChange={(e) => setQuickNumber(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200"
            />
          ) : (
            <div className="hidden sm:flex items-center text-[#64748B] px-2">Catalog entry</div>
          )}
          <button type="submit" className="px-4 py-2 rounded-xl hz-primary-gradient text-white font-bold cursor-pointer">
            + Add New
          </button>
        </form>
      )}

      {/* Desktop Structured Records Table */}
      <div className="hidden md:block hz-card overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 border-b border-slate-200 text-[#64748B] uppercase">
            <tr>
              <th className="p-3.5">{colHeaders[0]}</th>
              <th className="p-3.5">{colHeaders[1]}</th>
              <th className="p-3.5">{colHeaders[2]}</th>
              <th className="p-3.5">{colHeaders[3]}</th>
              <th className="p-3.5">Date</th>
              <th className="p-3.5 text-right">Governance</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map(({ raw: r, meta }) => (
              <tr key={r._id} className="hover:bg-slate-50/70">
                <td className="p-3.5">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-full bg-[#EAF9F6] text-[#007F80] font-bold flex items-center justify-center shrink-0">
                      {meta.avatar}
                    </div>
                    <div>
                      <div className="font-bold text-[#063B49]">{meta.primary}</div>
                      {meta.primarySub && <div className="text-[11px] text-[#64748B]">{meta.primarySub}</div>}
                    </div>
                  </div>
                </td>
                <td className="p-3.5 max-w-[260px]">
                  <div className="font-semibold text-[#101820] truncate">{meta.secondary}</div>
                  {meta.secondarySub && <div className="text-[11px] text-[#64748B] truncate">{meta.secondarySub}</div>}
                </td>
                <td className="p-3.5">
                  <div className="font-bold text-[#19B84B]">{meta.metric}</div>
                  {meta.metricSub && <div className="text-[11px] text-[#64748B] truncate max-w-[220px]">{meta.metricSub}</div>}
                </td>
                <td className="p-3.5">
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                      ['ACTIVE', 'VERIFIED', 'APPROVED', 'CHECKED_IN', 'PAID', 'SETTLED', 'PUBLISHED'].includes(meta.status)
                        ? 'bg-[#DCFCE7] text-[#15803D]'
                        : 'bg-[#EAF9F6] text-[#063B49]'
                    }`}
                  >
                    {meta.status}
                  </span>
                </td>
                <td className="p-3.5 text-[#64748B] whitespace-nowrap">{formatDateIN(r.createdAt)}</td>
                <td className="p-3.5 text-right whitespace-nowrap">{renderGovernanceActions(r)}</td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={6} className="p-6 text-center text-[#64748B]">
                  No records match this filter.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Mobile Card List View */}
      <div className="md:hidden space-y-3">
        {rows.map(({ raw: r, meta }) => (
          <div key={r._id} className="hz-card p-4 space-y-2.5 text-xs">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-full bg-[#EAF9F6] text-[#007F80] font-bold flex items-center justify-center shrink-0">
                  {meta.avatar}
                </div>
                <div className="min-w-0">
                  <div className="font-bold text-sm text-[#063B49] truncate">{meta.primary}</div>
                  {meta.primarySub && <div className="text-[11px] text-[#64748B] truncate">{meta.primarySub}</div>}
                </div>
              </div>
              <span className="px-2.5 py-0.5 rounded-full bg-[#EAF9F6] text-[#063B49] text-[10px] font-bold shrink-0">
                {meta.status}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100">
              <div>
                <div className="text-[10px] text-[#64748B] uppercase">Contact / Entity</div>
                <div className="font-semibold text-[#101820] truncate">{meta.secondary}</div>
                {meta.secondarySub && <div className="text-[11px] text-[#64748B] truncate">{meta.secondarySub}</div>}
              </div>
              <div className="text-right">
                <div className="text-[10px] text-[#64748B] uppercase">Metric</div>
                <div className="font-bold text-[#19B84B]">{meta.metric}</div>
                {meta.metricSub && <div className="text-[11px] text-[#64748B] truncate">{meta.metricSub}</div>}
              </div>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-slate-100">
              <span className="text-[11px] text-[#64748B]">{formatDateIN(r.createdAt)}</span>
              {renderGovernanceActions(r)}
            </div>
          </div>
        ))}
        {rows.length === 0 && (
          <div className="hz-card p-6 text-center text-xs text-[#64748B]">
            No records match this filter.
          </div>
        )}
      </div>

      {inspectRecord && (
        <AdminGovernanceModal
          resource={resource}
          record={inspectRecord}
          onClose={() => setInspectRecord(null)}
        />
      )}
    </div>
  );
}
