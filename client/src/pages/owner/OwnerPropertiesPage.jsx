import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BadgeCheck, Building2, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { ownerService } from '../../services/owner.service';
import { useAuthStore } from '../../store/useAuthStore';
import { PageSkeleton } from '../../components/common/StateFeedback';
import { formatINR, getErrorMessage, resolveMediaUrl } from '../../utils/format';
import LocationPickerMap from '../../components/maps/LocationPickerMap';
import PropertyPhotoUploader from '../../components/common/PropertyPhotoUploader';

export function OwnerBrandsPage() {
  const queryClient = useQueryClient();
  const [name, setName] = useState('');
  const [tagline, setTagline] = useState('');
  const [editingBrand, setEditingBrand] = useState(null);
  const q = useQuery({ queryKey: ['owner', 'brands'], queryFn: ownerService.listBrands });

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
  });

  if (q.isLoading) return <PageSkeleton rows={3} />;
  const brands = q.data?.brands || [];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-heading text-2xl font-extrabold text-[#101820]">Hospitality Brands</h1>
        <p className="text-xs text-[#64748B]">Manage multiple hostel & PG brands, occupancy & brand-wise monthly revenue</p>
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          createMut.mutate({ name, tagline });
        }}
        className="hz-card p-4 flex flex-wrap gap-3 items-center"
      >
        <input required placeholder="Brand Name" value={name} onChange={(e) => setName(e.target.value)} className="flex-1 min-w-[180px] px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm" />
        <input placeholder="Tagline" value={tagline} onChange={(e) => setTagline(e.target.value)} className="flex-1 min-w-[200px] px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm" />
        <button type="submit" className="px-4 py-2.5 rounded-xl hz-primary-gradient text-white text-xs font-bold cursor-pointer">
          + Add Brand
        </button>
      </form>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {brands.map((b) => (
          <div key={b._id} className="hz-card p-4 space-y-3 text-xs">
            {editingBrand?._id === b._id ? (
              <div className="space-y-2">
                <input value={editingBrand.name} onChange={(e) => setEditingBrand({ ...editingBrand, name: e.target.value })} className="w-full px-3 py-1.5 rounded-lg border border-slate-200 font-bold" />
                <input value={editingBrand.tagline || ''} onChange={(e) => setEditingBrand({ ...editingBrand, tagline: e.target.value })} className="w-full px-3 py-1.5 rounded-lg border border-slate-200" />
                <div className="flex gap-2">
                  <button type="button" onClick={() => updateMut.mutate({ id: b._id, payload: { name: editingBrand.name, tagline: editingBrand.tagline } })} className="px-3 py-1 rounded-lg bg-[#006A62] text-white font-bold cursor-pointer">Save</button>
                  <button type="button" onClick={() => setEditingBrand(null)} className="px-3 py-1 rounded-lg border font-bold cursor-pointer">Cancel</button>
                </div>
              </div>
            ) : (
              <>
                <div>
                  <h3 className="font-heading font-bold text-base text-[#06281F]">{b.name}</h3>
                  <p className="text-xs text-[#64748B] mt-1">{b.tagline || 'Active hospitality brand'}</p>
                </div>
                <div className="grid grid-cols-3 gap-2 bg-[#F3FFF9] p-2.5 rounded-xl text-center">
                  <div><div className="font-bold text-[#06281F]">{b.propertiesCount ?? 0}</div><div className="text-[10px] text-[#64748B]">Props</div></div>
                  <div><div className="font-bold text-[#006A62]">{b.occupancyPercent ?? 0}%</div><div className="text-[10px] text-[#64748B]">Occ</div></div>
                  <div><div className="font-bold text-[#008B80]">{formatINR(b.monthlyRevenuePaise || 0)}</div><div className="text-[10px] text-[#64748B]">Rev/mo</div></div>
                </div>
                <div className="flex justify-between items-center pt-1">
                  <Link to="/owner/properties" className="font-bold text-[#008B80] hover:underline">View Properties →</Link>
                  <button type="button" onClick={() => setEditingBrand(b)} className="px-2.5 py-1 rounded-lg border border-slate-200 font-bold cursor-pointer">Edit Brand</button>
                </div>
              </>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

export function OwnerPropertiesPage() {
  const queryClient = useQueryClient();
  const activeOrganizationId = useAuthStore((s) => s.activeOrganizationId);
  const [showForm, setShowForm] = useState(false);
  const [editTarget, setEditTarget] = useState(null);
  const [form, setForm] = useState({
    name: '',
    propertyType: 'PG',
    genderEligibility: 'UNISEX',
    city: 'Hyderabad',
    locality: '',
    addressLine: '',
    pincode: '',
    coordinates: null,
    images: [],
    startingRentRupees: 8500,
    hasFood: true,
    hasWifi: true,
    hasAc: true,
  });

  const q = useQuery({
    queryKey: ['owner', 'properties', activeOrganizationId],
    queryFn: ownerService.listProperties,
  });

  const createMut = useMutation({
    mutationFn: (payload) => ownerService.createProperty(payload),
    onSuccess: () => {
      toast.success('Property created! Add rooms/beds and request verification to publish.');
      setShowForm(false);
      setForm({
        name: '',
        propertyType: 'PG',
        genderEligibility: 'UNISEX',
        city: 'Hyderabad',
        locality: '',
        addressLine: '',
        pincode: '',
        coordinates: null,
        images: [],
        startingRentRupees: 8500,
        hasFood: true,
        hasWifi: true,
        hasAc: true,
      });
      queryClient.invalidateQueries({ queryKey: ['owner', 'properties'] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const verifyMut = useMutation({
    mutationFn: (id) =>
      ownerService.submitVerification(id, {
        documents: [{ docType: 'Property Registration', url: '/images/building-hero.jpg' }],
        notes: 'Ready for marketplace verification.',
      }),
    onSuccess: () => {
      toast.success('Verification request sent to Hostelzzz Super Admin');
      queryClient.invalidateQueries({ queryKey: ['owner', 'properties'] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const togglePublishMut = useMutation({
    mutationFn: ({ id, isPublished }) => ownerService.updateProperty(id, { isPublished }),
    onSuccess: () => {
      toast.success('Listing visibility updated');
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

  if (q.isLoading) return <PageSkeleton rows={4} />;
  const properties = q.data?.properties || [];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="font-heading text-2xl font-extrabold text-[#101820]">Properties & Branches</h1>
          <p className="text-xs text-[#64748B]">Manage onboarding details, amenities, policies, verification & marketplace publishing</p>
        </div>
        <button
          type="button"
          onClick={() => setShowForm((s) => !s)}
          className="px-4 py-2.5 rounded-xl hz-primary-gradient text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-4 h-4" /> Add Property
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const payload = {
              ...form,
              startingRentPaise: Number(form.startingRentRupees) * 100,
              images:
                form.images.length > 0
                  ? form.images
                  : [{ url: '/images/room-lakeview.jpg', isPrimary: true }],
            };
            if (!Array.isArray(payload.coordinates) || payload.coordinates.length !== 2) {
              delete payload.coordinates;
            }
            createMut.mutate(payload);
          }}
          className="hz-card p-5 grid grid-cols-1 sm:grid-cols-3 gap-3"
        >
          <input required placeholder="Property Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-200 text-sm" />
          <select value={form.propertyType} onChange={(e) => setForm({ ...form, propertyType: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-200 text-sm">
            <option value="HOSTEL">Hostel</option>
            <option value="PG">PG</option>
            <option value="CO_LIVING">Co-Living</option>
            <option value="LONG_STAY">Long Stay</option>
          </select>
          <select value={form.genderEligibility} onChange={(e) => setForm({ ...form, genderEligibility: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-200 text-sm">
            <option value="UNISEX">Unisex</option>
            <option value="BOYS">Boys Only</option>
            <option value="GIRLS">Girls Only</option>
          </select>
          <input required placeholder="City" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-200 text-sm" />
          <input required placeholder="Locality (e.g. Madhapur)" value={form.locality} onChange={(e) => setForm({ ...form, locality: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-200 text-sm" />
          <input required type="number" placeholder="Starting Rent (INR)" value={form.startingRentRupees} onChange={(e) => setForm({ ...form, startingRentRupees: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-200 text-sm" />
          <input required placeholder="Full Street Address" value={form.addressLine} onChange={(e) => setForm({ ...form, addressLine: e.target.value })} className="sm:col-span-2 px-3 py-2 rounded-xl border border-slate-200 text-sm" />
          <input placeholder="Pincode" value={form.pincode} onChange={(e) => setForm({ ...form, pincode: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-200 text-sm" />
          <div className="sm:col-span-3 pt-1">
            <LocationPickerMap
              coordinates={form.coordinates}
              onCoordinatesChange={(coords) => setForm((prev) => ({ ...prev, coordinates: coords }))}
              onPlaceSelected={(place) =>
                setForm((prev) => ({
                  ...prev,
                  addressLine: place.addressLine || prev.addressLine,
                  locality: place.locality || prev.locality,
                  city: place.city || prev.city,
                  pincode: place.pincode || prev.pincode,
                  coordinates: place.coordinates || prev.coordinates,
                }))
              }
            />
          </div>
          <div className="sm:col-span-3 pt-1">
            <PropertyPhotoUploader
              images={form.images}
              onChange={(imgs) => setForm((prev) => ({ ...prev, images: imgs }))}
            />
          </div>
          <div className="sm:col-span-3 flex justify-end">
            <button type="submit" className="px-5 py-2.5 rounded-xl bg-[#06281F] text-white text-xs font-bold cursor-pointer">
              Create Property
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {properties.map((p) => (
          <div key={p._id} className="hz-card p-4 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <img
                src={resolveMediaUrl(p.images?.find((i) => i.isPrimary)?.url || p.images?.[0]?.url)}
                alt={p.name}
                className="w-16 h-14 rounded-xl object-cover bg-[#E6F7F2] border border-slate-200 shrink-0"
              />
              <div className="flex-1 min-w-0">
                <span className="text-[11px] font-bold text-[#008B80]">{p.propertyType} • {p.city}</span>
                <h3 className="font-heading font-bold text-base text-[#101820] truncate">{p.name}</h3>
                <p className="text-xs text-[#64748B] truncate">{p.locality}</p>
              </div>
              <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${p.isVerified ? 'bg-[#DCFCE7] text-[#15803D]' : 'bg-amber-100 text-amber-800'}`}>
                {p.verificationStatus}
              </span>
            </div>

            <div className="flex justify-between text-xs bg-[#F3FFF9] p-3 rounded-xl">
              <span>
                Beds: <strong>{p.availableBedsCount ?? p.availableBeds ?? 0}/{p.totalBedsCount ?? p.totalBeds ?? 0} Free</strong>
              </span>
              <span className="font-bold text-[#006A62]">{formatINR(p.startingRentPaise)}/mo</span>
            </div>

            <div className="flex flex-wrap gap-2">
              <Link to={`/owner/inventory?propertyId=${p._id}`} className="px-3 py-1.5 rounded-lg bg-[#E6F7F2] text-[#06281F] text-xs font-bold inline-flex items-center gap-1">
                <Building2 className="w-3.5 h-3.5" /> Inventory
              </Link>
              <button
                type="button"
                onClick={() =>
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
                  })
                }
                className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-bold hover:bg-slate-50 cursor-pointer"
              >
                Edit Policies
              </button>
              {!p.isVerified && p.verificationStatus !== 'PENDING' && (
                <button type="button" onClick={() => verifyMut.mutate(p._id)} className="px-3 py-1.5 rounded-lg bg-[#06281F] text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer">
                  <BadgeCheck className="w-3.5 h-3.5" /> Request Verification
                </button>
              )}
              {p.isVerified && (
                <button
                  type="button"
                  onClick={() => togglePublishMut.mutate({ id: p._id, isPublished: !p.isPublished })}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-bold cursor-pointer"
                >
                  {p.isPublished ? 'Unpublish' : 'Publish to Marketplace'}
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {editTarget && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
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
            className="bg-white rounded-[24px] p-5 w-full max-w-lg max-h-[90vh] overflow-y-auto space-y-3 shadow-2xl text-xs"
          >
            <h3 className="font-heading font-bold text-lg text-[#101820]">Configure {editTarget.name}</h3>
            <input placeholder="Tagline" value={editTarget.tagline} onChange={(e) => setEditTarget({ ...editTarget, tagline: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
            <div className="grid grid-cols-3 gap-2">
              <label className="block">
                <span className="text-[#64748B]">Rent (INR)</span>
                <input type="number" value={editTarget.startingRentRupees} onChange={(e) => setEditTarget({ ...editTarget, startingRentRupees: e.target.value })} className="w-full mt-1 px-2.5 py-2 rounded-xl border border-slate-200" />
              </label>
              <label className="block">
                <span className="text-[#64748B]">Deposit (INR)</span>
                <input type="number" value={editTarget.securityDepositRupees} onChange={(e) => setEditTarget({ ...editTarget, securityDepositRupees: e.target.value })} className="w-full mt-1 px-2.5 py-2 rounded-xl border border-slate-200" />
              </label>
              <label className="block">
                <span className="text-[#64748B]">Notice Days</span>
                <input type="number" value={editTarget.noticePeriodDays} onChange={(e) => setEditTarget({ ...editTarget, noticePeriodDays: e.target.value })} className="w-full mt-1 px-2.5 py-2 rounded-xl border border-slate-200" />
              </label>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input placeholder="City" value={editTarget.city} onChange={(e) => setEditTarget({ ...editTarget, city: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-200" />
              <input placeholder="Locality" value={editTarget.locality} onChange={(e) => setEditTarget({ ...editTarget, locality: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-200" />
              <input placeholder="Street Address" value={editTarget.addressLine} onChange={(e) => setEditTarget({ ...editTarget, addressLine: e.target.value })} className="col-span-2 px-3 py-2 rounded-xl border border-slate-200" />
            </div>
            <LocationPickerMap
              coordinates={editTarget.coordinates}
              height={200}
              onCoordinatesChange={(coords) => setEditTarget((prev) => (prev ? { ...prev, coordinates: coords } : prev))}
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
              onChange={(imgs) => setEditTarget((prev) => (prev ? { ...prev, images: imgs } : prev))}
            />
            <div className="flex flex-wrap gap-3 pt-1">
              {[
                { key: 'hasFood', label: 'Food Included' },
                { key: 'hasWifi', label: 'Wi-Fi' },
                { key: 'hasAc', label: 'AC' },
                { key: 'hasLaundry', label: 'Laundry' },
              ].map((flag) => (
                <label key={flag.key} className="inline-flex items-center gap-1.5 font-semibold cursor-pointer">
                  <input type="checkbox" checked={editTarget[flag.key]} onChange={(e) => setEditTarget({ ...editTarget, [flag.key]: e.target.checked })} />
                  {flag.label}
                </label>
              ))}
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditTarget(null)} className="px-4 py-2 rounded-xl border font-bold cursor-pointer">Cancel</button>
              <button type="submit" className="px-4 py-2 rounded-xl hz-primary-gradient text-white font-bold cursor-pointer">Save Settings</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
