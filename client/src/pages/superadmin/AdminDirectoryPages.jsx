import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Ban,
  BedDouble,
  Building2,
  CheckCircle2,
  Download,
  Eye,
  Layers,
  MapPin,
  MoreHorizontal,
  Phone,
  Search,
  Send,
  ShieldAlert,
  Star,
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
import { useAuthStore } from '../../store/useAuthStore';
import { formatDateIN, formatINR, getErrorMessage, getInitials, maskEmail, maskPhone } from '../../utils/format';

/* ============================================================
   SA-OWN-01 — OWNERS DIRECTORY (/admin/owners)
   ============================================================ */
export function AdminOwnersPage() {
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();
  const [search, setSearch] = useState('');
  const [stage, setStage] = useState('all');
  const inspectIdParam = searchParams.get('inspect');
  const [inspectOverride, setInspectOrg] = useState(null);
  const [actionsOrg, setActionsOrg] = useState(null);
  const [messageOrg, setMessageOrg] = useState(null);
  const [messageText, setMessageText] = useState('');
  const [suspendOrg, setSuspendOrg] = useState(null);

  const q = useQuery({
    queryKey: ['admin', 'resource', 'owners'],
    queryFn: () => adminService.listResource('owners'),
  });

  const inspectOrg =
    inspectOverride ||
    (inspectIdParam && q.data?.items?.length
      ? q.data.items.find((o) => o._id === inspectIdParam) || null
      : null);

  const detailQ = useQuery({
    queryKey: ['admin', 'owner-detail', inspectOrg?._id],
    queryFn: () => adminService.getOwnerDetails(inspectOrg._id),
    enabled: Boolean(inspectOrg?._id),
  });

  const teamQ = useQuery({
    queryKey: ['admin', 'team'],
    queryFn: adminService.listTeam,
    enabled: Boolean(inspectOrg?._id),
  });

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['admin', 'resource', 'owners'] });
    queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] });
  };

  const orgMut = useMutation({
    mutationFn: ({ id, payload }) => adminService.updateOrganization(id, payload),
    onSuccess: () => {
      toast.success('Owner organization updated');
      setSuspendOrg(null);
      refresh();
      if (inspectOrg?._id) {
        queryClient.invalidateQueries({ queryKey: ['admin', 'owner-detail', inspectOrg._id] });
      }
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const msgMut = useMutation({
    mutationFn: ({ org, text }) =>
      adminService.sendDirectNotice({
        organizationId: org._id,
        userId: org.ownerUser?._id || org.ownerUser,
        title: 'Message from Hostelzzz Admin',
        message: text,
      }),
    onSuccess: () => {
      toast.success('Message sent to owner');
      setMessageOrg(null);
      setMessageText('');
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  if (q.isLoading) return <PageSkeleton rows={4} />;
  const owners = q.data?.items || [];

  const getStage = (o) => {
    if (o.status === 'SUSPENDED') return 'suspended';
    if ((o.livePropertiesCount ?? 0) > 0) return 'live';
    return 'onboarding';
  };

  const counts = {
    all: owners.length,
    live: owners.filter((o) => getStage(o) === 'live').length,
    onboarding: owners.filter((o) => getStage(o) === 'onboarding').length,
    kyc_pending: owners.filter((o) => o.verificationStatus === 'PENDING').length,
    suspended: owners.filter((o) => o.status === 'SUSPENDED').length,
  };

  const filtered = owners.filter((o) => {
    const st = getStage(o);
    const stageOk =
      stage === 'all' ||
      st === stage ||
      (stage === 'kyc_pending' && o.verificationStatus === 'PENDING');
    if (!stageOk) return false;
    if (!search.trim()) return true;
    const needle = search.toLowerCase();
    return [o.name, o.legalName, o.city, o.ownerUser?.fullName, o.ownerUser?.email, o.ownerUser?.phone]
      .some((v) => String(v || '').toLowerCase().includes(needle));
  });

  return (
    <div className="space-y-4">
      <div className="hidden md:flex items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-semibold text-[#06281F]">Owners</h1>
          <p className="text-xs text-[#52655F] mt-0.5">
            Track partner onboarding, KYC status, active properties, and subscriptions.
          </p>
        </div>
        <button
          type="button"
          onClick={() => adminService.downloadExport('owners', 'csv')}
          className="min-h-[40px] px-3.5 rounded-full bg-white border border-[#DEE5E1] text-xs font-medium text-[#06281F] inline-flex items-center gap-1.5 hover:bg-[#E6F7F2] cursor-pointer"
        >
          <Download className="w-3.5 h-3.5 text-[#008B80]" /> Export CSV
        </button>
      </div>

      {/* Search */}
      <label className="relative flex items-center">
        <span className="sr-only">Search owners</span>
        <Search className="w-4 h-4 text-[#52655F] absolute left-3.5 pointer-events-none" />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search owner, organisation, city or email"
          className="w-full min-h-[44px] bg-white border border-[#DEE5E1] rounded-xl pl-10 pr-3.5 text-sm text-[#06281F] placeholder:text-[#52655F] focus:outline-none focus:border-[#006A62]"
        />
      </label>

      {/* Stage Filter Chips */}
      <AdminFilterChips
        ariaLabel="Filter owners by stage"
        activeKey={stage}
        onChange={setStage}
        items={[
          { key: 'all', label: 'All', count: counts.all },
          { key: 'live', label: 'Live', count: counts.live },
          { key: 'onboarding', label: 'Onboarding', count: counts.onboarding },
          { key: 'kyc_pending', label: 'KYC pending', count: counts.kyc_pending },
          { key: 'suspended', label: 'Suspended', count: counts.suspended },
        ]}
      />

      {/* Owner Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {filtered.map((o) => {
          const orgStage = getStage(o);
          return (
            <article
              key={o._id}
              className="bg-white border border-[#DEE5E1] rounded-2xl p-4 flex flex-col gap-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-11 h-11 rounded-full bg-[#E6F7F2] text-[#006A62] font-heading font-semibold text-sm inline-flex items-center justify-center shrink-0">
                    {getInitials(o.name, 'OW')}
                  </span>
                  <div className="min-w-0">
                    <h2 className="font-heading text-base font-semibold text-[#06281F] truncate">
                      {o.name}
                    </h2>
                    <p className="text-xs text-[#52655F] truncate">
                      {o.ownerUser?.fullName || 'Owner'} · {o.city || o.address?.city || 'India'}
                    </p>
                  </div>
                </div>
                <AdminStatusBadge
                  tone={
                    o.status === 'SUSPENDED'
                      ? 'error'
                      : orgStage === 'live'
                        ? 'mint'
                        : 'warning'
                  }
                >
                  {o.status === 'SUSPENDED' ? 'Suspended' : orgStage === 'live' ? 'Live' : 'Onboarding'}
                </AdminStatusBadge>
              </div>

              {/* Onboarding Funnel Stepper */}
              {orgStage === 'onboarding' && (
                <div className="px-3 py-2 rounded-lg bg-[#FFF4DB] text-[#79510E] text-[11px] font-medium">
                  Signed up → KYC {o.verificationStatus === 'VERIFIED' ? '✓' : '•'} → First property → Live
                </div>
              )}

              {/* 2x2 Metrics */}
              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="p-2.5 rounded-lg bg-[#F8FAF9] border border-[#DEE5E1]">
                  <div className="text-[#52655F]">Properties</div>
                  <div className="font-semibold text-[#06281F] tabular-nums">
                    {o.livePropertiesCount ?? 0} live / {o.propertiesCount ?? 0}
                  </div>
                </div>
                <div className="p-2.5 rounded-lg bg-[#F8FAF9] border border-[#DEE5E1]">
                  <div className="text-[#52655F]">Leads (30d)</div>
                  <div className="font-semibold text-[#06281F] tabular-nums">{o.leadsCount ?? 0}</div>
                </div>
                <div className="p-2.5 rounded-lg bg-[#F8FAF9] border border-[#DEE5E1]">
                  <div className="text-[#52655F]">Plan</div>
                  <div className="font-semibold text-[#006A62] truncate">{o.planName || 'Trial'}</div>
                </div>
                <div className="p-2.5 rounded-lg bg-[#F8FAF9] border border-[#DEE5E1]">
                  <div className="text-[#52655F]">AutoPay</div>
                  <div
                    className={`font-semibold ${
                      o.autoRenew ? 'text-[#006B58]' : 'text-[#B45309]'
                    }`}
                  >
                    {o.autoRenew ? 'Set up' : 'Missing'}
                  </div>
                </div>
              </div>

              <div className="text-xs text-[#52655F] flex flex-col gap-0.5 tabular-nums">
                <span>
                  KYC {o.verificationStatus === 'VERIFIED' ? 'verified' : o.verificationStatus?.toLowerCase()} · Joined{' '}
                  {formatDateIN(o.createdAt)}
                </span>
                {Array.isArray(o.brands) && o.brands.length > 0 && (
                  <span className="truncate">Brands: {o.brands.join(', ')}</span>
                )}
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setInspectOrg(o)}
                  className="flex-1 min-h-[42px] px-3 rounded-lg bg-[#006A62] hover:bg-[#005142] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5" /> View
                </button>
                <a
                  href={`tel:${o.ownerUser?.phone || o.contactPhone || ''}`}
                  onClick={() => toast.success(`Logged call action for ${o.ownerUser?.fullName || o.name}`)}
                  className="min-h-[42px] px-3.5 rounded-lg bg-[#E6F7F2] text-[#006A62] text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                >
                  <Phone className="w-3.5 h-3.5" /> Call
                </a>
                <button
                  type="button"
                  aria-label={`More actions for ${o.name}`}
                  onClick={() => setActionsOrg(o)}
                  className="w-[42px] h-[42px] rounded-lg border border-[#DEE5E1] bg-white hover:bg-[#F8FAF9] inline-flex items-center justify-center text-[#06281F] cursor-pointer shrink-0"
                >
                  <MoreHorizontal className="w-4 h-4" />
                </button>
              </div>
            </article>
          );
        })}
      </div>

      {filtered.length === 0 && (
        <div className="bg-white border border-[#DEE5E1] rounded-2xl p-8 text-center">
          <h2 className="font-heading text-base font-semibold text-[#06281F]">No owners yet</h2>
          <p className="text-xs text-[#52655F] mt-1">Try clearing your search or switching stage chips.</p>
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setStage('all');
            }}
            className="mt-3 min-h-[40px] px-4 rounded-full bg-[#E6F7F2] text-[#006A62] text-xs font-semibold cursor-pointer"
          >
            Reset filters
          </button>
        </div>
      )}

      {/* Owner Detail Sheet */}
      <AdminSheet
        open={Boolean(inspectOrg)}
        onClose={() => setInspectOrg(null)}
        title={inspectOrg?.name || 'Organisation'}
        subtitle={inspectOrg?.ownerUser?.fullName || ''}
        maxWidth="max-w-lg"
      >
        {inspectOrg && (
          <div className="flex flex-col gap-4 text-xs">
            <div className="p-3.5 rounded-xl bg-[#F8FAF9] border border-[#DEE5E1] space-y-1">
              <div className="font-semibold text-sm text-[#06281F]">
                {detailQ.data?.ownerUser?.fullName || inspectOrg.ownerUser?.fullName || 'Owner'}
              </div>
              <div className="text-[#52655F]">
                {detailQ.data?.ownerUser?.email || inspectOrg.contactEmail} ·{' '}
                {detailQ.data?.ownerUser?.phone || inspectOrg.contactPhone}
              </div>
              <div className="text-[#52655F]">
                {inspectOrg.legalName || inspectOrg.name} · {inspectOrg.city || inspectOrg.address?.city || 'India'}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div className="p-3 rounded-xl border border-[#DEE5E1]">
                <div className="text-[#52655F]">Brands / Props</div>
                <div className="font-heading text-base font-bold text-[#06281F] tabular-nums">
                  {detailQ.data?.brands?.length ?? inspectOrg.brands?.length ?? 0} /{' '}
                  {detailQ.data?.properties?.length ?? inspectOrg.propertiesCount ?? 0}
                </div>
              </div>
              <div className="p-3 rounded-xl border border-[#DEE5E1]">
                <div className="text-[#52655F]">Active plan</div>
                <div className="font-heading text-base font-bold text-[#006A62] truncate">
                  {detailQ.data?.plan?.name || inspectOrg.planName || 'Trial'}
                </div>
              </div>
              <div className="p-3 rounded-xl border border-[#DEE5E1]">
                <div className="text-[#52655F]">Commissions</div>
                <div className="font-heading text-base font-bold text-[#06281F] tabular-nums">
                  {formatINR(
                    (detailQ.data?.commissions || []).reduce(
                      (a, c) => a + (c.netCommissionPaise || 0),
                      0
                    )
                  )}
                </div>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-[#E6F7F2] border border-[#D2E7DF] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-semibold text-[#06281F]">Verification &amp; onboarding</div>
                  <div className="text-[#52655F]">
                    KYC status: <strong>{detailQ.data?.organization?.verificationStatus || inspectOrg.verificationStatus}</strong>
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      orgMut.mutate({ id: inspectOrg._id, payload: { verificationStatus: 'VERIFIED' } })
                    }
                    className="min-h-[36px] px-3 rounded-lg bg-[#006A62] text-white font-semibold cursor-pointer"
                  >
                    Approve KYC
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      orgMut.mutate({ id: inspectOrg._id, payload: { verificationStatus: 'REJECTED' } })
                    }
                    className="min-h-[36px] px-3 rounded-lg bg-[#FCEDEA] text-[#B42318] font-semibold cursor-pointer"
                  >
                    Reject KYC
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#D2E7DF]">
                <span className="font-medium text-[#06281F]">Onboarding executive</span>
                <select
                  value={detailQ.data?.organization?.assignedExecutive || inspectOrg.assignedExecutive?._id || ''}
                  onChange={(e) =>
                    orgMut.mutate({ id: inspectOrg._id, payload: { assignedExecutive: e.target.value } })
                  }
                  className="min-h-[36px] px-3 rounded-lg border border-[#DEE5E1] bg-white text-[#06281F]"
                >
                  <option value="">Select executive...</option>
                  {(teamQ.data?.team || []).map((m) => (
                    <option key={m._id} value={m._id}>
                      {m.fullName}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <Link
              to="/admin/properties"
              onClick={() => setInspectOrg(null)}
              className="min-h-[44px] rounded-lg border border-[#DEE5E1] bg-white text-[#06281F] text-sm font-medium inline-flex items-center justify-center hover:bg-[#F8FAF9]"
            >
              View properties
            </Link>
          </div>
        )}
      </AdminSheet>

      {/* Owner Actions Overflow Sheet */}
      <AdminSheet
        open={Boolean(actionsOrg)}
        onClose={() => setActionsOrg(null)}
        title="Owner actions"
        subtitle={actionsOrg?.name || ''}
        maxWidth="max-w-sm"
      >
        {actionsOrg && (
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={async () => {
                const org = actionsOrg;
                setActionsOrg(null);
                try {
                  await adminService.logAuditAction({
                    action: 'VIEW_AS_OWNER_READONLY',
                    resourceType: 'Organization',
                    resourceId: org._id,
                    description: `Read-only preview opened for ${org.name}`,
                  });
                } catch {
                  // non-blocking
                }
                toast.success(`Viewing as ${org.ownerUser?.fullName || org.name} · read-only (audited)`);
                setInspectOrg(org);
              }}
              className="min-h-[46px] px-3.5 rounded-lg border border-[#DEE5E1] bg-white hover:bg-[#F8FAF9] text-sm font-medium text-[#06281F] text-left cursor-pointer"
            >
              View as owner (read-only)
            </button>
            <button
              type="button"
              onClick={() => {
                setMessageOrg(actionsOrg);
                setActionsOrg(null);
              }}
              className="min-h-[46px] px-3.5 rounded-lg border border-[#DEE5E1] bg-white hover:bg-[#F8FAF9] text-sm font-medium text-[#06281F] text-left cursor-pointer"
            >
              Send message
            </button>
            <button
              type="button"
              onClick={() => {
                adminService.downloadExport('owners', 'csv');
                setActionsOrg(null);
              }}
              className="min-h-[46px] px-3.5 rounded-lg border border-[#DEE5E1] bg-white hover:bg-[#F8FAF9] text-sm font-medium text-[#06281F] inline-flex items-center cursor-pointer"
            >
              Export owner register
            </button>
            <button
              type="button"
              onClick={() => {
                const org = actionsOrg;
                setActionsOrg(null);
                if (org.status === 'SUSPENDED') {
                  orgMut.mutate({ id: org._id, payload: { status: 'ACTIVE' } });
                } else {
                  setSuspendOrg(org);
                }
              }}
              className={`min-h-[46px] px-3.5 rounded-lg text-sm font-semibold text-left cursor-pointer ${
                actionsOrg.status === 'SUSPENDED'
                  ? 'bg-[#E6F7F2] text-[#006A62]'
                  : 'bg-[#FCEDEA] text-[#B42318]'
              }`}
            >
              {actionsOrg.status === 'SUSPENDED' ? 'Reactivate owner' : 'Suspend owner'}
            </button>
          </div>
        )}
      </AdminSheet>

      {/* Send Message Sheet */}
      <AdminSheet
        open={Boolean(messageOrg)}
        onClose={() => setMessageOrg(null)}
        title={`Message ${messageOrg?.ownerUser?.fullName || messageOrg?.name || ''}`}
        subtitle="Delivered directly to the owner portal notifications"
        maxWidth="max-w-md"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!messageOrg || !messageText.trim()) return;
            msgMut.mutate({ org: messageOrg, text: messageText.trim() });
          }}
          className="flex flex-col gap-3"
        >
          <textarea
            required
            rows={4}
            value={messageText}
            onChange={(e) => setMessageText(e.target.value)}
            placeholder="Write a message for this partner owner..."
            className="rounded-lg border border-[#DEE5E1] px-3 py-2.5 text-sm text-[#06281F] focus:outline-none focus:border-[#006A62]"
          />
          <button
            type="submit"
            disabled={msgMut.isPending}
            className="min-h-[44px] rounded-lg bg-[#006A62] hover:bg-[#005142] text-white text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Send className="w-4 h-4" /> Send message
          </button>
        </form>
      </AdminSheet>

      {/* Destructive Suspend Confirm */}
      <AdminConfirmDialog
        open={Boolean(suspendOrg)}
        onClose={() => setSuspendOrg(null)}
        title={`Suspend ${suspendOrg?.name || 'owner'}?`}
        message={`This pauses access for ${suspendOrg?.propertiesCount ?? 0} linked propert${suspendOrg?.propertiesCount === 1 ? 'y' : 'ies'} and records an audit entry.`}
        confirmLabel="Confirm suspension"
        destructive
        loading={orgMut.isPending}
        onConfirm={() => {
          if (!suspendOrg) return;
          orgMut.mutate({ id: suspendOrg._id, payload: { status: 'SUSPENDED' } });
        }}
      />
    </div>
  );
}

/* ============================================================
   ADOPTED — HOSPITALITY BRANDS (/admin/brands)
   ============================================================ */
export function AdminBrandsPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');

  const q = useQuery({
    queryKey: ['admin', 'resource', 'brands'],
    queryFn: () => adminService.listResource('brands'),
  });

  const brandMut = useMutation({
    mutationFn: ({ id, payload }) => adminService.updateBrand(id, payload),
    onSuccess: () => {
      toast.success('Brand status updated');
      queryClient.invalidateQueries({ queryKey: ['admin', 'resource', 'brands'] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  if (q.isLoading) return <PageSkeleton rows={4} />;
  const brands = q.data?.items || [];

  const filtered = brands.filter((b) => {
    const isInactive = b.status === 'INACTIVE' || b.status === 'SUSPENDED';
    if (status === 'active' && isInactive) return false;
    if (status === 'inactive' && !isInactive) return false;
    if (!search.trim()) return true;
    const needle = search.toLowerCase();
    return [b.name, b.tagline, b.organization?.name].some((v) =>
      String(v || '').toLowerCase().includes(needle)
    );
  });

  return (
    <div className="space-y-4">
      <div className="hidden md:block">
        <h1 className="font-heading text-2xl font-semibold text-[#06281F]">Brands</h1>
        <p className="text-xs text-[#52655F] mt-0.5">
          Hospitality brand groups owned by partner organizations.
        </p>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <div className="bg-white border border-[#DEE5E1] rounded-xl p-3.5">
          <div className="text-xs text-[#52655F]">Total brands</div>
          <div className="font-heading text-xl font-bold text-[#06281F] tabular-nums">{brands.length}</div>
        </div>
        <div className="bg-white border border-[#DEE5E1] rounded-xl p-3.5">
          <div className="text-xs text-[#52655F]">Active</div>
          <div className="font-heading text-xl font-bold text-[#006A62] tabular-nums">
            {brands.filter((b) => b.status !== 'INACTIVE' && b.status !== 'SUSPENDED').length}
          </div>
        </div>
        <div className="bg-white border border-[#DEE5E1] rounded-xl p-3.5">
          <div className="text-xs text-[#52655F]">Inactive</div>
          <div className="font-heading text-xl font-bold text-[#B45309] tabular-nums">
            {brands.filter((b) => b.status === 'INACTIVE' || b.status === 'SUSPENDED').length}
          </div>
        </div>
      </div>

      <label className="relative flex items-center">
        <Search className="w-4 h-4 text-[#52655F] absolute left-3.5 pointer-events-none" />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search brand or owner organisation"
          className="w-full min-h-[44px] bg-white border border-[#DEE5E1] rounded-xl pl-10 pr-3.5 text-sm text-[#06281F] placeholder:text-[#52655F] focus:outline-none focus:border-[#006A62]"
        />
      </label>

      <AdminFilterChips
        ariaLabel="Filter brands"
        activeKey={status}
        onChange={setStatus}
        items={[
          { key: 'all', label: 'All', count: brands.length },
          {
            key: 'active',
            label: 'Active',
            count: brands.filter((b) => b.status !== 'INACTIVE' && b.status !== 'SUSPENDED').length,
          },
          {
            key: 'inactive',
            label: 'Inactive',
            count: brands.filter((b) => b.status === 'INACTIVE' || b.status === 'SUSPENDED').length,
          },
        ]}
      />

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map((b) => {
          const inactive = b.status === 'INACTIVE' || b.status === 'SUSPENDED';
          return (
            <article
              key={b._id}
              className="bg-white border border-[#DEE5E1] rounded-2xl p-4 flex flex-col gap-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-10 h-10 rounded-xl bg-[#E6F7F2] text-[#006A62] inline-flex items-center justify-center shrink-0">
                    <Layers className="w-5 h-5" />
                  </span>
                  <div className="min-w-0">
                    <h2 className="font-heading text-base font-semibold text-[#06281F] truncate">
                      {b.name}
                    </h2>
                    <p className="text-xs text-[#52655F] truncate">
                      {b.organization?.name || 'Owner org'}
                    </p>
                  </div>
                </div>
                <AdminStatusBadge tone={inactive ? 'error' : 'mint'}>
                  {inactive ? 'Inactive' : 'Active'}
                </AdminStatusBadge>
              </div>
              {b.tagline && <p className="text-xs text-[#52655F] line-clamp-2">{b.tagline}</p>}
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="p-2.5 rounded-lg bg-[#F8FAF9] border border-[#DEE5E1]">
                  <span className="text-[#52655F] block">Properties</span>
                  <strong className="text-[#06281F] tabular-nums">{b.propertiesCount ?? 0}</strong>
                </div>
                <div className="p-2.5 rounded-lg bg-[#F8FAF9] border border-[#DEE5E1]">
                  <span className="text-[#52655F] block">Occupancy</span>
                  <strong className="text-[#006A62] tabular-nums">{b.occupancyPercent ?? 0}%</strong>
                </div>
              </div>
              <button
                type="button"
                disabled={brandMut.isPending}
                onClick={() =>
                  brandMut.mutate({
                    id: b._id,
                    payload: { status: inactive ? 'ACTIVE' : 'INACTIVE' },
                  })
                }
                className="min-h-[40px] rounded-lg border border-[#DEE5E1] bg-white hover:bg-[#F8FAF9] text-xs font-semibold text-[#06281F] cursor-pointer"
              >
                {inactive ? 'Activate brand' : 'Set inactive'}
              </button>
            </article>
          );
        })}
      </div>
    </div>
  );
}

/* ============================================================
   SA-PROP-01 — ALL PROPERTIES (/admin/properties)
   ============================================================ */
export function AdminPropertiesPage() {
  const queryClient = useQueryClient();
  const [city, setCity] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [inspectProp, setInspectProp] = useState(null);
  const [actionsProp, setActionsProp] = useState(null);

  const q = useQuery({
    queryKey: ['admin', 'resource', 'properties'],
    queryFn: () => adminService.listResource('properties'),
  });

  const propMut = useMutation({
    mutationFn: ({ id, payload }) => adminService.updateProperty(id, payload),
    onSuccess: () => {
      toast.success('Property listing updated');
      setActionsProp(null);
      queryClient.invalidateQueries({ queryKey: ['admin', 'resource', 'properties'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  if (q.isLoading) return <PageSkeleton rows={4} />;
  const properties = q.data?.items || [];
  const cities = Array.from(new Set(properties.map((p) => p.city).filter(Boolean))).sort();

  const classifyProp = (p) => {
    if (p.verificationStatus === 'PENDING') return 'review';
    if (p.verificationStatus === 'REJECTED') return 'rejected';
    if (p.isPublished && p.isVerified && p.status === 'ACTIVE') return 'live';
    return 'unpublished';
  };

  const cityScoped = city
    ? properties.filter((p) => String(p.city || '').toLowerCase() === city.toLowerCase())
    : properties;

  const counts = {
    all: cityScoped.length,
    live: cityScoped.filter((p) => classifyProp(p) === 'live').length,
    review: cityScoped.filter((p) => classifyProp(p) === 'review').length,
    unpublished: cityScoped.filter((p) => classifyProp(p) === 'unpublished').length,
    rejected: cityScoped.filter((p) => classifyProp(p) === 'rejected').length,
  };

  const filtered = cityScoped.filter((p) => {
    if (statusFilter !== 'all' && classifyProp(p) !== statusFilter) return false;
    if (!search.trim()) return true;
    const needle = search.toLowerCase();
    return [p.name, p.locality, p.city, p.organization?.name, p.propertyType].some((v) =>
      String(v || '').toLowerCase().includes(needle)
    );
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="hidden md:block">
          <h1 className="font-heading text-2xl font-semibold text-[#06281F]">All properties</h1>
          <p className="text-xs text-[#52655F] mt-0.5">
            Monitor marketplace listings, featured placement, and verification status.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 ml-auto">
          <label className="min-h-[40px] px-3.5 rounded-full bg-white border border-[#DEE5E1] inline-flex items-center gap-1.5 text-xs font-medium text-[#06281F]">
            <MapPin className="w-3.5 h-3.5 text-[#008B80]" />
            <select
              aria-label="Filter properties by city"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="bg-transparent focus:outline-none cursor-pointer"
            >
              <option value="">All cities</option>
              {cities.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            onClick={() => adminService.downloadExport('properties', 'csv')}
            className="min-h-[40px] px-3.5 rounded-full bg-[#E6F7F2] text-[#006A62] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> CSV
          </button>
          <button
            type="button"
            onClick={() => adminService.downloadExport('properties', 'xlsx')}
            className="min-h-[40px] px-3.5 rounded-full bg-[#06281F] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> Excel
          </button>
        </div>
      </div>

      <label className="relative flex items-center">
        <Search className="w-4 h-4 text-[#52655F] absolute left-3.5 pointer-events-none" />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search property, owner, city or type"
          className="w-full min-h-[44px] bg-white border border-[#DEE5E1] rounded-xl pl-10 pr-3.5 text-sm text-[#06281F] placeholder:text-[#52655F] focus:outline-none focus:border-[#006A62]"
        />
      </label>

      <AdminFilterChips
        ariaLabel="Filter properties by status"
        activeKey={statusFilter}
        onChange={setStatusFilter}
        items={[
          { key: 'all', label: 'All', count: counts.all },
          { key: 'live', label: 'Live', count: counts.live },
          { key: 'review', label: 'Under review', count: counts.review },
          { key: 'unpublished', label: 'Unpublished', count: counts.unpublished },
          { key: 'rejected', label: 'Rejected', count: counts.rejected },
        ]}
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {filtered.map((p) => {
          const state = classifyProp(p);
          return (
            <article
              key={p._id}
              className="bg-white border border-[#DEE5E1] rounded-2xl p-4 flex flex-col gap-3"
            >
              <div className="flex items-start gap-3">
                {p.images?.[0]?.url ? (
                  <img
                    src={p.images[0].url}
                    alt={p.name}
                    className="w-16 h-16 rounded-lg object-cover shrink-0 border border-[#DEE5E1]"
                  />
                ) : (
                  <div className="w-16 h-16 rounded-lg bg-[#E6F7F2] text-[#006A62] inline-flex items-center justify-center shrink-0">
                    <Building2 className="w-6 h-6" />
                  </div>
                )}
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="font-heading text-base font-semibold text-[#06281F] truncate">
                      {p.name}
                    </h2>
                    <AdminStatusBadge
                      tone={
                        state === 'live'
                          ? 'mint'
                          : state === 'review'
                            ? 'warning'
                            : state === 'rejected'
                              ? 'error'
                              : 'neutral'
                      }
                    >
                      {state === 'live'
                        ? 'Live'
                        : state === 'review'
                          ? 'Under review'
                          : state === 'rejected'
                            ? 'Rejected'
                            : 'Unpublished'}
                    </AdminStatusBadge>
                  </div>
                  <p className="text-xs text-[#52655F] truncate">
                    {p.propertyType || 'HOSTEL'} · {p.locality}, {p.city}
                  </p>
                  <p className="text-xs font-medium text-[#006A62] truncate">
                    {p.organization?.name || 'Owner org'}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#52655F] tabular-nums">
                <span className="px-2 py-0.5 rounded-full bg-[#E6F7F2] text-[#006A62] font-medium">
                  {p.planName || 'Free'}
                </span>
                <span>
                  {p.bedCounts?.total ?? p.totalBeds ?? 0} total ·{' '}
                  {p.bedCounts?.occupied ?? p.occupiedBeds ?? 0} occ ·{' '}
                  {p.bedCounts?.booked ?? 0} booked ·{' '}
                  {p.bedCounts?.onHold ?? 0} hold ·{' '}
                  {p.bedCounts?.vacant ?? p.availableBeds ?? 0} vac ·{' '}
                  {p.bedCounts?.blocked ?? 0} blk
                </span>
                <span>from {formatINR(p.startingRentPaise)}</span>
                <span>{p.leadsCount ?? 0} leads</span>
                {p.isFeatured && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FFF4DB] text-[#79510E] font-medium">
                    <Star className="w-3 h-3" /> Featured
                  </span>
                )}
              </div>

              {state === 'review' ? (
                <Link
                  to="/admin/verifications"
                  className="min-h-[42px] px-4 rounded-lg bg-[#FFF4DB] text-[#79510E] text-xs font-semibold inline-flex items-center justify-center hover:opacity-90"
                >
                  Review in queue →
                </Link>
              ) : (
                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setInspectProp(p)}
                    className="flex-1 min-h-[42px] px-3 rounded-lg bg-[#006A62] hover:bg-[#005142] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" /> Inspect
                  </button>
                  <button
                    type="button"
                    disabled={propMut.isPending}
                    onClick={() =>
                      propMut.mutate({ id: p._id, payload: { isFeatured: !p.isFeatured } })
                    }
                    className="min-h-[42px] px-3.5 rounded-lg bg-[#E6F7F2] text-[#006A62] text-xs font-semibold cursor-pointer"
                  >
                    {p.isFeatured ? 'Unfeature' : 'Feature'}
                  </button>
                  <button
                    type="button"
                    aria-label={`More actions for ${p.name}`}
                    onClick={() => setActionsProp(p)}
                    className="w-[42px] h-[42px] rounded-lg border border-[#DEE5E1] bg-white hover:bg-[#F8FAF9] inline-flex items-center justify-center text-[#06281F] cursor-pointer shrink-0"
                  >
                    <MoreHorizontal className="w-4 h-4" />
                  </button>
                </div>
              )}
            </article>
          );
        })}
      </div>

      {filtered.length === 0 && (
        <div className="bg-white border border-[#DEE5E1] rounded-2xl p-8 text-center">
          <h2 className="font-heading text-base font-semibold text-[#06281F]">No properties match</h2>
          <p className="text-xs text-[#52655F] mt-1">Try clearing your search or switching status filters.</p>
        </div>
      )}

      {/* Inspect Property Sheet */}
      <AdminSheet
        open={Boolean(inspectProp)}
        onClose={() => setInspectProp(null)}
        title={inspectProp?.name || 'Property'}
        subtitle={inspectProp ? `${inspectProp.locality}, ${inspectProp.city}` : ''}
        maxWidth="max-w-lg"
      >
        {inspectProp && (
          <div className="flex flex-col gap-4 text-xs">
            {inspectProp.images?.[0]?.url && (
              <img
                src={inspectProp.images[0].url}
                alt={inspectProp.name}
                className="w-full h-44 object-cover rounded-xl border border-[#DEE5E1]"
              />
            )}
            <div className="grid grid-cols-2 gap-2.5">
              <div className="p-3 rounded-xl bg-[#F8FAF9] border border-[#DEE5E1]">
                <div className="text-[#52655F]">Starting rent</div>
                <div className="font-semibold text-[#006A62]">{formatINR(inspectProp.startingRentPaise)}/mo</div>
              </div>
              <div className="p-3 rounded-xl bg-[#F8FAF9] border border-[#DEE5E1]">
                <div className="text-[#52655F]">Deposit · Beds</div>
                <div className="font-semibold text-[#06281F]">
                  {formatINR(inspectProp.securityDepositPaise)} · {inspectProp.totalBeds ?? 0} beds
                </div>
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {inspectProp.hasFood && <AdminStatusBadge tone="mint">Food included</AdminStatusBadge>}
              {inspectProp.hasWifi && <AdminStatusBadge tone="mint">Wi-Fi</AdminStatusBadge>}
              {inspectProp.hasAc && <AdminStatusBadge tone="mint">AC</AdminStatusBadge>}
              {inspectProp.hasCctv && <AdminStatusBadge tone="mint">CCTV</AdminStatusBadge>}
            </div>
            <div className="grid grid-cols-2 gap-2 pt-1">
              {!(inspectProp.isVerified && inspectProp.isPublished) && (
                <Link
                  to="/admin/verifications"
                  onClick={() => setInspectProp(null)}
                  className="min-h-[44px] rounded-lg bg-[#006A62] text-white font-semibold inline-flex items-center justify-center gap-1.5"
                >
                  <CheckCircle2 className="w-4 h-4" /> Verify in queue
                </Link>
              )}
              <button
                type="button"
                onClick={() => {
                  propMut.mutate({
                    id: inspectProp._id,
                    payload: { isPublished: false, verificationStatus: 'SUSPENDED' },
                  });
                  setInspectProp(null);
                }}
                className="min-h-[44px] rounded-lg bg-[#FCEDEA] text-[#B42318] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Ban className="w-4 h-4" /> Suspend listing
              </button>
            </div>
          </div>
        )}
      </AdminSheet>

      {/* Overflow Sheet */}
      <AdminSheet
        open={Boolean(actionsProp)}
        onClose={() => setActionsProp(null)}
        title={actionsProp?.name || 'Property actions'}
        maxWidth="max-w-sm"
      >
        {actionsProp && (
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={() =>
                propMut.mutate({
                  id: actionsProp._id,
                  payload: { isPublished: !actionsProp.isPublished },
                })
              }
              className="min-h-[46px] px-3.5 rounded-lg border border-[#DEE5E1] bg-white hover:bg-[#F8FAF9] text-sm font-medium text-[#06281F] text-left cursor-pointer"
            >
              {actionsProp.isPublished ? 'Unpublish listing' : 'Publish listing'}
            </button>
            <button
              type="button"
              onClick={() =>
                propMut.mutate({
                  id: actionsProp._id,
                  payload: { isFeatured: !actionsProp.isFeatured },
                })
              }
              className="min-h-[46px] px-3.5 rounded-lg border border-[#DEE5E1] bg-white hover:bg-[#F8FAF9] text-sm font-medium text-[#06281F] text-left cursor-pointer"
            >
              {actionsProp.isFeatured ? 'Remove featured badge' : 'Mark as featured'}
            </button>
            <button
              type="button"
              onClick={() =>
                propMut.mutate({
                  id: actionsProp._id,
                  payload: { isPublished: false, status: 'SUSPENDED', verificationStatus: 'SUSPENDED' },
                })
              }
              className="min-h-[46px] px-3.5 rounded-lg bg-[#FCEDEA] text-[#B42318] text-sm font-semibold text-left cursor-pointer"
            >
              Suspend listing
            </button>
          </div>
        )}
      </AdminSheet>
    </div>
  );
}

/* ============================================================
   SA-USR-01 — CUSTOMERS & RESIDENTS (/admin/customers, /admin/residents)
   ============================================================ */
export function AdminUsersDirectoryPage({ defaultTab = 'all' }) {
  const queryClient = useQueryClient();
  const { user: adminUser } = useAuthStore();
  const [tab, setTab] = useState(defaultTab);
  const [residencyFilter, setResidencyFilter] = useState('living');
  const [chip, setChip] = useState('all');
  const [search, setSearch] = useState('');
  const [inspectUser, setInspectUser] = useState(null);
  const [contactRevealed, setContactRevealed] = useState(false);
  const [actionsUser, setActionsUser] = useState(null);
  const [messageUser, setMessageUser] = useState(null);
  const [messageText, setMessageText] = useState('');
  const [suspendUser, setSuspendUser] = useState(null);
  const [suspendReason, setSuspendReason] = useState('Spam or promotional abuse');
  const [suspendDuration, setSuspendDuration] = useState('30 days');
  const [exportOpen, setExportOpen] = useState(false);
  const [exportIncludeContact, setExportIncludeContact] = useState(false);
  const [exportReason, setExportReason] = useState('');

  const [prevDefaultTab, setPrevDefaultTab] = useState(defaultTab);
  if (defaultTab !== prevDefaultTab) {
    setPrevDefaultTab(defaultTab);
    setTab(defaultTab);
  }

  const usersQ = useQuery({
    queryKey: ['admin', 'resource', 'customers'],
    queryFn: () => adminService.listResource('customers'),
  });

  const detailQ = useQuery({
    queryKey: ['admin', 'customer-detail', inspectUser?._id],
    queryFn: () => adminService.getCustomerDetails(inspectUser._id),
    enabled: Boolean(inspectUser?._id),
  });

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['admin', 'resource', 'customers'] });
    queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] });
  };

  const userStatusMut = useMutation({
    mutationFn: ({ id, status }) => adminService.updateUserStatus(id, status),
    onSuccess: (_, vars) => {
      toast.success(`User account ${vars.status === 'SUSPENDED' ? 'suspended' : 'reactivated'}`);
      setSuspendUser(null);
      refresh();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const accessMut = useMutation({
    mutationFn: ({ id, myStayRestricted }) =>
      adminService.updateResidentAccess(id, { myStayRestricted }),
    onSuccess: () => {
      toast.success('My Stay access control updated');
      refresh();
      if (inspectUser?._id) {
        queryClient.invalidateQueries({ queryKey: ['admin', 'customer-detail', inspectUser._id] });
      }
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const resetSessionsMut = useMutation({
    mutationFn: (id) => adminService.resetUserSessions(id),
    onSuccess: () => {
      toast.success('Login sessions reset for user');
      setActionsUser(null);
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const messageMut = useMutation({
    mutationFn: ({ userId, text }) =>
      adminService.sendDirectNotice({
        userId,
        type: 'SUPPORT',
        title: 'Support message from Hostelzzz',
        message: text,
      }),
    onSuccess: () => {
      toast.success('Support message sent');
      setMessageUser(null);
      setMessageText('');
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  if (usersQ.isLoading) return <PageSkeleton rows={4} />;
  const users = usersQ.data?.items || [];

  const residentUsers = users.filter((u) => Boolean(u.activeStay));
  const livingNowCount = residentUsers.filter((u) => ['ACTIVE', 'NOTICE_PERIOD'].includes(u.activeStay?.status)).length;
  const pastCount = residentUsers.filter((u) => !['ACTIVE', 'NOTICE_PERIOD'].includes(u.activeStay?.status)).length;

  const baseList = tab === 'residents'
    ? residentUsers.filter((u) => {
        const isLiving = ['ACTIVE', 'NOTICE_PERIOD'].includes(u.activeStay?.status);
        return residencyFilter === 'living' ? isLiving : !isLiving;
      })
    : users;

  const filtered = baseList.filter((u) => {
    if (chip === 'flagged' && !(u.reportsCount > 0)) return false;
    if (chip === 'unverified' && (u.isEmailVerified || u.isPhoneVerified)) return false;
    if (chip === 'suspended' && u.status !== 'SUSPENDED') return false;
    if (!search.trim()) return true;
    const needle = search.toLowerCase();
    return [u.fullName, u.email, u.phone, u.preferredCity, u.activeStay?.propertyName].some((v) =>
      String(v || '').toLowerCase().includes(needle)
    );
  });

  const handleExport = async (format) => {
    if (exportIncludeContact && !exportReason.trim()) {
      toast.error('Please enter a reason to export personal contact details.');
      return;
    }
    try {
      await adminService.logAuditAction({
        action: 'EXPORT_USERS',
        resourceType: 'User',
        description: `Exported users (${format.toUpperCase()})${exportIncludeContact ? ` with contact details: ${exportReason}` : ''}`,
      });
    } catch {
      // non-blocking
    }
    adminService.downloadExport(
      'customers',
      format,
      exportIncludeContact ? { includeContact: 'true', reason: exportReason.trim() } : {}
    );
    setExportOpen(false);
    toast.success(`${format.toUpperCase()} export generated · Audited`);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="hidden md:block">
          <h1 className="font-heading text-2xl font-semibold text-[#06281F]">
            Customers &amp; residents
          </h1>
          <p className="text-xs text-[#52655F] mt-0.5">
            Privacy-masked directory with audited contact reveal and stay access controls.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setExportIncludeContact(false);
            setExportReason('');
            setExportOpen(true);
          }}
          className="ml-auto min-h-[40px] px-3.5 rounded-full bg-[#06281F] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5 text-[#02D8B4]" /> Export
        </button>
      </div>

      <label className="relative flex items-center">
        <Search className="w-4 h-4 text-[#52655F] absolute left-3.5 pointer-events-none" />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search name, city, property or phone"
          className="w-full min-h-[44px] bg-white border border-[#DEE5E1] rounded-xl pl-10 pr-3.5 text-sm text-[#06281F] placeholder:text-[#52655F] focus:outline-none focus:border-[#006A62]"
        />
      </label>

      <AdminSegmentedTabs
        ariaLabel="User directory tabs"
        activeKey={tab}
        onChange={(next) => {
          setTab(next);
          setChip('all');
        }}
        items={[
          { key: 'all', label: 'All users', count: users.length },
          { key: 'residents', label: 'Residents', count: residentUsers.length },
        ]}
      />

      {tab === 'residents' && (
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setResidencyFilter('living')}
            className={`min-h-[36px] px-3.5 rounded-full text-xs font-medium cursor-pointer tabular-nums ${
              residencyFilter === 'living'
                ? 'bg-[#E6F7F2] border border-[#006A62] text-[#006A62]'
                : 'bg-white border border-[#DEE5E1] text-[#52655F]'
            }`}
          >
            Living now {livingNowCount}
          </button>
          <button
            type="button"
            onClick={() => setResidencyFilter('past')}
            className={`min-h-[36px] px-3.5 rounded-full text-xs font-medium cursor-pointer tabular-nums ${
              residencyFilter === 'past'
                ? 'bg-[#E6F7F2] border border-[#006A62] text-[#006A62]'
                : 'bg-white border border-[#DEE5E1] text-[#52655F]'
            }`}
          >
            Past {pastCount}
          </button>
        </div>
      )}

      <AdminFilterChips
        ariaLabel="Quick user filters"
        activeKey={chip}
        onChange={setChip}
        items={[
          { key: 'all', label: 'All' },
          { key: 'flagged', label: 'Flagged' },
          { key: 'unverified', label: 'Unverified' },
          { key: 'suspended', label: 'Suspended' },
        ]}
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
        {filtered.map((u) => {
          const verified = u.isEmailVerified || u.isPhoneVerified;
          return (
            <article
              key={u._id}
              className="bg-white border border-[#DEE5E1] rounded-2xl p-4 flex flex-col gap-2.5"
            >
              <div className="flex items-start justify-between gap-2.5">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-10 h-10 rounded-full bg-[#E6F7F2] text-[#006A62] font-heading font-semibold text-xs inline-flex items-center justify-center shrink-0">
                    {getInitials(u.fullName, 'US')}
                  </span>
                  <div className="min-w-0">
                    <h2 className="font-heading text-sm font-semibold text-[#06281F] truncate">
                      {u.fullName}
                    </h2>
                    <p className="text-[11px] text-[#52655F] font-mono truncate">
                      USR-{String(u._id || '').slice(-4).toUpperCase()}
                    </p>
                  </div>
                </div>
                <AdminStatusBadge
                  tone={u.status === 'SUSPENDED' ? 'error' : verified ? 'mint' : 'warning'}
                >
                  {u.status === 'SUSPENDED' ? 'Suspended' : verified ? 'Active' : 'Unverified'}
                </AdminStatusBadge>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {(u.roles || ['CUSTOMER']).map((r) => (
                  <span
                    key={r}
                    className="px-2 py-0.5 rounded-full bg-[#F8FAF9] border border-[#DEE5E1] text-[10px] font-medium text-[#52655F]"
                  >
                    {r}
                  </span>
                ))}
                {u.reportsCount > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-[#FCEDEA] text-[#B42318] text-[10px] font-medium">
                    {u.reportsCount} report{u.reportsCount === 1 ? '' : 's'}
                  </span>
                )}
              </div>

              {u.activeStay && (
                <p className="text-xs text-[#006A62] font-medium flex items-center gap-1.5">
                  <BedDouble className="w-3.5 h-3.5 shrink-0" />
                  {u.activeStay.status === 'NOTICE_PERIOD'
                    ? `Notice given · ${u.activeStay.propertyName}`
                    : `${u.activeStay.propertyName}${u.activeStay.bedNumber ? ` · ${u.activeStay.bedNumber}` : ''}`}
                </p>
              )}

              <div className="text-xs text-[#52655F] space-y-0.5 tabular-nums">
                <p>
                  {u.preferredCity || 'Hyderabad'} · {verified ? 'Verified' : 'Not verified'} · Joined{' '}
                  {formatDateIN(u.createdAt)}
                </p>
                <p className="truncate font-mono text-[11px]">
                  {maskPhone(u.phone)} · {maskEmail(u.email)}
                </p>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setContactRevealed(false);
                    setInspectUser(u);
                  }}
                  className="flex-1 min-h-[40px] px-3 rounded-lg bg-[#006A62] hover:bg-[#005142] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5" /> View
                </button>
                <button
                  type="button"
                  aria-label={`More actions for ${u.fullName}`}
                  onClick={() => setActionsUser(u)}
                  className="w-10 h-10 rounded-lg border border-[#DEE5E1] bg-white hover:bg-[#F8FAF9] inline-flex items-center justify-center text-[#06281F] cursor-pointer shrink-0"
                >
                  <MoreHorizontal className="w-4 h-4" />
                </button>
              </div>
            </article>
          );
        })}
      </div>

      {filtered.length === 0 && (
        <div className="bg-white border border-[#DEE5E1] rounded-2xl p-8 text-center">
          <h2 className="font-heading text-base font-semibold text-[#06281F]">No users match</h2>
          <p className="text-xs text-[#52655F] mt-1">Try clearing your search or switching filter chips.</p>
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setChip('all');
            }}
            className="mt-3 min-h-[40px] px-4 rounded-full bg-[#E6F7F2] text-[#006A62] text-xs font-semibold cursor-pointer"
          >
            Reset filters
          </button>
        </div>
      )}

      {/* User Detail Sheet with Audited Contact Reveal */}
      <AdminSheet
        open={Boolean(inspectUser)}
        onClose={() => setInspectUser(null)}
        title={inspectUser?.fullName || 'User detail'}
        subtitle={inspectUser ? `USR-${String(inspectUser._id || '').slice(-4).toUpperCase()} · ${inspectUser.preferredCity || 'India'}` : ''}
        maxWidth="max-w-lg"
      >
        {inspectUser && (
          <div className="flex flex-col gap-4 text-xs">
            <div className="p-3.5 rounded-xl bg-[#F8FAF9] border border-[#DEE5E1] space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-[#06281F]">Contact details (masked)</span>
                {!contactRevealed && (
                  <button
                    type="button"
                    onClick={async () => {
                      setContactRevealed(true);
                      try {
                        await adminService.logAuditAction({
                          action: 'REVEAL_USER_CONTACT',
                          resourceType: 'User',
                          resourceId: inspectUser._id,
                          description: `Contact revealed for ${inspectUser.fullName} · Support verification`,
                        });
                      } catch {
                        // non-blocking
                      }
                    }}
                    className="text-xs font-semibold text-[#006A62] hover:underline cursor-pointer"
                  >
                    Show contact
                  </button>
                )}
              </div>
              <div className="font-mono text-[#06281F]">
                {contactRevealed
                  ? `${inspectUser.phone || '—'} · ${inspectUser.email || '—'}`
                  : 'Hidden until revealed (access logged)'}
              </div>
              {contactRevealed && (
                <div className="text-[11px] text-[#006A62]">
                  Logged: {adminUser?.fullName || 'Super Admin'} · Support verification
                </div>
              )}
            </div>

            {inspectUser.activeStay && (
              <div className="p-3.5 rounded-xl bg-[#FFF4DB] border border-[#FFF4DB] flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="font-semibold text-[#79510E] flex items-center gap-1.5">
                    <ShieldAlert className="w-4 h-4" /> My Stay access control
                  </div>
                  <div className="text-[#79510E]/90 mt-0.5">
                    {inspectUser.activeStay.propertyName} · {inspectUser.activeStay.status}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={accessMut.isPending}
                  onClick={() =>
                    accessMut.mutate({
                      id: inspectUser.activeStay.residentId || inspectUser.activeStay.stayId,
                      myStayRestricted: !inspectUser.activeStay.myStayRestricted,
                    })
                  }
                  className={`min-h-[36px] px-3 rounded-lg font-semibold cursor-pointer ${
                    inspectUser.activeStay.myStayRestricted
                      ? 'bg-[#006A62] text-white'
                      : 'bg-[#B42318] text-white'
                  }`}
                >
                  {inspectUser.activeStay.myStayRestricted ? 'Restore access' : 'Restrict access'}
                </button>
              </div>
            )}

            <div className="space-y-2">
              <h3 className="font-heading text-sm font-semibold text-[#06281F]">
                Bookings ({detailQ.data?.bookings?.length || 0})
              </h3>
              {(detailQ.data?.bookings || []).slice(0, 4).map((b) => (
                <div
                  key={b._id}
                  className="p-3 rounded-xl border border-[#DEE5E1] flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-[#06281F] truncate">
                      {b.bookingNumber} · {b.property?.name || 'Property'}
                    </div>
                    <div className="text-[#52655F]">Move-in {formatDateIN(b.moveInDate)}</div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-semibold text-[#006A62] tabular-nums">
                      {formatINR(b.pricing?.monthlyRentPaise)}
                    </div>
                    <span className="text-[10px] font-medium text-[#52655F]">{b.status}</span>
                  </div>
                </div>
              ))}
              {!detailQ.isLoading && (detailQ.data?.bookings || []).length === 0 && (
                <p className="text-[#52655F] p-3 rounded-xl bg-[#F8FAF9]">No bookings yet.</p>
              )}
            </div>
          </div>
        )}
      </AdminSheet>

      {/* Overflow Actions Sheet */}
      <AdminSheet
        open={Boolean(actionsUser)}
        onClose={() => setActionsUser(null)}
        title={actionsUser?.fullName || 'User actions'}
        maxWidth="max-w-sm"
      >
        {actionsUser && (
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={() => {
                setMessageUser(actionsUser);
                setActionsUser(null);
              }}
              className="min-h-[46px] px-3.5 rounded-lg border border-[#DEE5E1] bg-white hover:bg-[#F8FAF9] text-sm font-medium text-[#06281F] text-left cursor-pointer"
            >
              Send support message
            </button>
            <button
              type="button"
              onClick={() => resetSessionsMut.mutate(actionsUser._id)}
              className="min-h-[46px] px-3.5 rounded-lg border border-[#DEE5E1] bg-white hover:bg-[#F8FAF9] text-sm font-medium text-[#06281F] text-left cursor-pointer"
            >
              Reset login sessions
            </button>
            <button
              type="button"
              onClick={() => {
                const target = actionsUser;
                setActionsUser(null);
                if (target.status === 'SUSPENDED') {
                  userStatusMut.mutate({ id: target._id, status: 'ACTIVE' });
                } else {
                  setSuspendUser(target);
                }
              }}
              className={`min-h-[46px] px-3.5 rounded-lg text-sm font-semibold text-left cursor-pointer ${
                actionsUser.status === 'SUSPENDED'
                  ? 'bg-[#E6F7F2] text-[#006A62]'
                  : 'bg-[#FCEDEA] text-[#B42318]'
              }`}
            >
              {actionsUser.status === 'SUSPENDED' ? 'Reactivate user' : 'Suspend user'}
            </button>
          </div>
        )}
      </AdminSheet>

      {/* Send Support Message Sheet */}
      <AdminSheet
        open={Boolean(messageUser)}
        onClose={() => setMessageUser(null)}
        title={`Support message · ${messageUser?.fullName || ''}`}
        maxWidth="max-w-md"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!messageUser || !messageText.trim()) return;
            messageMut.mutate({ userId: messageUser._id, text: messageText.trim() });
          }}
          className="flex flex-col gap-3"
        >
          <textarea
            required
            rows={4}
            value={messageText}
            onChange={(e) => setMessageText(e.target.value)}
            placeholder="Write a support message..."
            className="rounded-lg border border-[#DEE5E1] px-3 py-2.5 text-sm text-[#06281F] focus:outline-none focus:border-[#006A62]"
          />
          <button
            type="submit"
            disabled={messageMut.isPending}
            className="min-h-[44px] rounded-lg bg-[#006A62] hover:bg-[#005142] text-white text-sm font-semibold cursor-pointer"
          >
            Send message
          </button>
        </form>
      </AdminSheet>

      {/* Suspend User Sheet */}
      <AdminSheet
        open={Boolean(suspendUser)}
        onClose={() => setSuspendUser(null)}
        title={`Suspend ${suspendUser?.fullName || 'user'}`}
        maxWidth="max-w-md"
      >
        <div className="flex flex-col gap-4 text-xs">
          <label className="flex flex-col gap-1.5">
            <span className="font-medium text-[#06281F]">Reason</span>
            <select
              value={suspendReason}
              onChange={(e) => setSuspendReason(e.target.value)}
              className="min-h-[44px] rounded-lg border border-[#DEE5E1] px-3 text-sm text-[#06281F] bg-white"
            >
              <option>Spam or promotional abuse</option>
              <option>Suspected fraud</option>
              <option>Harassment or abuse</option>
              <option>Legal request</option>
              <option>Other</option>
            </select>
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="font-medium text-[#06281F]">Duration</span>
            <select
              value={suspendDuration}
              onChange={(e) => setSuspendDuration(e.target.value)}
              className="min-h-[44px] rounded-lg border border-[#DEE5E1] px-3 text-sm text-[#06281F] bg-white"
            >
              <option>7 days</option>
              <option>30 days</option>
              <option>Until reviewed</option>
            </select>
          </label>
          <p className="p-3 rounded-xl bg-[#FFF4DB] text-[#79510E]">
            Active stay continues; app access blocked. Audit entry will be recorded.
          </p>
          <button
            type="button"
            disabled={userStatusMut.isPending}
            onClick={() => {
              if (!suspendUser) return;
              userStatusMut.mutate({ id: suspendUser._id, status: 'SUSPENDED' });
            }}
            className="min-h-[44px] rounded-lg bg-[#B42318] text-white text-sm font-semibold cursor-pointer"
          >
            Confirm suspension
          </button>
        </div>
      </AdminSheet>

      {/* Privacy-Gated Export Sheet */}
      <AdminSheet
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        title="Export users"
        subtitle="Default fields: User ID, city, role, joined date, status. Exports are audited."
        maxWidth="max-w-md"
      >
        <div className="flex flex-col gap-4 text-xs">
          <label className="flex items-center gap-2.5 p-3 rounded-xl bg-[#F8FAF9] border border-[#DEE5E1] cursor-pointer">
            <input
              type="checkbox"
              checked={exportIncludeContact}
              onChange={(e) => setExportIncludeContact(e.target.checked)}
              className="w-4 h-4 accent-[#006A62]"
            />
            <span className="font-medium text-[#06281F]">Include contact details</span>
          </label>
          {exportIncludeContact && (
            <label className="flex flex-col gap-1.5">
              <span className="font-medium text-[#06281F]">
                Reason for exporting personal contact details
              </span>
              <input
                type="text"
                value={exportReason}
                onChange={(e) => setExportReason(e.target.value)}
                placeholder="e.g. Support follow-up or compliance request"
                className="min-h-[44px] rounded-lg border border-[#DEE5E1] px-3 text-sm text-[#06281F]"
              />
            </label>
          )}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => handleExport('csv')}
              className="min-h-[44px] rounded-lg bg-[#E6F7F2] text-[#006A62] text-sm font-semibold cursor-pointer"
            >
              Export CSV
            </button>
            <button
              type="button"
              onClick={() => handleExport('xlsx')}
              className="min-h-[44px] rounded-lg bg-[#006A62] text-white text-sm font-semibold cursor-pointer"
            >
              Export Excel
            </button>
          </div>
        </div>
      </AdminSheet>
    </div>
  );
}
