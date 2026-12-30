import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Headphones,
  MapPin,
  Plus,
  Search,
  Send,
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
import { formatDateIN, formatINR, getErrorMessage } from '../../utils/format';

/* ============================================================
   SA-OFF-01 — PLATFORM OFFERS & PROMOTIONS (/admin/offers)
   ============================================================ */
export function AdminOffersPage() {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState('platform');
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({
    title: '',
    badgeText: '',
    subtitle: '',
    discountType: 'FLAT_PAISE',
    discountRupees: 500,
    scope: 'PLATFORM',
    newUsersOnly: true,
  });

  const q = useQuery({
    queryKey: ['admin', 'resource', 'offers'],
    queryFn: () => adminService.listResource('offers'),
  });

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['admin', 'resource', 'offers'] });

  const createMut = useMutation({
    mutationFn: () =>
      adminService.createCatalogItem('offers', {
        title: form.title,
        badgeText: form.badgeText || 'OFFER',
        subtitle: form.subtitle,
        scope: form.scope,
        discountType: form.discountType,
        discountValue: form.discountType === 'PERCENT' ? Number(form.discountRupees || 10) : Number(form.discountRupees || 500) * 100,
        newUsersOnly: form.newUsersOnly,
      }),
    onSuccess: () => {
      toast.success('Platform offer created');
      setCreateOpen(false);
      setForm({ title: '', badgeText: '', subtitle: '', discountType: 'FLAT_PAISE', discountRupees: 500, scope: 'PLATFORM', newUsersOnly: true });
      refresh();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const toggleMut = useMutation({
    mutationFn: ({ id, isActive }) => adminService.updateCatalogItem('offers', id, { isActive }),
    onSuccess: () => { toast.success('Offer updated'); refresh(); },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  if (q.isLoading) return <PageSkeleton rows={4} />;
  const raw = q.data?.items;
  const offers = Array.isArray(raw) ? raw : raw?.offers || [];

  const platformOffers = offers.filter((o) => o.scope !== 'ORGANIZATION');
  const ownerOffers = offers.filter((o) => o.scope === 'ORGANIZATION');
  const flaggedOffers = offers.filter((o) => o.discountType === 'PERCENT' && o.discountValue >= 50);

  const visible = tab === 'platform' ? platformOffers : tab === 'owner' ? ownerOffers : flaggedOffers;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="hidden md:block">
          <h1 className="font-heading text-2xl font-semibold text-[#06281F]">Offers &amp; promotions</h1>
          <p className="text-xs text-[#52655F] mt-0.5">Manage platform and owner promotions, caps, and flagged discounts.</p>
        </div>
        <button type="button" onClick={() => setCreateOpen(true)} className="ml-auto min-h-[40px] px-4 rounded-full bg-[#006A62] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
          <Plus className="w-4 h-4" /> New platform offer
        </button>
      </div>

      <div className="p-3.5 rounded-xl bg-[#E6F7F2] border border-[#D2E7DF] text-xs text-[#06281F]">
        One offer per booking. Redemptions count on confirmed bookings only.
      </div>

      <AdminSegmentedTabs
        ariaLabel="Offer categories"
        activeKey={tab}
        onChange={setTab}
        items={[
          { key: 'platform', label: 'Platform offers', count: platformOffers.length },
          { key: 'owner', label: 'Owner offers', count: ownerOffers.length },
          { key: 'flagged', label: 'Flagged', count: flaggedOffers.length },
        ]}
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {visible.map((o) => {
          const isHigh = o.discountType === 'PERCENT' && o.discountValue >= 50;
          return (
            <article key={o._id} className="bg-white border border-[#DEE5E1] rounded-2xl p-4 flex flex-col gap-2.5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="font-heading text-base font-semibold text-[#06281F] truncate">{o.title}</h2>
                  <p className="text-xs text-[#52655F]">{o.subtitle || (o.newUsersOnly ? 'New customers only' : 'All stays')}</p>
                </div>
                <AdminStatusBadge tone={isHigh ? 'error' : o.isActive !== false ? 'mint' : 'neutral'}>
                  {isHigh ? 'Flagged' : o.isActive !== false ? 'Active' : 'Paused'}
                </AdminStatusBadge>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="px-2.5 py-1 rounded-full bg-[#E6F7F2] text-[#006A62] font-semibold">
                  {o.discountType === 'PERCENT' ? `${o.discountValue}% off` : `${formatINR(o.discountValue)} off`}
                </span>
                {o.badgeText && (
                  <span className="px-2.5 py-1 rounded-full bg-[#F8FAF9] border border-[#DEE5E1] font-mono text-[#06281F]">
                    {o.badgeText}
                  </span>
                )}
              </div>
              <div className="flex items-center justify-between gap-2 pt-1 text-xs">
                <span className="text-[#52655F] tabular-nums">
                  {o.scope === 'ORGANIZATION' ? 'Owner-funded' : 'Hostelzzz platform'}
                </span>
                <button
                  type="button"
                  onClick={() => toggleMut.mutate({ id: o._id, isActive: o.isActive === false })}
                  className={`min-h-[36px] px-3.5 rounded-lg text-xs font-semibold cursor-pointer ${
                    o.isActive === false ? 'bg-[#006A62] text-white' : 'bg-[#FCEDEA] text-[#B42318]'
                  }`}
                >
                  {o.isActive === false ? 'Activate' : 'Pause offer'}
                </button>
              </div>
            </article>
          );
        })}
      </div>

      {visible.length === 0 && (
        <div className="bg-white border border-[#DEE5E1] rounded-2xl p-8 text-center text-xs text-[#52655F]">
          No offers in this tab right now.
        </div>
      )}

      <AdminSheet open={createOpen} onClose={() => setCreateOpen(false)} title="New platform offer" maxWidth="max-w-md">
        <form onSubmit={(e) => { e.preventDefault(); createMut.mutate(); }} className="flex flex-col gap-3 text-xs">
          <label className="block">
            <span className="font-medium text-[#06281F]">Offer name</span>
            <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="mt-1 w-full min-h-[42px] px-3 rounded-lg border border-[#DEE5E1]" />
          </label>
          <label className="block">
            <span className="font-medium text-[#06281F]">Promo code / badge</span>
            <input required value={form.badgeText} onChange={(e) => setForm({ ...form, badgeText: e.target.value.toUpperCase() })} placeholder="FIRST1000" className="mt-1 w-full min-h-[42px] px-3 rounded-lg border border-[#DEE5E1] font-mono" />
          </label>
          <div className="grid grid-cols-2 gap-2.5">
            <label className="block">
              <span className="font-medium text-[#06281F]">Discount type</span>
              <select value={form.discountType} onChange={(e) => setForm({ ...form, discountType: e.target.value })} className="mt-1 w-full min-h-[42px] px-3 rounded-lg border border-[#DEE5E1] bg-white">
                <option value="FLAT_PAISE">Flat ₹ off</option>
                <option value="PERCENT">% off</option>
              </select>
            </label>
            <label className="block">
              <span className="font-medium text-[#06281F]">Value ({form.discountType === 'PERCENT' ? '%' : '₹'})</span>
              <input required type="number" min={1} value={form.discountRupees} onChange={(e) => setForm({ ...form, discountRupees: e.target.value })} className="mt-1 w-full min-h-[42px] px-3 rounded-lg border border-[#DEE5E1]" />
            </label>
          </div>
          <label className="block">
            <span className="font-medium text-[#06281F]">Subtitle / eligibility</span>
            <input value={form.subtitle} onChange={(e) => setForm({ ...form, subtitle: e.target.value })} placeholder="New customers · All cities" className="mt-1 w-full min-h-[42px] px-3 rounded-lg border border-[#DEE5E1]" />
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={form.newUsersOnly} onChange={(e) => setForm({ ...form, newUsersOnly: e.target.checked })} className="accent-[#006A62]" />
            New customers only
          </label>
          <button type="submit" disabled={createMut.isPending} className="min-h-[44px] rounded-lg bg-[#006A62] text-white text-sm font-semibold cursor-pointer">
            Create offer
          </button>
        </form>
      </AdminSheet>
    </div>
  );
}

/* ============================================================
   SA-BAN-01 — BANNERS & FEATURED (/admin/banners)
   ============================================================ */
export function AdminBannersPage() {
  const queryClient = useQueryClient();
  const [placement, setPlacement] = useState('all');
  const [createOpen, setCreateOpen] = useState(false);
  const [previewBanner, setPreviewBanner] = useState(null);
  const [form, setForm] = useState({ title: '', subtitle: '', placement: 'HOME_HERO', ctaUrl: '/explore', imageUrl: '/images/room-colive.jpg' });

  const q = useQuery({
    queryKey: ['admin', 'resource', 'banners'],
    queryFn: () => adminService.listResource('banners'),
  });

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['admin', 'resource', 'banners'] });

  const createMut = useMutation({
    mutationFn: () => adminService.createCatalogItem('banners', form),
    onSuccess: () => {
      toast.success('Banner created');
      setCreateOpen(false);
      setForm({ title: '', subtitle: '', placement: 'HOME_HERO', ctaUrl: '/explore', imageUrl: '/images/room-colive.jpg' });
      refresh();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const toggleMut = useMutation({
    mutationFn: ({ id, isActive }) => adminService.updateCatalogItem('banners', id, { isActive }),
    onSuccess: () => { toast.success('Banner updated'); refresh(); },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  if (q.isLoading) return <PageSkeleton rows={4} />;
  const banners = q.data?.items || [];
  const filtered = banners.filter((b) => placement === 'all' || b.placement === placement);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="hidden md:block">
          <h1 className="font-heading text-2xl font-semibold text-[#06281F]">Banners &amp; featured listings</h1>
          <p className="text-xs text-[#52655F] mt-0.5">Manage homepage hero, explore banners, and offer strips.</p>
        </div>
        <button type="button" onClick={() => setCreateOpen(true)} className="ml-auto min-h-[40px] px-4 rounded-full bg-[#006A62] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
          <Plus className="w-4 h-4" /> Create banner
        </button>
      </div>

      <AdminFilterChips
        ariaLabel="Filter banners by placement"
        activeKey={placement}
        onChange={setPlacement}
        items={[
          { key: 'all', label: 'All', count: banners.length },
          { key: 'HOME_HERO', label: 'Home hero' },
          { key: 'EXPLORE_HERO', label: 'Explore top' },
          { key: 'OFFER_STRIP', label: 'Offer strip' },
        ]}
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filtered.map((b) => (
          <article key={b._id} className="bg-white border border-[#DEE5E1] rounded-2xl overflow-hidden flex flex-col">
            <div className="h-32 bg-[#06281F] relative">
              {b.imageUrl && <img src={b.imageUrl} alt={b.title} className="w-full h-full object-cover opacity-80" />}
              <div className="absolute top-3 right-3">
                <AdminStatusBadge tone={b.isActive !== false ? 'mint' : 'neutral'}>
                  {b.isActive !== false ? 'Live' : 'Paused'}
                </AdminStatusBadge>
              </div>
            </div>
            <div className="p-4 flex flex-col gap-2.5 flex-1">
              <div className="text-[11px] font-medium text-[#008B80]">{b.placement}</div>
              <h2 className="font-heading text-base font-semibold text-[#06281F]">{b.title}</h2>
              {b.subtitle && <p className="text-xs text-[#52655F]">{b.subtitle}</p>}
              <div className="text-[11px] text-[#52655F]">Tap → {b.ctaUrl || '/explore'}</div>
              <div className="flex gap-2 pt-2 mt-auto">
                <button type="button" onClick={() => setPreviewBanner(b)} className="flex-1 min-h-[38px] rounded-lg bg-[#E6F7F2] text-[#006A62] text-xs font-semibold cursor-pointer">
                  Preview
                </button>
                <button type="button" onClick={() => toggleMut.mutate({ id: b._id, isActive: b.isActive === false })} className="flex-1 min-h-[38px] rounded-lg border border-[#DEE5E1] text-xs font-semibold text-[#06281F] cursor-pointer">
                  {b.isActive === false ? 'Resume' : 'Pause'}
                </button>
              </div>
            </div>
          </article>
        ))}
      </div>

      <AdminSheet open={createOpen} onClose={() => setCreateOpen(false)} title="Create banner" maxWidth="max-w-md">
        <form onSubmit={(e) => { e.preventDefault(); createMut.mutate(); }} className="flex flex-col gap-3 text-xs">
          <label className="block">
            <span className="font-medium text-[#06281F]">Banner title</span>
            <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="mt-1 w-full min-h-[42px] px-3 rounded-lg border border-[#DEE5E1]" />
          </label>
          <label className="block">
            <span className="font-medium text-[#06281F]">Subtitle</span>
            <input value={form.subtitle} onChange={(e) => setForm({ ...form, subtitle: e.target.value })} className="mt-1 w-full min-h-[42px] px-3 rounded-lg border border-[#DEE5E1]" />
          </label>
          <label className="block">
            <span className="font-medium text-[#06281F]">Placement</span>
            <select value={form.placement} onChange={(e) => setForm({ ...form, placement: e.target.value })} className="mt-1 w-full min-h-[42px] px-3 rounded-lg border border-[#DEE5E1] bg-white">
              <option value="HOME_HERO">Home hero</option>
              <option value="EXPLORE_HERO">Explore top</option>
              <option value="OFFER_STRIP">Offer strip</option>
            </select>
          </label>
          <label className="block">
            <span className="font-medium text-[#06281F]">Tap destination</span>
            <input value={form.ctaUrl} onChange={(e) => setForm({ ...form, ctaUrl: e.target.value })} className="mt-1 w-full min-h-[42px] px-3 rounded-lg border border-[#DEE5E1]" />
          </label>
          <button type="submit" disabled={createMut.isPending} className="min-h-[44px] rounded-lg bg-[#006A62] text-white text-sm font-semibold cursor-pointer">
            Save banner
          </button>
        </form>
      </AdminSheet>

      <AdminSheet open={Boolean(previewBanner)} onClose={() => setPreviewBanner(null)} title="Customer app preview" maxWidth="max-w-sm">
        {previewBanner && (
          <div className="rounded-2xl bg-[#06281F] text-white overflow-hidden border border-[#153D32]">
            {previewBanner.imageUrl && <img src={previewBanner.imageUrl} alt={previewBanner.title} className="w-full h-36 object-cover opacity-85" />}
            <div className="p-4 space-y-1.5">
              <div className="text-[10px] uppercase tracking-wider text-[#02D8B4]">{previewBanner.placement}</div>
              <div className="font-heading text-lg font-semibold">{previewBanner.title}</div>
              <p className="text-xs text-[#C4DDD6]">{previewBanner.subtitle || 'Verified stays with transparent pricing'}</p>
            </div>
          </div>
        )}
      </AdminSheet>
    </div>
  );
}

/* ============================================================
   SA-LOC-01 — CITIES & LOCALITIES (/admin/locations)
   ============================================================ */
export function AdminLocationsPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [addCityOpen, setAddCityOpen] = useState(false);
  const [localityCity, setLocalityCity] = useState(null);
  const [cityForm, setCityForm] = useState({ city: '', state: '', locality: '', isSupported: true });
  const [localityName, setLocalityName] = useState('');
  const [confirmToggle, setConfirmToggle] = useState(null);

  const q = useQuery({
    queryKey: ['admin', 'resource', 'locations'],
    queryFn: () => adminService.listResource('locations'),
  });

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['admin', 'resource', 'locations'] });

  const addCityMut = useMutation({
    mutationFn: () => adminService.createCatalogItem('locations', cityForm),
    onSuccess: () => {
      toast.success('City added');
      setAddCityOpen(false);
      setCityForm({ city: '', state: '', locality: '', isSupported: true });
      refresh();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const updateMut = useMutation({
    mutationFn: ({ id, payload }) => adminService.updateCatalogItem('locations', id, payload),
    onSuccess: () => {
      toast.success('Location updated & audited');
      setLocalityCity(null);
      setLocalityName('');
      setConfirmToggle(null);
      refresh();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  if (q.isLoading) return <PageSkeleton rows={4} />;
  const locations = q.data?.items || [];
  const filtered = locations.filter((l) => {
    if (!search.trim()) return true;
    const needle = search.toLowerCase();
    return [l.city, l.state, ...(l.localities || []).map((x) => x.name || x)].some((v) =>
      String(v || '').toLowerCase().includes(needle)
    );
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="hidden md:block">
          <h1 className="font-heading text-2xl font-semibold text-[#06281F]">Cities &amp; localities</h1>
          <p className="text-xs text-[#52655F] mt-0.5">Control supported cities, launch visibility, and search localities.</p>
        </div>
        <button type="button" onClick={() => setAddCityOpen(true)} className="ml-auto min-h-[40px] px-4 rounded-full bg-[#006A62] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
          <Plus className="w-4 h-4" /> Add city
        </button>
      </div>

      <label className="relative flex items-center">
        <Search className="w-4 h-4 text-[#52655F] absolute left-3.5 pointer-events-none" />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search city, state or locality"
          className="w-full min-h-[44px] bg-white border border-[#DEE5E1] rounded-xl pl-10 pr-3.5 text-sm focus:outline-none focus:border-[#006A62]"
        />
      </label>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filtered.map((loc) => (
          <article key={loc._id} className="bg-white border border-[#DEE5E1] rounded-2xl p-4 flex flex-col gap-3">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="w-10 h-10 rounded-xl bg-[#E6F7F2] text-[#006A62] inline-flex items-center justify-center shrink-0">
                  <MapPin className="w-5 h-5" />
                </span>
                <div>
                  <h2 className="font-heading text-base font-semibold text-[#06281F]">{loc.city}</h2>
                  <p className="text-xs text-[#52655F]">{loc.state} · {(loc.localities || []).length} localities</p>
                </div>
              </div>
              <AdminStatusBadge tone={loc.isSupported !== false ? 'mint' : 'neutral'}>
                {loc.isSupported !== false ? 'Live' : 'Hidden'}
              </AdminStatusBadge>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(loc.localities || []).map((area, idx) => (
                <span key={`${loc._id}-loc-${idx}`} className="px-2.5 py-1 rounded-full bg-[#F8FAF9] border border-[#DEE5E1] text-[11px] font-medium text-[#06281F]">
                  {area.name || area}
                </span>
              ))}
            </div>

            <div className="flex gap-2 pt-1">
              <button type="button" onClick={() => setLocalityCity(loc)} className="flex-1 min-h-[38px] rounded-lg bg-[#E6F7F2] text-[#006A62] text-xs font-semibold cursor-pointer">
                + Locality
              </button>
              <button type="button" onClick={() => setConfirmToggle(loc)} className="flex-1 min-h-[38px] rounded-lg border border-[#DEE5E1] text-xs font-semibold text-[#06281F] cursor-pointer">
                {loc.isSupported !== false ? 'Hide city' : 'Show city'}
              </button>
            </div>
          </article>
        ))}
      </div>

      <AdminSheet open={addCityOpen} onClose={() => setAddCityOpen(false)} title="Add city" maxWidth="max-w-sm">
        <form onSubmit={(e) => { e.preventDefault(); addCityMut.mutate(); }} className="flex flex-col gap-3 text-xs">
          <input required placeholder="City name" value={cityForm.city} onChange={(e) => setCityForm({ ...cityForm, city: e.target.value })} className="min-h-[42px] px-3 rounded-lg border border-[#DEE5E1]" />
          <input required placeholder="State" value={cityForm.state} onChange={(e) => setCityForm({ ...cityForm, state: e.target.value })} className="min-h-[42px] px-3 rounded-lg border border-[#DEE5E1]" />
          <input placeholder="First locality (optional)" value={cityForm.locality} onChange={(e) => setCityForm({ ...cityForm, locality: e.target.value })} className="min-h-[42px] px-3 rounded-lg border border-[#DEE5E1]" />
          <button type="submit" disabled={addCityMut.isPending} className="min-h-[44px] rounded-lg bg-[#006A62] text-white text-sm font-semibold cursor-pointer">
            Save city
          </button>
        </form>
      </AdminSheet>

      <AdminSheet open={Boolean(localityCity)} onClose={() => setLocalityCity(null)} title={`Add locality · ${localityCity?.city || ''}`} maxWidth="max-w-sm">
        {localityCity && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              updateMut.mutate({ id: localityCity._id, payload: { addLocality: localityName.trim() } });
            }}
            className="flex flex-col gap-3 text-xs"
          >
            <input required placeholder="Locality name (e.g. Madhapur)" value={localityName} onChange={(e) => setLocalityName(e.target.value)} className="min-h-[42px] px-3 rounded-lg border border-[#DEE5E1]" />
            <button type="submit" disabled={updateMut.isPending} className="min-h-[44px] rounded-lg bg-[#006A62] text-white text-sm font-semibold cursor-pointer">
              Save locality
            </button>
          </form>
        )}
      </AdminSheet>

      <AdminConfirmDialog
        open={Boolean(confirmToggle)}
        onClose={() => setConfirmToggle(null)}
        title={confirmToggle?.isSupported !== false ? `Hide ${confirmToggle?.city}?` : `Show ${confirmToggle?.city}?`}
        message="This updates marketplace search visibility for this city and writes an audit entry."
        confirmLabel="Confirm & audit"
        onConfirm={() => {
          if (!confirmToggle) return;
          updateMut.mutate({ id: confirmToggle._id, payload: { isSupported: confirmToggle.isSupported === false } });
        }}
      />
    </div>
  );
}

/* ============================================================
   SA-CAT-01 — CATEGORIES & AMENITIES (/admin/categories, /admin/amenities)
   ============================================================ */
export function AdminCatalogPage({ defaultTab = 'amenities' }) {
  const queryClient = useQueryClient();
  const [tabOverride, setTabOverride] = useState(null);
  const [prevDefaultTab, setPrevDefaultTab] = useState(defaultTab);
  if (defaultTab !== prevDefaultTab) {
    setPrevDefaultTab(defaultTab);
    setTabOverride(null);
  }
  const tab = tabOverride ?? defaultTab;
  const setTab = (next) => setTabOverride(next);
  const [addOpen, setAddOpen] = useState(false);
  const [form, setForm] = useState({ name: '', code: '', category: 'ESSENTIAL', description: '' });
  const [confirmItem, setConfirmItem] = useState(null);

  const catQ = useQuery({ queryKey: ['admin', 'resource', 'categories'], queryFn: () => adminService.listResource('categories') });
  const amenQ = useQuery({ queryKey: ['admin', 'resource', 'amenities'], queryFn: () => adminService.listResource('amenities') });

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['admin', 'resource', 'categories'] });
    queryClient.invalidateQueries({ queryKey: ['admin', 'resource', 'amenities'] });
  };

  const addMut = useMutation({
    mutationFn: () => adminService.createCatalogItem(tab === 'categories' ? 'categories' : 'amenities', form),
    onSuccess: () => {
      toast.success('Catalogue item added');
      setAddOpen(false);
      setForm({ name: '', code: '', category: 'ESSENTIAL', description: '' });
      refresh();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const toggleMut = useMutation({
    mutationFn: ({ kind, id, isActive }) => adminService.updateCatalogItem(kind, id, { isActive }),
    onSuccess: () => { toast.success('Catalogue item updated'); setConfirmItem(null); refresh(); },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  if (catQ.isLoading || amenQ.isLoading) return <PageSkeleton rows={4} />;
  const categories = catQ.data?.items || [];
  const amenities = amenQ.data?.items || [];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="hidden md:block">
          <h1 className="font-heading text-2xl font-semibold text-[#06281F]">Categories &amp; amenities</h1>
          <p className="text-xs text-[#52655F] mt-0.5">Manage property types, stay attributes, and amenity filters.</p>
        </div>
        {tab !== 'attributes' && (
          <button type="button" onClick={() => setAddOpen(true)} className="ml-auto min-h-[40px] px-4 rounded-full bg-[#006A62] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
            <Plus className="w-4 h-4" /> Add {tab === 'categories' ? 'category' : 'amenity'}
          </button>
        )}
      </div>

      <AdminSegmentedTabs
        ariaLabel="Catalogue tabs"
        activeKey={tab}
        onChange={setTab}
        items={[
          { key: 'categories', label: 'Property types', count: categories.length },
          { key: 'attributes', label: 'Attributes' },
          { key: 'amenities', label: 'Amenities', count: amenities.length },
        ]}
      />

      {tab === 'categories' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {categories.map((c) => (
            <article key={c._id} className="bg-white border border-[#DEE5E1] rounded-2xl p-4 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h2 className="font-heading text-base font-semibold text-[#06281F]">{c.name}</h2>
                <p className="text-xs text-[#52655F]">{c.description || c.code}</p>
              </div>
              <button
                type="button"
                onClick={() => setConfirmItem({ kind: 'categories', item: c })}
                className={`min-h-[34px] px-3 rounded-full text-xs font-semibold shrink-0 cursor-pointer ${
                  c.isActive !== false ? 'bg-[#E6F7F2] text-[#006A62]' : 'bg-[#F8FAF9] border border-[#DEE5E1] text-[#52655F]'
                }`}
              >
                {c.isActive !== false ? 'Active' : 'Off'}
              </button>
            </article>
          ))}
        </div>
      )}

      {tab === 'attributes' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-white border border-[#DEE5E1] rounded-2xl p-4 space-y-2">
            <h2 className="font-heading text-base font-semibold text-[#06281F]">Gender eligibility</h2>
            <div className="flex flex-wrap gap-2">
              {['Men', 'Women', 'Co-ed'].map((g) => <AdminStatusBadge key={g} tone="mint">{g}</AdminStatusBadge>)}
            </div>
          </div>
          <div className="bg-white border border-[#DEE5E1] rounded-2xl p-4 space-y-2">
            <h2 className="font-heading text-base font-semibold text-[#06281F]">Stay duration</h2>
            <div className="flex flex-wrap gap-2">
              {['Monthly', 'Long stay (3+ months)', 'Semester'].map((d) => <AdminStatusBadge key={d} tone="mint">{d}</AdminStatusBadge>)}
            </div>
          </div>
        </div>
      )}

      {tab === 'amenities' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {amenities.map((a) => (
            <article key={a._id} className="bg-white border border-[#DEE5E1] rounded-2xl p-4 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-[10px] font-semibold uppercase text-[#008B80]">{a.category || 'ESSENTIAL'}</div>
                <div className="font-semibold text-sm text-[#06281F] truncate">{a.name}</div>
              </div>
              <button
                type="button"
                onClick={() => setConfirmItem({ kind: 'amenities', item: a })}
                className={`min-h-[34px] px-3 rounded-full text-xs font-semibold shrink-0 cursor-pointer ${
                  a.isActive !== false ? 'bg-[#E6F7F2] text-[#006A62]' : 'bg-[#F8FAF9] border border-[#DEE5E1] text-[#52655F]'
                }`}
              >
                {a.isActive !== false ? 'On' : 'Off'}
              </button>
            </article>
          ))}
        </div>
      )}

      <AdminSheet open={addOpen} onClose={() => setAddOpen(false)} title={`Add ${tab === 'categories' ? 'category' : 'amenity'}`} maxWidth="max-w-sm">
        <form onSubmit={(e) => { e.preventDefault(); addMut.mutate(); }} className="flex flex-col gap-3 text-xs">
          <input required placeholder="Display name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="min-h-[42px] px-3 rounded-lg border border-[#DEE5E1]" />
          <input placeholder="Code (optional)" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} className="min-h-[42px] px-3 rounded-lg border border-[#DEE5E1] font-mono" />
          {tab === 'amenities' ? (
            <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="min-h-[42px] px-3 rounded-lg border border-[#DEE5E1] bg-white">
              <option value="ESSENTIAL">Essential</option>
              <option value="FOOD">Food</option>
              <option value="SAFETY">Safety</option>
              <option value="LIFESTYLE">Lifestyle</option>
            </select>
          ) : (
            <input placeholder="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="min-h-[42px] px-3 rounded-lg border border-[#DEE5E1]" />
          )}
          <button type="submit" disabled={addMut.isPending} className="min-h-[44px] rounded-lg bg-[#006A62] text-white text-sm font-semibold cursor-pointer">
            Save &amp; audit
          </button>
        </form>
      </AdminSheet>

      <AdminConfirmDialog
        open={Boolean(confirmItem)}
        onClose={() => setConfirmItem(null)}
        title={`Turn ${confirmItem?.item?.isActive !== false ? 'off' : 'on'} ${confirmItem?.item?.name}?`}
        message="This updates customer filter visibility across the marketplace."
        confirmLabel="Confirm"
        onConfirm={() => {
          if (!confirmItem?.item) return;
          toggleMut.mutate({
            kind: confirmItem.kind,
            id: confirmItem.item._id,
            isActive: confirmItem.item.isActive === false,
          });
        }}
      />
    </div>
  );
}

/* ============================================================
   SA-SUP-01 — SUPPORT TICKETS (/admin/support)
   ============================================================ */
export function AdminSupportPage() {
  const queryClient = useQueryClient();
  const [chip, setChip] = useState('all');
  const [search, setSearch] = useState('');
  const [replyTicket, setReplyTicket] = useState(null);
  const [replyText, setReplyText] = useState('');
  const [assignTicket, setAssignTicket] = useState(null);

  const q = useQuery({
    queryKey: ['admin', 'resource', 'support'],
    queryFn: () => adminService.listResource('support'),
  });
  const teamQ = useQuery({
    queryKey: ['admin', 'team'],
    queryFn: adminService.listTeam,
    enabled: Boolean(assignTicket),
  });

  const updateMut = useMutation({
    mutationFn: ({ id, payload }) => adminService.updateTicket(id, payload),
    onSuccess: () => {
      toast.success('Support ticket updated');
      setReplyTicket(null);
      setAssignTicket(null);
      setReplyText('');
      queryClient.invalidateQueries({ queryKey: ['admin', 'resource', 'support'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  if (q.isLoading) return <PageSkeleton rows={4} />;
  const tickets = q.data?.items || [];

  const filtered = tickets.filter((t) => {
    if (chip === 'URGENT' && t.priority !== 'URGENT') return false;
    else if (chip !== 'all' && chip !== 'URGENT' && t.status !== chip) return false;
    if (!search.trim()) return true;
    const needle = search.toLowerCase();
    return [t.ticketNumber, t.subject, t.user?.fullName, t.category].some((v) =>
      String(v || '').toLowerCase().includes(needle)
    );
  });

  return (
    <div className="space-y-4">
      <div className="hidden md:block">
        <h1 className="font-heading text-2xl font-semibold text-[#06281F] flex items-center gap-2">
          <Headphones className="w-5 h-5 text-[#006A62]" /> Support tickets
        </h1>
        <p className="text-xs text-[#52655F] mt-0.5">Respond to customer and owner tickets, assign agents, and track SLAs.</p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white border border-[#DEE5E1] rounded-2xl p-3.5">
          <div className="text-xs text-[#52655F]">Open</div>
          <div className="font-heading text-xl font-bold text-[#06281F] tabular-nums">{tickets.filter((t) => t.status === 'OPEN').length}</div>
        </div>
        <div className="bg-white border border-[#DEE5E1] rounded-2xl p-3.5">
          <div className="text-xs text-[#52655F]">Waiting on user</div>
          <div className="font-heading text-xl font-bold text-[#B45309] tabular-nums">{tickets.filter((t) => t.status === 'WAITING_USER').length}</div>
        </div>
        <div className="bg-white border border-[#DEE5E1] rounded-2xl p-3.5">
          <div className="text-xs text-[#52655F]">Urgent</div>
          <div className="font-heading text-xl font-bold text-[#B42318] tabular-nums">{tickets.filter((t) => t.priority === 'URGENT').length}</div>
        </div>
        <div className="bg-white border border-[#DEE5E1] rounded-2xl p-3.5">
          <div className="text-xs text-[#52655F]">Resolved</div>
          <div className="font-heading text-xl font-bold text-[#006B58] tabular-nums">{tickets.filter((t) => ['RESOLVED', 'CLOSED'].includes(t.status)).length}</div>
        </div>
      </div>

      <label className="relative flex items-center">
        <Search className="w-4 h-4 text-[#52655F] absolute left-3.5 pointer-events-none" />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search ticket #, subject or user"
          className="w-full min-h-[44px] bg-white border border-[#DEE5E1] rounded-xl pl-10 pr-3.5 text-sm focus:outline-none focus:border-[#006A62]"
        />
      </label>

      <AdminFilterChips
        ariaLabel="Filter tickets"
        activeKey={chip}
        onChange={setChip}
        items={[
          { key: 'all', label: 'All', count: tickets.length },
          { key: 'OPEN', label: 'Open' },
          { key: 'WAITING_USER', label: 'Waiting' },
          { key: 'URGENT', label: 'Urgent' },
          { key: 'RESOLVED', label: 'Resolved' },
        ]}
      />

      <div className="space-y-3">
        {filtered.map((t) => (
          <article key={t._id} className="bg-white border border-[#DEE5E1] rounded-2xl p-4 flex flex-col gap-2.5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[11px] font-mono text-[#52655F]">{t.ticketNumber} · {t.category}</div>
                <h2 className="font-heading text-base font-semibold text-[#06281F]">{t.subject}</h2>
              </div>
              <div className="flex gap-1.5">
                <AdminStatusBadge tone={t.priority === 'URGENT' ? 'error' : t.priority === 'HIGH' ? 'warning' : 'neutral'}>{t.priority}</AdminStatusBadge>
                <AdminStatusBadge tone={t.status === 'RESOLVED' ? 'mint' : 'warning'}>{t.status}</AdminStatusBadge>
              </div>
            </div>
            <p className="text-xs text-[#52655F]">
              {t.user?.fullName || 'User'} · Raised {formatDateIN(t.createdAt)} · Assigned: {t.assignedTo?.fullName || 'Unassigned'}
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              <button type="button" onClick={() => setReplyTicket(t)} className="min-h-[38px] px-3.5 rounded-lg bg-[#006A62] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
                <Send className="w-3.5 h-3.5" /> Reply
              </button>
              <button type="button" onClick={() => setAssignTicket(t)} className="min-h-[38px] px-3.5 rounded-lg bg-[#E6F7F2] text-[#006A62] text-xs font-semibold cursor-pointer">
                Assign
              </button>
              {t.status !== 'RESOLVED' && (
                <button type="button" onClick={() => updateMut.mutate({ id: t._id, payload: { status: 'RESOLVED' } })} className="min-h-[38px] px-3.5 rounded-lg border border-[#DEE5E1] text-xs font-semibold text-[#06281F] cursor-pointer">
                  Resolve
                </button>
              )}
            </div>
          </article>
        ))}
        {filtered.length === 0 && (
          <div className="bg-white border border-[#DEE5E1] rounded-2xl p-8 text-center text-xs text-[#52655F]">
            No tickets match this filter.
          </div>
        )}
      </div>

      <AdminSheet open={Boolean(replyTicket)} onClose={() => setReplyTicket(null)} title={replyTicket?.ticketNumber || 'Reply'} subtitle={replyTicket?.subject || ''} maxWidth="max-w-md">
        {replyTicket && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              updateMut.mutate({ id: replyTicket._id, payload: { replyMessage: replyText, status: 'WAITING_USER' } });
            }}
            className="flex flex-col gap-3 text-xs"
          >
            <div className="p-3 rounded-xl bg-[#F8FAF9] border border-[#DEE5E1] text-[#06281F]">{replyTicket.description}</div>
            <textarea required rows={3} value={replyText} onChange={(e) => setReplyText(e.target.value)} placeholder="Type your reply..." className="rounded-lg border border-[#DEE5E1] px-3 py-2 text-sm" />
            <button type="submit" disabled={updateMut.isPending} className="min-h-[44px] rounded-lg bg-[#006A62] text-white text-sm font-semibold cursor-pointer">
              Send reply
            </button>
          </form>
        )}
      </AdminSheet>

      <AdminSheet open={Boolean(assignTicket)} onClose={() => setAssignTicket(null)} title="Assign ticket" maxWidth="max-w-sm">
        {assignTicket && (
          <div className="flex flex-col gap-2">
            {(teamQ.data?.team || []).map((m) => (
              <button
                key={m._id}
                type="button"
                onClick={() => updateMut.mutate({ id: assignTicket._id, payload: { assignedTo: m._id } })}
                className="min-h-[44px] px-3.5 rounded-lg border border-[#DEE5E1] text-sm font-medium text-[#06281F] text-left hover:bg-[#E6F7F2] cursor-pointer"
              >
                {m.fullName} ({m.roles?.[0]})
              </button>
            ))}
            <button
              type="button"
              onClick={() => updateMut.mutate({ id: assignTicket._id, payload: { assignedTo: null } })}
              className="min-h-[44px] px-3.5 rounded-lg bg-[#F8FAF9] text-sm text-[#52655F] text-left cursor-pointer"
            >
              Unassigned
            </button>
          </div>
        )}
      </AdminSheet>
    </div>
  );
}
