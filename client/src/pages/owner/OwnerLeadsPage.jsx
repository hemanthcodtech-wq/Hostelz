import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowUpRight,
  Lock,
  Navigation,
  Phone,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { ownerService } from '../../services/owner.service';
import { useAuthStore } from '../../store/useAuthStore';
import { PageSkeleton } from '../../components/common/StateFeedback';
import { formatISTDateTime, getErrorMessage, getInitials } from '../../utils/format';
import { OwnerFilterTabs, OwnerStatusBadge } from '../../components/owner/OwnerStitchUI';

const STATUS_OPTIONS = [
  { value: 'NEW', label: 'New', tone: 'mint' },
  { value: 'CALLED', label: 'Called', tone: 'warning' },
  { value: 'VISITED', label: 'Visited', tone: 'mint' },
  { value: 'JOINED', label: 'Joined', tone: 'success' },
  { value: 'NOT_INTERESTED', label: 'Not interested', tone: 'neutral' },
];

const ACTION_LABELS = {
  CALL: 'Called hostel',
  WHATSAPP: 'WhatsApp tap',
  DIRECTIONS: 'Checked directions',
};

export default function OwnerLeadsPage() {
  const queryClient = useQueryClient();
  const { activeOrganizationId, activePropertyId } = useAuthStore();
  const [statusFilter, setStatusFilter] = useState('ALL');

  const leadsQuery = useQuery({
    queryKey: ['owner', 'leads', activeOrganizationId, activePropertyId, statusFilter],
    queryFn: () =>
      ownerService.listLeads({
        ...(activePropertyId ? { propertyId: activePropertyId } : {}),
        ...(statusFilter !== 'ALL' ? { status: statusFilter } : {}),
      }),
    enabled: Boolean(activeOrganizationId),
    retry: (count, err) => err?.response?.status !== 403 && count < 2,
  });

  const updateMut = useMutation({
    mutationFn: ({ leadId, status }) => ownerService.updateLead(leadId, { status }),
    onSuccess: () => {
      toast.success('Lead status updated');
      queryClient.invalidateQueries({ queryKey: ['owner', 'leads'] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  if (leadsQuery.isLoading) return <PageSkeleton rows={4} />;

  if (leadsQuery.error?.response?.status === 403) {
    return (
      <div className="max-w-xl mx-auto bg-white border border-[#DEE5E1] rounded-3xl p-6 text-center space-y-4">
        <span className="w-12 h-12 rounded-full bg-[#E6F7F2] text-[#006A62] inline-flex items-center justify-center">
          <Lock className="w-6 h-6" />
        </span>
        <div className="space-y-1">
          <h1 className="font-heading text-xl font-semibold text-[#06281F]">
            Upgrade to Plus to unlock Leads
          </h1>
          <p className="text-xs text-[#52655F]">
            See every customer who taps Call, WhatsApp, or Directions on your hostel — with instant alerts and follow-up tracking.
          </p>
        </div>
        <Link
          to="/owner/subscription"
          className="min-h-11 px-5 rounded-xl bg-[#006A62] text-white text-sm font-semibold inline-flex items-center gap-1.5"
        >
          Upgrade plan <ArrowUpRight className="w-4 h-4" />
        </Link>
      </div>
    );
  }

  const leads = leadsQuery.data?.leads || [];
  const counts = leadsQuery.data?.counts || {};

  return (
    <div className="flex flex-col gap-4 max-w-5xl">
      <div className="hidden md:flex items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-semibold text-[#06281F]">Leads</h1>
          <p className="text-xs text-[#52655F] mt-0.5">
            Customers who checked your hostel&apos;s phone, WhatsApp, or directions
          </p>
        </div>
      </div>

      <OwnerFilterTabs
        ariaLabel="Filter leads by status"
        activeKey={statusFilter}
        onChange={setStatusFilter}
        items={[
          { key: 'ALL', label: 'All', count: counts.ALL || 0 },
          { key: 'NEW', label: 'New', count: counts.NEW || 0 },
          { key: 'CALLED', label: 'Called', count: counts.CALLED || 0 },
          { key: 'VISITED', label: 'Visited', count: counts.VISITED || 0 },
          { key: 'JOINED', label: 'Joined', count: counts.JOINED || 0 },
          { key: 'NOT_INTERESTED', label: 'Not interested', count: counts.NOT_INTERESTED || 0 },
        ]}
      />

      {leads.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#DEE5E1] p-8 flex flex-col items-center text-center gap-2">
          <span className="w-11 h-11 rounded-full bg-[#E6F7F2] text-[#006A62] inline-flex items-center justify-center">
            <Users className="w-5 h-5" />
          </span>
          <h2 className="font-heading text-base font-semibold text-[#06281F]">No leads yet</h2>
          <p className="text-xs text-[#52655F] max-w-sm">
            When logged-in customers tap Call, WhatsApp, or Directions on your listing, they appear here automatically.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {leads.map((lead) => {
            const phone = lead.customerPhone || '';
            const waRaw = String(phone).replace(/\D/g, '');
            const waDigits = waRaw.length === 10 ? `91${waRaw}` : waRaw;
            const statusMeta = STATUS_OPTIONS.find((o) => o.value === lead.status) || STATUS_OPTIONS[0];
            return (
              <article
                key={lead._id}
                className="bg-white rounded-2xl border border-[#DEE5E1] p-4 flex flex-col gap-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-10 h-10 rounded-full bg-[#E6F7F2] text-[#006A62] font-heading text-sm font-semibold inline-flex items-center justify-center shrink-0">
                      {getInitials(lead.customerName, 'LD')}
                    </span>
                    <div className="min-w-0">
                      <h2 className="font-heading text-sm font-semibold text-[#06281F] truncate">
                        {lead.customerName || 'Customer'}
                      </h2>
                      <div className="text-xs text-[#52655F] tabular-nums">{phone || 'Phone not shared'}</div>
                    </div>
                  </div>
                  <OwnerStatusBadge tone={statusMeta.tone}>{statusMeta.label}</OwnerStatusBadge>
                </div>

                <div className="rounded-xl bg-[#F8FAF9] border border-[#DEE5E1] px-3 py-2 text-xs text-[#52655F] space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-[#06281F] truncate">
                      {lead.property?.name || 'Hostel'}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[#006A62] shrink-0">
                      {lead.lastAction === 'DIRECTIONS' ? (
                        <Navigation className="w-3.5 h-3.5" />
                      ) : lead.lastAction === 'WHATSAPP' ? (
                        <ShieldCheck className="w-3.5 h-3.5" />
                      ) : (
                        <Phone className="w-3.5 h-3.5" />
                      )}
                      {ACTION_LABELS[lead.lastAction] || lead.lastAction}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[11px]">
                    <span>{formatISTDateTime(lead.lastCheckedAt)}</span>
                    <span>
                      {(lead.interactionCount || 1)} interaction{(lead.interactionCount || 1) === 1 ? '' : 's'}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                  {phone && (
                    <a
                      href={`tel:${phone}`}
                      className="min-h-10 px-3 rounded-xl bg-[#06281F] text-white text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                      <Phone className="w-3.5 h-3.5 text-[#02D8B4]" /> Call
                    </a>
                  )}
                  {waDigits && (
                    <a
                      href={`https://wa.me/${waDigits}?text=${encodeURIComponent(`Hi ${lead.customerName || ''}, thanks for checking ${lead.property?.name || 'our hostel'} on Hostelzzz!`)}`}
                      target="_blank"
                      rel="noreferrer"
                      className="min-h-10 px-3 rounded-xl bg-[#E6F7F2] text-[#006A62] text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                      <ShieldCheck className="w-3.5 h-3.5" /> WhatsApp
                    </a>
                  )}
                  <select
                    aria-label={`Update status for ${lead.customerName}`}
                    value={lead.status}
                    disabled={updateMut.isPending}
                    onChange={(e) => updateMut.mutate({ leadId: lead._id, status: e.target.value })}
                    className="ml-auto min-h-10 px-3 rounded-xl border border-[#DEE5E1] bg-white text-xs font-medium text-[#06281F] cursor-pointer"
                  >
                    {STATUS_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
