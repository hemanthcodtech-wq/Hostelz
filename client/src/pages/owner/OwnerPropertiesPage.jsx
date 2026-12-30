import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BadgeCheck,
  BedDouble,
  Building2,
  MoreVertical,
  Plus,
  Share2,
  ShieldCheck,
  Trash2,
  Wifi,
} from 'lucide-react';
import { toast } from 'sonner';
import { ownerService } from '../../services/owner.service';
import { useAuthStore } from '../../store/useAuthStore';
import { PageSkeleton } from '../../components/common/StateFeedback';
import { formatINR, getErrorMessage, resolveMediaUrl } from '../../utils/format';
import LocationPickerMap from '../../components/maps/LocationPickerMap';
import PropertyPhotoUploader from '../../components/common/PropertyPhotoUploader';
import AddPropertyWizard from '../../components/owner/AddPropertyWizard';
import {
  OwnerConfirmDialog,
  OwnerFilterTabs,
  OwnerSheet,
  OwnerStatusBadge,
} from '../../components/owner/OwnerStitchUI';

const PROPERTY_STATUS_META = {
  live: { label: 'Live', tone: 'mint', dot: true },
  'under-review': { label: 'Under review', tone: 'warning', dot: false },
  unpublished: { label: 'Unpublished', tone: 'neutral', dot: false },
  draft: { label: 'Draft', tone: 'neutral', dot: false },
};

function classifyPropertyStatus(p) {
  if (p.isVerified && p.isPublished) return 'live';
  if (!p.isVerified && p.verificationStatus === 'PENDING') return 'under-review';
  if (p.isVerified && !p.isPublished) return 'unpublished';
  return 'draft';
}

function formatPropertyType(type) {
  if (type === 'CO_LIVING') return 'Co-living';
  if (type === 'LONG_STAY') return 'Long stay';
  if (type === 'HOSTEL') return 'Hostel';
  return type || 'PG';
}

export function OwnerBrandsPage() {
  const queryClient = useQueryClient();
  const activeOrganizationId = useAuthStore((s) => s.activeOrganizationId);
  const [name, setName] = useState('');
  const [tagline, setTagline] = useState('');
  const [editingBrand, setEditingBrand] = useState(null);
  const q = useQuery({
    queryKey: ['owner', 'brands', activeOrganizationId],
    queryFn: ownerService.listBrands,
    enabled: Boolean(activeOrganizationId),
  });

  const createMut = useMutation({
    mutationFn: ownerService.createBrand,
    onSuccess: () => {
      toast.success('Brand created!');
      setName('');
      setTagline('');
      queryClient.invalidateQueries({ queryKey: ['owner', 'brands'] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const updateMut = useMutation({
    mutationFn: ({ id, payload }) => ownerService.updateBrand(id, payload),
    onSuccess: () => {
      toast.success('Brand updated!');
      setEditingBrand(null);
      queryClient.invalidateQueries({ queryKey: ['owner', 'brands'] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  if (q.isLoading) return <PageSkeleton rows={3} />;
  const brands = q.data?.brands || [];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="font-heading text-xl md:text-2xl font-semibold text-[#06281F]">
            Hospitality brands
          </h1>
          <p className="text-xs text-[#52655F] mt-0.5">
            Group multiple hostels, PGs &amp; co-livings under separate brands
          </p>
        </div>
        <span className="text-xs text-[#52655F] tabular-nums">
          {brands.length} brand{brands.length === 1 ? '' : 's'}
        </span>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          createMut.mutate({ name, tagline });
        }}
        className="bg-white rounded-xl border border-[#DEE5E1] p-4 flex flex-wrap gap-3 items-center"
      >
        <input
          required
          placeholder="Brand name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="flex-1 min-w-[180px] min-h-[44px] px-3.5 rounded-lg border border-[#DEE5E1] text-sm text-[#06281F] placeholder:text-[#52655F] focus:outline-none focus:border-[#006A62]"
        />
        <input
          placeholder="Tagline (optional)"
          value={tagline}
          onChange={(e) => setTagline(e.target.value)}
          className="flex-1 min-w-[200px] min-h-[44px] px-3.5 rounded-lg border border-[#DEE5E1] text-sm text-[#06281F] placeholder:text-[#52655F] focus:outline-none focus:border-[#006A62]"
        />
        <button
          type="submit"
          disabled={createMut.isPending}
          className="min-h-[44px] px-4 rounded-lg bg-[#006A62] hover:bg-[#005142] text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
        >
          <Plus className="w-4 h-4" />
          Add brand
        </button>
      </form>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {brands.map((b) => (
          <article
            key={b._id}
            className="bg-white rounded-xl border border-[#DEE5E1] p-4 flex flex-col gap-3"
          >
            {editingBrand?._id === b._id ? (
              <div className="space-y-2.5">
                <input
                  value={editingBrand.name}
                  onChange={(e) => setEditingBrand({ ...editingBrand, name: e.target.value })}
                  className="w-full min-h-[42px] px-3 rounded-lg border border-[#DEE5E1] text-sm font-semibold text-[#06281F] focus:outline-none focus:border-[#006A62]"
                />
                <input
                  value={editingBrand.tagline || ''}
                  onChange={(e) => setEditingBrand({ ...editingBrand, tagline: e.target.value })}
                  className="w-full min-h-[42px] px-3 rounded-lg border border-[#DEE5E1] text-xs text-[#06281F] focus:outline-none focus:border-[#006A62]"
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      updateMut.mutate({
                        id: b._id,
                        payload: { name: editingBrand.name, tagline: editingBrand.tagline },
                      })
                    }
                    className="min-h-[40px] px-4 rounded-lg bg-[#006A62] text-white text-xs font-medium cursor-pointer"
                  >
                    Save
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingBrand(null)}
                    className="min-h-[40px] px-4 rounded-lg border border-[#DEE5E1] text-[#06281F] text-xs font-medium cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div>
                  <h3 className="font-heading text-base font-semibold text-[#06281F]">
                    {b.name}
                  </h3>
                  <p className="text-xs text-[#52655F] mt-0.5">
                    {b.tagline || 'Active hospitality brand'}
                  </p>
                </div>
                <div className="grid grid-cols-3 gap-2 bg-[#E6F7F2] p-3 rounded-lg text-center">
                  <div>
                    <div className="font-heading text-sm font-semibold text-[#06281F] tabular-nums">
                      {b.propertiesCount ?? 0}
                    </div>
                    <div className="text-[11px] text-[#52655F]">Props</div>
                  </div>
                  <div>
                    <div className="font-heading text-sm font-semibold text-[#006A62] tabular-nums">
                      {b.occupancyPercent ?? 0}%
                    </div>
                    <div className="text-[11px] text-[#52655F]">Occ</div>
                  </div>
                  <div>
                    <div className="font-heading text-sm font-semibold text-[#06281F] tabular-nums truncate">
                      {formatINR(b.monthlyRevenuePaise || 0)}
                    </div>
                    <div className="text-[11px] text-[#52655F]">Rev/mo</div>
                  </div>
                </div>
                <div className="flex justify-between items-center pt-1">
                  <Link
                    to="/owner/properties"
                    className="text-xs font-medium text-[#006A62] hover:underline"
                  >
                    View properties →
                  </Link>
                  <button
                    type="button"
                    onClick={() => setEditingBrand(b)}
                    className="min-h-[38px] px-3 rounded-lg border border-[#DEE5E1] text-[#06281F] text-xs font-medium hover:bg-[#F8FAF9] cursor-pointer"
                  >
                    Edit brand
                  </button>
                </div>
              </>
            )}
          </article>
        ))}

        {brands.length === 0 && (
          <div className="md:col-span-2 xl:col-span-3 bg-white rounded-xl border border-[#DEE5E1] p-8 text-center">
            <p className="font-heading text-base font-semibold text-[#06281F]">No brands yet</p>
            <p className="text-xs text-[#52655F] mt-1">
              Create your first brand above to organize properties cleanly.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

export function OwnerPropertiesPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const activeOrganizationId = useAuthStore((s) => s.activeOrganizationId);

  const [statusFilter, setStatusFilter] = useState('all');
  const [createOpen, setCreateOpen] = useState(false);
  const [editTarget, setEditTarget] = useState(null);
  const [moreTarget, setMoreTarget] = useState(null);
  const [unpublishTarget, setUnpublishTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [verifyPhoneTarget, setVerifyPhoneTarget] = useState(null);
  const [verifyPhoneInput, setVerifyPhoneInput] = useState('');
  const [verifyOtpCode, setVerifyOtpCode] = useState('');
  const [verifyOtpSent, setVerifyOtpSent] = useState(false);
  const [verifyDevOtp, setVerifyDevOtp] = useState('');

  const q = useQuery({
    queryKey: ['owner', 'properties', activeOrganizationId],
    queryFn: ownerService.listProperties,
  });

  const deleteMut = useMutation({
    mutationFn: (id) => ownerService.deleteProperty(id),
    onSuccess: () => {
      toast.success('Property deleted.');
      setDeleteTarget(null);
      setMoreTarget(null);
      queryClient.invalidateQueries({ queryKey: ['owner', 'properties'] });
      queryClient.invalidateQueries({ queryKey: ['owner', 'dashboard'] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const reqMobileOtpMut = useMutation({
    mutationFn: ({ id, phone }) => ownerService.requestPropertyMobileOtp(id, phone),
    onSuccess: (data) => {
      setVerifyOtpSent(true);
      setVerifyDevOtp(data?.devOtp ? String(data.devOtp) : '');
      toast.success('OTP sent to hostel mobile.');
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const confirmMobileOtpMut = useMutation({
    mutationFn: ({ id, phone, code }) => ownerService.confirmPropertyMobileOtp(id, { phone, code }),
    onSuccess: () => {
      toast.success('Hostel mobile verified!');
      setVerifyPhoneTarget(null);
      setVerifyOtpCode('');
      setVerifyOtpSent(false);
      setVerifyDevOtp('');
      queryClient.invalidateQueries({ queryKey: ['owner', 'properties'] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const verifyMut = useMutation({
    mutationFn: (id) =>
      ownerService.submitVerification(id, {
        documents: [],
        notes: 'Ready for marketplace verification.',
      }),
    onSuccess: () => {
      toast.success('Verification request sent to Hostelzzz Super Admin');
      setMoreTarget(null);
      queryClient.invalidateQueries({ queryKey: ['owner', 'properties'] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const togglePublishMut = useMutation({
    mutationFn: ({ id, isPublished }) => ownerService.updateProperty(id, { isPublished }),
    onSuccess: () => {
      toast.success('Listing visibility updated');
      setUnpublishTarget(null);
      setMoreTarget(null);
      queryClient.invalidateQueries({ queryKey: ['owner', 'properties'] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const updatePropMut = useMutation({
    mutationFn: ({ id, payload }) => ownerService.updateProperty(id, payload),
    onSuccess: () => {
      toast.success('Property details & policies saved!');
      setEditTarget(null);
      queryClient.invalidateQueries({ queryKey: ['owner', 'properties'] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const openEditModal = (p) => {
    setMoreTarget(null);
    setEditTarget({
      _id: p._id,
      name: p.name,
      tagline: p.tagline || '',
      city: p.city || '',
      locality: p.locality || '',
      addressLine: p.addressLine || '',
      pincode: p.pincode || '',
      coordinates: Array.isArray(p.location?.coordinates) ? p.location.coordinates : null,
      images: Array.isArray(p.images) ? p.images : [],
      startingRentRupees: Math.round((p.startingRentPaise || 850000) / 100),
      securityDepositRupees: Math.round((p.securityDepositPaise || 850000) / 100),
      noticePeriodDays: p.noticePeriodDays ?? 30,
      genderEligibility: p.genderEligibility || 'UNISEX',
      hasFood: Boolean(p.hasFood),
      hasWifi: Boolean(p.hasWifi),
      hasAc: Boolean(p.hasAc),
      hasLaundry: Boolean(p.hasLaundry),
    });
  };

  const handleShareProperty = async (p) => {
    const url = `${window.location.origin}/properties/${p.slug}`;
    try {
      await navigator.clipboard.writeText(url);
      toast.success('Listing link copied to clipboard');
    } catch {
      toast.info(url);
    }
    setMoreTarget(null);
  };

  if (q.isLoading) return <PageSkeleton rows={4} />;
  const properties = q.data?.properties || [];

  const counts = properties.reduce(
    (acc, p) => {
      const st = classifyPropertyStatus(p);
      acc[st] = (acc[st] || 0) + 1;
      return acc;
    },
    { live: 0, 'under-review': 0, unpublished: 0, draft: 0 }
  );

  const filteredProperties =
    statusFilter === 'all'
      ? properties
      : properties.filter((p) => classifyPropertyStatus(p) === statusFilter);

  const filterTabs = [
    { key: 'all', label: 'All', count: properties.length },
    { key: 'live', label: 'Live', count: counts.live },
    { key: 'under-review', label: 'Under review', count: counts['under-review'] },
    { key: 'unpublished', label: 'Unpublished', count: counts.unpublished },
    { key: 'draft', label: 'Draft', count: counts.draft },
  ];

  return (
    <div className="flex flex-col gap-4">
      {/* Desktop title row */}
      <div className="hidden md:flex items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-semibold text-[#06281F]">Properties</h1>
          <p className="text-xs text-[#52655F] mt-0.5 tabular-nums">
            {properties.length} properties · {counts.live} live · {counts['under-review']} under review
          </p>
        </div>
        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="min-h-[44px] px-4 rounded-lg bg-[#006A62] hover:bg-[#005142] text-white text-sm font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors"
        >
          <Plus className="w-4 h-4" />
          Add property
        </button>
      </div>

      {/* Mobile summary row + Add property CTA */}
      <div className="flex md:hidden items-center justify-between gap-3">
        <p className="text-xs text-[#52655F] tabular-nums">
          {properties.length} properties · {counts.live} live · {counts['under-review']} review
        </p>
        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="min-h-[42px] px-3.5 rounded-lg bg-[#006A62] hover:bg-[#005142] text-white text-xs font-medium inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors"
        >
          <Plus className="w-4 h-4" />
          Add property
        </button>
      </div>

      {/* Status Filter Chips */}
      <OwnerFilterTabs
        items={filterTabs}
        activeKey={statusFilter}
        onChange={setStatusFilter}
        ariaLabel="Filter properties by status"
      />

      {/* Property Cards Grid */}
      {filteredProperties.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredProperties.map((p) => {
            const stKey = classifyPropertyStatus(p);
            const stMeta = PROPERTY_STATUS_META[stKey];
            const bc = p.bedCounts || {};
            const totalBeds = bc.total ?? p.totalBedsCount ?? p.totalBeds ?? 0;
            const availBeds = bc.vacant ?? p.availableBedsCount ?? p.availableBeds ?? 0;
            const occupiedBeds = bc.occupied ?? Math.max(0, totalBeds - availBeds);
            const bookedBeds = bc.booked ?? 0;
            const onHoldBeds = bc.onHold ?? 0;
            const blockedBeds = bc.blocked ?? 0;
            const occPct = bc.occupancyPercent ?? (totalBeds > 0 ? Math.round((occupiedBeds / totalBeds) * 100) : 0);

            return (
              <article
                key={p._id}
                className="bg-white rounded-xl border border-[#DEE5E1] p-4 flex flex-col gap-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <img
                      src={resolveMediaUrl(
                        p.images?.find((i) => i.isPrimary)?.url || p.images?.[0]?.url
                      )}
                      alt={p.name}
                      className="w-16 h-16 rounded-lg object-cover bg-[#E6F7F2] border border-[#DEE5E1] shrink-0"
                    />
                    <div className="flex flex-col gap-0.5 min-w-0">
                      <span className="text-[11px] font-medium text-[#006A62]">
                        {formatPropertyType(p.propertyType)} · {p.city}
                      </span>
                      <h2 className="font-heading text-base font-semibold text-[#06281F] leading-snug truncate">
                        {p.name}
                      </h2>
                      <span className="text-xs text-[#52655F] truncate">{p.locality}</span>
                    </div>
                  </div>
                  <OwnerStatusBadge tone={stMeta.tone} dot={stMeta.dot}>
                    {stMeta.label}
                  </OwnerStatusBadge>
                </div>

                {/* Metadata chip row */}
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="inline-flex items-center gap-1 border border-[#DEE5E1] rounded-full px-2.5 py-0.5 text-[11px] font-medium text-[#06281F]">
                      {p.genderEligibility || 'UNISEX'}
                    </span>
                    {p.brand?.name && (
                      <span className="inline-flex items-center gap-1 border border-[#DEE5E1] rounded-full px-2.5 py-0.5 text-[11px] font-medium text-[#52655F]">
                        {p.brand.name}
                      </span>
                    )}
                  </div>
                  {stKey === 'under-review' && (
                    <span className="text-[11px] text-[#52655F] tabular-nums">
                      {occupiedBeds}/{totalBeds} beds · from {formatINR(p.startingRentPaise)}/mo
                    </span>
                  )}
                </div>

                {/* Amber Verification Panel vs Soft Mint Stats Strip */}
                {stKey === 'under-review' ? (
                  <div className="bg-[#FFF4DB] rounded-lg p-3 flex flex-col gap-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-[#79510E] tabular-nums">
                        Verification submitted
                      </span>
                      <span className="text-[11px] text-[#79510E]">Pending review</span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-white overflow-hidden" aria-hidden="true">
                      <div className="h-full bg-[#79510E] rounded-full" style={{ width: '75%' }} />
                    </div>
                    <span className="text-[11px] text-[#79510E]">
                      Awaiting Hostelzzz Super Admin approval to go live
                    </span>
                  </div>
                ) : (
                  <div className="bg-[#E6F7F2] rounded-lg p-3 grid grid-cols-3 gap-2 items-center">
                    <div className="flex flex-col gap-1">
                      <span className="text-[11px] text-[#52655F]">Occupancy</span>
                      <span className="text-xs font-medium text-[#06281F] tabular-nums">
                        {occupiedBeds}/{totalBeds} beds
                      </span>
                      <div className="w-full h-1 rounded-full bg-white overflow-hidden" aria-hidden="true">
                        <div
                          className="h-full bg-[#008B80] rounded-full"
                          style={{ width: `${occPct}%` }}
                        />
                      </div>
                    </div>
                    <div className="flex flex-col gap-0.5">
                      <span className="text-[11px] text-[#52655F]">Rent</span>
                      <span className="text-xs font-medium text-[#06281F] tabular-nums truncate">
                        {formatINR(p.startingRentPaise)}/mo
                      </span>
                    </div>
                    <div className="flex flex-col gap-0.5">
                      <span className="text-[11px] text-[#52655F]">Available</span>
                      <span className="text-xs font-medium text-[#006A62] tabular-nums">
                        {availBeds} free{p.ratingAvg ? ` · ${p.ratingAvg}★` : ''}
                      </span>
                    </div>
                  </div>
                )}

                {/* Unified 5-status bed strip */}
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#52655F] tabular-nums">
                  <span><strong className="text-[#06281F]">{occupiedBeds}</strong> occupied</span>
                  <span><strong className="text-[#06281F]">{bookedBeds}</strong> booked</span>
                  <span><strong className="text-[#06281F]">{onHoldBeds}</strong> on hold</span>
                  <span><strong className="text-[#006A62]">{availBeds}</strong> vacant</span>
                  <span><strong className="text-[#06281F]">{blockedBeds}</strong> blocked</span>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-2 pt-0.5">
                  <button
                    type="button"
                    onClick={() => openEditModal(p)}
                    className="flex-1 min-h-[44px] rounded-lg border border-[#006A62] text-[#006A62] text-xs font-medium inline-flex items-center justify-center hover:bg-[#E6F7F2] transition-colors cursor-pointer"
                  >
                    Manage
                  </button>
                  <Link
                    to={`/owner/inventory?propertyId=${p._id}`}
                    className="flex-1 min-h-[44px] rounded-lg bg-[#E6F7F2] text-[#006A62] text-xs font-medium inline-flex items-center justify-center gap-1.5 hover:bg-[#D2E7DF] transition-colors"
                  >
                    <BedDouble className="w-4 h-4" />
                    Beds
                  </Link>
                  <button
                    type="button"
                    onClick={() => setMoreTarget(p)}
                    aria-label={`More options for ${p.name}`}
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
            No properties in this view
          </p>
          <p className="text-xs text-[#52655F] mt-1">
            Try switching filters or add a new hostel, PG, or co-living property.
          </p>
        </div>
      )}

      {/* Add Property 5-Step Wizard Sheet */}
      <OwnerSheet
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Add property"
        subtitle="5 quick steps · Draft saves automatically on this device"
        maxWidth="max-w-2xl"
      >
        <AddPropertyWizard
          onCancel={() => setCreateOpen(false)}
          onCreated={() => {
            setCreateOpen(false);
            queryClient.invalidateQueries({ queryKey: ['owner', 'properties'] });
            queryClient.invalidateQueries({ queryKey: ['owner', 'dashboard'] });
          }}
        />
      </OwnerSheet>

      {/* Edit Property / Policies Sheet */}
      <OwnerSheet
        open={Boolean(editTarget)}
        onClose={() => setEditTarget(null)}
        title={editTarget ? `Configure ${editTarget.name}` : 'Configure property'}
        subtitle="Update listing details, map pin, S3 photos, pricing & amenities"
        maxWidth="max-w-xl"
      >
        {editTarget && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const payload = {
                tagline: editTarget.tagline,
                city: editTarget.city,
                locality: editTarget.locality,
                addressLine: editTarget.addressLine,
                pincode: editTarget.pincode,
                images: Array.isArray(editTarget.images) ? editTarget.images : [],
                startingRentPaise: Number(editTarget.startingRentRupees) * 100,
                securityDepositPaise: Number(editTarget.securityDepositRupees) * 100,
                noticePeriodDays: Number(editTarget.noticePeriodDays),
                genderEligibility: editTarget.genderEligibility,
                hasFood: editTarget.hasFood,
                hasWifi: editTarget.hasWifi,
                hasAc: editTarget.hasAc,
                hasLaundry: editTarget.hasLaundry,
              };
              if (Array.isArray(editTarget.coordinates) && editTarget.coordinates.length === 2) {
                payload.coordinates = editTarget.coordinates;
              }
              updatePropMut.mutate({ id: editTarget._id, payload });
            }}
            className="space-y-3 text-xs"
          >
            <label className="flex flex-col gap-1">
              <span className="text-[#52655F] font-medium">Tagline</span>
              <input
                placeholder="Tagline"
                value={editTarget.tagline}
                onChange={(e) => setEditTarget({ ...editTarget, tagline: e.target.value })}
                className="min-h-[42px] px-3 rounded-lg border border-[#DEE5E1] text-sm text-[#06281F] focus:outline-none focus:border-[#006A62]"
              />
            </label>

            <div className="grid grid-cols-3 gap-2">
              <label className="block">
                <span className="text-[#52655F]">Rent (₹)</span>
                <input
                  type="number"
                  value={editTarget.startingRentRupees}
                  onChange={(e) =>
                    setEditTarget({ ...editTarget, startingRentRupees: e.target.value })
                  }
                  className="w-full min-h-[42px] mt-1 px-2.5 rounded-lg border border-[#DEE5E1] tabular-nums focus:outline-none focus:border-[#006A62]"
                />
              </label>
              <label className="block">
                <span className="text-[#52655F]">Deposit (₹)</span>
                <input
                  type="number"
                  value={editTarget.securityDepositRupees}
                  onChange={(e) =>
                    setEditTarget({ ...editTarget, securityDepositRupees: e.target.value })
                  }
                  className="w-full min-h-[42px] mt-1 px-2.5 rounded-lg border border-[#DEE5E1] tabular-nums focus:outline-none focus:border-[#006A62]"
                />
              </label>
              <label className="block">
                <span className="text-[#52655F]">Notice days</span>
                <input
                  type="number"
                  value={editTarget.noticePeriodDays}
                  onChange={(e) =>
                    setEditTarget({ ...editTarget, noticePeriodDays: e.target.value })
                  }
                  className="w-full min-h-[42px] mt-1 px-2.5 rounded-lg border border-[#DEE5E1] tabular-nums focus:outline-none focus:border-[#006A62]"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <input
                placeholder="City"
                value={editTarget.city}
                onChange={(e) => setEditTarget({ ...editTarget, city: e.target.value })}
                className="min-h-[42px] px-3 rounded-lg border border-[#DEE5E1] focus:outline-none focus:border-[#006A62]"
              />
              <input
                placeholder="Locality"
                value={editTarget.locality}
                onChange={(e) => setEditTarget({ ...editTarget, locality: e.target.value })}
                className="min-h-[42px] px-3 rounded-lg border border-[#DEE5E1] focus:outline-none focus:border-[#006A62]"
              />
              <input
                placeholder="Street Address"
                value={editTarget.addressLine}
                onChange={(e) => setEditTarget({ ...editTarget, addressLine: e.target.value })}
                className="col-span-2 min-h-[42px] px-3 rounded-lg border border-[#DEE5E1] focus:outline-none focus:border-[#006A62]"
              />
            </div>

            <LocationPickerMap
              hideCoordinates
              coordinates={editTarget.coordinates}
              height={200}
              onCoordinatesChange={(coords) =>
                setEditTarget((prev) => (prev ? { ...prev, coordinates: coords } : prev))
              }
              onPlaceSelected={(place) =>
                setEditTarget((prev) =>
                  prev
                    ? {
                        ...prev,
                        addressLine: place.addressLine || prev.addressLine,
                        locality: place.locality || prev.locality,
                        city: place.city || prev.city,
                        pincode: place.pincode || prev.pincode,
                        coordinates: place.coordinates || prev.coordinates,
                      }
                    : prev
                )
              }
            />

            <PropertyPhotoUploader
              images={editTarget.images || []}
              propertyId={editTarget._id}
              onChange={(imgs) =>
                setEditTarget((prev) => (prev ? { ...prev, images: imgs } : prev))
              }
            />

            <div className="flex flex-wrap gap-3 pt-1">
              {[
                { key: 'hasFood', label: 'Food included' },
                { key: 'hasWifi', label: 'Wi-Fi' },
                { key: 'hasAc', label: 'AC' },
                { key: 'hasLaundry', label: 'Laundry' },
              ].map((flag) => (
                <label
                  key={flag.key}
                  className="inline-flex items-center gap-1.5 font-medium text-[#06281F] cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={editTarget[flag.key]}
                    onChange={(e) =>
                      setEditTarget({ ...editTarget, [flag.key]: e.target.checked })
                    }
                  />
                  {flag.label}
                </label>
              ))}
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-[#DEE5E1]">
              <button
                type="button"
                onClick={() => setEditTarget(null)}
                className="min-h-[44px] px-4 rounded-lg border border-[#DEE5E1] text-[#06281F] font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={updatePropMut.isPending}
                className="min-h-[44px] px-5 rounded-lg bg-[#006A62] hover:bg-[#005142] text-white font-medium cursor-pointer disabled:opacity-60"
              >
                {updatePropMut.isPending ? 'Saving...' : 'Save settings'}
              </button>
            </div>
          </form>
        )}
      </OwnerSheet>

      {/* Overflow Action Sheet (OW-PROP-01) */}
      <OwnerSheet
        open={Boolean(moreTarget)}
        onClose={() => setMoreTarget(null)}
        title={moreTarget?.name || 'Property options'}
        maxWidth="max-w-sm"
      >
        {moreTarget && (() => {
          const stKey = classifyPropertyStatus(moreTarget);
          return (
            <div className="flex flex-col gap-1">
              <button
                type="button"
                onClick={() => openEditModal(moreTarget)}
                className="min-h-[48px] px-3 rounded-lg hover:bg-[#F8FAF9] text-sm text-[#06281F] flex items-center gap-3 text-left cursor-pointer"
              >
                <Building2 className="w-4 h-4 text-[#008B80]" />
                Edit listing, photos &amp; policies
              </button>
              <button
                type="button"
                onClick={() => {
                  const id = moreTarget._id;
                  setMoreTarget(null);
                  navigate(`/owner/inventory?propertyId=${id}`);
                }}
                className="min-h-[48px] px-3 rounded-lg hover:bg-[#F8FAF9] text-sm text-[#06281F] flex items-center gap-3 text-left cursor-pointer"
              >
                <BedDouble className="w-4 h-4 text-[#008B80]" />
                Manage rooms &amp; beds
              </button>
              <button
                type="button"
                onClick={() => {
                  setMoreTarget(null);
                  navigate('/owner/property-services');
                }}
                className="min-h-[48px] px-3 rounded-lg hover:bg-[#F8FAF9] text-sm text-[#06281F] flex items-center gap-3 text-left cursor-pointer"
              >
                <Wifi className="w-4 h-4 text-[#008B80]" />
                Wi-Fi &amp; property info
              </button>
              <button
                type="button"
                onClick={() => handleShareProperty(moreTarget)}
                className="min-h-[48px] px-3 rounded-lg hover:bg-[#F8FAF9] text-sm text-[#06281F] flex items-center gap-3 text-left cursor-pointer"
              >
                <Share2 className="w-4 h-4 text-[#008B80]" />
                Share listing link
              </button>

              {stKey === 'draft' && (
                <button
                  type="button"
                  onClick={() => verifyMut.mutate(moreTarget._id)}
                  disabled={verifyMut.isPending}
                  className="min-h-[48px] px-3 mt-1 rounded-lg bg-[#06281F] text-white text-sm font-medium flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  <BadgeCheck className="w-4 h-4 text-[#02D8B4]" />
                  Request verification
                </button>
              )}

              {stKey === 'unpublished' && (
                <button
                  type="button"
                  onClick={() =>
                    togglePublishMut.mutate({ id: moreTarget._id, isPublished: true })
                  }
                  disabled={togglePublishMut.isPending}
                  className="min-h-[48px] px-3 mt-1 rounded-lg bg-[#006A62] text-white text-sm font-medium cursor-pointer disabled:opacity-60"
                >
                  Publish to marketplace
                </button>
              )}

              {!moreTarget.mobileVerified && (
                <button
                  type="button"
                  onClick={() => {
                    const target = moreTarget;
                    setMoreTarget(null);
                    setVerifyPhoneTarget(target);
                    setVerifyPhoneInput(target.contactPhoneMasked || '');
                    setVerifyOtpSent(false);
                    setVerifyOtpCode('');
                    setVerifyDevOtp('');
                  }}
                  className="min-h-[48px] px-3 rounded-lg hover:bg-[#E6F7F2] text-sm font-medium text-[#006A62] flex items-center gap-3 text-left cursor-pointer"
                >
                  <ShieldCheck className="w-4 h-4 text-[#006A62]" />
                  Verify hostel mobile OTP
                </button>
              )}

              {stKey === 'live' && (
                <button
                  type="button"
                  onClick={() => {
                    const target = moreTarget;
                    setMoreTarget(null);
                    setUnpublishTarget(target);
                  }}
                  className="min-h-[48px] px-3 mt-1 rounded-lg hover:bg-[#FCEDEA] text-sm font-medium text-[#B42318] text-left cursor-pointer"
                >
                  Unpublish
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  const target = moreTarget;
                  setMoreTarget(null);
                  setDeleteTarget(target);
                }}
                className="min-h-[48px] px-3 rounded-lg hover:bg-[#FCEDEA] text-sm font-medium text-[#B42318] flex items-center gap-3 text-left cursor-pointer"
              >
                <Trash2 className="w-4 h-4 text-[#B42318]" />
                Delete property
              </button>
            </div>
          );
        })()}
      </OwnerSheet>

      {/* Verify Hostel Mobile OTP Sheet */}
      <OwnerSheet
        open={Boolean(verifyPhoneTarget)}
        onClose={() => setVerifyPhoneTarget(null)}
        title={verifyPhoneTarget ? `Verify mobile · ${verifyPhoneTarget.name}` : 'Verify mobile'}
        subtitle="Required before Super Admin can publish your hostel"
        maxWidth="max-w-sm"
      >
        {verifyPhoneTarget && (
          <div className="space-y-3 text-xs">
            <label className="flex flex-col gap-1">
              <span className="text-[#52655F] font-medium">10-digit hostel mobile</span>
              <input
                type="tel"
                value={verifyPhoneInput}
                onChange={(e) => setVerifyPhoneInput(e.target.value)}
                placeholder="9876543210"
                className="min-h-[42px] px-3 rounded-lg border border-[#DEE5E1] text-sm tabular-nums focus:outline-none focus:border-[#006A62]"
              />
            </label>
            <button
              type="button"
              disabled={reqMobileOtpMut.isPending}
              onClick={() =>
                reqMobileOtpMut.mutate({ id: verifyPhoneTarget._id, phone: verifyPhoneInput })
              }
              className="w-full min-h-[42px] rounded-lg bg-[#006A62] text-white font-medium cursor-pointer disabled:opacity-60"
            >
              {reqMobileOtpMut.isPending ? 'Sending...' : verifyOtpSent ? 'Resend OTP' : 'Send OTP'}
            </button>
            {verifyOtpSent && (
              <>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  placeholder="Enter 6-digit OTP"
                  value={verifyOtpCode}
                  onChange={(e) => setVerifyOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  className="w-full min-h-[42px] px-3 rounded-lg border border-[#DEE5E1] text-sm tracking-widest tabular-nums focus:outline-none focus:border-[#006A62]"
                />
                {verifyDevOtp && (
                  <p className="text-[11px] text-[#79510E] bg-[#FFF4DB] rounded-lg px-2.5 py-1.5">
                    Dev/Test code: <span className="font-mono font-semibold">{verifyDevOtp}</span>
                  </p>
                )}
                <button
                  type="button"
                  disabled={confirmMobileOtpMut.isPending || verifyOtpCode.length !== 6}
                  onClick={() =>
                    confirmMobileOtpMut.mutate({
                      id: verifyPhoneTarget._id,
                      phone: verifyPhoneInput,
                      code: verifyOtpCode,
                    })
                  }
                  className="w-full min-h-[42px] rounded-lg bg-[#06281F] text-white font-medium cursor-pointer disabled:opacity-60"
                >
                  {confirmMobileOtpMut.isPending ? 'Verifying...' : 'Confirm OTP'}
                </button>
              </>
            )}
          </div>
        )}
      </OwnerSheet>

      {/* Unpublish Confirmation Dialog (OW-PROP-01) */}
      <OwnerConfirmDialog
        open={Boolean(unpublishTarget)}
        onClose={() => setUnpublishTarget(null)}
        title={`Unpublish ${unpublishTarget?.name || 'property'}?`}
        message="It will be hidden from Explore and new requests stop. Current residents are not affected."
        confirmLabel="Unpublish"
        destructive
        loading={togglePublishMut.isPending}
        onConfirm={() => {
          if (unpublishTarget) {
            togglePublishMut.mutate({ id: unpublishTarget._id, isPublished: false });
          }
        }}
      />

      {/* Delete Property Confirmation Dialog */}
      <OwnerConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title={`Delete ${deleteTarget?.name || 'property'}?`}
        message="This removes the property from your dashboard and hides it from Explore. Deletion is blocked if there are active residents or active holds."
        confirmLabel="Delete"
        destructive
        loading={deleteMut.isPending}
        onConfirm={() => {
          if (deleteTarget) {
            deleteMut.mutate(deleteTarget._id);
          }
        }}
      />
    </div>
  );
}
