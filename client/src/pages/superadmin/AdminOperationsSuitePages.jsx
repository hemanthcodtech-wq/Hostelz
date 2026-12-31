import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Bell,
  FileText,
  Lock,
  MessageSquareWarning,
  Phone,
  Plus,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  Star,
  UserPlus,
} from 'lucide-react';
import { toast } from 'sonner';
import { adminService } from '../../services/admin.service';
import { PageSkeleton } from '../../components/common/StateFeedback';
import {
  AdminConfirmDialog,
  AdminFilterChips,
  AdminSegmentedTabs,
  AdminSheet,
  AdminStatusBadge,
} from '../../components/superadmin/SuperAdminStitchUI';
import { formatDateIN, getErrorMessage } from '../../utils/format';

/* ============================================================
   SA-MOD-01 — COMMUNITY MODERATION (/admin/community-moderation)
   ============================================================ */
export function AdminCommunityModerationPage() {
  const queryClient = useQueryClient();
  const [chip, setChip] = useState('OPEN');
  const [reportersSheet, setReportersSheet] = useState(null);
  const [confirmSuspend, setConfirmSuspend] = useState(null);

  const q = useQuery({ queryKey: ['admin', 'moderation'], queryFn: adminService.listModerationReports });

  const actMut = useMutation({
    mutationFn: ({ id, payload }) => adminService.decideModerationReport(id, payload),
    onSuccess: () => {
      toast.success('Moderation action logged');
      setConfirmSuspend(null);
      queryClient.invalidateQueries({ queryKey: ['admin', 'moderation'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'resource', 'customers'] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  if (q.isLoading) return <PageSkeleton rows={3} />;
  const reports = q.data?.reports || [];
  const filtered = reports.filter((r) => chip === 'all' || r.status === chip);

  return (
    <div className="space-y-4">
      <div className="hidden md:block">
        <h1 className="font-heading text-2xl font-semibold text-[#06281F] flex items-center gap-2">
          <MessageSquareWarning className="w-5 h-5 text-[#B42318]" /> Community moderation
        </h1>
        <p className="text-xs text-[#52655F] mt-0.5">Review reported community incidents and enforce safety guidelines.</p>
      </div>

      <div className="p-3.5 rounded-xl bg-[#E6F7F2] border border-[#D2E7DF] flex items-center gap-2.5 text-xs text-[#06281F]">
        <Lock className="w-4 h-4 text-[#008B80] shrink-0" />
        <span>Only messages explicitly reported by users appear here. Private chats stay protected.</span>
      </div>

      <AdminFilterChips
        ariaLabel="Filter moderation reports"
        activeKey={chip}
        onChange={setChip}
        items={[
          { key: 'all', label: 'All', count: reports.length },
          { key: 'OPEN', label: 'Open' },
          { key: 'REVIEWED', label: 'Reviewed' },
          { key: 'ACTION_TAKEN', label: 'Action taken' },
          { key: 'DISMISSED', label: 'Dismissed' },
        ]}
      />

      <div className="space-y-3">
        {filtered.map((rep) => (
          <article key={rep._id} className="bg-white border border-[#DEE5E1] rounded-2xl p-4 flex flex-col gap-3 text-xs">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <AdminStatusBadge tone="error">{rep.category || 'Report'}</AdminStatusBadge>
                  <span className="font-heading text-sm font-semibold text-[#06281F]">
                    {rep.reportedUserName} · {rep.propertyName}
                  </span>
                </div>
                <p className="text-[#52655F] mt-0.5">Reported {formatDateIN(rep.createdAt)} · Status: <strong>{rep.status}</strong></p>
              </div>
              <button
                type="button"
                onClick={() => setReportersSheet(rep)}
                className="text-xs font-semibold text-[#006A62] hover:underline cursor-pointer"
              >
                Show reporters
              </button>
            </div>

            {rep.reportedMessageBody && (
              <blockquote className="p-3 rounded-xl bg-[#F8FAF9] border border-[#DEE5E1] text-[#06281F] italic">
                &ldquo;{rep.reportedMessageBody}&rdquo;
              </blockquote>
            )}
            <p className="text-[#06281F] font-medium">Reason: {rep.reason}</p>

            {rep.status === 'OPEN' && (
              <div className="flex flex-wrap gap-2 pt-1">
                <button type="button" onClick={() => actMut.mutate({ id: rep._id, payload: { status: 'ACTION_TAKEN', removeMessage: true } })} className="min-h-[38px] px-3 rounded-lg bg-[#006A62] text-white font-semibold cursor-pointer">
                  Remove message
                </button>
                <button type="button" onClick={() => actMut.mutate({ id: rep._id, payload: { status: 'REVIEWED', warnUser: true, actionNotes: 'Warning issued' } })} className="min-h-[38px] px-3 rounded-lg bg-[#FFF4DB] text-[#79510E] font-semibold cursor-pointer">
                  Warn user
                </button>
                <button type="button" onClick={() => setConfirmSuspend(rep)} className="min-h-[38px] px-3 rounded-lg bg-[#B42318] text-white font-semibold inline-flex items-center gap-1 cursor-pointer">
                  <ShieldAlert className="w-3.5 h-3.5" /> Suspend account
                </button>
                <button type="button" onClick={() => actMut.mutate({ id: rep._id, payload: { status: 'DISMISSED' } })} className="min-h-[38px] px-3 rounded-lg border border-[#DEE5E1] text-[#06281F] font-semibold cursor-pointer">
                  Dismiss
                </button>
              </div>
            )}
          </article>
        ))}
        {filtered.length === 0 && (
          <div className="bg-white border border-[#DEE5E1] rounded-2xl p-8 text-center text-xs text-[#52655F]">
            No reports to review — all caught up in this queue.
          </div>
        )}
      </div>

      <AdminSheet open={Boolean(reportersSheet)} onClose={() => setReportersSheet(null)} title="Reporters (audit logged)" subtitle="Reporter identities are strictly hidden from the reported user." maxWidth="max-w-sm">
        {reportersSheet && (
          <div className="p-3 rounded-xl bg-[#F8FAF9] border border-[#DEE5E1] text-xs">
            <div className="font-semibold text-[#06281F]">{reportersSheet.reporterName || 'Resident'}</div>
            <div className="text-[#52655F]">{formatDateIN(reportersSheet.createdAt)}</div>
          </div>
        )}
      </AdminSheet>

      <AdminConfirmDialog
        open={Boolean(confirmSuspend)}
        onClose={() => setConfirmSuspend(null)}
        title={`Suspend ${confirmSuspend?.reportedUserName || 'user'}?`}
        message="This suspends app access and hides the reported message. Recorded in audit log."
        confirmLabel="Suspend & audit"
        destructive
        onConfirm={() => {
          if (!confirmSuspend) return;
          actMut.mutate({ id: confirmSuspend._id, payload: { status: 'ACTION_TAKEN', removeMessage: true, suspendAccount: true } });
        }}
      />
    </div>
  );
}

/* ============================================================
   SA-LEAD-01 — OWNER LEADS (/admin/leads)
   ============================================================ */
export function AdminOwnerLeadsPage() {
  const queryClient = useQueryClient();
  const [stage, setStage] = useState('all');
  const [search, setSearch] = useState('');
  const [addOpen, setAddOpen] = useState(false);
  const [activityLead, setActivityLead] = useState(null);
  const [activityNote, setActivityNote] = useState('');
  const [form, setForm] = useState({ name: '', organizationName: '', email: '', phone: '', city: 'Hyderabad', propertyCount: 1, totalBedsEstimate: 40 });

  const q = useQuery({ queryKey: ['admin', 'leads'], queryFn: adminService.listLeads });

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['admin', 'leads'] });

  const createMut = useMutation({
    mutationFn: adminService.createLead,
    onSuccess: () => {
      toast.success('Owner lead added');
      setAddOpen(false);
      setForm({ name: '', organizationName: '', email: '', phone: '', city: 'Hyderabad', propertyCount: 1, totalBedsEstimate: 40 });
      refresh();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const updateMut = useMutation({
    mutationFn: ({ id, payload }) => adminService.updateLead(id, payload),
    onSuccess: () => {
      toast.success('Lead updated');
      setActivityLead(null);
      setActivityNote('');
      refresh();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  if (q.isLoading) return <PageSkeleton rows={4} />;
  const { leads = [], team = [] } = q.data || {};
  const filtered = leads.filter((l) => {
    const st = l.status || l.stage || 'NEW';
    if (stage !== 'all' && st !== stage) return false;
    if (!search.trim()) return true;
    const needle = search.toLowerCase();
    return [l.name, l.propertyName, l.organizationName, l.city, l.phone].some((v) => String(v || '').toLowerCase().includes(needle));
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="hidden md:block">
          <h1 className="font-heading text-2xl font-semibold text-[#06281F] flex items-center gap-2">
            <UserPlus className="w-5 h-5 text-[#008B80]" /> Owner leads &amp; onboarding
          </h1>
          <p className="text-xs text-[#52655F] mt-0.5">Track sales pipeline, call notes, executive ownership, and onboarding progress.</p>
        </div>
        <button type="button" onClick={() => setAddOpen(true)} className="ml-auto min-h-[40px] px-4 rounded-full bg-[#006A62] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
          <Plus className="w-4 h-4" /> Add owner lead
        </button>
      </div>

      <label className="relative flex items-center">
        <Search className="w-4 h-4 text-[#52655F] absolute left-3.5 pointer-events-none" />
        <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search owner name, hostel, city or phone" className="w-full min-h-[44px] bg-white border border-[#DEE5E1] rounded-xl pl-10 pr-3.5 text-sm focus:outline-none focus:border-[#006A62]" />
      </label>

      <AdminFilterChips
        ariaLabel="Filter leads by stage"
        activeKey={stage}
        onChange={setStage}
        items={[
          { key: 'all', label: 'All', count: leads.length },
          { key: 'NEW', label: 'New' },
          { key: 'CONTACTED', label: 'Contacted' },
          { key: 'DEMO_SCHEDULED', label: 'Demo scheduled' },
          { key: 'ONBOARDED', label: 'Onboarded' },
          { key: 'LOST', label: 'Lost' },
        ]}
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
        {filtered.map((l) => (
          <article key={l._id} className="bg-white border border-[#DEE5E1] rounded-2xl p-4 flex flex-col gap-3 text-xs">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h2 className="font-heading text-base font-semibold text-[#06281F] truncate">{l.propertyName || l.organizationName || l.name}</h2>
                <p className="text-[#52655F]">{l.name} · {l.city} · ~{l.totalBedsEstimate || 20} beds</p>
              </div>
              <AdminStatusBadge tone={(l.status || l.stage) === 'ONBOARDED' ? 'mint' : (l.status || l.stage) === 'LOST' ? 'error' : 'warning'}>
                {l.status || l.stage || 'NEW'}
              </AdminStatusBadge>
            </div>
            {l.notes && <p className="text-[#006A62] bg-[#E6F7F2] px-3 py-2 rounded-lg">{l.notes}</p>}
            <div className="grid grid-cols-2 gap-2">
              <select
                aria-label="Assigned executive"
                value={l.assignedTo?._id || l.assignedTo || ''}
                onChange={(e) => updateMut.mutate({ id: l._id, payload: { assignedTo: e.target.value } })}
                className="min-h-[38px] px-2.5 rounded-lg border border-[#DEE5E1] bg-white font-medium"
              >
                <option value="">Unassigned</option>
                {team.map((t) => <option key={t._id} value={t._id}>{t.fullName}</option>)}
              </select>
              <select
                aria-label="Lead stage"
                value={l.status || l.stage || 'NEW'}
                onChange={(e) => updateMut.mutate({ id: l._id, payload: { status: e.target.value } })}
                className="min-h-[38px] px-2.5 rounded-lg bg-[#E6F7F2] text-[#006A62] font-semibold border border-[#D2E7DF]"
              >
                {['NEW', 'CONTACTED', 'DEMO_SCHEDULED', 'ONBOARDED', 'LOST'].map((st) => <option key={st} value={st}>{st}</option>)}
              </select>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => { setActivityLead(l); setActivityNote(l.notes || ''); }} className="flex-1 min-h-[38px] rounded-lg bg-[#006A62] text-white font-semibold cursor-pointer">
                Log activity
              </button>
              <a href={`tel:${l.phone || ''}`} className="min-h-[38px] px-3.5 rounded-lg bg-[#E6F7F2] text-[#006A62] font-semibold inline-flex items-center gap-1">
                <Phone className="w-3.5 h-3.5" /> Call
              </a>
            </div>
          </article>
        ))}
      </div>

      <AdminSheet open={addOpen} onClose={() => setAddOpen(false)} title="Add owner lead" maxWidth="max-w-md">
        <form onSubmit={(e) => { e.preventDefault(); createMut.mutate(form); }} className="flex flex-col gap-3 text-xs">
          <input required placeholder="Owner name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="min-h-[42px] px-3 rounded-lg border border-[#DEE5E1]" />
          <input required placeholder="Hostel / PG name" value={form.organizationName} onChange={(e) => setForm({ ...form, organizationName: e.target.value })} className="min-h-[42px] px-3 rounded-lg border border-[#DEE5E1]" />
          <input required type="email" placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="min-h-[42px] px-3 rounded-lg border border-[#DEE5E1]" />
          <input required placeholder="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="min-h-[42px] px-3 rounded-lg border border-[#DEE5E1]" />
          <div className="grid grid-cols-2 gap-2">
            <input required placeholder="City" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className="min-h-[42px] px-3 rounded-lg border border-[#DEE5E1]" />
            <input type="number" placeholder="Approx. beds" value={form.totalBedsEstimate} onChange={(e) => setForm({ ...form, totalBedsEstimate: e.target.value })} className="min-h-[42px] px-3 rounded-lg border border-[#DEE5E1]" />
          </div>
          <button type="submit" disabled={createMut.isPending} className="min-h-[44px] rounded-lg bg-[#006A62] text-white text-sm font-semibold cursor-pointer">
            Save lead
          </button>
        </form>
      </AdminSheet>

      <AdminSheet open={Boolean(activityLead)} onClose={() => setActivityLead(null)} title="Log activity" subtitle={activityLead?.name || ''} maxWidth="max-w-md">
        {activityLead && (
          <form onSubmit={(e) => { e.preventDefault(); updateMut.mutate({ id: activityLead._id, payload: { notes: activityNote } }); }} className="flex flex-col gap-3 text-xs">
            <textarea required rows={3} value={activityNote} onChange={(e) => setActivityNote(e.target.value)} placeholder="Call result, visit notes, next step..." className="rounded-lg border border-[#DEE5E1] px-3 py-2 text-sm" />
            <button type="submit" disabled={updateMut.isPending} className="min-h-[44px] rounded-lg bg-[#006A62] text-white text-sm font-semibold cursor-pointer">
              Save activity
            </button>
          </form>
        )}
      </AdminSheet>
    </div>
  );
}

/* ============================================================
   SA-NTF-01 — BROADCASTS (/admin/notifications)
   ============================================================ */
export function AdminNotificationsPage() {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState('compose');
  const [form, setForm] = useState({ title: '', audience: 'ALL', channel: 'IN_APP', body: '' });

  const q = useQuery({ queryKey: ['admin', 'notifications-hub'], queryFn: adminService.listNotificationsHub });

  const sendMut = useMutation({
    mutationFn: adminService.sendBroadcastNotification,
    onSuccess: () => {
      toast.success('Broadcast dispatched & logged');
      setForm({ title: '', audience: 'ALL', channel: 'IN_APP', body: '' });
      setTab('history');
      queryClient.invalidateQueries({ queryKey: ['admin', 'notifications-hub'] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  if (q.isLoading) return <PageSkeleton rows={3} />;
  const { templates = [], history = [] } = q.data || {};

  return (
    <div className="space-y-4">
      <div className="hidden md:block">
        <h1 className="font-heading text-2xl font-semibold text-[#06281F] flex items-center gap-2">
          <Bell className="w-5 h-5 text-[#006A62]" /> Notification broadcasts
        </h1>
        <p className="text-xs text-[#52655F] mt-0.5">Send announcements, renewal reminders, and manage templates.</p>
      </div>

      <AdminSegmentedTabs
        ariaLabel="Broadcast tabs"
        activeKey={tab}
        onChange={setTab}
        items={[
          { key: 'history', label: 'Sent', count: history.length },
          { key: 'templates', label: 'Templates', count: templates.length },
          { key: 'compose', label: 'New broadcast' },
        ]}
      />

      {tab === 'compose' && (
        <form onSubmit={(e) => { e.preventDefault(); sendMut.mutate(form); }} className="bg-white border border-[#DEE5E1] rounded-2xl p-5 space-y-3 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <select value={form.audience} onChange={(e) => setForm({ ...form, audience: e.target.value })} className="min-h-[44px] px-3 rounded-lg border border-[#DEE5E1] bg-white font-medium">
              <option value="ALL">All customers &amp; owners</option>
              <option value="CUSTOMERS">Customers only</option>
              <option value="RESIDENTS">Active residents only</option>
              <option value="OWNERS">Property owners only</option>
            </select>
            <select value={form.channel} onChange={(e) => setForm({ ...form, channel: e.target.value })} className="min-h-[44px] px-3 rounded-lg border border-[#DEE5E1] bg-white font-medium">
              <option value="IN_APP">In-app banner &amp; bell</option>
              <option value="PUSH">Mobile push</option>
            </select>
          </div>
          <input required placeholder="Notification title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="w-full min-h-[44px] px-3.5 rounded-lg border border-[#DEE5E1]" />
          <textarea required rows={3} placeholder="Message content..." value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} className="w-full p-3.5 rounded-lg border border-[#DEE5E1]" />
          <button type="submit" disabled={sendMut.isPending} className="min-h-[44px] px-5 rounded-lg bg-[#006A62] text-white text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer">
            <Send className="w-4 h-4" /> Send broadcast
          </button>
        </form>
      )}

      {tab === 'templates' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {templates.map((tpl) => (
            <div key={tpl._id} className="bg-white border border-[#DEE5E1] rounded-2xl p-4 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-heading text-sm font-semibold text-[#06281F]">{tpl.name}</h2>
                <AdminStatusBadge tone="mint">{tpl.audience}</AdminStatusBadge>
              </div>
              <p className="text-[#52655F] leading-relaxed">{tpl.body}</p>
              <button
                type="button"
                onClick={() => {
                  setForm({ title: tpl.subject, audience: tpl.audience, channel: tpl.channel, body: tpl.body });
                  setTab('compose');
                }}
                className="min-h-[36px] px-3 rounded-lg bg-[#E6F7F2] text-[#006A62] font-semibold cursor-pointer"
              >
                Use template
              </button>
            </div>
          ))}
        </div>
      )}

      {tab === 'history' && (
        <div className="space-y-2.5">
          {history.map((h) => (
            <div key={h._id} className="bg-white border border-[#DEE5E1] rounded-2xl p-4 flex items-center justify-between gap-3 text-xs">
              <div className="min-w-0">
                <div className="font-semibold text-sm text-[#06281F] truncate">{h.title}</div>
                <div className="text-[#52655F]">{h.audience} · {h.channel} ({h.recipientCount} recipients)</div>
              </div>
              <div className="text-right shrink-0">
                <AdminStatusBadge tone="mint">{h.status}</AdminStatusBadge>
                <div className="text-[10px] text-[#52655F] mt-1 tabular-nums">{formatDateIN(h.createdAt)}</div>
              </div>
            </div>
          ))}
          {history.length === 0 && (
            <div className="bg-white border border-[#DEE5E1] rounded-2xl p-8 text-center text-xs text-[#52655F]">
              No broadcasts sent yet.
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* ============================================================
   SA-CMS-01 — PAGES & POLICIES (/admin/content)
   ============================================================ */
export function AdminContentCmsPage() {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState(null);
  const [preview, setPreview] = useState(null);

  const q = useQuery({ queryKey: ['admin', 'content-cms'], queryFn: adminService.listContentPages });

  const saveMut = useMutation({
    mutationFn: ({ id, payload }) => adminService.updateContentPage(id, payload),
    onSuccess: () => {
      toast.success('Policy / page content saved');
      setEditing(null);
      queryClient.invalidateQueries({ queryKey: ['admin', 'content-cms'] });
      queryClient.invalidateQueries({ queryKey: ['public', 'content'] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  if (q.isLoading) return <PageSkeleton rows={3} />;
  const pages = q.data?.pages || [];

  const openEditor = (p) => {
    const sections = Array.isArray(p.sections) && p.sections.length > 0
      ? p.sections.map((s) => ({ heading: s.heading || '', body: s.body || '' }))
      : [{ heading: 'Overview', body: p.summary || '' }];
    setEditing({
      ...p,
      title: p.title || '',
      subtitle: p.subtitle || '',
      summary: p.summary || '',
      isDraftForLegalReview: p.isDraftForLegalReview !== false,
      sections,
    });
  };

  const updateSection = (idx, field, val) => {
    setEditing((prev) => ({
      ...prev,
      sections: prev.sections.map((s, i) => (i === idx ? { ...s, [field]: val } : s)),
    }));
  };

  const addSection = () => {
    setEditing((prev) => ({
      ...prev,
      sections: [...(prev.sections || []), { heading: '', body: '' }],
    }));
  };

  const removeSection = (idx) => {
    setEditing((prev) => ({
      ...prev,
      sections: prev.sections.filter((_, i) => i !== idx),
    }));
  };

  return (
    <div className="space-y-4">
      <div className="hidden md:block">
        <h1 className="font-heading text-2xl font-semibold text-[#06281F] flex items-center gap-2">
          <FileText className="w-5 h-5 text-[#008B80]" /> Pages, FAQs &amp; policies
        </h1>
        <p className="text-xs text-[#52655F] mt-0.5">Changes save straight to the live public About, Help, Terms &amp; Privacy pages.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {pages.map((p) => (
          <article key={p._id} className="bg-white border border-[#DEE5E1] rounded-2xl p-4 flex flex-col gap-3 text-xs">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-[10px] font-semibold uppercase text-[#008B80]">{p.group || 'Page'} · {p.version || 'v1'}</div>
                <h2 className="font-heading text-base font-semibold text-[#06281F]">{p.title}</h2>
                <div className="text-[11px] text-[#52655F]">
                  /{p.slug || p._id} · Updated {formatDateIN(p.updatedAt)}
                </div>
              </div>
              <div className="flex flex-col items-end gap-1">
                <AdminStatusBadge tone={p.status === 'PUBLISHED' ? 'mint' : 'neutral'}>{p.status}</AdminStatusBadge>
                {p.isDraftForLegalReview && (
                  <span className="px-2 py-0.5 rounded-full bg-[#FEF3C7] text-[#92400E] text-[10px] font-semibold">
                    Draft — legal review
                  </span>
                )}
              </div>
            </div>
            <p className="text-[#52655F] leading-relaxed">{p.summary}</p>
            <div className="text-[11px] text-[#52655F]">
              {(p.sections || []).length} section{(p.sections || []).length === 1 ? '' : 's'}
            </div>
            <div className="flex gap-2 mt-auto">
              <button type="button" onClick={() => openEditor(p)} className="flex-1 min-h-[38px] rounded-lg bg-[#E6F7F2] text-[#006A62] font-semibold cursor-pointer">
                Edit page
              </button>
              <button type="button" onClick={() => setPreview(p)} className="min-h-[38px] px-3.5 rounded-lg border border-[#DEE5E1] text-[#06281F] font-semibold cursor-pointer">
                Preview
              </button>
              <button
                type="button"
                onClick={() => saveMut.mutate({ id: p._id, payload: { status: p.status === 'PUBLISHED' ? 'DRAFT' : 'PUBLISHED' } })}
                className="min-h-[38px] px-3.5 rounded-lg border border-[#DEE5E1] text-[#06281F] font-semibold cursor-pointer"
              >
                {p.status === 'PUBLISHED' ? 'Hide' : 'Publish'}
              </button>
            </div>
          </article>
        ))}
      </div>

      <AdminSheet open={Boolean(editing)} onClose={() => setEditing(null)} title={`Edit ${editing?.title || ''}`} maxWidth="max-w-lg">
        {editing && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              saveMut.mutate({
                id: editing._id,
                payload: {
                  title: editing.title.trim(),
                  subtitle: editing.subtitle.trim(),
                  summary: editing.summary.trim(),
                  isDraftForLegalReview: Boolean(editing.isDraftForLegalReview),
                  sections: (editing.sections || []).filter((s) => s.heading.trim() || s.body.trim()),
                  status: 'PUBLISHED',
                },
              });
            }}
            className="flex flex-col gap-3 text-xs"
          >
            <label className="block">
              <span className="font-medium text-[#06281F]">Page title</span>
              <input
                required
                value={editing.title}
                onChange={(e) => setEditing({ ...editing, title: e.target.value })}
                className="mt-1 w-full min-h-[42px] px-3 rounded-lg border border-[#DEE5E1] text-sm"
              />
            </label>
            <label className="block">
              <span className="font-medium text-[#06281F]">Subtitle</span>
              <input
                value={editing.subtitle}
                onChange={(e) => setEditing({ ...editing, subtitle: e.target.value })}
                className="mt-1 w-full min-h-[42px] px-3 rounded-lg border border-[#DEE5E1] text-sm"
              />
            </label>
            <label className="block">
              <span className="font-medium text-[#06281F]">Short summary</span>
              <textarea
                required
                rows={3}
                value={editing.summary}
                onChange={(e) => setEditing({ ...editing, summary: e.target.value })}
                className="mt-1 w-full rounded-lg border border-[#DEE5E1] px-3 py-2 text-sm"
              />
            </label>
            <label className="flex items-center gap-2 p-2.5 rounded-lg bg-[#FEF3C7]/60 border border-[#F59E0B]/30 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(editing.isDraftForLegalReview)}
                onChange={(e) => setEditing({ ...editing, isDraftForLegalReview: e.target.checked })}
                className="accent-[#006A62]"
              />
              <span className="text-[#92400E] font-medium">Show &ldquo;Draft — pending legal review&rdquo; banner on public page</span>
            </label>

            <div className="space-y-2.5 pt-1">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-[#06281F]">Sections</span>
                <button
                  type="button"
                  onClick={addSection}
                  className="min-h-[32px] px-3 rounded-full bg-[#E6F7F2] text-[#006A62] font-semibold cursor-pointer"
                >
                  + Add section
                </button>
              </div>
              {(editing.sections || []).map((sec, idx) => (
                <div key={idx} className="p-3 rounded-xl border border-[#DEE5E1] bg-[#F8FAF9] space-y-2">
                  <div className="flex items-center gap-2">
                    <input
                      placeholder={`Section ${idx + 1} heading`}
                      value={sec.heading}
                      onChange={(e) => updateSection(idx, 'heading', e.target.value)}
                      className="flex-1 min-h-[38px] px-3 rounded-lg border border-[#DEE5E1] bg-white text-xs font-semibold"
                    />
                    {editing.sections.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeSection(idx)}
                        className="min-h-[38px] px-2.5 rounded-lg bg-[#FCEDEA] text-[#B42318] font-semibold cursor-pointer"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                  <textarea
                    rows={3}
                    placeholder="Section content"
                    value={sec.body}
                    onChange={(e) => updateSection(idx, 'body', e.target.value)}
                    className="w-full rounded-lg border border-[#DEE5E1] bg-white px-3 py-2 text-xs"
                  />
                </div>
              ))}
            </div>

            <button type="submit" disabled={saveMut.isPending} className="min-h-[44px] rounded-lg bg-[#006A62] text-white text-sm font-semibold cursor-pointer">
              Save &amp; publish live
            </button>
          </form>
        )}
      </AdminSheet>

      <AdminSheet open={Boolean(preview)} onClose={() => setPreview(null)} title={preview?.title || 'Preview'} maxWidth="max-w-lg">
        {preview && (
          <div className="space-y-3 text-xs">
            {preview.isDraftForLegalReview && (
              <div className="px-3 py-2 rounded-lg bg-[#FEF3C7] text-[#92400E] font-medium">
                Draft — pending legal review
              </div>
            )}
            {preview.subtitle && <div className="font-medium text-[#52655F]">{preview.subtitle}</div>}
            <p className="text-sm text-[#06281F] leading-relaxed">{preview.summary}</p>
            {(preview.sections || []).map((s, idx) => (
              <div key={idx} className="pt-2 border-t border-[#DEE5E1]">
                <h3 className="font-heading text-sm font-semibold text-[#06281F]">{s.heading}</h3>
                <p className="text-xs text-[#52655F] leading-relaxed mt-1 whitespace-pre-line">{s.body}</p>
              </div>
            ))}
          </div>
        )}
      </AdminSheet>
    </div>
  );
}

/* ============================================================
   SA-REV-01 — REVIEWS MODERATION (/admin/reviews)
   ============================================================ */
export function AdminReviewsPage() {
  const queryClient = useQueryClient();
  const [chip, setChip] = useState('all');
  const [removeTarget, setRemoveTarget] = useState(null);
  const [removeReason, setRemoveReason] = useState('Abusive language');

  const q = useQuery({ queryKey: ['admin', 'resource', 'reviews'], queryFn: () => adminService.listResource('reviews') });

  const modMut = useMutation({
    mutationFn: ({ id, moderationStatus }) => adminService.moderateReview(id, moderationStatus),
    onSuccess: () => {
      toast.success('Review moderation updated');
      setRemoveTarget(null);
      queryClient.invalidateQueries({ queryKey: ['admin', 'resource', 'reviews'] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  if (q.isLoading) return <PageSkeleton rows={4} />;
  const reviews = q.data?.items || [];
  const filtered = reviews.filter((r) => chip === 'all' || r.moderationStatus === chip);

  return (
    <div className="space-y-4">
      <div className="hidden md:block">
        <h1 className="font-heading text-2xl font-semibold text-[#06281F]">Reviews moderation</h1>
        <p className="text-xs text-[#52655F] mt-0.5">Moderate verified resident reviews strictly by guidelines.</p>
      </div>

      <div className="p-3.5 rounded-xl bg-[#E6F7F2] border border-[#D2E7DF] text-xs text-[#06281F]">
        Only verified residents can review. Remove reviews only if they break review guidelines — never because they are negative.
      </div>

      <AdminFilterChips
        ariaLabel="Filter reviews"
        activeKey={chip}
        onChange={setChip}
        items={[
          { key: 'all', label: 'All', count: reviews.length },
          { key: 'FLAGGED', label: 'Flagged', count: reviews.filter((r) => r.moderationStatus === 'FLAGGED').length },
          { key: 'PUBLISHED', label: 'Published' },
          { key: 'HIDDEN', label: 'Removed' },
        ]}
      />

      <div className="space-y-3">
        {filtered.map((r) => (
          <article key={r._id} className="bg-white border border-[#DEE5E1] rounded-2xl p-4 flex flex-col gap-2.5 text-xs">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="font-heading text-base font-semibold text-[#06281F]">{r.property?.name || 'Property'}</h2>
                <div className="flex items-center gap-2 text-[#52655F] mt-0.5">
                  <span className="inline-flex items-center gap-1 font-semibold text-[#06281F]">
                    <Star className="w-3.5 h-3.5 text-[#B45309] fill-[#B45309]" /> {r.rating}/5
                  </span>
                  <span>· {r.user?.fullName || 'Resident'} · {formatDateIN(r.createdAt)}</span>
                </div>
              </div>
              <AdminStatusBadge tone={r.moderationStatus === 'FLAGGED' ? 'error' : r.moderationStatus === 'HIDDEN' ? 'neutral' : 'mint'}>
                {r.moderationStatus}
              </AdminStatusBadge>
            </div>
            <p className="text-sm text-[#06281F] leading-relaxed">&ldquo;{r.comment}&rdquo;</p>
            {r.ownerReply && (
              <div className="p-2.5 rounded-lg bg-[#F8FAF9] border border-[#DEE5E1] text-[#52655F]">
                <strong>Owner reply:</strong> {r.ownerReply}
              </div>
            )}
            <div className="flex gap-2 pt-1">
              {r.moderationStatus !== 'PUBLISHED' && (
                <button type="button" onClick={() => modMut.mutate({ id: r._id, moderationStatus: 'PUBLISHED' })} className="min-h-[38px] px-3.5 rounded-lg bg-[#006A62] text-white font-semibold cursor-pointer">
                  Keep published
                </button>
              )}
              {r.moderationStatus !== 'HIDDEN' && (
                <button type="button" onClick={() => setRemoveTarget(r)} className="min-h-[38px] px-3.5 rounded-lg bg-[#FCEDEA] text-[#B42318] font-semibold cursor-pointer">
                  Remove
                </button>
              )}
            </div>
          </article>
        ))}
        {filtered.length === 0 && (
          <div className="bg-white border border-[#DEE5E1] rounded-2xl p-8 text-center text-xs text-[#52655F]">
            No reviews in this status.
          </div>
        )}
      </div>

      <AdminSheet open={Boolean(removeTarget)} onClose={() => setRemoveTarget(null)} title="Remove review" maxWidth="max-w-sm">
        {removeTarget && (
          <div className="flex flex-col gap-3 text-xs">
            <select value={removeReason} onChange={(e) => setRemoveReason(e.target.value)} className="min-h-[42px] px-3 rounded-lg border border-[#DEE5E1] bg-white">
              <option>Abusive language</option>
              <option>Personal information</option>
              <option>Fake / conflict of interest</option>
              <option>Off-topic</option>
            </select>
            <button type="button" onClick={() => modMut.mutate({ id: removeTarget._id, moderationStatus: 'HIDDEN' })} className="min-h-[44px] rounded-lg bg-[#B42318] text-white text-sm font-semibold cursor-pointer">
              Confirm removal
            </button>
          </div>
        )}
      </AdminSheet>
    </div>
  );
}

/* ============================================================
   SA-ROLE-01 — ROLES & PERMISSIONS (/admin/roles)
   ============================================================ */
export function AdminRolesPermissionsPage() {
  const queryClient = useQueryClient();
  const [selectedRole, setSelectedRole] = useState(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [newRole, setNewRole] = useState({ label: '', code: '', description: '' });

  const q = useQuery({ queryKey: ['admin', 'roles'], queryFn: adminService.listRoles });

  const saveMut = useMutation({
    mutationFn: adminService.upsertRole,
    onSuccess: () => {
      toast.success('Role & permissions saved & audited');
      setSelectedRole(null);
      setCreateOpen(false);
      setNewRole({ label: '', code: '', description: '' });
      queryClient.invalidateQueries({ queryKey: ['admin', 'roles'] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  if (q.isLoading) return <PageSkeleton rows={4} />;
  const roles = q.data?.roles || [];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="hidden md:block">
          <h1 className="font-heading text-2xl font-semibold text-[#06281F] flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-[#006A62]" /> Roles &amp; permissions
          </h1>
          <p className="text-xs text-[#52655F] mt-0.5">Grant least-privilege internal access and protect personal data.</p>
        </div>
        <button type="button" onClick={() => setCreateOpen(true)} className="ml-auto min-h-[40px] px-4 rounded-full bg-[#006A62] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
          <Plus className="w-4 h-4" /> Create custom role
        </button>
      </div>

      <div className="p-3.5 rounded-xl bg-[#E6F7F2] border border-[#D2E7DF] text-xs text-[#06281F]">
        Give each person the smallest access they need. Sensitive actions are logged.
      </div>

      <div className="space-y-2.5">
        {roles.map((role) => {
          const locked = role.code === 'SUPER_ADMIN';
          return (
            <button
              key={role._id}
              type="button"
              onClick={() => setSelectedRole({ ...role, permissions: { ...(role.permissions || {}) } })}
              className="w-full text-left bg-white border border-[#DEE5E1] hover:border-[#006A62] rounded-2xl p-4 flex items-center justify-between gap-3 transition cursor-pointer"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-heading text-base font-semibold text-[#06281F]">{role.label}</h2>
                  {locked && <AdminStatusBadge tone="forest">Locked</AdminStatusBadge>}
                </div>
                <p className="text-xs text-[#52655F] mt-0.5">{role.description}</p>
              </div>
              <span className="text-xs font-medium text-[#006A62] shrink-0 tabular-nums">
                {role.activeUsersCount ?? 0} member{role.activeUsersCount === 1 ? '' : 's'}
              </span>
            </button>
          );
        })}
      </div>

      <AdminSheet open={Boolean(selectedRole)} onClose={() => setSelectedRole(null)} title={selectedRole?.label || 'Role'} subtitle={`${selectedRole?.activeUsersCount ?? 0} members assigned`} maxWidth="max-w-md">
        {selectedRole && (
          <div className="flex flex-col gap-4 text-xs">
            {selectedRole.code === 'SUPER_ADMIN' && (
              <div className="p-3 rounded-xl bg-[#E6F7F2] text-[#06281F]">
                Super admin permissions are locked so at least one role always retains full platform control.
              </div>
            )}
            <div className="space-y-2">
              {['view', 'create', 'edit', 'approve'].map((k) => (
                <label key={k} className="flex items-center justify-between p-3 rounded-xl bg-[#F8FAF9] border border-[#DEE5E1] cursor-pointer">
                  <span className="font-medium text-[#06281F] capitalize">{k} records</span>
                  <input
                    type="checkbox"
                    disabled={selectedRole.code === 'SUPER_ADMIN'}
                    checked={Boolean(selectedRole.permissions?.[k])}
                    onChange={(e) =>
                      setSelectedRole({
                        ...selectedRole,
                        permissions: { ...selectedRole.permissions, [k]: e.target.checked },
                      })
                    }
                    className="w-4 h-4 accent-[#006A62]"
                  />
                </label>
              ))}
              <label className="flex items-center justify-between p-3 rounded-xl bg-[#F8FAF9] border border-[#DEE5E1] cursor-pointer">
                <span className="font-medium text-[#06281F]">Finance access</span>
                <input
                  type="checkbox"
                  disabled={selectedRole.code === 'SUPER_ADMIN'}
                  checked={Boolean(selectedRole.financialAccess)}
                  onChange={(e) => setSelectedRole({ ...selectedRole, financialAccess: e.target.checked })}
                  className="w-4 h-4 accent-[#006A62]"
                />
              </label>
              <label className="flex items-center justify-between p-3 rounded-xl bg-[#F8FAF9] border border-[#DEE5E1] cursor-pointer">
                <span className="font-medium text-[#06281F]">Mask resident personal data</span>
                <input
                  type="checkbox"
                  disabled={selectedRole.code === 'SUPER_ADMIN'}
                  checked={Boolean(selectedRole.restrictResidentPii)}
                  onChange={(e) => setSelectedRole({ ...selectedRole, restrictResidentPii: e.target.checked })}
                  className="w-4 h-4 accent-[#006A62]"
                />
              </label>
            </div>
            {selectedRole.code !== 'SUPER_ADMIN' && (
              <button type="button" disabled={saveMut.isPending} onClick={() => saveMut.mutate(selectedRole)} className="min-h-[44px] rounded-lg bg-[#006A62] text-white text-sm font-semibold cursor-pointer">
                Save changes
              </button>
            )}
          </div>
        )}
      </AdminSheet>

      <AdminSheet open={createOpen} onClose={() => setCreateOpen(false)} title="Create custom role" maxWidth="max-w-sm">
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
          className="flex flex-col gap-3 text-xs"
        >
          <input required placeholder="Role title" value={newRole.label} onChange={(e) => setNewRole({ ...newRole, label: e.target.value })} className="min-h-[42px] px-3 rounded-lg border border-[#DEE5E1]" />
          <input placeholder="Role code (e.g. AUDITOR)" value={newRole.code} onChange={(e) => setNewRole({ ...newRole, code: e.target.value })} className="min-h-[42px] px-3 rounded-lg border border-[#DEE5E1] font-mono" />
          <input required placeholder="Scope description" value={newRole.description} onChange={(e) => setNewRole({ ...newRole, description: e.target.value })} className="min-h-[42px] px-3 rounded-lg border border-[#DEE5E1]" />
          <button type="submit" disabled={saveMut.isPending} className="min-h-[44px] rounded-lg bg-[#006A62] text-white text-sm font-semibold cursor-pointer">
            Save custom role
          </button>
        </form>
      </AdminSheet>
    </div>
  );
}
