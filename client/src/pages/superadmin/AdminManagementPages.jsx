import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Clock, Download, ExternalLink, Eye, FileText, Loader2, MapPin, Plus, Search, ShieldAlert, ShieldCheck, Upload, X } from 'lucide-react';
import { toast } from 'sonner';
import { adminService } from '../../services/admin.service';
import { getProtectedAssetUrl, uploadMediaFile } from '../../services/upload.service';
import { PageSkeleton } from '../../components/common/StateFeedback';
import {
  AdminConfirmDialog,
  AdminFilterChips,
  AdminSegmentedTabs,
  AdminSheet,
  AdminStatusBadge,
} from '../../components/superadmin/SuperAdminStitchUI';
import { useAuthStore } from '../../store/useAuthStore';
import { formatDateIN, formatINR, getErrorMessage, getInitials, maskEmail } from '../../utils/format';
import AdminGovernanceModal from './AdminGovernanceModals';

const VERIFICATION_CHECKLIST = [
  'Property photos match listing',
  'Ownership or lease proof verified',
  'Owner ID proof verified',
  'Address and map pin verified',
  'Hostel mobile OTP verified',
  'Bed counts and sharing rents verified',
  'Site visit completed',
];

const INFO_REASONS = [
  'Documents unclear',
  'Address mismatch',
  "Photos don't match",
  'Licence expired',
  'Suspected fraud',
  'Other',
];

function getWaitingDays(createdAt) {
  if (!createdAt) return 0;
  return Math.max(0, Math.floor((Date.now() - new Date(createdAt).getTime()) / (24 * 60 * 60 * 1000)));
}

export function AdminVerificationsPage() {
  const queryClient = useQueryClient();
  const { user } = useAuthStore();
  const [activeTab, setActiveTab] = useState('properties');
  const [checkState, setCheckState] = useState({});
  const [visitState, setVisitState] = useState({});
  const [approveTarget, setApproveTarget] = useState(null);
  const [docSheet, setDocSheet] = useState(null);
  const [docLoading, setDocLoading] = useState(false);
  const [docExpiry, setDocExpiry] = useState('');
  const [actionSheet, setActionSheet] = useState(null);
  const [actionReason, setActionReason] = useState(INFO_REASONS[0]);
  const [actionMessage, setActionMessage] = useState('');
  const [kycSheetOrg, setKycSheetOrg] = useState(null);
  const [auditOpen, setAuditOpen] = useState(false);

  const q = useQuery({
    queryKey: ['admin', 'verifications'],
    queryFn: () => adminService.listResource('verifications'),
  });

  const ownersQ = useQuery({
    queryKey: ['admin', 'resource', 'owners'],
    queryFn: () => adminService.listResource('owners'),
  });

  const complianceQ = useQuery({
    queryKey: ['admin', 'compliance-audit'],
    queryFn: adminService.getLiveComplianceAudit,
    enabled: auditOpen,
  });

  const decideMut = useMutation({
    mutationFn: ({ id, payload }) => adminService.decideVerification(id, payload),
    onSuccess: (_, vars) => {
      const label =
        vars.payload.decision === 'APPROVE'
          ? 'Property approved & published'
          : vars.payload.decision === 'REQUEST_INFO'
            ? 'Information request sent to owner'
            : 'Verification rejected';
      toast.success(label);
      setApproveTarget(null);
      setActionSheet(null);
      setActionMessage('');
      queryClient.invalidateQueries({ queryKey: ['admin', 'verifications'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'resource', 'properties'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const kycMut = useMutation({
    mutationFn: ({ id, verificationStatus }) =>
      adminService.updateOrganization(id, { verificationStatus }),
    onSuccess: () => {
      toast.success('Owner KYC decision saved');
      setKycSheetOrg(null);
      queryClient.invalidateQueries({ queryKey: ['admin', 'resource', 'owners'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  if (q.isLoading) return <PageSkeleton rows={4} />;
  const items = q.data?.items || [];
  const propertyQueue = items.filter((v) => ['PENDING', 'IN_REVIEW'].includes(v.status));
  const resubmittedQueue = items.filter((v) => v.status === 'INFO_REQUESTED');
  const kycQueue = (ownersQ.data?.items || []).filter((o) => o.verificationStatus === 'PENDING');

  const toggleCheck = (verId, label, baseList = []) => {
    setCheckState((prev) => {
      const current = new Set(prev[verId] || baseList);
      if (current.has(label)) current.delete(label);
      else current.add(label);
      return { ...prev, [verId]: Array.from(current) };
    });
  };

  const getVisit = (v) =>
    visitState[v._id] || {
      inspectorName: v.visitInspectorName || '',
      visitDate: v.visitDate ? new Date(v.visitDate).toISOString().slice(0, 10) : '',
      visitPhotos: Array.isArray(v.visitPhotos) ? v.visitPhotos : [],
    };

  const patchVisit = (v, patch) => {
    setVisitState((prev) => ({
      ...prev,
      [v._id]: { ...getVisit(v), ...patch },
    }));
  };

  const handleOpenDoc = async (doc, propertyName) => {
    setDocExpiry('');
    setDocSheet({
      docType: doc.docType || 'Evidence document',
      url: doc.url || '',
      isPrivate: Boolean(doc.assetId),
      propertyName: propertyName || 'Property',
    });
    if (doc.assetId) {
      setDocLoading(true);
      try {
        const signedUrl = await getProtectedAssetUrl(doc.assetId);
        setDocSheet((prev) => (prev ? { ...prev, url: signedUrl } : prev));
      } catch (err) {
        toast.error(getErrorMessage(err, 'Could not load expiring link for this document.'));
      } finally {
        setDocLoading(false);
      }
    }
  };

  const handleUploadVisitPhoto = async (v, e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const uploaded = await uploadMediaFile(file, {
        folder: 'properties',
        propertyId: v.property?._id || null,
      });
      const cur = getVisit(v);
      patchVisit(v, {
        visitPhotos: [
          ...cur.visitPhotos,
          { url: uploaded.url, key: uploaded.key || '', caption: 'Site visit photo' },
        ],
      });
      toast.success('Site visit photo uploaded.');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to upload visit photo.'));
    }
  };

  const renderPropertyCard = (v) => {
    const waitingDays = getWaitingDays(v.createdAt);
    const checked = checkState[v._id] || v.checklist || [];
    const visit = getVisit(v);
    const evidenceDocs = Array.isArray(v.documents) ? v.documents : [];
    const isAlreadyLive = Boolean(v.property?.isVerified && v.property?.isPublished);
    const serverChecks = v.approvalReadiness?.checks || {};
    const liveGates = [
      { key: 'kyc', label: 'Owner KYC approved', ok: Boolean(serverChecks.ownerKycApproved ?? v.organization?.verificationStatus === 'VERIFIED') },
      { key: 'photos', label: `At least 4 real photos (${serverChecks.realPhotosCount ?? (v.property?.images?.length || 0)}/4)`, ok: Boolean(serverChecks.hasMin4RealPhotos) },
      { key: 'otp', label: 'Hostel mobile OTP verified', ok: Boolean(serverChecks.mobileVerified ?? v.property?.mobileVerified) },
      { key: 'beds', label: `Beds entered (${serverChecks.totalBeds ?? v.property?.totalBedsCount ?? 0})`, ok: Boolean(serverChecks.hasBeds) },
      { key: 'checklist', label: `Checklist complete (${checked.length}/${VERIFICATION_CHECKLIST.length})`, ok: checked.length >= VERIFICATION_CHECKLIST.length },
    ];
    const allGatesPass = liveGates.every((g) => g.ok);
    const mapsQuery = encodeURIComponent(
      v.property?.addressLine || `${v.property?.locality || ''}, ${v.property?.city || ''}`
    );

    return (
      <article
        key={v._id}
        className="bg-white border border-[#DEE5E1] rounded-2xl p-4 sm:p-5 flex flex-col gap-4"
      >
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <AdminStatusBadge tone={waitingDays >= 7 ? 'warning' : 'mint'}>
              <Clock className="w-3 h-3" />
              {waitingDays} {waitingDays === 1 ? 'day' : 'days'} waiting
            </AdminStatusBadge>
            <span className="text-xs text-[#52655F]">
              Status: {v.status === 'INFO_REQUESTED' ? 'Info requested' : v.status}
            </span>
          </div>

          <div className="flex items-start gap-3">
            {v.property?.images?.[0]?.url ? (
              <img
                src={v.property.images[0].url}
                alt={v.property?.name || 'Property'}
                className="w-16 h-16 rounded-lg object-cover shrink-0 border border-[#DEE5E1]"
              />
            ) : (
              <div className="w-16 h-16 rounded-lg bg-[#E6F7F2] text-[#006A62] flex items-center justify-center font-heading font-semibold text-sm shrink-0">
                {(v.property?.name || 'PR').slice(0, 2).toUpperCase()}
              </div>
            )}
            <div className="min-w-0 flex-1 space-y-1">
              <h2 className="font-heading text-base font-semibold text-[#06281F] leading-snug">
                {v.property?.name || 'Unnamed property'}
              </h2>
              <p className="text-xs text-[#52655F]">
                {v.property?.propertyType || 'HOSTEL'} · {v.property?.locality || ''},{' '}
                {v.property?.city || 'India'}
              </p>
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs text-[#06281F] font-medium">
                  {v.organization?.name || 'Organization'}
                  {v.submittedBy?.fullName ? ` · ${v.submittedBy.fullName}` : ''}
                </span>
                <AdminStatusBadge
                  tone={v.organization?.verificationStatus === 'VERIFIED' ? 'mint' : 'warning'}
                >
                  {v.organization?.verificationStatus === 'VERIFIED' ? 'KYC verified' : 'KYC pending'}
                </AdminStatusBadge>
              </div>
            </div>
          </div>

          <p className="text-xs text-[#52655F] tabular-nums">
            Submitted {formatDateIN(v.createdAt)}
            {v.notes ? ` · ${v.notes}` : ''}
          </p>
          {v.infoRequestReason && (
            <div className="p-3 rounded-xl bg-[#FFF4DB] text-[#79510E] text-xs">
              <strong>Info requested:</strong> {v.infoRequestReason}
              {v.infoRequestMessage ? ` — ${v.infoRequestMessage}` : ''}
            </div>
          )}
        </div>

        {/* Submitted Evidence Chips */}
        <div className="flex flex-col gap-2">
          <span className="text-xs font-medium text-[#06281F]">Submitted evidence</span>
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
            {evidenceDocs.map((doc, idx) => (
              <button
                key={`${v._id}-doc-${idx}`}
                type="button"
                onClick={() => handleOpenDoc(doc, v.property?.name)}
                className="min-h-[40px] px-3 rounded-full bg-[#F8FAF9] border border-[#DEE5E1] hover:border-[#006A62] inline-flex items-center gap-1.5 text-xs font-medium text-[#06281F] shrink-0 cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5 text-[#008B80]" />
                {doc.docType || `Document ${idx + 1}`}
                {doc.assetId && <span className="text-[10px] text-[#006A62]">(Private)</span>}
              </button>
            ))}
            {evidenceDocs.length === 0 && (
              <span className="text-xs text-[#79510E]">No evidence documents uploaded yet.</span>
            )}
          </div>
        </div>

        {/* 5-Gate Approval Readiness Strip */}
        <div
          className={`rounded-xl border p-3.5 flex flex-col gap-2 ${
            allGatesPass
              ? 'bg-[#E6F7F2] border-[#D2E7DF]'
              : 'bg-[#FFF4DB] border-amber-200'
          }`}
        >
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-[#06281F]">
              {isAlreadyLive
                ? 'Already live on marketplace'
                : allGatesPass
                  ? 'All approval checks passed'
                  : 'Approval locked — complete missing checks'}
            </span>
            <span className="font-medium text-[#06281F] tabular-nums">
              {liveGates.filter((g) => g.ok).length}/5 gates
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px]">
            {liveGates.map((g) => (
              <span
                key={g.key}
                className={`inline-flex items-center gap-1.5 ${
                  g.ok ? 'text-[#006A62]' : 'text-[#79510E] font-medium'
                }`}
              >
                {g.ok ? <Check className="w-3.5 h-3.5 shrink-0" /> : <X className="w-3.5 h-3.5 shrink-0" />}
                {g.label}
              </span>
            ))}
          </div>
        </div>

        {/* Site Visit Record */}
        <div className="rounded-xl bg-[#F8FAF9] border border-[#DEE5E1] p-3.5 space-y-2.5 text-xs">
          <div className="font-semibold text-[#06281F]">Site visit details</div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              placeholder="Inspector name"
              value={visit.inspectorName}
              onChange={(e) => patchVisit(v, { inspectorName: e.target.value })}
              className="min-h-[38px] px-3 rounded-lg border border-[#DEE5E1] bg-white text-xs"
            />
            <input
              type="date"
              value={visit.visitDate}
              onChange={(e) => patchVisit(v, { visitDate: e.target.value })}
              className="min-h-[38px] px-3 rounded-lg border border-[#DEE5E1] bg-white text-xs"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="min-h-[34px] px-3 rounded-lg border border-[#D2E7DF] bg-white text-[#006A62] font-medium inline-flex items-center gap-1.5 cursor-pointer hover:bg-[#E6F7F2]">
              <Upload className="w-3.5 h-3.5" />
              Add visit photo
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => handleUploadVisitPhoto(v, e)}
                className="hidden"
              />
            </label>
            <span className="text-[11px] text-[#52655F] tabular-nums">
              {visit.visitPhotos.length} visit photo{visit.visitPhotos.length === 1 ? '' : 's'} attached
            </span>
          </div>
        </div>

        {/* 7-Item Verification Checklist */}
        <div className="rounded-xl bg-[#F8FAF9] border border-[#DEE5E1] p-3.5 flex flex-col gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#06281F]">Verification checklist</span>
            <span className="text-xs font-medium text-[#006A62] tabular-nums">
              {checked.length} of {VERIFICATION_CHECKLIST.length} checked
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {VERIFICATION_CHECKLIST.map((item) => {
              const isChecked = checked.includes(item);
              return (
                <label
                  key={item}
                  className="flex items-center gap-2 text-xs text-[#06281F] cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={isChecked}
                    onChange={() => toggleCheck(v._id, item, v.checklist || [])}
                    className="w-4 h-4 accent-[#006A62] rounded"
                  />
                  <span>{item}</span>
                </label>
              );
            })}
          </div>
        </div>

        {/* Address & Map Link */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#52655F]">
          <span className="inline-flex items-center gap-1.5 min-w-0 truncate">
            <MapPin className="w-3.5 h-3.5 text-[#008B80] shrink-0" />
            {v.property?.addressLine || `${v.property?.locality || ''}, ${v.property?.city || ''}`}
          </span>
          <a
            href={`https://www.google.com/maps/search/?api=1&query=${mapsQuery}`}
            target="_blank"
            rel="noreferrer"
            className="text-xs font-semibold text-[#006A62] hover:underline inline-flex items-center gap-1 shrink-0"
          >
            Open in maps <ExternalLink className="w-3 h-3" />
          </a>
        </div>

        {/* Action Buttons */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
          {!isAlreadyLive && (
            <button
              type="button"
              disabled={decideMut.isPending || !allGatesPass}
              title={!allGatesPass ? 'Complete all 5 gates to unlock approval' : 'Publish to marketplace'}
              onClick={() =>
                setApproveTarget({
                  id: v._id,
                  propertyName: v.property?.name || 'Property',
                  checklist: checked,
                  visitInspectorName: visit.inspectorName,
                  visitDate: visit.visitDate,
                  visitPhotos: visit.visitPhotos,
                })
              }
              className="min-h-[44px] px-3 rounded-lg bg-[#006A62] hover:bg-[#005142] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Check className="w-4 h-4" /> Approve &amp; publish
            </button>
          )}
          <button
            type="button"
            disabled={decideMut.isPending}
            onClick={() => {
              setActionReason(INFO_REASONS[0]);
              setActionMessage('');
              setActionSheet({
                id: v._id,
                mode: 'REQUEST_INFO',
                propertyName: v.property?.name || 'Property',
                checklist: checked,
              });
            }}
            className="min-h-[44px] px-3 rounded-lg bg-[#E6F7F2] border border-[#D2E7DF] text-[#006A62] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer hover:border-[#006A62]"
          >
            Request info
          </button>
          <button
            type="button"
            disabled={decideMut.isPending}
            onClick={() => {
              setActionReason(INFO_REASONS[0]);
              setActionMessage('');
              setActionSheet({
                id: v._id,
                mode: 'REJECT',
                propertyName: v.property?.name || 'Property',
                checklist: checked,
              });
            }}
            className="min-h-[44px] px-3 rounded-lg bg-[#FCEDEA] border border-[#FCEDEA] text-[#B42318] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer hover:opacity-90"
          >
            <X className="w-4 h-4" /> Reject
          </button>
        </div>
      </article>
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="hidden md:block">
          <h1 className="font-heading text-2xl font-semibold text-[#06281F]">
            Verification queue
          </h1>
          <p className="text-xs text-[#52655F] mt-0.5">
            Review property evidence, owner KYC documents, and re-submitted requests.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setAuditOpen(true)}
          className="min-h-[40px] px-3.5 rounded-full bg-white border border-[#DEE5E1] hover:border-[#006A62] text-xs font-medium text-[#06281F] inline-flex items-center gap-1.5 cursor-pointer ml-auto"
        >
          <ShieldAlert className="w-3.5 h-3.5 text-[#79510E]" />
          Live compliance audit (read-only)
        </button>
      </div>

      <AdminSegmentedTabs
        ariaLabel="Verification queue tabs"
        activeKey={activeTab}
        onChange={setActiveTab}
        items={[
          { key: 'properties', label: 'Properties', count: propertyQueue.length },
          { key: 'kyc', label: 'Owner KYC', count: kycQueue.length },
          { key: 'resubmitted', label: 'Re-submitted', count: resubmittedQueue.length },
        ]}
      />

      {activeTab === 'properties' && (
        <div className="flex flex-col gap-4">
          {propertyQueue.length === 0 ? (
            <div className="bg-white border border-[#DEE5E1] rounded-2xl p-8 text-center">
              <h2 className="font-heading text-base font-semibold text-[#06281F]">
                Nothing to verify
              </h2>
              <p className="text-xs text-[#52655F] mt-1">
                All submitted property listings have been reviewed.
              </p>
            </div>
          ) : (
            propertyQueue.map(renderPropertyCard)
          )}
        </div>
      )}

      {activeTab === 'kyc' && (
        <div className="flex flex-col gap-3">
          {kycQueue.length === 0 ? (
            <div className="bg-white border border-[#DEE5E1] rounded-2xl p-8 text-center">
              <h2 className="font-heading text-base font-semibold text-[#06281F]">
                No pending owner KYC
              </h2>
              <p className="text-xs text-[#52655F] mt-1">
                All partner organizations are reviewed.
              </p>
            </div>
          ) : (
            kycQueue.map((org) => (
              <article
                key={org._id}
                className="bg-white border border-[#DEE5E1] rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <h2 className="font-heading text-base font-semibold text-[#06281F] truncate">
                      {org.ownerUser?.fullName || org.name}
                    </h2>
                    <AdminStatusBadge tone="warning">
                      {getWaitingDays(org.createdAt)} days waiting
                    </AdminStatusBadge>
                  </div>
                  <p className="text-xs text-[#52655F]">
                    {org.name} · {org.city || org.address?.city || 'India'}
                  </p>
                  <p className="text-xs text-[#52655F]">
                    PAN: {org.panNumber || 'Submitted'} · GST: {org.gstNumber || 'Optional'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setKycSheetOrg(org)}
                  className="min-h-[44px] px-4 rounded-lg bg-[#006A62] hover:bg-[#005142] text-white text-xs font-semibold shrink-0 cursor-pointer"
                >
                  Review KYC documents
                </button>
              </article>
            ))
          )}
        </div>
      )}

      {activeTab === 'resubmitted' && (
        <div className="flex flex-col gap-4">
          {resubmittedQueue.length === 0 ? (
            <div className="bg-white border border-[#DEE5E1] rounded-2xl p-8 text-center">
              <h2 className="font-heading text-base font-semibold text-[#06281F]">
                Nothing to verify
              </h2>
              <p className="text-xs text-[#52655F] mt-1">
                No re-submitted listings or documents waiting for review.
              </p>
            </div>
          ) : (
            resubmittedQueue.map(renderPropertyCard)
          )}
        </div>
      )}

      {/* Signed Document Preview Sheet */}
      <AdminSheet
        open={Boolean(docSheet)}
        onClose={() => setDocSheet(null)}
        title={docSheet?.docType || 'Document preview'}
        subtitle={`Expiring private link (5 min) · Watermarked for ${user?.fullName || 'Super Admin'}`}
        maxWidth="max-w-md"
      >
        {docSheet && (
          <div className="flex flex-col gap-4">
            {docLoading ? (
              <div className="p-8 rounded-xl bg-[#F8FAF9] border border-[#DEE5E1] flex items-center justify-center gap-2 text-xs text-[#52655F]">
                <Loader2 className="w-4 h-4 animate-spin text-[#006A62]" />
                Generating expiring signed link...
              </div>
            ) : docSheet.url ? (
              <div className="relative rounded-xl overflow-hidden border border-[#DEE5E1] bg-[#F8FAF9]">
                <img
                  src={docSheet.url}
                  alt={docSheet.docType}
                  className="w-full max-h-72 object-contain"
                />
                <div className="px-3 py-2 bg-[#06281F]/80 text-[#C4DDD6] text-[11px] flex items-center justify-between gap-2">
                  <span>{user?.fullName || 'Super Admin'} · {new Date().toLocaleDateString('en-IN')}</span>
                  <a
                    href={docSheet.url}
                    target="_blank"
                    rel="noreferrer"
                    className="underline text-[#02D8B4] shrink-0"
                  >
                    Open in new tab
                  </a>
                </div>
              </div>
            ) : (
              <div className="p-6 rounded-xl bg-[#F8FAF9] border border-[#DEE5E1] text-xs text-[#52655F] text-center">
                Document file is attached in the verification submission ({docSheet.propertyName}).
              </div>
            )}

            <label className="flex flex-col gap-1.5 text-xs">
              <span className="font-medium text-[#06281F]">Document expiry date (optional)</span>
              <input
                type="date"
                value={docExpiry}
                onChange={(e) => setDocExpiry(e.target.value)}
                className="min-h-[44px] rounded-lg border border-[#DEE5E1] px-3 text-sm text-[#06281F]"
              />
            </label>
          </div>
        )}
      </AdminSheet>

      {/* Approve Confirmation Dialog */}
      <AdminConfirmDialog
        open={Boolean(approveTarget)}
        onClose={() => setApproveTarget(null)}
        title={`Publish ${approveTarget?.propertyName || 'property'}?`}
        message={`Are you sure you want to publish ${approveTarget?.propertyName || 'this property'} live on the Hostelzzz marketplace?`}
        confirmLabel="Approve & publish"
        loading={decideMut.isPending}
        onConfirm={() => {
          if (!approveTarget) return;
          decideMut.mutate({
            id: approveTarget.id,
            payload: {
              decision: 'APPROVE',
              checklist: approveTarget.checklist,
              visitInspectorName: approveTarget.visitInspectorName || undefined,
              visitDate: approveTarget.visitDate || undefined,
              visitPhotos: approveTarget.visitPhotos || [],
            },
          });
        }}
      />

      {/* Read-Only Live Compliance Audit Sheet */}
      <AdminSheet
        open={auditOpen}
        onClose={() => setAuditOpen(false)}
        title="Live properties compliance audit"
        subtitle="Read-only check · never unpublishes existing live hostels"
        maxWidth="max-w-lg"
      >
        {auditOpen && (
          <div className="space-y-3 text-xs">
            {complianceQ.isLoading ? (
              <div className="py-6 text-center text-[#52655F]">Scanning live listings...</div>
            ) : complianceQ.data ? (
              <>
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="p-2.5 rounded-xl bg-[#F8FAF9] border border-[#DEE5E1]">
                    <div className="font-heading text-lg font-semibold text-[#06281F] tabular-nums">
                      {complianceQ.data.totalLive}
                    </div>
                    <div className="text-[#52655F]">Total live</div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-[#E6F7F2] border border-[#D2E7DF]">
                    <div className="font-heading text-lg font-semibold text-[#006A62] tabular-nums">
                      {complianceQ.data.compliantCount}
                    </div>
                    <div className="text-[#006A62]">Compliant</div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-[#FFF4DB] border border-amber-200">
                    <div className="font-heading text-lg font-semibold text-[#79510E] tabular-nums">
                      {complianceQ.data.failingCount}
                    </div>
                    <div className="text-[#79510E]">Needs follow-up</div>
                  </div>
                </div>
                {(complianceQ.data.failingProperties || []).length > 0 ? (
                  <div className="space-y-2 max-h-72 overflow-y-auto">
                    {complianceQ.data.failingProperties.map((fp) => (
                      <div
                        key={fp.propertyId}
                        className="p-3 rounded-xl bg-[#F8FAF9] border border-[#DEE5E1] space-y-1"
                      >
                        <div className="font-semibold text-[#06281F]">
                          {fp.name} <span className="font-normal text-[#52655F]">· {fp.city}</span>
                        </div>
                        <div className="text-[11px] text-[#79510E]">
                          {(fp.blockers || []).join(' · ')}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="p-4 rounded-xl bg-[#E6F7F2] text-[#006A62] font-medium text-center">
                    Every live hostel meets all compliance checks.
                  </div>
                )}
              </>
            ) : (
              <div className="py-4 text-center text-[#B42318]">Could not run compliance audit.</div>
            )}
          </div>
        )}
      </AdminSheet>

      {/* Request Info / Reject Sheet */}
      <AdminSheet
        open={Boolean(actionSheet)}
        onClose={() => setActionSheet(null)}
        title={actionSheet?.mode === 'REJECT' ? 'Reject verification' : 'Request info'}
        subtitle={actionSheet?.propertyName || ''}
        maxWidth="max-w-md"
      >
        {actionSheet && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!actionReason.trim() || (actionReason === 'Other' && !actionMessage.trim())) {
                toast.error('Please enter a reason before submitting.');
                return;
              }
              decideMut.mutate({
                id: actionSheet.id,
                payload: {
                  decision: actionSheet.mode,
                  reason: actionReason,
                  rejectionReason: actionMessage ? `${actionReason}: ${actionMessage}` : actionReason,
                  message: actionMessage,
                  checklist: actionSheet.checklist,
                },
              });
            }}
            className="flex flex-col gap-4"
          >
            <label className="flex flex-col gap-1.5 text-xs">
              <span className="font-medium text-[#06281F]">Reason *</span>
              <select
                required
                value={actionReason}
                onChange={(e) => setActionReason(e.target.value)}
                className="min-h-[44px] rounded-lg border border-[#DEE5E1] px-3 text-sm text-[#06281F] bg-white"
              >
                {INFO_REASONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1.5 text-xs">
              <span className="font-medium text-[#06281F]">
                Message to owner {actionReason === 'Other' ? '*' : '(recommended)'}
              </span>
              <textarea
                rows={3}
                required={actionReason === 'Other'}
                value={actionMessage}
                onChange={(e) => setActionMessage(e.target.value)}
                placeholder="Explain what needs to be updated or re-uploaded"
                className="rounded-lg border border-[#DEE5E1] px-3 py-2.5 text-sm text-[#06281F] focus:outline-none focus:border-[#006A62]"
              />
            </label>

            <button
              type="submit"
              disabled={decideMut.isPending}
              className={`min-h-[44px] rounded-lg text-sm font-semibold text-white cursor-pointer disabled:opacity-60 ${
                actionSheet.mode === 'REJECT' ? 'bg-[#B42318]' : 'bg-[#006A62] hover:bg-[#005142]'
              }`}
            >
              {actionSheet.mode === 'REJECT' ? 'Confirm rejection' : 'Send request'}
            </button>
          </form>
        )}
      </AdminSheet>

      {/* Owner KYC Review Sheet */}
      <AdminSheet
        open={Boolean(kycSheetOrg)}
        onClose={() => setKycSheetOrg(null)}
        title={`KYC · ${kycSheetOrg?.name || ''}`}
        subtitle={kycSheetOrg?.ownerUser?.fullName || ''}
        maxWidth="max-w-md"
      >
        {kycSheetOrg && (
          <div className="flex flex-col gap-4">
            <div className="p-3.5 rounded-xl bg-[#F8FAF9] border border-[#DEE5E1] text-xs space-y-1.5">
              <div className="flex justify-between gap-2">
                <span className="text-[#52655F]">Contact email</span>
                <span className="font-medium text-[#06281F]">{kycSheetOrg.contactEmail || kycSheetOrg.ownerUser?.email}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#52655F]">Contact phone</span>
                <span className="font-medium text-[#06281F]">{kycSheetOrg.contactPhone || kycSheetOrg.ownerUser?.phone}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#52655F]">PAN number</span>
                <span className="font-medium text-[#06281F]">{kycSheetOrg.panNumber || 'Not provided'}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#52655F]">GST number</span>
                <span className="font-medium text-[#06281F]">{kycSheetOrg.gstNumber || 'Not provided'}</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={kycMut.isPending}
                onClick={() => kycMut.mutate({ id: kycSheetOrg._id, verificationStatus: 'VERIFIED' })}
                className="min-h-[44px] rounded-lg bg-[#006A62] text-white text-sm font-semibold hover:bg-[#005142] cursor-pointer"
              >
                Approve KYC
              </button>
              <button
                type="button"
                disabled={kycMut.isPending}
                onClick={() => kycMut.mutate({ id: kycSheetOrg._id, verificationStatus: 'REJECTED' })}
                className="min-h-[44px] rounded-lg bg-[#FCEDEA] text-[#B42318] text-sm font-semibold cursor-pointer"
              >
                Reject KYC
              </button>
            </div>
          </div>
        )}
      </AdminSheet>
    </div>
  );
}

export function AdminTeamPage() {
  const queryClient = useQueryClient();
  const { user: currentUser } = useAuthStore();
  const q = useQuery({ queryKey: ['admin', 'team'], queryFn: adminService.listTeam });
  const [inviteOpen, setInviteOpen] = useState(false);
  const [roleTarget, setRoleTarget] = useState(null);
  const [statusTarget, setStatusTarget] = useState(null);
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
      toast.success('Internal team member added');
      setInviteOpen(false);
      setForm({ fullName: '', email: '', phone: '', password: '', role: 'PLATFORM_OPERATIONS' });
      queryClient.invalidateQueries({ queryKey: ['admin', 'team'] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const updateMut = useMutation({
    mutationFn: ({ id, payload }) => adminService.updateTeamMember(id, payload),
    onSuccess: () => {
      toast.success('Team member updated');
      setRoleTarget(null);
      setStatusTarget(null);
      queryClient.invalidateQueries({ queryKey: ['admin', 'team'] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  if (q.isLoading) return <PageSkeleton rows={3} />;
  const team = q.data?.team || [];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="hidden md:block">
          <h1 className="font-heading text-2xl font-semibold text-[#06281F]">Internal team</h1>
          <p className="text-xs text-[#52655F] mt-0.5">Manage employee roles, access status, and responsibilities.</p>
        </div>
        <button type="button" onClick={() => setInviteOpen(true)} className="ml-auto min-h-[40px] px-4 rounded-full bg-[#006A62] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
          <Plus className="w-4 h-4" /> Invite team member
        </button>
      </div>

      <div className="p-3.5 rounded-xl bg-[#E6F7F2] border border-[#D2E7DF] text-xs text-[#06281F]">
        Team members sign in with their own credentials. Passwords are never shown after creation.
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {team.map((m) => (
          <article key={m._id} className="bg-white border border-[#DEE5E1] rounded-2xl p-4 text-xs flex flex-col gap-3">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-10 h-10 rounded-full bg-[#E6F7F2] text-[#006A62] font-heading font-semibold text-xs inline-flex items-center justify-center shrink-0">
                  {getInitials(m.fullName, 'TM')}
                </span>
                <div className="min-w-0">
                  <div className="font-heading font-semibold text-sm text-[#06281F] truncate">
                    {m.fullName} {m._id === currentUser?._id ? '(you)' : ''}
                  </div>
                  <div className="text-[#52655F] font-mono text-[11px] truncate">{maskEmail(m.email)}</div>
                </div>
              </div>
              <AdminStatusBadge tone={m.status === 'ACTIVE' ? 'mint' : 'error'}>{m.status || 'ACTIVE'}</AdminStatusBadge>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <AdminStatusBadge tone="neutral">{m.roles?.join(', ')}</AdminStatusBadge>
              {m.mfaEnabled && <AdminStatusBadge tone="forest">2-step on</AdminStatusBadge>}
            </div>
            <div className="flex gap-2 pt-1 mt-auto">
              <button type="button" onClick={() => setRoleTarget({ ...m, nextRole: m.roles?.[0] || 'PLATFORM_OPERATIONS' })} className="flex-1 min-h-[38px] rounded-lg bg-[#E6F7F2] text-[#006A62] font-semibold cursor-pointer">
                Change role
              </button>
              <button type="button" onClick={() => setStatusTarget(m)} className="min-h-[38px] px-3 rounded-lg border border-[#DEE5E1] text-[#06281F] font-semibold cursor-pointer">
                {m.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
              </button>
            </div>
          </article>
        ))}
      </div>

      <AdminSheet open={inviteOpen} onClose={() => setInviteOpen(false)} title="Invite team member" maxWidth="max-w-md">
        <form onSubmit={(e) => { e.preventDefault(); addMut.mutate(form); }} className="flex flex-col gap-3 text-xs">
          <input required placeholder="Full name" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} className="min-h-[42px] px-3 rounded-lg border border-[#DEE5E1]" />
          <input required type="email" placeholder="Work email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="min-h-[42px] px-3 rounded-lg border border-[#DEE5E1]" />
          <input required placeholder="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="min-h-[42px] px-3 rounded-lg border border-[#DEE5E1]" />
          <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} className="min-h-[42px] px-3 rounded-lg border border-[#DEE5E1] bg-white">
            {['SUPER_ADMIN', 'PLATFORM_MANAGER', 'PLATFORM_SALES', 'PLATFORM_ONBOARDING', 'PLATFORM_OPERATIONS', 'PLATFORM_SUPPORT', 'PLATFORM_FINANCE'].map((r) => (
              <option key={r} value={r}>{r}</option>
            ))}
          </select>
          <input required type="password" placeholder="Temporary password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="min-h-[42px] px-3 rounded-lg border border-[#DEE5E1]" />
          <button type="submit" disabled={addMut.isPending} className="min-h-[44px] rounded-lg bg-[#006A62] text-white text-sm font-semibold cursor-pointer">
            Add team member
          </button>
        </form>
      </AdminSheet>

      <AdminSheet open={Boolean(roleTarget)} onClose={() => setRoleTarget(null)} title={`Change role · ${roleTarget?.fullName || ''}`} maxWidth="max-w-sm">
        {roleTarget && (
          <div className="flex flex-col gap-3 text-xs">
            <select value={roleTarget.nextRole} onChange={(e) => setRoleTarget({ ...roleTarget, nextRole: e.target.value })} className="min-h-[42px] px-3 rounded-lg border border-[#DEE5E1] bg-white">
              {['SUPER_ADMIN', 'PLATFORM_MANAGER', 'PLATFORM_SALES', 'PLATFORM_ONBOARDING', 'PLATFORM_OPERATIONS', 'PLATFORM_SUPPORT', 'PLATFORM_FINANCE'].map((r) => (
                <option key={r} value={r}>{r}</option>
              ))}
            </select>
            <button type="button" onClick={() => updateMut.mutate({ id: roleTarget._id, payload: { roles: [roleTarget.nextRole] } })} className="min-h-[44px] rounded-lg bg-[#006A62] text-white text-sm font-semibold cursor-pointer">
              Save role
            </button>
          </div>
        )}
      </AdminSheet>

      <AdminConfirmDialog
        open={Boolean(statusTarget)}
        onClose={() => setStatusTarget(null)}
        title={`${statusTarget?.status === 'ACTIVE' ? 'Deactivate' : 'Activate'} ${statusTarget?.fullName}?`}
        message="At least one active super admin is always required."
        confirmLabel="Confirm"
        destructive={statusTarget?.status === 'ACTIVE'}
        onConfirm={() => {
          if (!statusTarget) return;
          updateMut.mutate({ id: statusTarget._id, payload: { status: statusTarget.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE' } });
        }}
      />
    </div>
  );
}

export function AdminAuditLogsPage() {
  const [search, setSearch] = useState('');
  const [chip, setChip] = useState('all');
  const [detail, setDetail] = useState(null);
  const [exportOpen, setExportOpen] = useState(false);
  const [exportReason, setExportReason] = useState('');

  const q = useQuery({ queryKey: ['admin', 'resource', 'audit-logs'], queryFn: () => adminService.listResource('audit-logs') });

  if (q.isLoading) return <PageSkeleton rows={4} />;
  const logs = q.data?.items || [];
  const filtered = logs.filter((l) => {
    const act = String(l.action || '').toUpperCase();
    if (chip === 'sensitive' && !/(REVEAL|SUSPEND|RESET|EXPORT|RESTRICT|OVERRIDE|DISPUTE)/.test(act)) return false;
    if (chip === 'settings' && !/(SETTING|PLAN|COMMISSION|ROLE)/.test(act)) return false;
    if (chip === 'security' && !/(LOGIN|SESSION|TEAM|SUSPEND|ROLE)/.test(act)) return false;
    if (!search.trim()) return true;
    const needle = search.toLowerCase();
    return [l.action, l.resourceType, l.actor?.fullName, l.actor?.email, l.description].some((v) => String(v || '').toLowerCase().includes(needle));
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="hidden md:block">
          <h1 className="font-heading text-2xl font-semibold text-[#06281F]">Audit log</h1>
          <p className="text-xs text-[#52655F] mt-0.5">Immutable security and governance activity trail.</p>
        </div>
        <button type="button" onClick={() => setExportOpen(true)} className="ml-auto min-h-[40px] px-4 rounded-full bg-[#06281F] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
          <Download className="w-3.5 h-3.5 text-[#02D8B4]" /> Export CSV
        </button>
      </div>

      <div className="p-3.5 rounded-xl bg-[#E6F7F2] border border-[#D2E7DF] text-xs text-[#06281F]">
        Entries are permanent and can&apos;t be edited or deleted.
      </div>

      <label className="relative flex items-center">
        <Search className="w-4 h-4 text-[#52655F] absolute left-3.5 pointer-events-none" />
        <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search action, actor or resource" className="w-full min-h-[44px] bg-white border border-[#DEE5E1] rounded-xl pl-10 pr-3.5 text-sm focus:outline-none focus:border-[#006A62]" />
      </label>

      <AdminFilterChips
        ariaLabel="Filter audit logs"
        activeKey={chip}
        onChange={setChip}
        items={[
          { key: 'all', label: 'All', count: logs.length },
          { key: 'sensitive', label: 'Sensitive' },
          { key: 'settings', label: 'Settings & pricing' },
          { key: 'security', label: 'Security' },
        ]}
      />

      <div className="bg-white border border-[#DEE5E1] rounded-2xl divide-y divide-[#DEE5E1]">
        {filtered.map((l) => (
          <button
            key={l._id}
            type="button"
            onClick={() => setDetail(l)}
            className="w-full text-left p-4 hover:bg-[#F8FAF9] flex items-start justify-between gap-3 cursor-pointer"
          >
            <div className="min-w-0">
              <div className="font-mono text-xs font-semibold text-[#06281F] truncate">{l.action}</div>
              <div className="text-xs text-[#52655F] mt-0.5 truncate">
                {l.actor?.fullName || l.actorEmail || 'System'} · {l.resourceType}
              </div>
            </div>
            <span className="text-[11px] text-[#52655F] shrink-0 tabular-nums">{formatDateIN(l.createdAt)}</span>
          </button>
        ))}
        {filtered.length === 0 && (
          <div className="p-8 text-center text-xs text-[#52655F]">No entries match your filters.</div>
        )}
      </div>

      <AdminSheet open={Boolean(detail)} onClose={() => setDetail(null)} title="Entry detail" subtitle={detail?.action || ''} maxWidth="max-w-md">
        {detail && (
          <div className="space-y-2 text-xs">
            <div className="p-3 rounded-xl bg-[#F8FAF9] border border-[#DEE5E1] space-y-1">
              <div>Actor: <strong>{detail.actor?.fullName || detail.actorEmail || 'System'}</strong></div>
              <div>Resource: <strong>{detail.resourceType}</strong> ({detail.resourceId || '—'})</div>
              <div>Timestamp: <strong>{formatDateIN(detail.createdAt)}</strong></div>
              <div>Status: <strong>{detail.status || 'SUCCESS'}</strong></div>
            </div>
            {detail.changes && (
              <pre className="p-3 rounded-xl bg-[#06281F] text-[#C4DDD6] text-[11px] overflow-x-auto">
                {JSON.stringify(detail.changes, null, 2)}
              </pre>
            )}
          </div>
        )}
      </AdminSheet>

      <AdminSheet open={exportOpen} onClose={() => setExportOpen(false)} title="Export filtered audit log" maxWidth="max-w-sm">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              await adminService.logAuditAction({ action: 'EXPORT_AUDIT_LOG', resourceType: 'AuditLog', description: exportReason });
            } catch {
              // non-blocking
            }
            adminService.downloadExport('audit-logs', 'csv');
            setExportOpen(false);
            setExportReason('');
            toast.success('Audit log export generated');
          }}
          className="flex flex-col gap-3 text-xs"
        >
          <input required placeholder="Reason for export *" value={exportReason} onChange={(e) => setExportReason(e.target.value)} className="min-h-[42px] px-3 rounded-lg border border-[#DEE5E1]" />
          <button type="submit" className="min-h-[44px] rounded-lg bg-[#006A62] text-white text-sm font-semibold cursor-pointer">
            Export CSV
          </button>
        </form>
      </AdminSheet>
    </div>
  );
}

const SETTING_META = {
  booking_hold_minutes: {
    label: 'Hold time',
    unit: 'hours',
    type: 'hours_from_minutes',
    helper: 'How long a bed stays held for a customer (stored internally in minutes).',
  },
  hold_rehold_cooldown_hours: {
    label: 'Re-hold cooldown',
    unit: 'hours',
    type: 'number',
    helper: 'Wait time before a customer can place a new hold after one expires or is cancelled.',
  },
  plan_free_period_months: {
    label: 'Free period on paid plans',
    unit: 'months',
    type: 'number',
    helper: 'Calendar months free for a newly subscribed hostel before billing begins.',
  },
  plan_autopay_required: {
    label: 'Require AutoPay mandate',
    type: 'boolean',
    helper: 'Whether owners must set up AutoPay before their free period activates.',
  },
  allow_owner_contact_before_booking: {
    label: 'Allow owner contact before hold',
    type: 'boolean',
    helper: 'Lets logged-in customers call or get directions to a hostel before holding a bed.',
  },
  max_upload_size_mb: {
    label: 'Max upload size',
    unit: 'MB',
    type: 'number',
    helper: 'Maximum file size allowed for hostel photos and private verification documents.',
  },
};

function getSettingMeta(setting) {
  if (!setting) return { label: '', type: 'text', unit: '', helper: '' };
  if (SETTING_META[setting.key]) return SETTING_META[setting.key];
  if (setting.key?.endsWith('_paise')) {
    const base = setting.key.replace(/_paise$/, '').replace(/_/g, ' ');
    return {
      label: base.charAt(0).toUpperCase() + base.slice(1),
      unit: '₹',
      type: 'rupees_from_paise',
      helper: setting.description || 'Amount displayed in rupees and stored safely in paise.',
    };
  }
  if (typeof setting.value === 'boolean') {
    const base = setting.key.replace(/_/g, ' ');
    return {
      label: base.charAt(0).toUpperCase() + base.slice(1),
      type: 'boolean',
      helper: setting.description || '',
    };
  }
  const base = (setting.key || '').replace(/_/g, ' ');
  return {
    label: base ? base.charAt(0).toUpperCase() + base.slice(1) : 'Setting',
    type: 'text',
    unit: '',
    helper: setting.description || '',
  };
}

function formatSettingDisplay(setting) {
  const meta = getSettingMeta(setting);
  if (meta.type === 'hours_from_minutes') {
    const hrs = Number(setting.value || 0) / 60;
    return `${Number.isInteger(hrs) ? hrs : hrs.toFixed(1)} hours`;
  }
  if (meta.type === 'rupees_from_paise') {
    return formatINR(Number(setting.value || 0));
  }
  if (meta.type === 'boolean') {
    return setting.value ? 'Yes' : 'No';
  }
  if (meta.unit) {
    return `${setting.value} ${meta.unit}`;
  }
  if (typeof setting.value === 'object') {
    return `${Array.isArray(setting.value) ? setting.value.length : 'Obj'} items`;
  }
  return String(setting.value);
}

function toDraftValue(setting) {
  const meta = getSettingMeta(setting);
  if (meta.type === 'hours_from_minutes') {
    return String(Math.round((Number(setting.value || 0) / 60) * 100) / 100);
  }
  if (meta.type === 'rupees_from_paise') {
    return String(Math.round((Number(setting.value || 0) / 100) * 100) / 100);
  }
  if (meta.type === 'boolean') {
    return setting.value ? 'true' : 'false';
  }
  return typeof setting.value === 'object' ? JSON.stringify(setting.value) : String(setting.value);
}

function fromDraftValue(setting, draftValue) {
  const meta = getSettingMeta(setting);
  if (meta.type === 'hours_from_minutes') {
    return Math.max(0, Math.round(Number(draftValue || 0) * 60));
  }
  if (meta.type === 'rupees_from_paise') {
    return Math.max(0, Math.round(Number(draftValue || 0) * 100));
  }
  if (meta.type === 'boolean') {
    return draftValue === 'true' || draftValue === true;
  }
  if (draftValue === 'true') return true;
  if (draftValue === 'false') return false;
  if (draftValue !== '' && !Number.isNaN(Number(draftValue))) return Number(draftValue);
  return draftValue;
}

export function AdminSettingsPage() {
  const queryClient = useQueryClient();
  const q = useQuery({
    queryKey: ['admin', 'settings'],
    queryFn: () => adminService.listResource('settings'),
  });
  const [search, setSearch] = useState('');
  const [editItem, setEditItem] = useState(null);
  const [addOpen, setAddOpen] = useState(false);
  const [newKey, setNewKey] = useState('');
  const [newValue, setNewValue] = useState('');
  const [newCategory, setNewCategory] = useState('GENERAL');

  const saveMut = useMutation({
    mutationFn: adminService.upsertSetting,
    onSuccess: () => {
      toast.success('Platform setting saved & audited');
      setEditItem(null);
      setAddOpen(false);
      setNewKey('');
      setNewValue('');
      queryClient.invalidateQueries({ queryKey: ['admin', 'settings'] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  if (q.isLoading) return <PageSkeleton rows={3} />;
  const allItems = q.data?.items || [];
  const filtered = allItems.filter((s) => {
    if (!search.trim()) return true;
    const needle = search.toLowerCase();
    const meta = getSettingMeta(s);
    return [s.key, meta.label, meta.helper, s.description, s.category, String(s.value)].some((v) => String(v || '').toLowerCase().includes(needle));
  });

  const grouped = filtered.reduce((acc, s) => {
    const cat = s.category || 'GENERAL';
    if (!acc[cat]) acc[cat] = [];
    acc[cat].push(s);
    return acc;
  }, {});

  const parseVal = (raw) => (raw === 'true' ? true : raw === 'false' ? false : raw !== '' && !Number.isNaN(Number(raw)) ? Number(raw) : raw);
  const editMeta = getSettingMeta(editItem);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="hidden md:block">
          <h1 className="font-heading text-2xl font-semibold text-[#06281F] flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-[#006A62]" /> Platform settings
          </h1>
          <p className="text-xs text-[#52655F] mt-0.5">Plain-English rules for hold durations, free plan periods, AutoPay, privacy, and operations.</p>
        </div>
        <button type="button" onClick={() => setAddOpen(true)} className="ml-auto min-h-[40px] px-4 rounded-full bg-[#006A62] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
          <Plus className="w-4 h-4" /> Add setting
        </button>
      </div>

      <label className="relative flex items-center">
        <Search className="w-4 h-4 text-[#52655F] absolute left-3.5 pointer-events-none" />
        <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search settings" className="w-full min-h-[44px] bg-white border border-[#DEE5E1] rounded-xl pl-10 pr-3.5 text-sm focus:outline-none focus:border-[#006A62]" />
      </label>

      <div className="space-y-4">
        {Object.entries(grouped).map(([category, list]) => (
          <section key={category} className="bg-white border border-[#DEE5E1] rounded-2xl overflow-hidden">
            <div className="px-4 py-3 bg-[#F8FAF9] border-b border-[#DEE5E1] flex items-center justify-between">
              <h2 className="font-heading text-sm font-semibold text-[#06281F]">{category}</h2>
              <span className="text-[11px] text-[#52655F] tabular-nums">{list.length}</span>
            </div>
            <div className="divide-y divide-[#DEE5E1]">
              {list.map((s) => {
                const meta = getSettingMeta(s);
                return (
                  <button
                    key={s._id}
                    type="button"
                    onClick={() => setEditItem({ ...s, draftValue: toDraftValue(s) })}
                    className="w-full text-left px-4 py-3.5 hover:bg-[#F8FAF9] flex items-center justify-between gap-3 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#06281F] truncate">{meta.label}</div>
                      {(meta.helper || s.description) && (
                        <div className="text-xs text-[#52655F] truncate mt-0.5">{meta.helper || s.description}</div>
                      )}
                      <div className="font-mono text-[10px] text-[#7A8F88] truncate mt-0.5">{s.key}</div>
                    </div>
                    <span className="px-3 py-1 rounded-full bg-[#E6F7F2] text-[#006A62] text-xs font-semibold shrink-0 max-w-[180px] truncate">
                      {formatSettingDisplay(s)}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        ))}
      </div>

      <AdminSheet open={Boolean(editItem)} onClose={() => setEditItem(null)} title={editMeta.label || 'Edit setting'} subtitle={editItem?.key || ''} maxWidth="max-w-md">
        {editItem && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              saveMut.mutate({
                key: editItem.key,
                value: fromDraftValue(editItem, editItem.draftValue),
                category: editItem.category || 'GENERAL',
                description: editItem.description || editMeta.helper || '',
              });
            }}
            className="flex flex-col gap-3 text-xs"
          >
            {editMeta.helper && <p className="text-[#52655F] leading-relaxed">{editMeta.helper}</p>}
            {editMeta.type === 'boolean' ? (
              <div className="flex gap-2">
                {[{ label: 'Yes', val: 'true' }, { label: 'No', val: 'false' }].map((opt) => (
                  <button
                    key={opt.val}
                    type="button"
                    onClick={() => setEditItem({ ...editItem, draftValue: opt.val })}
                    className={`flex-1 min-h-[44px] rounded-xl text-sm font-semibold border cursor-pointer ${
                      editItem.draftValue === opt.val
                        ? 'bg-[#006A62] text-white border-[#006A62]'
                        : 'bg-white text-[#06281F] border-[#DEE5E1]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            ) : (
              <label className="block">
                <span className="font-medium text-[#06281F]">
                  New value{editMeta.unit ? ` (${editMeta.unit})` : ''}
                </span>
                <input
                  required
                  type={editMeta.type === 'hours_from_minutes' || editMeta.type === 'rupees_from_paise' || editMeta.type === 'number' ? 'number' : 'text'}
                  step={editMeta.type === 'hours_from_minutes' || editMeta.type === 'rupees_from_paise' ? 'any' : undefined}
                  min={editMeta.type === 'hours_from_minutes' || editMeta.type === 'rupees_from_paise' || editMeta.type === 'number' ? 0 : undefined}
                  value={editItem.draftValue}
                  onChange={(e) => setEditItem({ ...editItem, draftValue: e.target.value })}
                  className="mt-1 w-full min-h-[44px] px-3 rounded-lg border border-[#DEE5E1] text-sm"
                />
              </label>
            )}
            <button type="submit" disabled={saveMut.isPending} className="min-h-[44px] rounded-lg bg-[#006A62] text-white text-sm font-semibold cursor-pointer">
              Save &amp; audit
            </button>
          </form>
        )}
      </AdminSheet>

      <AdminSheet open={addOpen} onClose={() => setAddOpen(false)} title="Add platform setting" maxWidth="max-w-md">
        <form onSubmit={(e) => { e.preventDefault(); saveMut.mutate({ key: newKey, value: parseVal(newValue), category: newCategory }); }} className="flex flex-col gap-3 text-xs">
          <input required placeholder="Setting key (snake_case)" value={newKey} onChange={(e) => setNewKey(e.target.value)} className="min-h-[42px] px-3 rounded-lg border border-[#DEE5E1] font-mono" />
          <input required placeholder="Value" value={newValue} onChange={(e) => setNewValue(e.target.value)} className="min-h-[42px] px-3 rounded-lg border border-[#DEE5E1]" />
          <select value={newCategory} onChange={(e) => setNewCategory(e.target.value)} className="min-h-[42px] px-3 rounded-lg border border-[#DEE5E1] bg-white">
            {['GENERAL', 'BOOKING', 'SUBSCRIPTION', 'PAYMENT', 'FOOD', 'PRIVACY'].map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <button type="submit" disabled={saveMut.isPending} className="min-h-[44px] rounded-lg bg-[#006A62] text-white text-sm font-semibold cursor-pointer">
            Save setting
          </button>
        </form>
      </AdminSheet>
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
          className="px-2.5 py-1 rounded-lg bg-[#E6F7F2] text-[#06281F] hover:bg-[#D1FAE5] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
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
            className="px-2.5 py-1 rounded-lg bg-[#E6F7F2] text-[#06281F] text-[11px] font-bold cursor-pointer"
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
            className="px-2.5 py-1 rounded-lg bg-[#E6F7F2] text-[#06281F] text-[11px] font-bold cursor-pointer"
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
              className="px-2.5 py-1 rounded-lg bg-[#06281F] text-white text-[11px] font-bold cursor-pointer"
            >
              Issue Invoice
            </button>
          )}
          {r.status !== 'SETTLED' && (
            <button
              type="button"
              onClick={() => commMut.mutate({ id: r._id, payload: { status: 'SETTLED' } })}
              className="px-2.5 py-1 rounded-lg bg-[#006A62] text-white text-[11px] font-bold cursor-pointer"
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
          className="px-2.5 py-1 rounded-lg bg-[#006A62] text-white text-[11px] font-bold cursor-pointer"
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
            className="px-2.5 py-1 rounded-lg bg-[#006A62] text-white text-[11px] font-bold cursor-pointer"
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
              className="px-2.5 py-1 rounded-lg bg-[#006A62] text-white text-[11px] font-bold cursor-pointer"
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
          <button type="button" onClick={() => adminService.downloadExport(resource, 'csv')} className="px-3 py-1.5 rounded-lg bg-[#E6F7F2] text-[#06281F] text-xs font-bold inline-flex items-center gap-1 cursor-pointer">
            <Download className="w-3.5 h-3.5" /> CSV
          </button>
          <button type="button" onClick={() => adminService.downloadExport(resource, 'xlsx')} className="px-3 py-1.5 rounded-lg bg-[#06281F] text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer">
            <Download className="w-3.5 h-3.5" /> Excel
          </button>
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
          <div className="font-heading text-lg sm:text-xl font-extrabold text-[#006A62]">{activeCount}</div>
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
          className="flex-1 min-w-[200px] max-w-md px-3.5 py-2 rounded-xl border border-slate-200 bg-[#F3FFF9] text-xs"
        />
        <div className="flex flex-wrap gap-1.5">
          {statuses.slice(0, 6).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1 rounded-full text-[11px] font-bold cursor-pointer ${
                statusFilter === st ? 'bg-[#06281F] text-white' : 'bg-[#F3FFF9] text-[#64748B] border border-slate-200'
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
                    <div className="w-8 h-8 rounded-full bg-[#E6F7F2] text-[#008B80] font-bold flex items-center justify-center shrink-0">
                      {meta.avatar}
                    </div>
                    <div>
                      <div className="font-bold text-[#06281F]">{meta.primary}</div>
                      {meta.primarySub && <div className="text-[11px] text-[#64748B]">{meta.primarySub}</div>}
                    </div>
                  </div>
                </td>
                <td className="p-3.5 max-w-[260px]">
                  <div className="font-semibold text-[#101820] truncate">{meta.secondary}</div>
                  {meta.secondarySub && <div className="text-[11px] text-[#64748B] truncate">{meta.secondarySub}</div>}
                </td>
                <td className="p-3.5">
                  <div className="font-bold text-[#006A62]">{meta.metric}</div>
                  {meta.metricSub && <div className="text-[11px] text-[#64748B] truncate max-w-[220px]">{meta.metricSub}</div>}
                </td>
                <td className="p-3.5">
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                      ['ACTIVE', 'VERIFIED', 'APPROVED', 'CHECKED_IN', 'PAID', 'SETTLED', 'PUBLISHED'].includes(meta.status)
                        ? 'bg-[#DCFCE7] text-[#15803D]'
                        : 'bg-[#E6F7F2] text-[#06281F]'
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
                <div className="w-9 h-9 rounded-full bg-[#E6F7F2] text-[#008B80] font-bold flex items-center justify-center shrink-0">
                  {meta.avatar}
                </div>
                <div className="min-w-0">
                  <div className="font-bold text-sm text-[#06281F] truncate">{meta.primary}</div>
                  {meta.primarySub && <div className="text-[11px] text-[#64748B] truncate">{meta.primarySub}</div>}
                </div>
              </div>
              <span className="px-2.5 py-0.5 rounded-full bg-[#E6F7F2] text-[#06281F] text-[10px] font-bold shrink-0">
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
                <div className="font-bold text-[#006A62]">{meta.metric}</div>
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
