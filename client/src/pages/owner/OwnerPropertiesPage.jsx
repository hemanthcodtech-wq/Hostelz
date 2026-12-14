import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BadgeCheck, Building2, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { ownerService } from '../../services/owner.service';
import { useAuthStore } from '../../store/useAuthStore';
import { PageSkeleton } from '../../components/common/StateFeedback';
import { formatINR, getErrorMessage } from '../../utils/format';

export function OwnerBrandsPage() {
  const queryClient = useQueryClient();
  const [name, setName] = useState('');
  const [tagline, setTagline] = useState('');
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

  if (q.isLoading) return <PageSkeleton rows={3} />;
  const brands = q.data?.brands || [];

  return (
    <div className="space-y-5">
      <h1 className="font-heading text-2xl font-extrabold text-[#101820]">Hospitality Brands</h1>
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
          <div key={b._id} className="hz-card p-4">
            <h3 className="font-heading font-bold text-base text-[#063B49]">{b.name}</h3>
            <p className="text-xs text-[#64748B] mt-1">{b.tagline || 'Active hospitality brand'}</p>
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
  const [form, setForm] = useState({
    name: '',
    propertyType: 'PG',
    genderEligibility: 'UNISEX',
    city: 'Hyderabad',
    locality: '',
    addressLine: '',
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

  if (q.isLoading) return <PageSkeleton rows={4} />;
  const properties = q.data?.properties || [];

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="font-heading text-2xl font-extrabold text-[#101820]">Properties & Branches</h1>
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
            createMut.mutate({
              ...form,
              startingRentPaise: Number(form.startingRentRupees) * 100,
              images: [{ url: '/images/room-lakeview.jpg', isPrimary: true }],
            });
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
          <button type="submit" className="px-4 py-2 rounded-xl bg-[#063B49] text-white text-xs font-bold cursor-pointer">
            Create Property
          </button>
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {properties.map((p) => (
          <div key={p._id} className="hz-card p-4 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="text-[11px] font-bold text-[#007F80]">{p.propertyType} • {p.city}</span>
                <h3 className="font-heading font-bold text-base text-[#101820]">{p.name}</h3>
                <p className="text-xs text-[#64748B]">{p.locality}</p>
              </div>
              <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${p.isVerified ? 'bg-[#DCFCE7] text-[#15803D]' : 'bg-amber-100 text-amber-800'}`}>
                {p.verificationStatus}
              </span>
            </div>

            <div className="flex justify-between text-xs bg-[#F7FAFC] p-3 rounded-xl">
              <span>Beds: <strong>{p.availableBedsCount}/{p.totalBedsCount} Free</strong></span>
              <span className="font-bold text-[#19B84B]">{formatINR(p.startingRentPaise)}/mo</span>
            </div>

            <div className="flex flex-wrap gap-2">
              <Link to={`/owner/inventory?propertyId=${p._id}`} className="px-3 py-1.5 rounded-lg bg-[#EAF9F6] text-[#063B49] text-xs font-bold inline-flex items-center gap-1">
                <Building2 className="w-3.5 h-3.5" /> Inventory
              </Link>
              {!p.isVerified && p.verificationStatus !== 'PENDING' && (
                <button type="button" onClick={() => verifyMut.mutate(p._id)} className="px-3 py-1.5 rounded-lg bg-[#063B49] text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer">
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
    </div>
  );
}
