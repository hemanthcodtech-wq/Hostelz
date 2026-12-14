import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Bell,
  FileText,
  Lock,
  MessageSquareWarning,
  Send,
  ShieldAlert,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import { toast } from 'sonner';
import { adminService } from '../../services/admin.service';
import { PageSkeleton } from '../../components/common/StateFeedback';
import { formatDateIN } from '../../utils/format';

export function AdminCommunityModerationPage() {
  const queryClient = useQueryClient();
  const q = useQuery({ queryKey: ['admin', 'moderation'], queryFn: adminService.listModerationReports });

  const actMut = useMutation({
    mutationFn: ({ id, payload }) => adminService.decideModerationReport(id, payload),
    onSuccess: () => {
      toast.success('Moderation action logged');
      queryClient.invalidateQueries({ queryKey: ['admin', 'moderation'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'resource', 'customers'] });
    },
  });

  if (q.isLoading) return <PageSkeleton rows={3} />;
  const reports = q.data?.reports || [];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-heading text-2xl font-extrabold text-[#101820] flex items-center gap-2">
          <MessageSquareWarning className="w-6 h-6 text-rose-500" /> Community Moderation
        </h1>
        <p className="text-xs text-[#64748B]">Review flagged resident community misuse reports & restrict violating accounts</p>
      </div>

      <div className="p-4 rounded-2xl bg-[#EAF9F6] border border-[#00CFC1]/40 flex items-center gap-2.5 text-xs text-[#063B49]">
        <Lock className="w-4 h-4 text-[#007F80] shrink-0" />
        <span>
          <strong>Privacy Safeguard:</strong> Unflagged private peer-to-peer messages remain protected from unauthorized admin inspection. Only explicitly reported incidents appear here.
        </span>
      </div>

      <div className="space-y-3">
        {reports.map((rep) => (
          <div key={rep._id} className="hz-card p-4 flex flex-wrap items-center justify-between gap-4 text-xs">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded-full bg-rose-50 text-[#DC2626] font-bold text-[10px]">{rep.category}</span>
                <span className="font-bold text-[#063B49]">{rep.reportedUserName}</span>
                <span className="text-[#64748B]">• {rep.propertyName}</span>
              </div>
              <div className="text-[#101820]">{rep.reason}</div>
              <div className="text-[11px] text-[#64748B]">
                Reported by {rep.reporterName} on {formatDateIN(rep.createdAt)} • Status: <strong>{rep.status}</strong>
              </div>
            </div>

            {rep.status === 'OPEN' && (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => actMut.mutate({ id: rep._id, payload: { status: 'DISMISSED' } })}
                  className="px-3 py-1.5 rounded-xl border border-slate-200 font-bold cursor-pointer"
                >
                  Dismiss
                </button>
                <button
                  type="button"
                  onClick={() => actMut.mutate({ id: rep._id, payload: { status: 'SUSPENDED', suspendAccount: true } })}
                  className="px-3 py-1.5 rounded-xl bg-[#DC2626] text-white font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <ShieldAlert className="w-3.5 h-3.5" /> Suspend User Account
                </button>
              </div>
            )}
          </div>
        ))}
        {reports.length === 0 && (
          <div className="hz-card p-6 text-center text-xs text-[#64748B]">No flagged community reports.</div>
        )}
      </div>
    </div>
  );
}

export function AdminOwnerLeadsPage() {
  const queryClient = useQueryClient();
  const q = useQuery({ queryKey: ['admin', 'leads'], queryFn: adminService.listLeads });
  const [form, setForm] = useState({
    name: '',
    organizationName: '',
    email: '',
    phone: '',
    city: 'Hyderabad',
    propertyCount: 2,
    totalBedsEstimate: 80,
  });

  const createMut = useMutation({
    mutationFn: adminService.createLead,
    onSuccess: () => {
      toast.success('Owner lead created in onboarding pipeline!');
      setForm({ name: '', organizationName: '', email: '', phone: '', city: 'Hyderabad', propertyCount: 2, totalBedsEstimate: 80 });
      queryClient.invalidateQueries({ queryKey: ['admin', 'leads'] });
    },
  });

  const updateMut = useMutation({
    mutationFn: ({ id, payload }) => adminService.updateLead(id, payload),
    onSuccess: () => {
      toast.success('Lead onboarding status updated');
      queryClient.invalidateQueries({ queryKey: ['admin', 'leads'] });
    },
  });

  if (q.isLoading) return <PageSkeleton rows={4} />;
  const { leads = [], team = [] } = q.data || {};

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-heading text-2xl font-extrabold text-[#101820] flex items-center gap-2">
          <UserPlus className="w-6 h-6 text-[#007F80]" /> Owner Leads & Onboarding Pipeline
        </h1>
        <p className="text-xs text-[#64748B]">Track sales prospects, assign executives & monitor property readiness & verification</p>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          createMut.mutate(form);
        }}
        className="hz-card p-4 grid grid-cols-1 sm:grid-cols-6 gap-2.5 text-xs"
      >
        <input required placeholder="Contact Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-200" />
        <input required placeholder="Organization" value={form.organizationName} onChange={(e) => setForm({ ...form, organizationName: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-200" />
        <input required type="email" placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-200" />
        <input required placeholder="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-200" />
        <input required placeholder="City" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-200" />
        <button type="submit" className="px-4 py-2 rounded-xl hz-primary-gradient text-white font-bold cursor-pointer">
          + Add Lead
        </button>
      </form>

      <div className="space-y-3">
        {leads.map((l) => (
          <div key={l._id} className="hz-card p-4 flex flex-wrap items-center justify-between gap-4 text-xs">
            <div>
              <div className="font-bold text-sm text-[#063B49]">{l.organizationName || l.name}</div>
              <div className="text-[#64748B]">
                {l.name} • {l.email} • {l.phone} • {l.city} ({l.propertyCount} props, ~{l.totalBedsEstimate} beds)
              </div>
              {l.notes && <div className="text-[11px] text-[#007F80] mt-1">{l.notes}</div>}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Assigned Executive"
                value={l.assignedTo || ''}
                onChange={(e) => updateMut.mutate({ id: l._id, payload: { assignedTo: e.target.value } })}
                className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white font-semibold"
              >
                <option value="">Unassigned</option>
                {team.map((t) => (
                  <option key={t._id} value={t._id}>{t.fullName}</option>
                ))}
              </select>

              <select
                aria-label="Onboarding Stage"
                value={l.stage || 'NEW'}
                onChange={(e) => updateMut.mutate({ id: l._id, payload: { stage: e.target.value } })}
                className="px-3 py-1.5 rounded-xl bg-[#EAF9F6] text-[#063B49] font-bold border border-[#00CFC1]/40"
              >
                {['NEW', 'CONTACTED', 'DOCS_PENDING', 'VERIFIED', 'LIVE'].map((st) => (
                  <option key={st} value={st}>{st}</option>
                ))}
              </select>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function AdminNotificationsPage() {
  const queryClient = useQueryClient();
  const q = useQuery({ queryKey: ['admin', 'notifications-hub'], queryFn: adminService.listNotificationsHub });
  const [form, setForm] = useState({ title: '', audience: 'ALL', channel: 'IN_APP', body: '' });

  const sendMut = useMutation({
    mutationFn: adminService.sendBroadcastNotification,
    onSuccess: () => {
      toast.success('Notification dispatched & logged!');
      setForm({ title: '', audience: 'ALL', channel: 'IN_APP', body: '' });
      queryClient.invalidateQueries({ queryKey: ['admin', 'notifications-hub'] });
    },
  });

  if (q.isLoading) return <PageSkeleton rows={3} />;
  const { templates = [], history = [] } = q.data || {};

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-2xl font-extrabold text-[#101820] flex items-center gap-2">
          <Bell className="w-6 h-6 text-[#19B84B]" /> Notifications & Broadcast Center
        </h1>
        <p className="text-xs text-[#64748B]">Send announcements, renewal reminders & manage reusable notification templates</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMut.mutate(form);
          }}
          className="lg:col-span-7 hz-card p-5 space-y-3 text-xs"
        >
          <h2 className="font-heading font-bold text-base text-[#063B49]">Compose Broadcast</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <select value={form.audience} onChange={(e) => setForm({ ...form, audience: e.target.value })} className="px-3 py-2.5 rounded-xl border border-slate-200 font-semibold">
              <option value="ALL">All Customers & Owners</option>
              <option value="CUSTOMERS">Customers Only</option>
              <option value="RESIDENTS">Active Residents Only</option>
              <option value="OWNERS">Property Owners Only</option>
            </select>
            <select value={form.channel} onChange={(e) => setForm({ ...form, channel: e.target.value })} className="px-3 py-2.5 rounded-xl border border-slate-200 font-semibold">
              <option value="IN_APP">In-App Banner & Bell</option>
              <option value="PUSH">Mobile Push Notification</option>
            </select>
          </div>
          <input required placeholder="Notification Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200" />
          <textarea required rows={3} placeholder="Notification message..." value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} className="w-full p-3.5 rounded-xl border border-slate-200" />
          <button type="submit" className="px-5 py-2.5 rounded-xl hz-primary-gradient text-white font-bold inline-flex items-center gap-1.5 cursor-pointer">
            <Send className="w-3.5 h-3.5" /> Dispatch Notification
          </button>
        </form>

        <div className="lg:col-span-5 hz-card p-5 space-y-3 text-xs">
          <h2 className="font-heading font-bold text-base text-[#063B49]">Templates</h2>
          {templates.map((tpl) => (
            <div key={tpl._id} className="p-3 rounded-xl bg-[#F7FAFC] border border-slate-100 space-y-1">
              <div className="flex items-center justify-between">
                <span className="font-bold text-[#063B49]">{tpl.name}</span>
                <button
                  type="button"
                  onClick={() => setForm({ title: tpl.subject, audience: tpl.audience, channel: tpl.channel, body: tpl.body })}
                  className="text-[11px] font-bold text-[#007F80] hover:underline cursor-pointer"
                >
                  Apply Template
                </button>
              </div>
              <div className="text-[#64748B]">{tpl.body}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="hz-card p-5 space-y-2.5 text-xs">
        <h2 className="font-heading font-bold text-base text-[#101820]">Dispatch History</h2>
        {history.map((h) => (
          <div key={h._id} className="p-3 rounded-xl bg-slate-50 flex items-center justify-between">
            <div>
              <div className="font-bold text-[#063B49]">{h.title}</div>
              <div className="text-[#64748B]">{h.audience} • {h.channel} ({h.recipientCount} recipients)</div>
            </div>
            <div className="text-right">
              <span className="px-2 py-0.5 rounded-full bg-[#DCFCE7] text-[#15803D] font-bold">{h.status}</span>
              <div className="text-[10px] text-[#64748B] mt-0.5">{formatDateIN(h.createdAt)}</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function AdminContentCmsPage() {
  const queryClient = useQueryClient();
  const q = useQuery({ queryKey: ['admin', 'content-cms'], queryFn: adminService.listContentPages });
  const [editing, setEditing] = useState(null);

  const saveMut = useMutation({
    mutationFn: ({ id, payload }) => adminService.updateContentPage(id, payload),
    onSuccess: () => {
      toast.success('Policy / CMS content updated!');
      setEditing(null);
      queryClient.invalidateQueries({ queryKey: ['admin', 'content-cms'] });
    },
  });

  if (q.isLoading) return <PageSkeleton rows={3} />;
  const pages = q.data?.pages || [];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-heading text-2xl font-extrabold text-[#101820] flex items-center gap-2">
          <FileText className="w-6 h-6 text-[#007F80]" /> CMS Content, FAQs & Legal Policies
        </h1>
        <p className="text-xs text-[#64748B]">Publish or update FAQs, Help guides, Terms, Privacy & Cancellation policy summaries</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {pages.map((p) => (
          <div key={p._id} className="hz-card p-5 space-y-3 text-xs">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="font-heading font-bold text-base text-[#063B49]">{p.title}</div>
                <div className="text-[11px] text-[#64748B]">Updated {formatDateIN(p.updatedAt)}</div>
              </div>
              <span className={`px-2.5 py-0.5 rounded-full font-bold ${p.status === 'PUBLISHED' ? 'bg-[#DCFCE7] text-[#15803D]' : 'bg-slate-100 text-slate-600'}`}>
                {p.status}
              </span>
            </div>

            {editing?._id === p._id ? (
              <div className="space-y-2">
                <textarea rows={3} value={editing.summary} onChange={(e) => setEditing({ ...editing, summary: e.target.value })} className="w-full p-2.5 rounded-xl border border-slate-200" />
                <div className="flex gap-2">
                  <button type="button" onClick={() => saveMut.mutate({ id: p._id, payload: { summary: editing.summary } })} className="px-3 py-1.5 rounded-lg bg-[#19B84B] text-white font-bold cursor-pointer">Save</button>
                  <button type="button" onClick={() => setEditing(null)} className="px-3 py-1.5 rounded-lg border font-bold cursor-pointer">Cancel</button>
                </div>
              </div>
            ) : (
              <>
                <p className="text-[#64748B] leading-relaxed">{p.summary}</p>
                <div className="flex gap-2 pt-1">
                  <button type="button" onClick={() => setEditing(p)} className="px-3 py-1.5 rounded-lg bg-[#EAF9F6] text-[#063B49] font-bold cursor-pointer">
                    Edit Content
                  </button>
                  <button
                    type="button"
                    onClick={() => saveMut.mutate({ id: p._id, payload: { status: p.status === 'PUBLISHED' ? 'DRAFT' : 'PUBLISHED' } })}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 font-bold cursor-pointer"
                  >
                    {p.status === 'PUBLISHED' ? 'Unpublish' : 'Publish'}
                  </button>
                </div>
              </>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

export function AdminRolesPermissionsPage() {
  const queryClient = useQueryClient();
  const q = useQuery({ queryKey: ['admin', 'roles'], queryFn: adminService.listRoles });
  const [newRole, setNewRole] = useState({ label: '', code: '', description: '' });

  const saveMut = useMutation({
    mutationFn: adminService.upsertRole,
    onSuccess: () => {
      toast.success('Role & access permissions updated!');
      setNewRole({ label: '', code: '', description: '' });
      queryClient.invalidateQueries({ queryKey: ['admin', 'roles'] });
    },
  });

  if (q.isLoading) return <PageSkeleton rows={4} />;
  const roles = q.data?.roles || [];

  const togglePerm = (role, key) => {
    saveMut.mutate({
      ...role,
      permissions: { ...role.permissions, [key]: !role.permissions?.[key] },
    });
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-heading text-2xl font-extrabold text-[#101820] flex items-center gap-2">
          <ShieldCheck className="w-6 h-6 text-[#19B84B]" /> Roles & Permissions Matrix
        </h1>
        <p className="text-xs text-[#64748B]">Configure page-wise CRUD permissions, approvals, financial access & resident PII safeguards</p>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          saveMut.mutate({
            label: newRole.label,
            code: (newRole.code || newRole.label).toUpperCase().replace(/[^A-Z0-9_]/g, '_'),
            description: newRole.description,
            financialAccess: false,
            restrictResidentPii: true,
            permissions: { view: true, create: false, edit: false, delete: false, approve: false },
          });
        }}
        className="hz-card p-4 grid grid-cols-1 sm:grid-cols-4 gap-2.5 text-xs"
      >
        <input required placeholder="Custom Role Title" value={newRole.label} onChange={(e) => setNewRole({ ...newRole, label: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-200" />
        <input placeholder="Role Code (e.g. AUDITOR)" value={newRole.code} onChange={(e) => setNewRole({ ...newRole, code: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-200 font-mono" />
        <input required placeholder="Scope Description" value={newRole.description} onChange={(e) => setNewRole({ ...newRole, description: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-200" />
        <button type="submit" className="px-4 py-2 rounded-xl hz-primary-gradient text-white font-bold cursor-pointer">
          + Create Custom Role
        </button>
      </form>

      <div className="hz-card overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 border-b border-slate-200 text-[#64748B] uppercase">
            <tr>
              <th className="p-3.5">Role</th>
              <th className="p-3.5 text-center">View</th>
              <th className="p-3.5 text-center">Create</th>
              <th className="p-3.5 text-center">Edit</th>
              <th className="p-3.5 text-center">Approve</th>
              <th className="p-3.5 text-center">Finance Access</th>
              <th className="p-3.5 text-center">Mask Resident PII</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {roles.map((role) => (
              <tr key={role._id}>
                <td className="p-3.5">
                  <div className="font-bold text-[#063B49]">{role.label}</div>
                  <div className="text-[11px] text-[#64748B]">{role.description}</div>
                </td>
                {['view', 'create', 'edit', 'approve'].map((permKey) => (
                  <td key={permKey} className="p-3.5 text-center">
                    <input
                      type="checkbox"
                      checked={Boolean(role.permissions?.[permKey])}
                      onChange={() => togglePerm(role, permKey)}
                      className="w-4 h-4 accent-[#19B84B] cursor-pointer"
                    />
                  </td>
                ))}
                <td className="p-3.5 text-center">
                  <input
                    type="checkbox"
                    checked={Boolean(role.financialAccess)}
                    onChange={() => saveMut.mutate({ ...role, financialAccess: !role.financialAccess })}
                    className="w-4 h-4 accent-[#007F80] cursor-pointer"
                  />
                </td>
                <td className="p-3.5 text-center">
                  <input
                    type="checkbox"
                    checked={Boolean(role.restrictResidentPii)}
                    onChange={() => saveMut.mutate({ ...role, restrictResidentPii: !role.restrictResidentPii })}
                    className="w-4 h-4 accent-[#063B49] cursor-pointer"
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
