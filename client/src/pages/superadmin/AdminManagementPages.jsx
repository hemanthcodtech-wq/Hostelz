import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Download, ShieldCheck, X } from 'lucide-react';
import { toast } from 'sonner';
import { adminService } from '../../services/admin.service';
import { PageSkeleton } from '../../components/common/StateFeedback';
import { formatDateIN, formatINR, getErrorMessage } from '../../utils/format';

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

  if (q.isLoading) return <PageSkeleton rows={3} />;
  const team = q.data?.team || [];

  return (
    <div className="space-y-5">
      <h1 className="font-heading text-2xl font-extrabold text-[#101820]">Hostelzzz Internal Team</h1>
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
          <div key={m._id} className="hz-card p-4 text-xs space-y-1">
            <div className="font-bold text-[#007F80]">{m.roles?.join(', ')}</div>
            <div className="font-heading font-bold text-base text-[#101820]">{m.fullName}</div>
            <div className="text-[#64748B]">{m.email} • {m.phone}</div>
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

  const saveMut = useMutation({
    mutationFn: adminService.upsertSetting,
    onSuccess: () => {
      toast.success('Platform setting saved!');
      queryClient.invalidateQueries({ queryKey: ['admin', 'settings'] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  if (q.isLoading) return <PageSkeleton rows={3} />;
  const items = q.data?.items || [];

  return (
    <div className="space-y-5">
      <h1 className="font-heading text-2xl font-extrabold text-[#101820] flex items-center gap-2">
        <ShieldCheck className="w-6 h-6 text-[#19B84B]" /> Platform Settings & Business Rules
      </h1>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          const parsedVal = value === 'true' ? true : value === 'false' ? false : !Number.isNaN(Number(value)) ? Number(value) : value;
          saveMut.mutate({ key, value: parsedVal, category: 'GENERAL' });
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
          <div key={s._id} className="p-4 flex items-center justify-between text-xs">
            <div>
              <div className="font-mono font-bold text-[#063B49]">{s.key}</div>
              <div className="text-[#64748B]">{s.description || s.category}</div>
            </div>
            <span className="px-3 py-1 rounded-full bg-[#EAF9F6] font-bold text-[#007F80]">{String(s.value)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function AdminResourceExplorerPage({ resource, title }) {
  const queryClient = useQueryClient();
  const q = useQuery({
    queryKey: ['admin', 'resource', resource],
    queryFn: () => adminService.listResource(resource),
  });

  const propMut = useMutation({
    mutationFn: ({ id, payload }) => adminService.updateProperty(id, payload),
    onSuccess: () => {
      toast.success('Property updated');
      queryClient.invalidateQueries({ queryKey: ['admin', 'resource', resource] });
    },
  });

  const refundMut = useMutation({
    mutationFn: ({ id, decision }) => adminService.decideRefund(id, decision),
    onSuccess: () => {
      toast.success('Refund updated');
      queryClient.invalidateQueries({ queryKey: ['admin', 'resource', resource] });
    },
  });

  const userMut = useMutation({
    mutationFn: ({ id, status }) => adminService.updateUserStatus(id, status),
    onSuccess: () => {
      toast.success('User status updated');
      queryClient.invalidateQueries({ queryKey: ['admin', 'resource', resource] });
    },
  });

  if (q.isLoading) return <PageSkeleton rows={4} />;

  const raw = q.data?.items;
  const rows = Array.isArray(raw) ? raw : raw?.offers || [];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-heading text-2xl font-extrabold text-[#101820]">{title}</h1>
        <div className="flex gap-2">
          <a href={adminService.getExportUrl(resource, 'csv')} target="_blank" rel="noreferrer" className="px-3 py-1.5 rounded-lg bg-[#EAF9F6] text-[#063B49] text-xs font-bold inline-flex items-center gap-1">
            <Download className="w-3.5 h-3.5" /> CSV
          </a>
          <a href={adminService.getExportUrl(resource, 'xlsx')} target="_blank" rel="noreferrer" className="px-3 py-1.5 rounded-lg bg-[#063B49] text-white text-xs font-bold inline-flex items-center gap-1">
            <Download className="w-3.5 h-3.5" /> Excel
          </a>
        </div>
      </div>

      <div className="hz-card overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 border-b border-slate-200 text-[#64748B] uppercase">
            <tr>
              <th className="p-3.5">Primary Identifier</th>
              <th className="p-3.5">Details</th>
              <th className="p-3.5">Amount / Metric</th>
              <th className="p-3.5">Status</th>
              <th className="p-3.5">Date</th>
              <th className="p-3.5 text-right">Governance</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((r) => {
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
              const statusVal = r.status || r.verificationStatus || r.moderationStatus || (r.isActive ? 'ACTIVE' : '—');

              return (
                <tr key={r._id} className="hover:bg-slate-50/70">
                  <td className="p-3.5 font-bold text-[#063B49]">{titleText}</td>
                  <td className="p-3.5 text-[#64748B] max-w-[260px] truncate">{subText}</td>
                  <td className="p-3.5 font-bold text-[#19B84B]">
                    {typeof moneyVal === 'number' ? formatINR(moneyVal) : r.city || r.role || '—'}
                  </td>
                  <td className="p-3.5">
                    <span className="px-2.5 py-0.5 rounded-full bg-[#EAF9F6] text-[#063B49] font-bold">{statusVal}</span>
                  </td>
                  <td className="p-3.5 text-[#64748B]">{formatDateIN(r.createdAt)}</td>
                  <td className="p-3.5 text-right space-x-1.5">
                    {resource === 'properties' && (
                      <button
                        type="button"
                        onClick={() => propMut.mutate({ id: r._id, payload: { isFeatured: !r.isFeatured } })}
                        className="px-2.5 py-1 rounded-lg border text-[11px] font-bold cursor-pointer"
                      >
                        {r.isFeatured ? 'Unfeature' : 'Feature'}
                      </button>
                    )}
                    {resource === 'customers' && (
                      <button
                        type="button"
                        onClick={() =>
                          userMut.mutate({ id: r._id, status: r.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE' })
                        }
                        className="px-2.5 py-1 rounded-lg border text-[11px] font-bold cursor-pointer"
                      >
                        {r.status === 'ACTIVE' ? 'Suspend' : 'Activate'}
                      </button>
                    )}
                    {resource === 'refunds' && r.status === 'REQUESTED' && (
                      <button
                        type="button"
                        onClick={() => refundMut.mutate({ id: r._id, decision: 'APPROVE' })}
                        className="px-2.5 py-1 rounded-lg bg-[#19B84B] text-white text-[11px] font-bold cursor-pointer"
                      >
                        Process Refund
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
            {rows.length === 0 && (
              <tr>
                <td colSpan={6} className="p-6 text-center text-[#64748B]">
                  No records in this module yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
