import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  BadgePercent,
  Calendar,
  Check,
  CheckCheck,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Gift,
  HelpCircle,
  Info,
  Lock,
  Megaphone,
  Minus,
  Moon,
  Pencil,
  Phone,
  Pin,
  Plus,
  Receipt,
  Send,
  Share2,
  Sun,
  Sunrise,
  Ticket,
  Trash2,
  Utensils,
  Wrench,
} from 'lucide-react';
import { toast } from 'sonner';
import { ownerService } from '../../services/owner.service';
import { useAuthStore } from '../../store/useAuthStore';
import { PageSkeleton } from '../../components/common/StateFeedback';
import { formatDateIN, formatINR, getErrorMessage, getInitials } from '../../utils/format';
import {
  OwnerConfirmDialog,
  OwnerFilterTabs,
  OwnerSheet,
  OwnerStatusBadge,
} from '../../components/owner/OwnerStitchUI';
import { openRazorpaySubscriptionCheckout } from '../../utils/razorpayCheckout';
import { isNativeApp, openExternalUrl } from '../../utils/nativeBridge';

const MEAL_META = {
  BREAKFAST: { label: 'Breakfast', icon: Sunrise, defaultStart: '07:30', defaultEnd: '09:30' },
  LUNCH: { label: 'Lunch', icon: Sun, defaultStart: '12:30', defaultEnd: '14:30' },
  SNACKS: { label: 'Snacks', icon: Utensils, defaultStart: '16:30', defaultEnd: '17:30' },
  DINNER: { label: 'Dinner', icon: Moon, defaultStart: '19:30', defaultEnd: '21:30' },
};

function getDayChipOptions() {
  const days = [];
  const base = new Date();
  for (let i = 0; i < 4; i += 1) {
    const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + i);
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    days.push({
      iso,
      top: i === 0 ? 'Today' : d.toLocaleDateString('en-IN', { weekday: 'short' }),
      sub: d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }),
    });
  }
  return days;
}

function shiftMonthStr(ym, delta) {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function formatMonthLong(ym) {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(y, m - 1, 1);
  return Number.isNaN(d.getTime())
    ? ym
    : d.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
}

export function OwnerFoodPage() {
  const queryClient = useQueryClient();
  const { activeOrganizationId, activePropertyId } = useAuthStore();
  const dayOptions = getDayChipOptions();

  const propsQuery = useQuery({
    queryKey: ['owner', 'properties', activeOrganizationId],
    queryFn: ownerService.listProperties,
    enabled: Boolean(activeOrganizationId),
  });
  const q = useQuery({
    queryKey: ['owner', 'food', activeOrganizationId],
    queryFn: () => ownerService.getFoodDashboard(),
    enabled: Boolean(activeOrganizationId),
  });

  const properties = propsQuery.data?.properties || [];
  const [selectedPropId, setSelectedPropId] = useState('');
  const [selectedDate, setSelectedDate] = useState(dayOptions[0].iso);
  const [menuSheetOpen, setMenuSheetOpen] = useState(false);
  const [prodModalMenu, setProdModalMenu] = useState(null);

  const [menuForm, setMenuForm] = useState(() => ({
    mealType: 'LUNCH',
    itemsText: '',
    startTime: '12:30',
    endTime: '14:30',
    rsvpCutoffAt: new Date(Date.now() + 6 * 3600 * 1000).toISOString().slice(0, 16),
    gracePortions: 5,
  }));
  const [nowMs] = useState(() => Date.now());
  const [prodForm, setProdForm] = useState({
    preparedPortions: 30,
    servedPortions: 28,
    wastedPortions: 2,
    wasteWeightKg: 0,
  });

  const effectivePropId = selectedPropId || activePropertyId || properties[0]?._id || '';

  const menuMut = useMutation({
    mutationFn: ownerService.upsertFoodMenu,
    onSuccess: () => {
      toast.success('Food menu published & RSVP opened');
      setMenuSheetOpen(false);
      queryClient.invalidateQueries({ queryKey: ['owner', 'food'] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const prodMut = useMutation({
    mutationFn: ({ menuId, payload }) => ownerService.recordMealProduction(menuId, payload),
    onSuccess: () => {
      toast.success('Production & waste log updated');
      setProdModalMenu(null);
      queryClient.invalidateQueries({ queryKey: ['owner', 'food'] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  if (q.isLoading) return <PageSkeleton rows={4} />;

  const { menus = [], productions = [] } = q.data || {};
  const prodByMenu = new Map(productions.map((p) => [String(p.foodMenu?._id || p.foodMenu), p]));

  const propMenus = menus.filter(
    (m) => !effectivePropId || String(m.property?._id || m.property) === String(effectivePropId)
  );
  const dateMenus = propMenus.filter((m) => m.date === selectedDate);
  const menuByMeal = new Map(dateMenus.map((m) => [m.mealType, m]));

  const propProductions = productions.filter(
    (p) => !effectivePropId || String(p.property?._id || p.property) === String(effectivePropId)
  );
  const totalPrepared = propProductions.reduce((s, p) => s + (p.preparedPortions || 0), 0);
  const totalWasted = propProductions.reduce((s, p) => s + (p.wastedPortions || 0), 0);
  const consumedPct =
    totalPrepared > 0
      ? Math.max(0, Math.min(100, Math.round(((totalPrepared - totalWasted) / totalPrepared) * 100)))
      : 0;
  const totalEstSavings = propProductions.reduce((s, p) => s + (p.estimatedSavingsPaise || 0), 0);
  const totalMeasuredSavings = propProductions.reduce(
    (s, p) => s + (p.measuredSavingsPaise || 0),
    0
  );

  const openMenuEditor = (mealType, existing = null) => {
    const meta = MEAL_META[mealType] || MEAL_META.LUNCH;
    setMenuForm({
      mealType,
      itemsText: existing?.items?.join(', ') || '',
      startTime: existing?.startTime || meta.defaultStart,
      endTime: existing?.endTime || meta.defaultEnd,
      rsvpCutoffAt: existing?.rsvpCutoffAt
        ? new Date(existing.rsvpCutoffAt).toISOString().slice(0, 16)
        : new Date(`${selectedDate}T${meta.defaultStart}:00`).toISOString().slice(0, 16),
      gracePortions: existing?.gracePortions ?? 5,
    });
    setMenuSheetOpen(true);
  };

  return (
    <div className="flex flex-col gap-4 max-w-4xl">
      <div className="hidden md:flex items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-semibold text-[#06281F]">
            Food menu &amp; RSVP
          </h1>
          <p className="text-xs text-[#52655F] mt-0.5">
            Daily menus, resident RSVP counts, cook-for quantities &amp; kitchen waste logs
          </p>
        </div>
        <button
          type="button"
          onClick={() => openMenuEditor('LUNCH', menuByMeal.get('LUNCH') || null)}
          className="min-h-[44px] px-4 rounded-xl bg-[#006A62] hover:bg-[#005142] text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Add menu
        </button>
      </div>

      {/* Property picker when viewing all properties */}
      {properties.length > 1 && !activePropertyId && (
        <select
          aria-label="Select property for food menu"
          value={effectivePropId}
          onChange={(e) => setSelectedPropId(e.target.value)}
          className="self-start min-h-[42px] px-3 rounded-xl border border-[#DEE5E1] bg-white text-xs font-medium text-[#06281F] focus:outline-none focus:border-[#006A62]"
        >
          {properties.map((p) => (
            <option key={p._id} value={p._id}>
              {p.name}
            </option>
          ))}
        </select>
      )}

      {/* A) Day Selector + Jump Date Picker */}
      <div className="flex items-center gap-2">
        <div
          className="flex-1 min-w-0 flex items-center gap-2 overflow-x-auto no-scrollbar"
          role="tablist"
          aria-label="Select meal day"
        >
          {dayOptions.map((d) => {
            const active = selectedDate === d.iso;
            return (
              <button
                key={d.iso}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedDate(d.iso)}
                className={`shrink-0 h-14 px-4 rounded-2xl flex flex-col items-center justify-center transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#006A62] text-white'
                    : 'bg-white border border-[#DEE5E1] text-[#06281F] hover:bg-[#E6F7F2]'
                }`}
              >
                <span className={`text-[11px] font-medium ${active ? 'text-white/90' : 'text-[#52655F]'}`}>
                  {d.top}
                </span>
                <span className="text-xs font-semibold tabular-nums">{d.sub}</span>
              </button>
            );
          })}
        </div>

        <label className="relative w-12 h-12 rounded-xl bg-white border border-[#DEE5E1] text-[#06281F] inline-flex items-center justify-center shrink-0 hover:bg-[#E6F7F2] cursor-pointer">
          <Calendar className="w-5 h-5" />
          <input
            type="date"
            aria-label="Pick custom date"
            value={selectedDate}
            onChange={(e) => {
              if (e.target.value) setSelectedDate(e.target.value);
            }}
            className="absolute inset-0 opacity-0 cursor-pointer"
          />
        </label>
      </div>

      {/* B) Meal Cards */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {['BREAKFAST', 'LUNCH', 'SNACKS', 'DINNER'].map((mealType) => {
          const menu = menuByMeal.get(mealType);
          const meta = MEAL_META[mealType];
          const Icon = meta.icon;

          if (!menu) {
            return (
              <article
                key={mealType}
                className="bg-white rounded-2xl border border-[#DEE5E1] p-4 flex flex-col gap-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="w-9 h-9 rounded-xl bg-[#E6F7F2] text-[#006A62] inline-flex items-center justify-center shrink-0">
                      <Icon className="w-5 h-5" />
                    </span>
                    <h2 className="font-heading text-base font-semibold text-[#06281F]">
                      {meta.label}
                    </h2>
                  </div>
                  <OwnerStatusBadge tone="warning">No menu</OwnerStatusBadge>
                </div>
                <p className="text-xs text-[#52655F]">
                  Residents can&apos;t RSVP until a menu is added for {formatDateIN(selectedDate)}.
                </p>
                <button
                  type="button"
                  onClick={() => openMenuEditor(mealType, null)}
                  className="self-start min-h-[42px] px-4 rounded-xl bg-[#006A62] hover:bg-[#005142] text-white text-xs font-medium cursor-pointer"
                >
                  Add menu
                </button>
              </article>
            );
          }

          const prod = prodByMenu.get(String(menu._id)) || {};
          const yes = prod.yesCount ?? 0;
          const maybe = prod.maybeCount ?? 0;
          const no = prod.noCount ?? 0;
          const buffer = menu.gracePortions ?? 5;
          const isOpen = menu.rsvpCutoffAt ? new Date(menu.rsvpCutoffAt).getTime() > nowMs : false;
          const cookLow = yes + buffer;
          const cookHigh = yes + maybe + buffer;

          return (
            <article
              key={menu._id}
              className="bg-white rounded-2xl border border-[#DEE5E1] p-4 flex flex-col gap-3"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-9 h-9 rounded-xl bg-[#E6F7F2] text-[#006A62] inline-flex items-center justify-center shrink-0">
                    <Icon className="w-5 h-5" />
                  </span>
                  <h2 className="font-heading text-base font-semibold text-[#06281F]">
                    {meta.label}
                  </h2>
                </div>
                <OwnerStatusBadge tone={isOpen ? 'mint' : 'neutral'}>
                  {isOpen ? 'RSVP open' : 'RSVP closed'}
                </OwnerStatusBadge>
              </div>

              <div className="flex items-start justify-between gap-2">
                <p className="text-sm text-[#06281F] leading-snug">
                  {(menu.items || []).join(', ')}
                </p>
                <button
                  type="button"
                  onClick={() => openMenuEditor(mealType, menu)}
                  aria-label={`Edit ${meta.label} menu`}
                  className="w-9 h-9 -mr-1.5 rounded-full text-[#006A62] hover:bg-[#E6F7F2] inline-flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <Pencil className="w-4 h-4" />
                </button>
              </div>

              <div className="bg-[#E6F7F2] rounded-xl p-3.5 flex flex-col gap-0.5">
                <span className="text-[11px] text-[#52655F]">Cook for</span>
                <span className="font-heading text-xl font-semibold text-[#06281F] tabular-nums">
                  {cookLow === cookHigh ? `${cookLow} plates` : `${cookLow}–${cookHigh} plates`}
                </span>
                <span className="text-[11px] text-[#52655F] tabular-nums">
                  {yes} yes · {maybe} maybe · {no} no · +{buffer} buffer
                </span>
              </div>

              <div className="grid grid-cols-4 gap-1.5 text-center">
                <div className="bg-[#F8FAF9] rounded-xl border border-[#DEE5E1] py-2">
                  <div className="text-sm font-bold text-[#006A62] tabular-nums">{yes}</div>
                  <div className="text-[11px] text-[#52655F]">Yes</div>
                </div>
                <div className="bg-[#F8FAF9] rounded-xl border border-[#DEE5E1] py-2">
                  <div className="text-sm font-bold text-[#79510E] tabular-nums">{maybe}</div>
                  <div className="text-[11px] text-[#52655F]">Maybe</div>
                </div>
                <div className="bg-[#F8FAF9] rounded-xl border border-[#DEE5E1] py-2">
                  <div className="text-sm font-bold text-[#52655F] tabular-nums">{no}</div>
                  <div className="text-[11px] text-[#52655F]">No</div>
                </div>
                <div className="bg-[#F8FAF9] rounded-xl border border-[#DEE5E1] py-2">
                  <div className="text-sm font-bold text-[#06281F] tabular-nums">
                    {prod.plannedServings ?? cookHigh}
                  </div>
                  <div className="text-[11px] text-[#52655F]">Planned</div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setProdModalMenu(menu);
                    setProdForm({
                      preparedPortions: prod.preparedPortions || prod.plannedServings || cookHigh,
                      servedPortions: prod.servedPortions || Math.max(0, (prod.plannedServings || cookHigh) - 1),
                      wastedPortions: prod.wastedPortions ?? 0,
                      wasteWeightKg: prod.wasteWeightKg ?? 0,
                    });
                  }}
                  className="min-h-[42px] px-3.5 rounded-xl bg-white border border-[#DEE5E1] text-[#06281F] hover:bg-[#F8FAF9] text-xs font-medium cursor-pointer"
                >
                  Log cooked &amp; wasted
                </button>
                <span className="text-[11px] text-[#52655F] tabular-nums">
                  {menu.startTime}–{menu.endTime}
                </span>
              </div>
            </article>
          );
        })}
      </section>

      {/* C) Kitchen Insight Card */}
      <section className="bg-white rounded-2xl border border-[#DEE5E1] p-4 flex flex-col gap-2.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-heading text-base font-semibold text-[#06281F]">Kitchen overview</h2>
          <span className="text-xs font-semibold text-[#006A62] tabular-nums">
            {totalPrepared > 0 ? `${consumedPct}% consumed` : 'No logs yet'}
          </span>
        </div>
        <p className="text-xs text-[#52655F] tabular-nums">
          {totalPrepared} plates cooked · {totalWasted} wasted · Est. savings{' '}
          <strong className="text-[#06281F]">{formatINR(totalEstSavings)}</strong>
          {totalMeasuredSavings > 0 ? (
            <>
              {' '}
              · Measured <strong className="text-[#006A62]">{formatINR(totalMeasuredSavings)}</strong>
            </>
          ) : null}
        </p>
        <div className="w-full h-2 rounded-full bg-[#E6F7F2] overflow-hidden">
          <div
            className="h-full rounded-full bg-[#006A62]"
            style={{ width: `${consumedPct}%` }}
          />
        </div>
      </section>

      {/* Mobile FAB */}
      <button
        type="button"
        onClick={() => openMenuEditor('LUNCH', menuByMeal.get('LUNCH') || null)}
        aria-label="Add or edit menu"
        className="md:hidden fixed bottom-24 right-5 z-30 w-14 h-14 rounded-full bg-[#006A62] hover:bg-[#005142] text-white inline-flex items-center justify-center shadow-lg cursor-pointer"
      >
        <Plus className="w-6 h-6" />
      </button>

      {/* Add/Edit Menu Sheet */}
      <OwnerSheet
        open={menuSheetOpen}
        onClose={() => setMenuSheetOpen(false)}
        title={`Menu · ${formatDateIN(selectedDate)}`}
        subtitle="Set items, meal timings, cutoff & extra buffer portions"
        maxWidth="max-w-md"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!effectivePropId) {
              toast.error('Please create a property first');
              return;
            }
            const items = menuForm.itemsText
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean);
            if (!items.length) {
              toast.error('Add at least one menu item');
              return;
            }
            menuMut.mutate({
              propertyId: effectivePropId,
              date: selectedDate,
              mealType: menuForm.mealType,
              items,
              startTime: menuForm.startTime,
              endTime: menuForm.endTime,
              rsvpCutoffAt: new Date(menuForm.rsvpCutoffAt).toISOString(),
              gracePortions: Math.max(0, Number(menuForm.gracePortions || 0)),
            });
          }}
          className="flex flex-col gap-3.5 text-xs"
        >
          <div className="grid grid-cols-4 gap-1.5">
            {['BREAKFAST', 'LUNCH', 'SNACKS', 'DINNER'].map((mt) => (
              <button
                key={mt}
                type="button"
                onClick={() => setMenuForm({ ...menuForm, mealType: mt })}
                className={`min-h-[40px] rounded-xl text-[11px] font-medium cursor-pointer ${
                  menuForm.mealType === mt
                    ? 'bg-[#006A62] text-white'
                    : 'bg-white border border-[#DEE5E1] text-[#06281F]'
                }`}
              >
                {MEAL_META[mt].label}
              </button>
            ))}
          </div>

          <label className="flex flex-col gap-1">
            <span className="font-medium text-[#06281F]">Menu items (comma separated)</span>
            <input
              required
              placeholder="e.g. Idli, sambar, coconut chutney"
              value={menuForm.itemsText}
              onChange={(e) => setMenuForm({ ...menuForm, itemsText: e.target.value })}
              className="w-full h-12 rounded-xl border border-[#DEE5E1] px-3.5 text-sm focus:outline-none focus:border-[#006A62]"
            />
          </label>

          <div className="grid grid-cols-2 gap-2.5">
            <label className="flex flex-col gap-1">
              <span className="font-medium text-[#06281F]">Start time</span>
              <input
                required
                type="time"
                value={menuForm.startTime}
                onChange={(e) => setMenuForm({ ...menuForm, startTime: e.target.value })}
                className="w-full h-11 rounded-xl border border-[#DEE5E1] px-3 text-sm tabular-nums focus:outline-none focus:border-[#006A62]"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-medium text-[#06281F]">End time</span>
              <input
                required
                type="time"
                value={menuForm.endTime}
                onChange={(e) => setMenuForm({ ...menuForm, endTime: e.target.value })}
                className="w-full h-11 rounded-xl border border-[#DEE5E1] px-3 text-sm tabular-nums focus:outline-none focus:border-[#006A62]"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <label className="flex flex-col gap-1">
              <span className="font-medium text-[#06281F]">RSVP cut-off</span>
              <input
                required
                type="datetime-local"
                value={menuForm.rsvpCutoffAt}
                onChange={(e) => setMenuForm({ ...menuForm, rsvpCutoffAt: e.target.value })}
                className="w-full h-11 rounded-xl border border-[#DEE5E1] px-2.5 text-xs tabular-nums focus:outline-none focus:border-[#006A62]"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-medium text-[#06281F]">Extra buffer plates</span>
              <input
                type="number"
                min={0}
                value={menuForm.gracePortions}
                onChange={(e) => setMenuForm({ ...menuForm, gracePortions: e.target.value })}
                className="w-full h-11 rounded-xl border border-[#DEE5E1] px-3 text-sm tabular-nums focus:outline-none focus:border-[#006A62]"
              />
            </label>
          </div>

          <button
            type="submit"
            disabled={menuMut.isPending}
            className="w-full min-h-[48px] rounded-xl bg-[#006A62] hover:bg-[#005142] text-white text-sm font-medium cursor-pointer disabled:opacity-60"
          >
            {menuMut.isPending ? 'Saving...' : 'Save menu'}
          </button>
        </form>
      </OwnerSheet>

      {/* Log Production Sheet */}
      <OwnerSheet
        open={Boolean(prodModalMenu)}
        onClose={() => setProdModalMenu(null)}
        title={prodModalMenu ? `Log production · ${MEAL_META[prodModalMenu.mealType]?.label || prodModalMenu.mealType}` : 'Log production'}
        subtitle="Record actual plates cooked, served & wasted"
        maxWidth="max-w-sm"
      >
        {prodModalMenu && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              prodMut.mutate({
                menuId: prodModalMenu._id,
                payload: {
                  preparedPortions: Number(prodForm.preparedPortions || 0),
                  servedPortions: Number(prodForm.servedPortions || 0),
                  wastedPortions: Number(prodForm.wastedPortions || 0),
                  wasteWeightKg: Number(prodForm.wasteWeightKg || 0),
                },
              });
            }}
            className="flex flex-col gap-3.5 text-xs"
          >
            <div className="grid grid-cols-2 gap-2.5">
              <label className="flex flex-col gap-1">
                <span className="font-medium text-[#06281F]">Prepared plates</span>
                <input
                  type="number"
                  min={0}
                  value={prodForm.preparedPortions}
                  onChange={(e) => setProdForm({ ...prodForm, preparedPortions: e.target.value })}
                  className="w-full h-11 rounded-xl border border-[#DEE5E1] px-3 text-sm tabular-nums"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-medium text-[#06281F]">Served plates</span>
                <input
                  type="number"
                  min={0}
                  value={prodForm.servedPortions}
                  onChange={(e) => setProdForm({ ...prodForm, servedPortions: e.target.value })}
                  className="w-full h-11 rounded-xl border border-[#DEE5E1] px-3 text-sm tabular-nums"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-medium text-[#06281F]">Wasted plates</span>
                <input
                  type="number"
                  min={0}
                  value={prodForm.wastedPortions}
                  onChange={(e) => setProdForm({ ...prodForm, wastedPortions: e.target.value })}
                  className="w-full h-11 rounded-xl border border-[#DEE5E1] px-3 text-sm tabular-nums"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-medium text-[#06281F]">Waste weight (kg)</span>
                <input
                  type="number"
                  min={0}
                  step="0.1"
                  value={prodForm.wasteWeightKg}
                  onChange={(e) => setProdForm({ ...prodForm, wasteWeightKg: e.target.value })}
                  className="w-full h-11 rounded-xl border border-[#DEE5E1] px-3 text-sm tabular-nums"
                />
              </label>
            </div>
            <button
              type="submit"
              disabled={prodMut.isPending}
              className="w-full min-h-[48px] rounded-xl bg-[#006A62] hover:bg-[#005142] text-white text-sm font-medium cursor-pointer disabled:opacity-60"
            >
              {prodMut.isPending ? 'Saving...' : 'Save kitchen log'}
            </button>
          </form>
        )}
      </OwnerSheet>
    </div>
  );
}

const SLA_HOURS_DEFAULT = { URGENT: 24, HIGH: 24, MEDIUM: 48, LOW: 72 };

function isTicketOverdue(c) {
  if (['RESOLVED', 'CLOSED'].includes(c.status)) return false;
  const slaH = SLA_HOURS_DEFAULT[c.priority] || 48;
  const createdMs = c.createdAt ? new Date(c.createdAt).getTime() : Date.now();
  return Date.now() - createdMs > slaH * 3600 * 1000;
}

export function OwnerComplaintsPage() {
  const queryClient = useQueryClient();
  const { activeOrganizationId, activePropertyId } = useAuthStore();
  const [mainTab, setMainTab] = useState('complaints');
  const [filter, setFilter] = useState('all');

  const [statusTarget, setStatusTarget] = useState(null);
  const [nextStatus, setNextStatus] = useState('IN_PROGRESS');
  const [residentNote, setResidentNote] = useState('');
  const [internalNote, setInternalNote] = useState('');
  const [assignTarget, setAssignTarget] = useState(null);

  const q = useQuery({
    queryKey: ['owner', 'complaints', activeOrganizationId],
    queryFn: ownerService.listComplaints,
    enabled: Boolean(activeOrganizationId),
  });
  const staffQ = useQuery({
    queryKey: ['owner', 'staff', activeOrganizationId],
    queryFn: ownerService.listStaff,
    enabled: Boolean(activeOrganizationId),
    retry: false,
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['owner', 'complaints'] });
    queryClient.invalidateQueries({ queryKey: ['owner', 'dashboard'] });
  };

  const updateMut = useMutation({
    mutationFn: async ({ id, status, note, staffNote }) => {
      await ownerService.updateComplaint(id, {
        status,
        ...(note ? { resolutionNotes: note } : {}),
      });
      if (note) {
        await ownerService.addComplaintComment(id, { message: note, isInternalNote: false });
      }
      if (staffNote) {
        await ownerService.addComplaintComment(id, { message: staffNote, isInternalNote: true });
      }
    },
    onSuccess: () => {
      toast.success('Ticket updated & resident notified');
      setStatusTarget(null);
      setResidentNote('');
      setInternalNote('');
      invalidate();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const assignMut = useMutation({
    mutationFn: ({ id, assignedTo }) =>
      ownerService.updateComplaint(id, { assignedTo, status: 'ASSIGNED' }),
    onSuccess: () => {
      toast.success('Staff assigned to ticket');
      setAssignTarget(null);
      invalidate();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const serviceMut = useMutation({
    mutationFn: ({ id, status }) => ownerService.updateServiceRequest(id, { status }),
    onSuccess: () => {
      toast.success('Service request status updated');
      invalidate();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  if (q.isLoading) return <PageSkeleton rows={4} />;
  const propFilter = (item) =>
    !activePropertyId || (item.property?._id || item.property) === activePropertyId;

  const complaints = (q.data?.complaints || []).filter(propFilter).map((c) => ({
    ...c,
    isOverdue: isTicketOverdue(c),
  }));
  const serviceRequests = (q.data?.serviceRequests || []).filter(propFilter);
  const staffList = (staffQ.data?.staff || []).filter((s) => s.status !== 'INACTIVE' && s.user?._id);

  const openCount = complaints.filter((c) => c.status === 'OPEN').length;
  const inProgCount = complaints.filter((c) =>
    ['ACKNOWLEDGED', 'ASSIGNED', 'IN_PROGRESS'].includes(c.status)
  ).length;
  const overdueCount = complaints.filter((c) => c.isOverdue).length;
  const resolvedCount = complaints.filter((c) => ['RESOLVED', 'CLOSED'].includes(c.status)).length;

  const visibleComplaints = complaints.filter((c) => {
    if (filter === 'open') return c.status === 'OPEN';
    if (filter === 'in_progress') return ['ACKNOWLEDGED', 'ASSIGNED', 'IN_PROGRESS'].includes(c.status);
    if (filter === 'resolved') return ['RESOLVED', 'CLOSED'].includes(c.status);
    if (filter === 'overdue') return c.isOverdue;
    if (filter === 'high') return ['HIGH', 'URGENT'].includes(c.priority);
    if (filter === 'unassigned') return !c.assignedTo;
    return true;
  });

  return (
    <div className="flex flex-col gap-4 max-w-5xl">
      <div className="hidden md:block">
        <h1 className="font-heading text-2xl font-semibold text-[#06281F]">
          Complaints &amp; maintenance
        </h1>
        <p className="text-xs text-[#52655F] mt-0.5">
          Track SLAs, assign maintenance staff &amp; respond to resident service requests
        </p>
      </div>

      {/* A) 4-Tile Interactive Summary Strip */}
      <section className="bg-white rounded-2xl border border-[#DEE5E1] p-1.5 grid grid-cols-4 gap-1">
        {[
          { key: 'open', label: 'Open', count: openCount, color: 'text-[#06281F]' },
          { key: 'in_progress', label: 'In progress', count: inProgCount, color: 'text-[#06281F]' },
          { key: 'overdue', label: 'Overdue', count: overdueCount, color: 'text-[#B42318]' },
          { key: 'resolved', label: 'Resolved', count: resolvedCount, color: 'text-[#006A62]' },
        ].map((tile) => (
          <button
            key={tile.key}
            type="button"
            onClick={() => {
              setMainTab('complaints');
              setFilter(tile.key);
            }}
            className={`rounded-xl px-2 py-2.5 flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors ${
              filter === tile.key && mainTab === 'complaints' ? 'bg-[#E6F7F2]' : 'hover:bg-[#F8FAF9]'
            }`}
          >
            <span className={`font-heading text-xl font-semibold tabular-nums ${tile.color}`}>
              {tile.count}
            </span>
            <span className="text-[11px] text-[#52655F]">{tile.label}</span>
          </button>
        ))}
      </section>

      {/* B) 2-Tab Control */}
      <div role="tablist" className="bg-white rounded-xl border border-[#DEE5E1] p-1 grid grid-cols-2 gap-1">
        <button
          type="button"
          role="tab"
          aria-selected={mainTab === 'complaints'}
          onClick={() => setMainTab('complaints')}
          className={`min-h-[42px] rounded-lg text-xs font-medium cursor-pointer transition-colors ${
            mainTab === 'complaints' ? 'bg-[#006A62] text-white' : 'text-[#06281F] hover:bg-[#F8FAF9]'
          }`}
        >
          Complaints ({complaints.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mainTab === 'services'}
          onClick={() => setMainTab('services')}
          className={`min-h-[42px] rounded-lg text-xs font-medium cursor-pointer transition-colors ${
            mainTab === 'services' ? 'bg-[#006A62] text-white' : 'text-[#06281F] hover:bg-[#F8FAF9]'
          }`}
        >
          Service requests ({serviceRequests.length})
        </button>
      </div>

      {/* Complaints Panel */}
      {mainTab === 'complaints' && (
        <div className="flex flex-col gap-4">
          <OwnerFilterTabs
            activeKey={filter}
            onChange={setFilter}
            ariaLabel="Filter complaints"
            items={[
              { key: 'all', label: 'All' },
              { key: 'open', label: 'Open' },
              { key: 'in_progress', label: 'In progress' },
              { key: 'resolved', label: 'Resolved' },
              { key: 'high', label: 'High priority' },
              { key: 'unassigned', label: 'Unassigned' },
            ]}
          />

          {visibleComplaints.length > 0 ? (
            <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {visibleComplaints.map((c) => {
                const isResolved = ['RESOLVED', 'CLOSED'].includes(c.status);
                const priorityTone = ['HIGH', 'URGENT'].includes(c.priority)
                  ? 'error'
                  : c.priority === 'MEDIUM'
                    ? 'warning'
                    : 'neutral';
                const statusTone = isResolved
                  ? 'neutral'
                  : c.status === 'OPEN'
                    ? 'warning'
                    : 'mint';

                return (
                  <article
                    key={c._id}
                    className={`bg-white rounded-2xl border border-[#DEE5E1] p-4 flex flex-col gap-3 ${
                      c.isOverdue ? 'border-l-4 border-l-[#B42318]' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-xs font-semibold text-[#006A62] tabular-nums">
                          {c.ticketNumber} · {c.category}
                        </span>
                        <OwnerStatusBadge tone={priorityTone}>{c.priority}</OwnerStatusBadge>
                      </div>
                      <OwnerStatusBadge tone={statusTone}>{c.status.replace('_', ' ')}</OwnerStatusBadge>
                    </div>

                    <div className="flex flex-col gap-1">
                      <h2 className="font-heading text-sm font-semibold text-[#06281F]">
                        {c.title}
                      </h2>
                      <p className="text-xs text-[#52655F] leading-relaxed">{c.description}</p>
                    </div>

                    <p className="text-[11px] text-[#52655F] tabular-nums">
                      {c.property?.name || 'Property'}
                      {c.room?.roomNumber ? ` · Room ${c.room.roomNumber}` : ''}
                      {c.resident?.fullName ? ` · ${c.resident.fullName}` : ''} ·{' '}
                      {formatDateIN(c.createdAt)}
                    </p>

                    {c.isOverdue && (
                      <p className="text-[11px] font-medium text-[#B42318] flex items-center gap-1">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                        Overdue · SLA {SLA_HOURS_DEFAULT[c.priority] || 48}h
                      </p>
                    )}

                    <div className="flex items-center gap-2">
                      <span
                        className={`w-7 h-7 rounded-full text-[11px] font-semibold inline-flex items-center justify-center shrink-0 ${
                          c.assignedTo
                            ? 'bg-[#E6F7F2] text-[#006A62]'
                            : 'bg-[#FFF4DB] text-[#79510E]'
                        }`}
                      >
                        {c.assignedTo ? getInitials(c.assignedTo.fullName) : '!'}
                      </span>
                      <span
                        className={`text-xs font-medium ${
                          c.assignedTo ? 'text-[#06281F]' : 'text-[#79510E]'
                        }`}
                      >
                        {c.assignedTo?.fullName || 'Unassigned'}
                      </span>
                    </div>

                    {c.resolutionNotes && (
                      <div className="bg-[#E6F7F2] rounded-xl p-3 text-xs text-[#06281F]">
                        <span className="font-semibold">Last update:</span> {c.resolutionNotes}
                      </div>
                    )}

                    <div className="flex items-center gap-2 pt-2 border-t border-[#DEE5E1]">
                      <button
                        type="button"
                        onClick={() => {
                          setStatusTarget(c);
                          setNextStatus(isResolved ? 'RESOLVED' : 'IN_PROGRESS');
                          setResidentNote(c.resolutionNotes || '');
                          setInternalNote('');
                        }}
                        className="flex-1 min-h-[44px] px-3 rounded-xl bg-[#006A62] hover:bg-[#005142] text-white text-xs font-medium cursor-pointer"
                      >
                        Update status
                      </button>
                      <button
                        type="button"
                        onClick={() => setAssignTarget(c)}
                        className="min-h-[44px] px-3 rounded-xl border border-[#DEE5E1] text-[#06281F] hover:bg-[#F8FAF9] text-xs font-medium cursor-pointer"
                      >
                        Assign
                      </button>
                      {c.resident?.phone && (
                        <a
                          href={`tel:${c.resident.phone}`}
                          aria-label={`Call ${c.resident.fullName || 'resident'}`}
                          className="w-11 h-11 rounded-xl border border-[#DEE5E1] text-[#006A62] inline-flex items-center justify-center hover:bg-[#E6F7F2] shrink-0"
                        >
                          <Phone className="w-4 h-4" />
                        </a>
                      )}
                    </div>
                  </article>
                );
              })}
            </section>
          ) : (
            <div className="bg-white rounded-2xl border border-[#DEE5E1] p-8 text-center">
              <p className="font-heading text-base font-semibold text-[#06281F]">
                No matching tickets
              </p>
              <p className="text-xs text-[#52655F] mt-1">
                Everything is clear for the selected filter.
              </p>
            </div>
          )}
        </div>
      )}

      {/* Service Requests Panel */}
      {mainTab === 'services' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {serviceRequests.length > 0 ? (
            serviceRequests.map((r) => (
              <article
                key={r._id}
                className="bg-white rounded-2xl border border-[#DEE5E1] p-4 flex flex-col gap-3 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[#006A62]">
                    {r.requestNumber} · {r.serviceType}
                  </span>
                  <OwnerStatusBadge tone={r.status === 'COMPLETED' ? 'mint' : 'warning'}>
                    {r.status}
                  </OwnerStatusBadge>
                </div>
                <div>
                  <h2 className="font-heading text-sm font-semibold text-[#06281F]">{r.title}</h2>
                  <p className="text-[#52655F] mt-0.5">
                    {r.resident?.fullName || 'Resident'} · Slot: {r.preferredSlot || 'Flexible'}
                  </p>
                </div>
                <select
                  value={r.status}
                  onChange={(e) => serviceMut.mutate({ id: r._id, status: e.target.value })}
                  className="self-start min-h-[38px] px-3 rounded-xl bg-[#F8FAF9] border border-[#DEE5E1] font-medium text-[#06281F]"
                >
                  {['OPEN', 'SCHEDULED', 'IN_PROGRESS', 'COMPLETED'].map((st) => (
                    <option key={st} value={st}>
                      {st.replace('_', ' ')}
                    </option>
                  ))}
                </select>
              </article>
            ))
          ) : (
            <div className="md:col-span-2 bg-white rounded-2xl border border-[#DEE5E1] p-8 text-center">
              <p className="font-heading text-base font-semibold text-[#06281F]">
                No scheduled service requests
              </p>
              <p className="text-xs text-[#52655F] mt-1">
                Laundry and housekeeping requests from residents will appear here.
              </p>
            </div>
          )}
        </div>
      )}

      {/* Update Status Sheet */}
      <OwnerSheet
        open={Boolean(statusTarget)}
        onClose={() => setStatusTarget(null)}
        title="Update status"
        subtitle={statusTarget ? `${statusTarget.ticketNumber} · ${statusTarget.title}` : ''}
        maxWidth="max-w-sm"
      >
        {statusTarget && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              updateMut.mutate({
                id: statusTarget._id,
                status: nextStatus,
                note: residentNote.trim(),
                staffNote: internalNote.trim(),
              });
            }}
            className="flex flex-col gap-3.5 text-xs"
          >
            <div className="flex flex-col gap-2">
              {['OPEN', 'ACKNOWLEDGED', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'].map((st) => (
                <label
                  key={st}
                  className={`min-h-[44px] px-3.5 rounded-xl border flex items-center justify-between cursor-pointer ${
                    nextStatus === st
                      ? 'border-[#006A62] bg-[#E6F7F2]'
                      : 'border-[#DEE5E1] bg-white'
                  }`}
                >
                  <span className="font-medium text-[#06281F]">{st.replace('_', ' ')}</span>
                  <input
                    type="radio"
                    name="ticket-status"
                    checked={nextStatus === st}
                    onChange={() => setNextStatus(st)}
                    className="w-4 h-4 accent-[#006A62]"
                  />
                </label>
              ))}
            </div>

            <label className="flex flex-col gap-1">
              <span className="font-medium text-[#06281F]">Note to resident</span>
              <textarea
                rows={3}
                value={residentNote}
                onChange={(e) => setResidentNote(e.target.value)}
                placeholder="Tell the resident what's happening..."
                className="w-full p-3 rounded-xl border border-[#DEE5E1] text-sm focus:outline-none focus:border-[#006A62]"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-medium text-[#06281F]">Internal note (staff only)</span>
              <input
                type="text"
                value={internalNote}
                onChange={(e) => setInternalNote(e.target.value)}
                placeholder="Optional note for maintenance team"
                className="w-full h-11 rounded-xl border border-[#DEE5E1] px-3 text-sm focus:outline-none focus:border-[#006A62]"
              />
            </label>

            <button
              type="submit"
              disabled={updateMut.isPending}
              className="w-full min-h-[48px] rounded-xl bg-[#006A62] hover:bg-[#005142] text-white text-sm font-medium cursor-pointer disabled:opacity-60"
            >
              {updateMut.isPending ? 'Updating...' : 'Update & notify resident'}
            </button>
          </form>
        )}
      </OwnerSheet>

      {/* Assign Staff Sheet */}
      <OwnerSheet
        open={Boolean(assignTarget)}
        onClose={() => setAssignTarget(null)}
        title="Assign staff"
        subtitle={assignTarget ? `${assignTarget.ticketNumber} · ${assignTarget.property?.name || ''}` : ''}
        maxWidth="max-w-sm"
      >
        {staffList.length > 0 ? (
          <div className="flex flex-col gap-2">
            {staffList.map((st) => (
              <button
                key={st._id}
                type="button"
                disabled={assignMut.isPending}
                onClick={() =>
                  assignMut.mutate({ id: assignTarget._id, assignedTo: st.user._id })
                }
                className="min-h-[52px] px-3.5 rounded-xl bg-white border border-[#DEE5E1] hover:border-[#006A62] hover:bg-[#E6F7F2] flex items-center justify-between text-left cursor-pointer"
              >
                <span className="flex items-center gap-3 min-w-0">
                  <span className="w-8 h-8 rounded-full bg-[#E6F7F2] text-[#006A62] text-xs font-semibold inline-flex items-center justify-center shrink-0">
                    {getInitials(st.user?.fullName)}
                  </span>
                  <span className="text-xs font-medium text-[#06281F] truncate">
                    {st.user?.fullName} · {st.role.replace(/_/g, ' ')}
                  </span>
                </span>
                <span className="text-[11px] font-semibold text-[#006A62]">Assign</span>
              </button>
            ))}
          </div>
        ) : (
          <p className="text-xs text-[#52655F] py-3">
            No active staff members found.{' '}
            <Link to="/owner/staff" className="font-semibold text-[#006A62] hover:underline">
              Add staff →
            </Link>
          </p>
        )}
      </OwnerSheet>
    </div>
  );
}

export function OwnerStaffPage() {
  const queryClient = useQueryClient();
  const { activeOrganizationId, activePropertyId } = useAuthStore();
  const todayStr = new Date().toISOString().slice(0, 10);

  const [tab, setTab] = useState('today');
  const [salaryMonth, setSalaryMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [addOpen, setAddOpen] = useState(false);
  const [salaryTarget, setSalaryTarget] = useState(null);
  const [markingAll, setMarkingAll] = useState(false);

  const [form, setForm] = useState({
    fullName: '',
    phone: '',
    email: '',
    role: 'WARDEN',
    monthlySalaryRupees: '18000',
    shiftTiming: '09:00 AM - 06:00 PM',
  });
  const [salaryForm, setSalaryForm] = useState({
    baseRupees: '',
    bonusRupees: '0',
    deductionsRupees: '0',
    paymentMethod: 'BANK_TRANSFER',
    reference: '',
  });

  const q = useQuery({
    queryKey: ['owner', 'staff', activeOrganizationId],
    queryFn: ownerService.listStaff,
    enabled: Boolean(activeOrganizationId),
  });
  const propsQ = useQuery({
    queryKey: ['owner', 'properties', activeOrganizationId],
    queryFn: ownerService.listProperties,
    enabled: Boolean(activeOrganizationId),
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['owner', 'staff'] });
    queryClient.invalidateQueries({ queryKey: ['owner', 'expenses'] });
    queryClient.invalidateQueries({ queryKey: ['owner', 'dashboard'] });
  };

  const createMut = useMutation({
    mutationFn: ownerService.createStaff,
    onSuccess: () => {
      toast.success('Staff member added & assigned');
      setAddOpen(false);
      setForm({
        fullName: '',
        phone: '',
        email: '',
        role: 'WARDEN',
        monthlySalaryRupees: '18000',
        shiftTiming: '09:00 AM - 06:00 PM',
      });
      invalidate();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const attMut = useMutation({
    mutationFn: ownerService.markAttendance,
    onSuccess: () => {
      toast.success('Attendance saved');
      invalidate();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const salaryMut = useMutation({
    mutationFn: ownerService.recordSalary,
    onSuccess: () => {
      toast.success('Salary payout recorded');
      setSalaryTarget(null);
      invalidate();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const staffToggleMut = useMutation({
    mutationFn: ({ id, status }) => ownerService.updateStaffMember(id, { status }),
    onSuccess: () => {
      toast.success('Staff status updated');
      invalidate();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  if (q.isLoading) return <PageSkeleton rows={3} />;
  const { staff = [], attendance = [], salaries = [] } = q.data || {};
  const properties = propsQ.data?.properties || [];
  const defaultPropId = activePropertyId || properties[0]?._id || '';

  const attTodayMap = new Map();
  for (const a of attendance) {
    if (a.date === todayStr) attTodayMap.set(String(a.staff?._id || a.staff), a.status);
  }

  const salaryMap = new Map();
  for (const sal of salaries) {
    if (sal.month === salaryMonth) salaryMap.set(String(sal.staff?._id || sal.staff), sal);
  }

  const activeStaff = staff.filter((s) => s.status !== 'INACTIVE');
  const presentCount = activeStaff.filter((s) => attTodayMap.get(String(s._id)) === 'PRESENT').length;
  const absentCount = activeStaff.filter((s) => attTodayMap.get(String(s._id)) === 'ABSENT').length;
  const leaveCount = activeStaff.filter((s) => attTodayMap.get(String(s._id)) === 'LEAVE').length;
  const unmarkedCount = Math.max(0, activeStaff.length - presentCount - absentCount - leaveCount);

  const totalMonthlyCostPaise = activeStaff.reduce((s, st) => s + (st.monthlySalaryPaise || 0), 0);

  const handleMarkAllPresent = async () => {
    if (!activeStaff.length) return;
    setMarkingAll(true);
    try {
      await Promise.all(
        activeStaff.map((st) =>
          ownerService.markAttendance({
            staffId: st._id,
            propertyId: st.assignedProperties?.[0]?._id || st.assignedProperties?.[0] || defaultPropId,
            date: todayStr,
            status: 'PRESENT',
          })
        )
      );
      toast.success('All staff marked present');
      invalidate();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setMarkingAll(false);
    }
  };

  return (
    <div className="flex flex-col gap-4 max-w-4xl">
      <div className="hidden md:flex items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-semibold text-[#06281F]">
            Staff &amp; attendance
          </h1>
          <p className="text-xs text-[#52655F] mt-0.5">
            Daily attendance, property team roster &amp; monthly salary payouts
          </p>
        </div>
        <button
          type="button"
          onClick={() => setAddOpen(true)}
          className="min-h-[44px] px-4 rounded-xl bg-[#006A62] hover:bg-[#005142] text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Add staff
        </button>
      </div>

      {/* A) Segmented Tabs */}
      <div role="tablist" className="bg-white rounded-xl border border-[#DEE5E1] p-1 grid grid-cols-3 gap-1">
        {[
          { key: 'today', label: 'Today' },
          { key: 'list', label: `Staff list (${staff.length})` },
          { key: 'salaries', label: 'Salaries' },
        ].map((item) => (
          <button
            key={item.key}
            type="button"
            role="tab"
            aria-selected={tab === item.key}
            onClick={() => setTab(item.key)}
            className={`min-h-[42px] rounded-lg text-xs font-medium cursor-pointer transition-colors ${
              tab === item.key ? 'bg-[#006A62] text-white' : 'text-[#06281F] hover:bg-[#F8FAF9]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* B) Today Panel */}
      {tab === 'today' && (
        <section className="flex flex-col gap-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#06281F] tabular-nums">
              <Calendar className="w-4 h-4 text-[#006A62]" />
              {formatDateIN(todayStr)}
            </span>
            {activeStaff.length > 0 && (
              <button
                type="button"
                disabled={markingAll}
                onClick={handleMarkAllPresent}
                className="text-xs font-semibold text-[#006A62] inline-flex items-center gap-1 hover:underline cursor-pointer disabled:opacity-60"
              >
                <CheckCheck className="w-4 h-4" />
                {markingAll ? 'Marking...' : 'Mark all present'}
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <OwnerStatusBadge tone="mint">Present {presentCount}</OwnerStatusBadge>
            <OwnerStatusBadge tone={absentCount > 0 ? 'error' : 'neutral'}>
              Absent {absentCount}
            </OwnerStatusBadge>
            <OwnerStatusBadge tone="neutral">Leave {leaveCount}</OwnerStatusBadge>
            <OwnerStatusBadge tone={unmarkedCount > 0 ? 'warning' : 'neutral'}>
              Not marked {unmarkedCount}
            </OwnerStatusBadge>
          </div>

          {activeStaff.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {activeStaff.map((st) => {
                const status = attTodayMap.get(String(st._id)) || '';
                const propId =
                  st.assignedProperties?.[0]?._id || st.assignedProperties?.[0] || defaultPropId;

                return (
                  <article
                    key={st._id}
                    className="bg-white rounded-2xl border border-[#DEE5E1] p-4 flex flex-col gap-3"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-11 h-11 rounded-full bg-[#E6F7F2] text-[#006A62] font-heading text-sm font-semibold inline-flex items-center justify-center shrink-0">
                          {getInitials(st.user?.fullName)}
                        </span>
                        <div className="min-w-0">
                          <h2 className="font-heading text-sm font-semibold text-[#06281F] truncate">
                            {st.user?.fullName || 'Staff'}
                          </h2>
                          <p className="text-xs text-[#52655F] truncate">
                            {st.role.replace(/_/g, ' ')} · {st.shiftTiming}
                          </p>
                        </div>
                      </div>
                      {st.user?.phone && (
                        <a
                          href={`tel:${st.user.phone}`}
                          aria-label={`Call ${st.user?.fullName}`}
                          className="w-10 h-10 rounded-full bg-[#F8FAF9] border border-[#DEE5E1] text-[#006A62] inline-flex items-center justify-center shrink-0"
                        >
                          <Phone className="w-4 h-4" />
                        </a>
                      )}
                    </div>

                    <div className="bg-[#F8FAF9] rounded-xl border border-[#DEE5E1] p-1 grid grid-cols-3 gap-1">
                      {[
                        { key: 'PRESENT', label: 'Present', activeCls: 'bg-[#006A62] text-white' },
                        { key: 'ABSENT', label: 'Absent', activeCls: 'bg-[#FCEDEA] text-[#B42318]' },
                        { key: 'LEAVE', label: 'Leave', activeCls: 'bg-[#FFF4DB] text-[#79510E]' },
                      ].map((opt) => (
                        <button
                          key={opt.key}
                          type="button"
                          onClick={() =>
                            attMut.mutate({
                              staffId: st._id,
                              propertyId: propId,
                              date: todayStr,
                              status: opt.key,
                            })
                          }
                          className={`min-h-[38px] rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                            status === opt.key ? opt.activeCls : 'text-[#06281F] hover:bg-white'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>

                    <div className="flex items-center justify-between gap-2 text-xs">
                      {status ? (
                        <span className="text-[#52655F]">Marked {status.toLowerCase()}</span>
                      ) : (
                        <OwnerStatusBadge tone="warning">Not marked yet</OwnerStatusBadge>
                      )}
                      <span className="text-[#52655F] tabular-nums">{st.employeeCode}</span>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-[#DEE5E1] p-8 text-center">
              <p className="font-heading text-base font-semibold text-[#06281F]">No staff yet</p>
              <p className="text-xs text-[#52655F] mt-1">
                Add wardens, kitchen or maintenance staff to track attendance and payroll.
              </p>
            </div>
          )}
        </section>
      )}

      {/* C) Staff List Panel */}
      {tab === 'list' && (
        <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {staff.map((st) => (
            <article
              key={st._id}
              className="bg-white rounded-2xl border border-[#DEE5E1] p-4 flex flex-col gap-3 text-xs"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-10 h-10 rounded-full bg-[#E6F7F2] text-[#006A62] font-heading text-sm font-semibold inline-flex items-center justify-center shrink-0">
                    {getInitials(st.user?.fullName)}
                  </span>
                  <div className="min-w-0">
                    <h2 className="font-heading text-sm font-semibold text-[#06281F] truncate">
                      {st.user?.fullName || 'Staff'}
                    </h2>
                    <p className="text-[#52655F] tabular-nums">
                      {st.employeeCode} · {st.role.replace(/_/g, ' ')}
                    </p>
                  </div>
                </div>
                <OwnerStatusBadge tone={st.status === 'ACTIVE' ? 'mint' : 'neutral'}>
                  {st.status}
                </OwnerStatusBadge>
              </div>

              <div className="flex items-center justify-between text-[#52655F] tabular-nums">
                <span>Shift: {st.shiftTiming}</span>
                <span className="font-semibold text-[#06281F]">
                  {formatINR(st.monthlySalaryPaise)}/mo
                </span>
              </div>

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#DEE5E1]">
                {st.user?.phone ? (
                  <a
                    href={`tel:${st.user.phone}`}
                    className="text-xs font-medium text-[#006A62] tabular-nums hover:underline"
                  >
                    {st.user.phone}
                  </a>
                ) : (
                  <span className="text-[#52655F]">No phone</span>
                )}
                <button
                  type="button"
                  onClick={() =>
                    staffToggleMut.mutate({
                      id: st._id,
                      status: st.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE',
                    })
                  }
                  className="min-h-[36px] px-3 rounded-xl border border-[#DEE5E1] text-[#06281F] hover:bg-[#F8FAF9] font-medium cursor-pointer"
                >
                  {st.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                </button>
              </div>
            </article>
          ))}
        </section>
      )}

      {/* D) Salaries Panel */}
      {tab === 'salaries' && (
        <section className="flex flex-col gap-4">
          <div className="bg-white rounded-2xl border border-[#DEE5E1] p-3 flex items-center justify-between gap-2">
            <button
              type="button"
              aria-label="Previous month"
              onClick={() => setSalaryMonth((m) => shiftMonthStr(m, -1))}
              className="w-10 h-10 rounded-xl border border-[#DEE5E1] inline-flex items-center justify-center cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <div className="text-center">
              <p className="font-heading text-sm font-semibold text-[#06281F] tabular-nums">
                {formatMonthLong(salaryMonth)}
              </p>
              <p className="text-xs text-[#52655F] tabular-nums">
                Monthly staff cost:{' '}
                <strong className="text-[#06281F]">{formatINR(totalMonthlyCostPaise)}</strong>
              </p>
            </div>
            <button
              type="button"
              aria-label="Next month"
              onClick={() => setSalaryMonth((m) => shiftMonthStr(m, 1))}
              className="w-10 h-10 rounded-xl border border-[#DEE5E1] inline-flex items-center justify-center cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {activeStaff.map((st) => {
              const rec = salaryMap.get(String(st._id));
              const isPaid = rec?.status === 'PAID';
              return (
                <article
                  key={st._id}
                  className="bg-white rounded-2xl border border-[#DEE5E1] p-4 flex flex-col gap-3 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h2 className="font-heading text-sm font-semibold text-[#06281F]">
                        {st.user?.fullName || 'Staff'}
                      </h2>
                      <p className="text-[#52655F]">
                        {st.role.replace(/_/g, ' ')} · {st.employeeCode}
                      </p>
                    </div>
                    <OwnerStatusBadge tone={isPaid ? 'mint' : 'warning'}>
                      {isPaid ? 'Paid' : 'Due'}
                    </OwnerStatusBadge>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-[#DEE5E1] tabular-nums">
                    <span className="text-[#52655F]">
                      {isPaid && rec?.paidAt
                        ? `Paid on ${formatDateIN(rec.paidAt)}`
                        : `Month ${salaryMonth}`}
                    </span>
                    <span className="font-heading text-base font-semibold text-[#06281F]">
                      {formatINR(rec?.netPayablePaise ?? st.monthlySalaryPaise)}
                    </span>
                  </div>

                  {!isPaid && (
                    <button
                      type="button"
                      onClick={() => {
                        setSalaryTarget(st);
                        setSalaryForm({
                          baseRupees: String(Math.round((st.monthlySalaryPaise || 0) / 100)),
                          bonusRupees: '0',
                          deductionsRupees: '0',
                          paymentMethod: 'BANK_TRANSFER',
                          reference: '',
                        });
                      }}
                      className="w-full min-h-[44px] rounded-xl bg-[#006A62] hover:bg-[#005142] text-white text-xs font-medium cursor-pointer"
                    >
                      Record salary payment
                    </button>
                  )}
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* Mobile FAB */}
      <button
        type="button"
        onClick={() => setAddOpen(true)}
        aria-label="Add staff member"
        className="md:hidden fixed bottom-24 right-5 z-30 w-14 h-14 rounded-full bg-[#006A62] hover:bg-[#005142] text-white inline-flex items-center justify-center shadow-lg cursor-pointer"
      >
        <Plus className="w-6 h-6" />
      </button>

      {/* Add Staff Sheet */}
      <OwnerSheet
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add staff"
        subtitle="Create a team member and assign a role"
        maxWidth="max-w-sm"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createMut.mutate({
              fullName: form.fullName.trim(),
              phone: form.phone.trim(),
              email: form.email.trim() || undefined,
              role: form.role,
              allProperties: !activePropertyId,
              assignedProperties: activePropertyId ? [activePropertyId] : [],
              monthlySalaryPaise: Math.max(0, Math.round(Number(form.monthlySalaryRupees || 0) * 100)),
              shiftTiming: form.shiftTiming.trim() || '09:00 AM - 06:00 PM',
            });
          }}
          className="flex flex-col gap-3 text-xs"
        >
          <label className="flex flex-col gap-1">
            <span className="font-medium text-[#06281F]">Name *</span>
            <input
              required
              value={form.fullName}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
              placeholder="Full name"
              className="w-full h-11 rounded-xl border border-[#DEE5E1] px-3 text-sm"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-medium text-[#06281F]">Phone *</span>
            <input
              required
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              placeholder="+91 98490 00000"
              className="w-full h-11 rounded-xl border border-[#DEE5E1] px-3 text-sm"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-medium text-[#06281F]">Email (optional)</span>
            <input
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="staff@hostelzzz.in"
              className="w-full h-11 rounded-xl border border-[#DEE5E1] px-3 text-sm"
            />
          </label>
          <div className="grid grid-cols-2 gap-2.5">
            <label className="flex flex-col gap-1">
              <span className="font-medium text-[#06281F]">Role *</span>
              <select
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value })}
                className="w-full h-11 rounded-xl border border-[#DEE5E1] bg-white px-2.5 text-xs"
              >
                {[
                  'PROPERTY_MANAGER',
                  'WARDEN',
                  'ACCOUNTANT',
                  'KITCHEN_STAFF',
                  'HOUSEKEEPING_STAFF',
                  'MAINTENANCE_STAFF',
                ].map((r) => (
                  <option key={r} value={r}>
                    {r.replace(/_/g, ' ')}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-medium text-[#06281F]">Salary (₹/mo)</span>
              <input
                type="number"
                min={0}
                value={form.monthlySalaryRupees}
                onChange={(e) => setForm({ ...form, monthlySalaryRupees: e.target.value })}
                className="w-full h-11 rounded-xl border border-[#DEE5E1] px-3 text-sm tabular-nums"
              />
            </label>
          </div>
          <label className="flex flex-col gap-1">
            <span className="font-medium text-[#06281F]">Shift timing</span>
            <input
              value={form.shiftTiming}
              onChange={(e) => setForm({ ...form, shiftTiming: e.target.value })}
              className="w-full h-11 rounded-xl border border-[#DEE5E1] px-3 text-sm"
            />
          </label>
          <button
            type="submit"
            disabled={createMut.isPending}
            className="w-full min-h-[48px] rounded-xl bg-[#006A62] hover:bg-[#005142] text-white text-sm font-medium mt-1 cursor-pointer disabled:opacity-60"
          >
            {createMut.isPending ? 'Saving...' : 'Save staff member'}
          </button>
        </form>
      </OwnerSheet>

      {/* Salary Payout Sheet */}
      <OwnerSheet
        open={Boolean(salaryTarget)}
        onClose={() => setSalaryTarget(null)}
        title="Record salary payment"
        subtitle={salaryTarget ? `${salaryTarget.user?.fullName || 'Staff'} · ${salaryMonth}` : ''}
        maxWidth="max-w-sm"
      >
        {salaryTarget && (() => {
          const basePaise = Math.max(0, Math.round(Number(salaryForm.baseRupees || 0) * 100));
          const bonusPaise = Math.max(0, Math.round(Number(salaryForm.bonusRupees || 0) * 100));
          const dedPaise = Math.max(0, Math.round(Number(salaryForm.deductionsRupees || 0) * 100));
          const netPaise = Math.max(0, basePaise + bonusPaise - dedPaise);

          return (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                salaryMut.mutate({
                  staffId: salaryTarget._id,
                  staffName: salaryTarget.user?.fullName,
                  month: salaryMonth,
                  baseSalaryPaise: basePaise,
                  bonusPaise,
                  deductionsPaise: dedPaise,
                  amountPaise: netPaise,
                  status: 'PAID',
                  paymentMethod: salaryForm.paymentMethod,
                  reference: salaryForm.reference.trim(),
                });
              }}
              className="flex flex-col gap-3 text-xs"
            >
              <div className="grid grid-cols-3 gap-2">
                <label className="flex flex-col gap-1">
                  <span className="font-medium text-[#06281F]">Base (₹)</span>
                  <input
                    required
                    type="number"
                    min={0}
                    value={salaryForm.baseRupees}
                    onChange={(e) => setSalaryForm({ ...salaryForm, baseRupees: e.target.value })}
                    className="w-full h-11 rounded-xl border border-[#DEE5E1] px-2.5 text-sm tabular-nums"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-medium text-[#06281F]">Bonus</span>
                  <input
                    type="number"
                    min={0}
                    value={salaryForm.bonusRupees}
                    onChange={(e) => setSalaryForm({ ...salaryForm, bonusRupees: e.target.value })}
                    className="w-full h-11 rounded-xl border border-[#DEE5E1] px-2.5 text-sm tabular-nums"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-medium text-[#06281F]">Deduction</span>
                  <input
                    type="number"
                    min={0}
                    value={salaryForm.deductionsRupees}
                    onChange={(e) => setSalaryForm({ ...salaryForm, deductionsRupees: e.target.value })}
                    className="w-full h-11 rounded-xl border border-[#DEE5E1] px-2.5 text-sm tabular-nums"
                  />
                </label>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <label className="flex flex-col gap-1">
                  <span className="font-medium text-[#06281F]">Method</span>
                  <select
                    value={salaryForm.paymentMethod}
                    onChange={(e) => setSalaryForm({ ...salaryForm, paymentMethod: e.target.value })}
                    className="w-full h-11 rounded-xl border border-[#DEE5E1] bg-white px-2.5 text-xs"
                  >
                    <option value="BANK_TRANSFER">Bank transfer</option>
                    <option value="UPI">UPI</option>
                    <option value="CASH">Cash</option>
                  </select>
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-medium text-[#06281F]">UTR / Ref</span>
                  <input
                    value={salaryForm.reference}
                    onChange={(e) => setSalaryForm({ ...salaryForm, reference: e.target.value })}
                    placeholder="Optional"
                    className="w-full h-11 rounded-xl border border-[#DEE5E1] px-2.5 text-xs"
                  />
                </label>
              </div>
              <div className="p-3 rounded-xl bg-[#E6F7F2] border border-[#D2E7DF] flex items-center justify-between font-semibold text-[#06281F]">
                <span>Net payout</span>
                <span className="text-[#006A62] tabular-nums">{formatINR(netPaise)}</span>
              </div>
              <button
                type="submit"
                disabled={salaryMut.isPending}
                className="w-full min-h-[48px] rounded-xl bg-[#006A62] hover:bg-[#005142] text-white text-sm font-medium cursor-pointer disabled:opacity-60"
              >
                {salaryMut.isPending ? 'Recording...' : 'Confirm salary payout'}
              </button>
            </form>
          );
        })()}
      </OwnerSheet>
    </div>
  );
}

import OwnerReportsView from './OwnerReportsView';

const PLAN_ENTITLEMENT_LABELS = [
  { key: 'leads', label: 'Leads & instant alerts' },
  { key: 'floorBedVacancy', label: 'Floor & bed-level vacancy map' },
  { key: 'requestHold', label: 'Request for Hold (3-hr free hold)' },
  { key: 'residents', label: 'Residents management' },
  { key: 'rent', label: 'Rent tracking & dues' },
  { key: 'expenses', label: 'Expenses tracking' },
  { key: 'reports', label: 'CSV & Excel reports export' },
  { key: 'myStay', label: 'Resident My Stay app' },
  { key: 'food', label: 'Food menu & meal RSVP' },
  { key: 'wifi', label: 'Wi-Fi details & hostel info' },
  { key: 'announcements', label: 'Announcements' },
  { key: 'complaints', label: 'Complaints & maintenance' },
  { key: 'communityChannel', label: 'Resident community channel' },
];

const AUTOPAY_BADGE_MAP = {
  NOT_STARTED: { label: 'Not started', tone: 'neutral' },
  PENDING: { label: 'Pending', tone: 'warning' },
  ACTIVE: { label: 'Active', tone: 'mint' },
  FAILED: { label: 'Failed', tone: 'error' },
  CANCELLED: { label: 'Cancelled', tone: 'neutral' },
};

function getPlanPricePaise(plan, cycle) {
  if (!plan?.billingCycles) return 0;
  if (cycle === 'ANNUAL') return plan.billingCycles.annualPaise || 0;
  return plan.billingCycles.monthlyPaise || 0;
}

function getCycleSuffix(cycle) {
  return cycle === 'ANNUAL' ? '/year' : '/month';
}

export function OwnerSubscriptionPage() {
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const { activeOrganizationId, activePropertyId, setActivePropertyId } = useAuthStore();
  const [selectedCycle, setSelectedCycle] = useState('MONTHLY');
  const [confirmPlan, setConfirmPlan] = useState(null);
  const [chosenPropId, setChosenPropId] = useState('');

  const propsQ = useQuery({
    queryKey: ['owner', 'properties', activeOrganizationId],
    queryFn: ownerService.listProperties,
    enabled: Boolean(activeOrganizationId),
  });

  const properties = propsQ.data?.properties || [];
  const effectivePropertyId = activePropertyId || chosenPropId || properties[0]?._id || null;

  const q = useQuery({
    queryKey: ['owner', 'subscription', activeOrganizationId, effectivePropertyId],
    queryFn: () => ownerService.getSubscriptionAndCommissions(effectivePropertyId),
    enabled: Boolean(activeOrganizationId),
  });

  const invalidateSub = () => {
    queryClient.invalidateQueries({ queryKey: ['owner', 'subscription'] });
  };

  const changeMut = useMutation({
    mutationFn: ownerService.changeSubscriptionPlan,
    onSuccess: async (res) => {
      setConfirmPlan(null);
      if (!res.requiresAutoPay) {
        toast.success('Switched to free Start plan. Existing data stays safe.');
        invalidateSub();
        return;
      }
      if (res.gatewayConfigured && res.razorpay?.subscriptionId && res.razorpay?.keyId) {
        try {
          await openRazorpaySubscriptionCheckout({
            keyId: res.razorpay.keyId,
            razorpaySubscriptionId: res.razorpay.subscriptionId,
            description: `${res.subscription?.plan?.name || 'Hostelzzz'} AutoPay`,
            prefill: {
              name: user?.fullName || '',
              email: user?.email || '',
              contact: user?.phone || '',
            },
            onVerify: async (resp) => {
              try {
                await ownerService.verifySubscriptionAutoPay(res.subscription._id, {
                  razorpaySubscriptionId: resp.razorpay_subscription_id,
                  razorpayPaymentId: resp.razorpay_payment_id,
                  razorpaySignature: resp.razorpay_signature,
                });
                toast.success('AutoPay activated! First 3 calendar months are free.');
                invalidateSub();
              } catch (vErr) {
                toast.error(getErrorMessage(vErr, 'AutoPay verification failed'));
              }
            },
            onFailure: (msg) => toast.error(msg),
            onDismiss: () => {
              toast.info('AutoPay setup left pending — plan activates once approved.');
              invalidateSub();
            },
          });
        } catch (sdkErr) {
          toast.error(getErrorMessage(sdkErr, 'Could not launch Razorpay AutoPay'));
          invalidateSub();
        }
      } else {
        toast.info('AutoPay mandate created (Pending confirmation). Configure Razorpay TEST keys to launch checkout.');
        invalidateSub();
      }
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const cancelAutoPayMut = useMutation({
    mutationFn: (subscriptionId) => ownerService.cancelSubscriptionAutoPay(subscriptionId),
    onSuccess: () => {
      toast.success('AutoPay cancelled. No future charges will be made.');
      invalidateSub();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  if (q.isLoading) return <PageSkeleton rows={3} />;
  const { currentSubscription, plans = [], invoices = [], freePeriodMonths = 3 } = q.data || {};
  const subProperties = q.data?.properties || properties;
  const billingCycle = selectedCycle === 'ANNUAL' ? 'ANNUAL' : 'MONTHLY';
  const currentPlanId = currentSubscription?.plan?._id || currentSubscription?.plan;
  const autoPayMeta =
    AUTOPAY_BADGE_MAP[currentSubscription?.autoPayStatus || 'NOT_STARTED'] ||
    AUTOPAY_BADGE_MAP.NOT_STARTED;
  const isYearly = billingCycle === 'ANNUAL';
  const isNativeCompanion = isNativeApp();

  return (
    <div className="flex flex-col gap-4 max-w-5xl">
      <div className="hidden md:flex items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-semibold text-[#06281F]">Plans &amp; subscription</h1>
          <p className="text-xs text-[#52655F] mt-0.5">
            Each hostel has its own independent plan · First {freePeriodMonths} calendar months free on paid plans
          </p>
        </div>
      </div>

      {/* Per-hostel Selector */}
      {subProperties.length > 0 && (
        <section className="bg-white rounded-2xl border border-[#DEE5E1] p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-[#52655F]">
            <strong className="text-[#06281F] block text-sm">Select hostel to manage plan</strong>
            Switching or downgrading a plan never deletes your data.
          </div>
          <select
            aria-label="Select hostel for subscription"
            value={effectivePropertyId || ''}
            onChange={(e) => {
              const id = e.target.value;
              setChosenPropId(id);
              setActivePropertyId(id || null);
            }}
            className="min-h-11 px-3.5 rounded-xl border border-[#DEE5E1] bg-[#E6F7F2] text-sm font-medium text-[#06281F] cursor-pointer"
          >
            {subProperties.map((prop) => (
              <option key={prop._id} value={prop._id}>
                {prop.name} ({prop.subscription?.plan?.name || 'Start'})
              </option>
            ))}
          </select>
        </section>
      )}

      {/* Current Plan Dark Card */}
      {currentSubscription && (
        <section className="bg-[#153D32] rounded-2xl border border-[#31574B] p-5 flex flex-col gap-3 text-white">
          <div className="flex items-start justify-between gap-3 flex-wrap">
            <div>
              <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#06281F] text-[#02D8B4] text-[11px] font-medium mb-1.5">
                Current plan · {currentSubscription.status}
              </span>
              <h2 className="font-heading text-xl font-semibold text-white">
                {currentSubscription.plan?.name || 'Start'} Plan
              </h2>
              <p className="text-xs text-[#ABCEC0] mt-0.5">
                {currentSubscription.plan?.extraBedPaisePerDay > 0
                  ? `Up to 100 beds included · +${currentSubscription.plan.extraBedPaisePerDay}p/extra bed/day`
                  : 'Listing, phone, directions & hostel offers'}
              </p>
            </div>
            <div className="flex flex-col items-end gap-1">
              <span className="text-[11px] text-[#ABCEC0]">AutoPay status</span>
              <OwnerStatusBadge tone={autoPayMeta.tone}>{autoPayMeta.label}</OwnerStatusBadge>
            </div>
          </div>

          {currentSubscription.freePeriodEndsAt && (
            <div className="flex items-center gap-2 text-xs text-white tabular-nums">
              <Gift className="w-4 h-4 text-[#02D8B4] shrink-0" />
              <span>Free period ends {formatDateIN(currentSubscription.freePeriodEndsAt)}</span>
            </div>
          )}

          <div className="pt-3 border-t border-[#31574B] flex flex-wrap items-center justify-between gap-3 text-xs">
            <span className="inline-flex items-center gap-1.5 font-medium text-white">
              <CheckCircle2 className="w-4 h-4 text-[#02D8B4] shrink-0" />
              {currentSubscription.autoRenew ? 'AutoPay active' : 'No auto-charge'} · {currentSubscription.billingCycle}
            </span>
            {currentSubscription._id && currentSubscription.autoPayStatus === 'ACTIVE' && !isNativeCompanion && (
              <button
                type="button"
                disabled={cancelAutoPayMut.isPending}
                onClick={() => cancelAutoPayMut.mutate(currentSubscription._id)}
                className="min-h-9 px-3 rounded-lg border border-white/40 text-white hover:bg-white/10 text-xs font-medium cursor-pointer disabled:opacity-60"
              >
                {cancelAutoPayMut.isPending ? 'Cancelling...' : 'Cancel AutoPay'}
              </button>
            )}
          </div>
        </section>
      )}

      {/* Monthly / Yearly Toggle ONLY */}
      <section className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Billing cycle"
          className="bg-white rounded-xl border border-[#DEE5E1] p-1 inline-grid grid-cols-2 gap-1"
        >
          {[
            { key: 'MONTHLY', label: 'Monthly' },
            { key: 'ANNUAL', label: 'Yearly' },
          ].map((c) => {
            const active = billingCycle === c.key;
            return (
              <button
                key={c.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedCycle(c.key)}
                className={`min-h-[38px] px-4 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                  active ? 'bg-[#06281F] text-white' : 'text-[#52655F] hover:text-[#06281F]'
                }`}
              >
                {c.label}
              </button>
            );
          })}
        </div>
        <p className="text-xs text-[#006A62] font-medium">
          {isYearly
            ? `${freePeriodMonths} months free + 12 months = ${freePeriodMonths + 12} months`
            : `${freePeriodMonths} months free + 1 month`}{' '}
          · Prices exclude GST
        </p>
      </section>

      {/* Native Mobile Companion Billing Notice (0% Play Store / App Store fee) */}
      {isNativeCompanion && (
        <section className="bg-[#E6F7F2] border border-[#B8E5D7] rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-[#06281F] space-y-0.5 flex-1 min-w-[200px]">
            <strong className="block text-sm font-semibold">Manage plan upgrades on hostelzzz.in</strong>
            <span className="text-[#52655F]">
              To avoid app store surcharges, owner plan billing and AutoPay setup are handled securely on our website.
            </span>
          </div>
          <button
            type="button"
            onClick={() => openExternalUrl('https://hostelzzz.in/owner/subscription')}
            className="min-h-10 px-4 rounded-xl bg-[#06281F] text-white text-xs font-semibold cursor-pointer hover:opacity-95 shrink-0"
          >
            Open hostelzzz.in
          </button>
        </section>
      )}

      {/* 4 Plans Grid */}
      <section aria-label="Available plans" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {plans.map((p) => {
          const isCurrent =
            String(p._id) === String(currentPlanId) &&
            billingCycle === currentSubscription?.billingCycle;
          const totalPaise = getPlanPricePaise(p, billingCycle);
          const perMoPaise = isYearly ? Math.round(totalPaise / 12) : totalPaise;
          const entitlements = PLAN_ENTITLEMENT_LABELS.filter((e) => p.entitlements?.[e.key]);

          return (
            <article
              key={p._id}
              className={`bg-white rounded-2xl p-5 flex flex-col gap-3 ${
                isCurrent ? 'border-2 border-[#006A62]' : 'border border-[#DEE5E1]'
              }`}
            >
              {(p.isFeatured || isCurrent) && (
                <div className="flex flex-wrap items-center gap-1.5">
                  {p.isFeatured && (
                    <span className="px-2.5 py-0.5 rounded-full bg-[#006A62] text-white text-[10px] font-medium">
                      Popular
                    </span>
                  )}
                  {isCurrent && <OwnerStatusBadge tone="mint">Current</OwnerStatusBadge>}
                </div>
              )}

              <div>
                <h3 className="font-heading text-lg font-semibold text-[#06281F]">{p.name}</h3>
                {p.tagline && <p className="text-xs text-[#52655F] mt-0.5">{p.tagline}</p>}
              </div>

              <div className="space-y-0.5 tabular-nums">
                {p.showListPrice && p.listMonthlyPaise > 0 && (
                  <div className="text-xs line-through text-[#52655F]">
                    {formatINR(p.listMonthlyPaise)}/mo
                  </div>
                )}
                <div className="flex items-baseline gap-1">
                  <span className="font-heading text-3xl font-semibold text-[#06281F]">
                    {formatINR(perMoPaise)}
                  </span>
                  <span className="text-xs text-[#52655F]">/mo</span>
                </div>
                {totalPaise > 0 && isYearly && (
                  <div className="text-[11px] text-[#006A62]">
                    {formatINR(totalPaise)}{getCycleSuffix(billingCycle)} · excl. GST
                  </div>
                )}
                {p.extraBedPaisePerDay > 0 && (
                  <div className="text-[11px] text-[#52655F]">
                    100 beds incl. · +{p.extraBedPaisePerDay}p/extra bed/day
                  </div>
                )}
              </div>

              <ul className="flex flex-col gap-1.5 text-xs text-[#06281F] flex-1">
                <li className="flex items-start gap-2">
                  <Check className="w-3.5 h-3.5 text-[#006A62] shrink-0 mt-0.5" />
                  <span>Listing, phone, directions &amp; offers</span>
                </li>
                {entitlements.map((e) => (
                  <li key={e.key} className="flex items-start gap-2">
                    <Check className="w-3.5 h-3.5 text-[#006A62] shrink-0 mt-0.5" />
                    <span>{e.label}</span>
                  </li>
                ))}
              </ul>

              {isCurrent ? (
                <button
                  type="button"
                  disabled
                  className="w-full min-h-11 rounded-xl bg-[#F8FAF9] border border-[#DEE5E1] text-[#52655F] text-xs font-medium mt-1"
                >
                  Current plan
                </button>
              ) : isNativeCompanion ? (
                <button
                  type="button"
                  onClick={() => openExternalUrl('https://hostelzzz.in/owner/subscription')}
                  className="w-full min-h-11 rounded-xl bg-[#06281F] hover:opacity-95 text-white text-xs font-medium mt-1 cursor-pointer transition-colors"
                >
                  Manage on hostelzzz.in
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmPlan(p)}
                  className="w-full min-h-11 rounded-xl bg-[#006A62] hover:bg-[#005142] text-white text-xs font-medium mt-1 cursor-pointer transition-colors"
                >
                  {totalPaise === 0 ? `Switch to ${p.name}` : `Start ${p.name} (3 mo free)`}
                </button>
              )}
            </article>
          );
        })}
      </section>

      {/* Billing History Card */}
      <section className="bg-white rounded-2xl border border-[#DEE5E1] p-4 flex flex-col gap-2">
        <h2 className="font-heading text-base font-semibold text-[#06281F]">Billing history</h2>
        {invoices.length > 0 ? (
          <div className="divide-y divide-[#DEE5E1]">
            {invoices.map((inv) => (
              <div key={inv._id} className="py-3 flex items-center justify-between gap-3 text-xs">
                <div className="min-w-0">
                  <div className="font-semibold text-[#06281F] tabular-nums">
                    {inv.invoiceNumber} · {inv.billingCycle}
                  </div>
                  <div className="text-[#52655F] tabular-nums">
                    {inv.paidAt ? `Paid ${formatDateIN(inv.paidAt)}` : `Due ${formatDateIN(inv.dueDate)}`}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-bold text-[#06281F] tabular-nums">{formatINR(inv.totalAmountPaise)}</span>
                  <OwnerStatusBadge tone={inv.status === 'PAID' ? 'mint' : inv.status === 'FAILED' ? 'error' : 'warning'}>
                    {inv.status}
                  </OwnerStatusBadge>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-[#52655F]">
            No bills yet — you&apos;re in your free period.
          </p>
        )}
      </section>

      <Link
        to="/help"
        className="py-2 text-xs font-semibold text-[#006A62] inline-flex items-center justify-center gap-1.5 hover:underline"
      >
        <HelpCircle className="w-4 h-4" />
        Questions about plans? Contact support
      </Link>

      {/* Confirm Plan Sheet */}
      <OwnerSheet
        open={Boolean(confirmPlan)}
        onClose={() => setConfirmPlan(null)}
        title={confirmPlan ? `Switch to ${confirmPlan.name}` : 'Switch plan'}
        subtitle={
          isYearly
            ? `${freePeriodMonths} months free + 12 months = ${freePeriodMonths + 12} months`
            : `${freePeriodMonths} months free + 1 month`
        }
        maxWidth="max-w-sm"
      >
        {confirmPlan && (() => {
          const basePaise = getPlanPricePaise(confirmPlan, billingCycle);
          return (
            <div className="flex flex-col gap-3.5 text-xs">
              <div className="bg-[#F8FAF9] rounded-xl border border-[#DEE5E1] p-3.5 flex flex-col gap-1.5 tabular-nums">
                <div className="flex justify-between">
                  <span className="text-[#52655F]">Billing cycle</span>
                  <span className="font-semibold text-[#06281F]">{isYearly ? 'Yearly' : 'Monthly'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#52655F]">Price after free period (excl. GST)</span>
                  <span className="font-semibold text-[#06281F]">
                    {formatINR(basePaise)}{basePaise > 0 ? getCycleSuffix(billingCycle) : ''}
                  </span>
                </div>
              </div>

              <p className="text-[#52655F] leading-relaxed">
                {basePaise === 0
                  ? 'Downgrading hides locked features while keeping all your hostel, lead, and resident records safe.'
                  : `You won't be charged today. Razorpay TEST AutoPay starts after ${freePeriodMonths} calendar months and can be cancelled anytime.`}
              </p>

              <button
                type="button"
                disabled={changeMut.isPending}
                onClick={() =>
                  changeMut.mutate({
                    propertyId: effectivePropertyId || undefined,
                    planId: confirmPlan._id,
                    billingCycle,
                  })
                }
                className="w-full min-h-12 rounded-xl bg-[#006A62] hover:bg-[#005142] text-white text-sm font-medium cursor-pointer disabled:opacity-60"
              >
                {changeMut.isPending
                  ? 'Preparing...'
                  : basePaise === 0
                    ? 'Confirm switch to Start'
                    : 'Proceed to AutoPay (Test mode)'}
              </button>
            </div>
          );
        })()}
      </OwnerSheet>
    </div>
  );
}

const ANN_CAT_META = {
  GENERAL: { label: 'General', icon: Megaphone },
  EVENT: { label: 'Event', icon: Gift },
  MAINTENANCE: { label: 'Maintenance', icon: Wrench },
  PAYMENTS: { label: 'Payments', icon: Receipt },
  FOOD: { label: 'Food', icon: Utensils },
  RULES: { label: 'House rules', icon: Info },
};

export function OwnerReportsAndExtrasPage({ mode = 'reports' }) {
  const queryClient = useQueryClient();
  const { activeOrganizationId, activePropertyId } = useAuthStore();

  const [annTab, setAnnTab] = useState('SENT');
  const [annSheetOpen, setAnnSheetOpen] = useState(false);
  const [annForm, setAnnForm] = useState({
    propertyId: '',
    category: 'GENERAL',
    priority: 'NORMAL',
    title: '',
    body: '',
    isPinned: false,
    scheduledFor: '',
  });

  const [offerTab, setOfferTab] = useState('ACTIVE');
  const [offerSheetOpen, setOfferSheetOpen] = useState(false);
  const [offerForm, setOfferForm] = useState(() => ({
    title: '',
    subtitle: '',
    couponCode: '',
    discountType: 'FLAT_PAISE',
    discountValue: '500',
    minRentRupees: '7000',
    propertyId: '',
    validFrom: new Date().toISOString().slice(0, 10),
    validUntil: new Date(Date.now() + 60 * 86400000).toISOString().slice(0, 10),
  }));

  const propsQ = useQuery({
    queryKey: ['owner', 'properties', activeOrganizationId],
    queryFn: ownerService.listProperties,
    enabled: Boolean(activeOrganizationId) && (mode === 'announcements' || mode === 'offers'),
  });
  const annQ = useQuery({
    queryKey: ['owner', 'announcements', activeOrganizationId],
    queryFn: ownerService.listAnnouncements,
    enabled: Boolean(activeOrganizationId) && mode === 'announcements',
  });
  const offQ = useQuery({
    queryKey: ['owner', 'offers', activeOrganizationId],
    queryFn: ownerService.listOffers,
    enabled: Boolean(activeOrganizationId) && mode === 'offers',
  });

  const annCreateMut = useMutation({
    mutationFn: ownerService.createAnnouncement,
    onSuccess: (_, vars) => {
      toast.success(
        vars.status === 'DRAFT'
          ? 'Draft saved'
          : vars.status === 'SCHEDULED'
            ? 'Announcement scheduled'
            : 'Announcement published to residents'
      );
      setAnnSheetOpen(false);
      setAnnForm({
        propertyId: '',
        category: 'GENERAL',
        priority: 'NORMAL',
        title: '',
        body: '',
        isPinned: false,
        scheduledFor: '',
      });
      queryClient.invalidateQueries({ queryKey: ['owner', 'announcements'] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const annUpdateMut = useMutation({
    mutationFn: ({ id, payload }) => ownerService.updateAnnouncement(id, payload),
    onSuccess: () => {
      toast.success('Announcement updated');
      queryClient.invalidateQueries({ queryKey: ['owner', 'announcements'] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const annDeleteMut = useMutation({
    mutationFn: ownerService.deleteAnnouncement,
    onSuccess: () => {
      toast.success('Announcement deleted');
      queryClient.invalidateQueries({ queryKey: ['owner', 'announcements'] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const offerMut = useMutation({
    mutationFn: ownerService.createOffer,
    onSuccess: () => {
      toast.success('Offer created & published');
      setOfferSheetOpen(false);
      setOfferForm({
        title: '',
        subtitle: '',
        couponCode: '',
        discountType: 'FLAT_PAISE',
        discountValue: '500',
        minRentRupees: '7000',
        propertyId: '',
        validFrom: new Date().toISOString().slice(0, 10),
        validUntil: new Date(Date.now() + 60 * 86400000).toISOString().slice(0, 10),
      });
      queryClient.invalidateQueries({ queryKey: ['owner', 'offers'] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const offerToggleMut = useMutation({
    mutationFn: ({ id, isActive }) => ownerService.updateOffer(id, { isActive }),
    onSuccess: () => {
      toast.success('Offer status updated');
      queryClient.invalidateQueries({ queryKey: ['owner', 'offers'] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const properties = propsQ.data?.properties || [];

  if (mode === 'announcements') {
    const allAnns = (annQ.data?.announcements || []).filter(
      (a) => !activePropertyId || !a.property || (a.property?._id || a.property) === activePropertyId
    );
    const sent = allAnns.filter((a) => !a.status || a.status === 'SENT');
    const scheduled = allAnns.filter((a) => a.status === 'SCHEDULED');
    const drafts = allAnns.filter((a) => a.status === 'DRAFT');
    const shown = annTab === 'SCHEDULED' ? scheduled : annTab === 'DRAFT' ? drafts : sent;

    return (
      <div className="flex flex-col gap-4 max-w-3xl">
        <div className="hidden md:block">
          <h1 className="font-heading text-2xl font-semibold text-[#06281F]">Announcements</h1>
          <p className="text-xs text-[#52655F] mt-0.5">
            Broadcast events, maintenance notices &amp; payment reminders to residents
          </p>
        </div>

        <button
          type="button"
          onClick={() => setAnnSheetOpen(true)}
          className="w-full min-h-[48px] rounded-xl bg-[#006A62] hover:bg-[#005142] text-white text-sm font-medium inline-flex items-center justify-center gap-2 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          New announcement
        </button>

        <div role="tablist" className="bg-white rounded-xl border border-[#DEE5E1] p-1 grid grid-cols-3 gap-1">
          {[
            { key: 'SENT', label: `Sent (${sent.length})` },
            { key: 'SCHEDULED', label: `Scheduled (${scheduled.length})` },
            { key: 'DRAFT', label: `Drafts (${drafts.length})` },
          ].map((t) => (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={annTab === t.key}
              onClick={() => setAnnTab(t.key)}
              className={`min-h-[42px] rounded-lg text-xs font-medium cursor-pointer tabular-nums ${
                annTab === t.key ? 'bg-[#006A62] text-white' : 'text-[#06281F] hover:bg-[#F8FAF9]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {shown.length > 0 ? (
          <section className="flex flex-col gap-3.5">
            {shown.map((a) => {
              const catMeta = ANN_CAT_META[a.category] || ANN_CAT_META.GENERAL;
              const Icon = catMeta.icon;
              return (
                <article
                  key={a._id}
                  className="bg-white rounded-2xl border border-[#DEE5E1] p-4 flex flex-col gap-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-8 h-8 rounded-xl bg-[#E6F7F2] text-[#006A62] inline-flex items-center justify-center shrink-0">
                        <Icon className="w-4 h-4" />
                      </span>
                      <span className="text-xs font-medium text-[#006A62] truncate">
                        {catMeta.label}{' '}
                        <span className="text-[#52655F] font-normal">
                          · {a.property?.name || 'All properties'}
                        </span>
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {a.isPinned && <Pin className="w-4 h-4 text-[#006A62]" aria-label="Pinned" />}
                      {a.priority !== 'NORMAL' && (
                        <OwnerStatusBadge tone={a.priority === 'URGENT' ? 'error' : 'warning'}>
                          {a.priority}
                        </OwnerStatusBadge>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-col gap-1">
                    <h2 className="font-heading text-sm font-semibold text-[#06281F]">{a.title}</h2>
                    <p className="text-xs text-[#52655F] leading-relaxed">{a.body}</p>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#DEE5E1] text-[11px] text-[#52655F]">
                    <span className="inline-flex items-center gap-1 tabular-nums">
                      <Clock className="w-3.5 h-3.5" />
                      {a.status === 'SCHEDULED' && a.scheduledFor
                        ? `Scheduled ${formatDateIN(a.scheduledFor)}`
                        : a.status === 'DRAFT'
                          ? `Saved ${formatDateIN(a.createdAt)}`
                          : `Sent ${formatDateIN(a.createdAt)}`}
                    </span>

                    <div className="flex items-center gap-1.5">
                      {a.status !== 'SENT' && (
                        <button
                          type="button"
                          onClick={() =>
                            annUpdateMut.mutate({ id: a._id, payload: { status: 'SENT' } })
                          }
                          className="px-2.5 py-1.5 rounded-lg bg-[#006A62] text-white font-medium inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Send className="w-3 h-3" />
                          Send now
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          annUpdateMut.mutate({ id: a._id, payload: { isPinned: !a.isPinned } })
                        }
                        aria-label={a.isPinned ? 'Unpin' : 'Pin'}
                        className="p-1.5 rounded-lg border border-[#DEE5E1] text-[#06281F] hover:bg-[#F8FAF9] cursor-pointer"
                      >
                        <Pin className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => annDeleteMut.mutate(a._id)}
                        aria-label="Delete announcement"
                        className="p-1.5 rounded-lg border border-[#DEE5E1] text-[#B42318] hover:bg-[#FCEDEA] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </section>
        ) : (
          <div className="bg-white rounded-2xl border border-[#DEE5E1] p-8 text-center">
            <p className="font-heading text-base font-semibold text-[#06281F]">
              {annTab === 'DRAFT'
                ? 'No drafts yet'
                : annTab === 'SCHEDULED'
                  ? 'No scheduled announcements'
                  : 'No sent announcements yet'}
            </p>
            <p className="text-xs text-[#52655F] mt-1">
              Use New announcement to notify residents across your properties.
            </p>
          </div>
        )}

        <OwnerSheet
          open={annSheetOpen}
          onClose={() => setAnnSheetOpen(false)}
          title="New announcement"
          subtitle="Send immediately, schedule, or save as a draft"
          maxWidth="max-w-md"
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const isScheduled = Boolean(annForm.scheduledFor);
              annCreateMut.mutate({
                propertyId: annForm.propertyId || activePropertyId || null,
                category: annForm.category,
                priority: annForm.priority,
                title: annForm.title.trim(),
                body: annForm.body.trim(),
                isPinned: annForm.isPinned,
                status: isScheduled ? 'SCHEDULED' : 'SENT',
                scheduledFor: isScheduled ? new Date(annForm.scheduledFor).toISOString() : null,
              });
            }}
            className="flex flex-col gap-3 text-xs"
          >
            <div className="grid grid-cols-2 gap-2.5">
              <label className="flex flex-col gap-1">
                <span className="font-medium text-[#06281F]">Send to</span>
                <select
                  value={annForm.propertyId || activePropertyId || ''}
                  onChange={(e) => setAnnForm({ ...annForm, propertyId: e.target.value })}
                  className="h-11 rounded-xl border border-[#DEE5E1] bg-white px-2.5 text-xs"
                >
                  <option value="">All properties</option>
                  {properties.map((p) => (
                    <option key={p._id} value={p._id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-medium text-[#06281F]">Category</span>
                <select
                  value={annForm.category}
                  onChange={(e) => setAnnForm({ ...annForm, category: e.target.value })}
                  className="h-11 rounded-xl border border-[#DEE5E1] bg-white px-2.5 text-xs"
                >
                  {Object.entries(ANN_CAT_META).map(([k, m]) => (
                    <option key={k} value={k}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              {['NORMAL', 'IMPORTANT', 'URGENT'].map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setAnnForm({ ...annForm, priority: p })}
                  className={`min-h-[38px] rounded-xl font-medium cursor-pointer ${
                    annForm.priority === p
                      ? 'bg-[#006A62] text-white'
                      : 'bg-white border border-[#DEE5E1] text-[#06281F]'
                  }`}
                >
                  {p[0] + p.slice(1).toLowerCase()}
                </button>
              ))}
            </div>

            <label className="flex flex-col gap-1">
              <span className="font-medium text-[#06281F]">Title *</span>
              <input
                required
                maxLength={80}
                value={annForm.title}
                onChange={(e) => setAnnForm({ ...annForm, title: e.target.value })}
                placeholder="Announcement title"
                className="w-full h-11 rounded-xl border border-[#DEE5E1] px-3 text-sm"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-medium text-[#06281F]">Message *</span>
              <textarea
                required
                rows={3}
                maxLength={1000}
                value={annForm.body}
                onChange={(e) => setAnnForm({ ...annForm, body: e.target.value })}
                placeholder="Write your message for residents..."
                className="w-full p-3 rounded-xl border border-[#DEE5E1] text-sm"
              />
            </label>

            <div className="grid grid-cols-2 gap-2.5 items-end">
              <label className="flex flex-col gap-1">
                <span className="font-medium text-[#06281F]">Schedule (optional)</span>
                <input
                  type="datetime-local"
                  value={annForm.scheduledFor}
                  onChange={(e) => setAnnForm({ ...annForm, scheduledFor: e.target.value })}
                  className="h-11 rounded-xl border border-[#DEE5E1] px-2 text-xs tabular-nums"
                />
              </label>
              <label className="h-11 px-3 rounded-xl border border-[#DEE5E1] bg-[#F8FAF9] flex items-center justify-between cursor-pointer">
                <span className="font-medium text-[#06281F]">Pin to top</span>
                <input
                  type="checkbox"
                  checked={annForm.isPinned}
                  onChange={(e) => setAnnForm({ ...annForm, isPinned: e.target.checked })}
                  className="w-4 h-4 accent-[#006A62]"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                disabled={annCreateMut.isPending || !annForm.title.trim() || !annForm.body.trim()}
                onClick={() =>
                  annCreateMut.mutate({
                    propertyId: annForm.propertyId || activePropertyId || null,
                    category: annForm.category,
                    priority: annForm.priority,
                    title: annForm.title.trim(),
                    body: annForm.body.trim(),
                    isPinned: annForm.isPinned,
                    status: 'DRAFT',
                  })
                }
                className="min-h-[46px] rounded-xl border border-[#DEE5E1] bg-white text-[#06281F] font-medium cursor-pointer disabled:opacity-50"
              >
                Save draft
              </button>
              <button
                type="submit"
                disabled={annCreateMut.isPending}
                className="min-h-[46px] rounded-xl bg-[#006A62] hover:bg-[#005142] text-white font-medium cursor-pointer disabled:opacity-60"
              >
                {annForm.scheduledFor ? 'Schedule' : 'Publish'}
              </button>
            </div>
          </form>
        </OwnerSheet>
      </div>
    );
  }

  if (mode === 'offers') {
    const { offers = [], coupons = [], platformOffers = [] } = offQ.data || {};
    const nowMs = new Date().setSeconds(0, 0);

    const classifyOffer = (o) => {
      const fromMs = o.validFrom ? new Date(o.validFrom).getTime() : 0;
      const untilMs = o.validUntil ? new Date(o.validUntil).getTime() : Infinity;
      if (o.isActive === false || untilMs < nowMs) return 'ENDED';
      if (fromMs > nowMs) return 'SCHEDULED';
      return 'ACTIVE';
    };

    const activeOffers = offers.filter((o) => classifyOffer(o) === 'ACTIVE');
    const scheduledOffers = offers.filter((o) => classifyOffer(o) === 'SCHEDULED');
    const endedOffers = offers.filter((o) => classifyOffer(o) === 'ENDED');
    const shownOffers =
      offerTab === 'SCHEDULED' ? scheduledOffers : offerTab === 'ENDED' ? endedOffers : activeOffers;

    const couponByOffer = new Map(coupons.map((c) => [String(c.offer), c.code]));

    const copyCode = async (code) => {
      try {
        await navigator.clipboard.writeText(code);
        toast.success(`Copied ${code}`);
      } catch {
        toast.info(code);
      }
    };

    const shareOffer = async (o, code) => {
      const msg = `${o.title}${code ? ` — Use code ${code}` : ''}${o.subtitle ? ` (${o.subtitle})` : ''}`;
      try {
        await navigator.clipboard.writeText(msg);
        toast.success('Offer details copied to share');
      } catch {
        toast.info(msg);
      }
    };

    return (
      <div className="flex flex-col gap-4 max-w-4xl">
        <div className="hidden md:block">
          <h1 className="font-heading text-2xl font-semibold text-[#06281F]">
            Offers &amp; promotions
          </h1>
          <p className="text-xs text-[#52655F] mt-0.5">
            Create move-in discounts &amp; promo codes to fill vacant beds faster
          </p>
        </div>

        <button
          type="button"
          onClick={() => setOfferSheetOpen(true)}
          className="w-full min-h-[48px] rounded-xl bg-[#006A62] hover:bg-[#005142] text-white text-sm font-medium inline-flex items-center justify-center gap-2 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          New offer
        </button>

        <div role="tablist" className="bg-white rounded-xl border border-[#DEE5E1] p-1 grid grid-cols-3 gap-1">
          {[
            { key: 'ACTIVE', label: `Active (${activeOffers.length})` },
            { key: 'SCHEDULED', label: `Scheduled (${scheduledOffers.length})` },
            { key: 'ENDED', label: `Ended (${endedOffers.length})` },
          ].map((t) => (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={offerTab === t.key}
              onClick={() => setOfferTab(t.key)}
              className={`min-h-[42px] rounded-lg text-xs font-medium cursor-pointer tabular-nums ${
                offerTab === t.key ? 'bg-[#006A62] text-white' : 'text-[#06281F] hover:bg-[#F8FAF9]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {shownOffers.length > 0 ? (
          <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {shownOffers.map((o) => {
              const code = couponByOffer.get(String(o._id)) || o.badgeText || '';
              const status = classifyOffer(o);
              const valText =
                o.discountType === 'PERCENT'
                  ? `${o.discountValue}% off first month`
                  : `Flat ${formatINR(o.discountValue)} off`;

              return (
                <article
                  key={o._id}
                  className="bg-white rounded-2xl border border-[#DEE5E1] p-4 flex flex-col gap-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-10 h-10 rounded-xl bg-[#E6F7F2] text-[#006A62] inline-flex items-center justify-center shrink-0">
                        <BadgePercent className="w-5 h-5" />
                      </span>
                      <h2 className="font-heading text-sm font-semibold text-[#06281F] truncate">
                        {o.title}
                      </h2>
                    </div>
                    <OwnerStatusBadge
                      tone={status === 'ACTIVE' ? 'mint' : status === 'SCHEDULED' ? 'warning' : 'neutral'}
                    >
                      {status[0] + status.slice(1).toLowerCase()}
                    </OwnerStatusBadge>
                  </div>

                  <p className="text-sm font-semibold text-[#006A62] tabular-nums">{valText}</p>
                  {o.subtitle && <p className="text-xs text-[#52655F]">{o.subtitle}</p>}
                  {o.validUntil && (
                    <p className="text-[11px] text-[#52655F] tabular-nums">
                      Valid till {formatDateIN(o.validUntil)}
                    </p>
                  )}

                  {code && (
                    <div className="border-[1.5px] border-dashed border-[#006A62] bg-[#E6F7F2] rounded-xl pl-3.5 pr-1 py-1 flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-2 text-xs font-semibold tracking-wider text-[#06281F] truncate">
                        <Ticket className="w-4 h-4 text-[#006A62] shrink-0" />
                        {code}
                      </span>
                      <button
                        type="button"
                        onClick={() => copyCode(code)}
                        aria-label={`Copy code ${code}`}
                        className="w-10 h-10 rounded-lg text-[#006A62] hover:bg-white inline-flex items-center justify-center cursor-pointer"
                      >
                        <Copy className="w-4 h-4" />
                      </button>
                    </div>
                  )}

                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() =>
                        offerToggleMut.mutate({ id: o._id, isActive: o.isActive === false })
                      }
                      className="flex-1 min-h-[42px] rounded-xl border border-[#DEE5E1] bg-white text-[#06281F] hover:bg-[#F8FAF9] text-xs font-medium cursor-pointer"
                    >
                      {o.isActive === false ? 'Activate' : 'Pause'}
                    </button>
                    <button
                      type="button"
                      onClick={() => shareOffer(o, code)}
                      className="flex-1 min-h-[42px] rounded-xl border border-[#DEE5E1] bg-white text-[#06281F] hover:bg-[#F8FAF9] text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                      Share
                    </button>
                  </div>
                </article>
              );
            })}
          </section>
        ) : (
          <div className="bg-white rounded-2xl border border-[#DEE5E1] p-8 text-center">
            <p className="font-heading text-base font-semibold text-[#06281F]">
              No {offerTab.toLowerCase()} offers
            </p>
            <p className="text-xs text-[#52655F] mt-1">
              Create a promotional offer to attract bookings for vacant beds.
            </p>
          </div>
        )}

        {/* D) Platform Offers from Hostelzzz */}
        {platformOffers.length > 0 && (
          <section className="flex flex-col gap-2.5 pt-2">
            <h2 className="text-xs font-semibold text-[#52655F]">From Hostelzzz</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {platformOffers.map((po) => (
                <article
                  key={po._id}
                  className="bg-[#F8FAF9] rounded-2xl border border-[#DEE5E1] p-4 flex flex-col gap-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-8 h-8 rounded-xl bg-[#06281F] text-[#02D8B4] font-heading text-sm font-semibold inline-flex items-center justify-center shrink-0">
                        H
                      </span>
                      <h3 className="font-heading text-sm font-semibold text-[#06281F] truncate">
                        {po.title}
                      </h3>
                    </div>
                    <OwnerStatusBadge tone="mint">By Hostelzzz</OwnerStatusBadge>
                  </div>
                  {po.badgeText && (
                    <p className="text-xs font-semibold tracking-wider text-[#06281F]">
                      {po.badgeText}
                    </p>
                  )}
                  <p className="text-xs text-[#52655F]">{po.subtitle}</p>
                  <span className="inline-flex items-center gap-1 text-[11px] text-[#52655F] pt-1 border-t border-[#DEE5E1]">
                    <Lock className="w-3 h-3" />
                    Managed by Hostelzzz
                  </span>
                </article>
              ))}
            </div>
            <p className="text-[11px] text-[#52655F]">Only one offer applies per booking.</p>
          </section>
        )}

        <OwnerSheet
          open={offerSheetOpen}
          onClose={() => setOfferSheetOpen(false)}
          title="New offer"
          subtitle="Shown to customers on eligible bookings"
          maxWidth="max-w-md"
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const rawVal = Number(offerForm.discountValue || 0);
              if (!Number.isFinite(rawVal) || rawVal <= 0) {
                toast.error('Enter a valid discount value');
                return;
              }
              offerMut.mutate({
                title: offerForm.title.trim(),
                subtitle: offerForm.subtitle.trim(),
                couponCode: offerForm.couponCode.trim().toUpperCase(),
                badgeText: offerForm.couponCode.trim().toUpperCase(),
                discountType: offerForm.discountType,
                discountValue:
                  offerForm.discountType === 'PERCENT' ? Math.round(rawVal) : Math.round(rawVal * 100),
                minRentPaise: Math.max(0, Math.round(Number(offerForm.minRentRupees || 0) * 100)),
                property: offerForm.propertyId || null,
                validFrom: offerForm.validFrom,
                validUntil: offerForm.validUntil,
              });
            }}
            className="flex flex-col gap-3 text-xs"
          >
            <div className="rounded-xl bg-[#E6F7F2] border border-[#D2E7DF] p-3 text-[#06281F]">
              You honour this discount when you collect payment. It is shown on the customer&apos;s
              booking so both sides see it.
            </div>
            <label className="flex flex-col gap-1">
              <span className="font-medium text-[#06281F]">Offer name *</span>
              <input
                required
                value={offerForm.title}
                onChange={(e) => setOfferForm({ ...offerForm, title: e.target.value })}
                placeholder="e.g. Long stay saver"
                className="w-full h-11 rounded-xl border border-[#DEE5E1] px-3 text-sm"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-medium text-[#06281F]">Terms / subtitle</span>
              <input
                value={offerForm.subtitle}
                onChange={(e) => setOfferForm({ ...offerForm, subtitle: e.target.value })}
                placeholder="e.g. Stays of 3+ months"
                className="w-full h-11 rounded-xl border border-[#DEE5E1] px-3 text-sm"
              />
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              <label className="flex flex-col gap-1">
                <span className="font-medium text-[#06281F]">Type</span>
                <select
                  value={offerForm.discountType}
                  onChange={(e) => setOfferForm({ ...offerForm, discountType: e.target.value })}
                  className="h-11 rounded-xl border border-[#DEE5E1] bg-white px-2.5 text-xs"
                >
                  <option value="FLAT_PAISE">Flat ₹ off</option>
                  <option value="PERCENT">Percentage %</option>
                </select>
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-medium text-[#06281F]">
                  {offerForm.discountType === 'PERCENT' ? 'Discount (%) *' : 'Discount (₹) *'}
                </span>
                <input
                  required
                  type="number"
                  min={1}
                  value={offerForm.discountValue}
                  onChange={(e) => setOfferForm({ ...offerForm, discountValue: e.target.value })}
                  className="h-11 rounded-xl border border-[#DEE5E1] px-3 text-sm tabular-nums"
                />
              </label>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <label className="flex flex-col gap-1">
                <span className="font-medium text-[#06281F]">Coupon code *</span>
                <input
                  required
                  value={offerForm.couponCode}
                  onChange={(e) => setOfferForm({ ...offerForm, couponCode: e.target.value.toUpperCase() })}
                  placeholder="STAY500"
                  className="h-11 rounded-xl border border-[#DEE5E1] px-3 text-sm font-semibold uppercase tracking-wider"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-medium text-[#06281F]">Property</span>
                <select
                  value={offerForm.propertyId}
                  onChange={(e) => setOfferForm({ ...offerForm, propertyId: e.target.value })}
                  className="h-11 rounded-xl border border-[#DEE5E1] bg-white px-2.5 text-xs"
                >
                  <option value="">All properties</option>
                  {properties.map((p) => (
                    <option key={p._id} value={p._id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <label className="flex flex-col gap-1">
                <span className="font-medium text-[#06281F]">Valid from</span>
                <input
                  required
                  type="date"
                  value={offerForm.validFrom}
                  onChange={(e) => setOfferForm({ ...offerForm, validFrom: e.target.value })}
                  className="h-11 rounded-xl border border-[#DEE5E1] px-2.5 text-xs tabular-nums"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-medium text-[#06281F]">Valid until</span>
                <input
                  required
                  type="date"
                  value={offerForm.validUntil}
                  onChange={(e) => setOfferForm({ ...offerForm, validUntil: e.target.value })}
                  className="h-11 rounded-xl border border-[#DEE5E1] px-2.5 text-xs tabular-nums"
                />
              </label>
            </div>
            <button
              type="submit"
              disabled={offerMut.isPending}
              className="w-full min-h-[48px] rounded-xl bg-[#006A62] hover:bg-[#005142] text-white text-sm font-medium mt-1 cursor-pointer disabled:opacity-60"
            >
              {offerMut.isPending ? 'Creating...' : 'Create offer'}
            </button>
          </form>
        </OwnerSheet>
      </div>
    );
  }

  return <OwnerReportsView />;
}

function SettingSwitch({ checked, onToggle, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={Boolean(checked)}
      aria-label={label}
      onClick={onToggle}
      className={`w-12 h-7 rounded-full p-0.5 inline-flex items-center shrink-0 transition-colors cursor-pointer ${
        checked ? 'bg-[#008B80] justify-end' : 'bg-[#DEE5E1] justify-start'
      }`}
    >
      <span className="w-6 h-6 rounded-full bg-white" />
    </button>
  );
}

function NumberStepper({ value, min, max, step = 1, unit, onChange, label }) {
  const num = Number(value ?? 0);
  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        aria-label={`Decrease ${label}`}
        onClick={() => onChange(Math.max(min, num - step))}
        className="w-10 h-10 rounded-xl border border-[#DEE5E1] bg-[#F8FAF9] text-[#06281F] inline-flex items-center justify-center hover:bg-[#E6F7F2] cursor-pointer"
      >
        <Minus className="w-4 h-4" />
      </button>
      <div className="min-w-[82px] h-10 rounded-xl border border-[#DEE5E1] bg-white px-2.5 flex items-center justify-center gap-1 tabular-nums text-xs font-semibold text-[#06281F]">
        <span>{num}</span>
        {unit && <span className="text-[#52655F] font-normal">{unit}</span>}
      </div>
      <button
        type="button"
        aria-label={`Increase ${label}`}
        onClick={() => onChange(Math.min(max, num + step))}
        className="w-10 h-10 rounded-xl border border-[#DEE5E1] bg-[#F8FAF9] text-[#06281F] inline-flex items-center justify-center hover:bg-[#E6F7F2] cursor-pointer"
      >
        <Plus className="w-4 h-4" />
      </button>
    </div>
  );
}

export function OwnerSettingsPage() {
  const queryClient = useQueryClient();
  const { activeOrganizationId, activePropertyId } = useAuthStore();
  const [scopePropertyId, setScopePropertyId] = useState(activePropertyId || '');
  const [pendingScope, setPendingScope] = useState(null);
  const [draftOverride, setDraft] = useState(null);
  const [dirty, setDirty] = useState(false);

  const propsQ = useQuery({
    queryKey: ['owner', 'properties', activeOrganizationId],
    queryFn: ownerService.listProperties,
    enabled: Boolean(activeOrganizationId),
  });
  const settingsQ = useQuery({
    queryKey: ['owner', 'settings', activeOrganizationId, scopePropertyId],
    queryFn: () => ownerService.getSettings(scopePropertyId || null),
    enabled: Boolean(activeOrganizationId),
  });

  const draft = dirty && draftOverride ? draftOverride : (settingsQ.data?.settings || draftOverride);

  const saveMut = useMutation({
    mutationFn: ownerService.updateSettings,
    onSuccess: (res) => {
      toast.success(
        scopePropertyId ? 'Property settings saved' : 'Organisation defaults saved'
      );
      if (res?.settings) setDraft(res.settings);
      setDirty(false);
      queryClient.invalidateQueries({ queryKey: ['owner', 'settings'] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const requestScopeChange = (nextPropId) => {
    if (nextPropId === scopePropertyId) return;
    if (dirty) {
      setPendingScope(nextPropId);
      return;
    }
    setScopePropertyId(nextPropId);
  };

  const patch = (updater) => {
    setDraft((prev) => ({ ...(prev || {}), ...updater }));
    setDirty(true);
  };

  if (settingsQ.isLoading || !draft) return <PageSkeleton rows={4} />;
  const properties = propsQ.data?.properties || [];
  const orgName = settingsQ.data?.organizationName || 'Organisation';
  const activePropName = settingsQ.data?.property?.name || '';

  return (
    <div className="flex flex-col gap-5 max-w-3xl pb-24">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-semibold text-[#06281F]">
            Property settings
          </h1>
          <p className="text-xs text-[#52655F] mt-0.5">
            Configure notice period, billing automation, meal cut-offs &amp; SLA targets
          </p>
        </div>
        <select
          aria-label="Settings scope"
          value={scopePropertyId}
          onChange={(e) => requestScopeChange(e.target.value)}
          className="min-h-[42px] px-3 rounded-xl border border-[#DEE5E1] bg-white text-xs font-medium text-[#06281F]"
        >
          <option value="">Organisation default ({orgName})</option>
          {properties.map((p) => (
            <option key={p._id} value={p._id}>
              {p.name}
            </option>
          ))}
        </select>
      </div>

      {/* A) Scope Note Card */}
      <section className="bg-[#E6F7F2] rounded-2xl border border-[#D2E7DF] p-4 flex items-start gap-3">
        <Info className="w-5 h-5 text-[#006A62] shrink-0 mt-0.5" />
        <div className="flex flex-col gap-1">
          <p className="text-xs text-[#06281F]">
            {scopePropertyId
              ? `Changes apply to ${activePropName || 'selected property'} only. Other properties use the ${orgName} default.`
              : `Editing ${orgName} defaults. Properties without custom overrides inherit these rules.`}
          </p>
          {scopePropertyId && (
            <button
              type="button"
              onClick={() => requestScopeChange('')}
              className="self-start text-xs font-semibold text-[#006A62] hover:underline cursor-pointer"
            >
              Edit organisation default
            </button>
          )}
        </div>
      </section>

      {/* B) Read-Only Hostelzzz Booking Rules */}
      <section className="flex flex-col gap-2">
        <h2 className="font-heading text-sm font-semibold text-[#06281F] inline-flex items-center gap-1.5">
          <Lock className="w-4 h-4 text-[#52655F]" />
          Hostelzzz booking rules
        </h2>
        <div className="bg-[#F8FAF9] rounded-2xl border border-[#DEE5E1] p-4 flex flex-col gap-2.5 text-xs text-[#06281F]">
          {[
            'Instant bed holds last 3 hours (8 AM – 9 PM IST) and expire automatically',
            'Rent, advance, and security deposits are settled directly between owner and resident',
            'Hostelzzz does not collect customer rent, advance, or deposit payments',
          ].map((rule) => (
            <div key={rule} className="flex items-start gap-2">
              <Check className="w-4 h-4 text-[#006A62] shrink-0 mt-0.5" />
              <span>{rule}</span>
            </div>
          ))}
          <p className="text-[11px] text-[#52655F] pt-2 border-t border-[#DEE5E1]">
            Set by Hostelzzz for all marketplace listings.
          </p>
        </div>
      </section>

      {/* C) Reservations & Move-out */}
      <section className="bg-white rounded-2xl border border-[#DEE5E1] p-4 flex flex-col gap-4">
        <h2 className="font-heading text-base font-semibold text-[#06281F]">
          Reservations &amp; move-out
        </h2>

        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-sm font-medium text-[#06281F]">Allow hold extension</p>
            <p className="text-xs text-[#52655F]">Extend a reserved bed&apos;s hold up to 24 hours</p>
          </div>
          <SettingSwitch
            label="Allow hold extension"
            checked={draft.allowHoldExtension}
            onToggle={() => patch({ allowHoldExtension: !draft.allowHoldExtension })}
          />
        </div>

        <hr className="border-[#DEE5E1]" />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-medium text-[#06281F]">Checkout notice period</p>
            <p className="text-xs text-[#52655F]">Allowed range: 0–90 days</p>
          </div>
          <NumberStepper
            label="checkout notice period"
            value={draft.noticePeriodDays}
            min={0}
            max={90}
            unit="days"
            onChange={(v) => patch({ noticePeriodDays: v })}
          />
        </div>
      </section>

      {/* D) Rent & Billing */}
      <section className="bg-white rounded-2xl border border-[#DEE5E1] p-4 flex flex-col gap-4">
        <h2 className="font-heading text-base font-semibold text-[#06281F]">Rent &amp; billing</h2>

        <label className="flex flex-col gap-1">
          <span className="text-sm font-medium text-[#06281F]">Rent invoice day</span>
          <select
            value={draft.rentInvoiceDay ?? 1}
            onChange={(e) => patch({ rentInvoiceDay: Number(e.target.value) })}
            className="w-full h-11 rounded-xl border border-[#DEE5E1] bg-white px-3 text-sm tabular-nums"
          >
            {[1, 2, 3, 5, 7, 10, 15, 28].map((day) => (
              <option key={day} value={day}>
                Day {day} of every month
              </option>
            ))}
          </select>
        </label>

        <hr className="border-[#DEE5E1]" />

        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-[#06281F]">Rent reminders</p>
              <p className="text-xs text-[#52655F]">Send automatic payment nudges</p>
            </div>
            <SettingSwitch
              label="Rent reminders"
              checked={draft.rentRemindersEnabled}
              onToggle={() => patch({ rentRemindersEnabled: !draft.rentRemindersEnabled })}
            />
          </div>
          {draft.rentRemindersEnabled && (
            <div className="bg-[#F8FAF9] rounded-xl border border-[#DEE5E1] p-3 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#06281F]">Remind before due</span>
              <NumberStepper
                label="remind days"
                value={draft.remindDaysBeforeDue}
                min={1}
                max={7}
                unit="days"
                onChange={(v) => patch({ remindDaysBeforeDue: v })}
              />
            </div>
          )}
        </div>

        <hr className="border-[#DEE5E1]" />

        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-[#06281F]">Late fee</p>
              <p className="text-xs text-[#52655F]">Charge a daily fee after grace days</p>
            </div>
            <SettingSwitch
              label="Late fee"
              checked={draft.lateFeeEnabled}
              onToggle={() => patch({ lateFeeEnabled: !draft.lateFeeEnabled })}
            />
          </div>
          {draft.lateFeeEnabled && (
            <div className="grid grid-cols-2 gap-3">
              <label className="flex flex-col gap-1 text-xs">
                <span className="text-[#52655F]">₹ per day</span>
                <input
                  type="number"
                  min={0}
                  value={Math.round((draft.dailyLateFeePaise || 0) / 100)}
                  onChange={(e) =>
                    patch({ dailyLateFeePaise: Math.max(0, Number(e.target.value || 0) * 100) })
                  }
                  className="h-11 rounded-xl border border-[#DEE5E1] px-3 text-sm tabular-nums"
                />
              </label>
              <label className="flex flex-col gap-1 text-xs">
                <span className="text-[#52655F]">Grace days</span>
                <input
                  type="number"
                  min={0}
                  max={15}
                  value={draft.lateFeeGraceDays ?? 3}
                  onChange={(e) =>
                    patch({ lateFeeGraceDays: Math.min(15, Math.max(0, Number(e.target.value || 0))) })
                  }
                  className="h-11 rounded-xl border border-[#DEE5E1] px-3 text-sm tabular-nums"
                />
              </label>
            </div>
          )}
        </div>
      </section>

      {/* E) Meals */}
      <section className="bg-white rounded-2xl border border-[#DEE5E1] p-4 flex flex-col gap-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-heading text-base font-semibold text-[#06281F]">Meals</h2>
          <OwnerStatusBadge tone="mint">Elite</OwnerStatusBadge>
        </div>
        <label className="flex flex-col gap-1">
          <span className="text-sm font-medium text-[#06281F]">RSVP cut-off time</span>
          <select
            value={draft.mealCutoffTime || '19:00'}
            onChange={(e) => patch({ mealCutoffTime: e.target.value })}
            className="w-full h-11 rounded-xl border border-[#DEE5E1] bg-white px-3 text-sm tabular-nums"
          >
            {[
              { v: '17:00', l: '5:00 PM' },
              { v: '18:00', l: '6:00 PM' },
              { v: '19:00', l: '7:00 PM' },
              { v: '20:00', l: '8:00 PM' },
              { v: '21:00', l: '9:00 PM' },
            ].map((o) => (
              <option key={o.v} value={o.v}>
                {o.l}
              </option>
            ))}
          </select>
        </label>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-medium text-[#06281F]">Extra meals buffer</p>
            <p className="text-xs text-[#52655F]">Cooked beyond RSVP count</p>
          </div>
          <NumberStepper
            label="extra meals buffer"
            value={draft.mealGracePortions}
            min={0}
            max={50}
            unit="plates"
            onChange={(v) => patch({ mealGracePortions: v })}
          />
        </div>
      </section>

      {/* F) Complaints SLA */}
      <section className="bg-white rounded-2xl border border-[#DEE5E1] p-4 flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-heading text-base font-semibold text-[#06281F]">Complaints</h2>
          <OwnerStatusBadge tone="mint">Elite</OwnerStatusBadge>
        </div>
        <p className="text-xs text-[#52655F]">Response target by priority</p>
        {[
          { key: 'HIGH', label: 'High', tone: 'error', min: 4, max: 72 },
          { key: 'MEDIUM', label: 'Medium', tone: 'warning', min: 8, max: 120 },
          { key: 'LOW', label: 'Low', tone: 'neutral', min: 12, max: 168 },
        ].map((p) => (
          <div
            key={p.key}
            className="flex items-center justify-between gap-3 py-1.5 border-t first:border-t-0 border-[#DEE5E1]"
          >
            <OwnerStatusBadge tone={p.tone}>{p.label}</OwnerStatusBadge>
            <NumberStepper
              label={`${p.label} SLA hours`}
              value={draft.complaintSlaHours?.[p.key] ?? 24}
              min={p.min}
              max={p.max}
              step={4}
              unit="h"
              onChange={(v) =>
                patch({
                  complaintSlaHours: { ...(draft.complaintSlaHours || {}), [p.key]: v },
                })
              }
            />
          </div>
        ))}
      </section>

      {/* Sticky Save Bar */}
      <div className="sticky bottom-[calc(5.25rem+env(safe-area-inset-bottom,0px))] md:bottom-4 z-20 bg-white rounded-2xl border border-[#DEE5E1] p-3 flex items-center gap-3">
        <button
          type="button"
          disabled={!dirty || saveMut.isPending}
          onClick={() => {
            setDraft(settingsQ.data?.settings || draft);
            setDirty(false);
          }}
          className="min-h-[46px] px-4 rounded-xl text-sm font-medium text-[#06281F] hover:bg-[#F8FAF9] disabled:opacity-40 cursor-pointer"
        >
          Discard
        </button>
        <button
          type="button"
          disabled={!dirty || saveMut.isPending}
          onClick={() =>
            saveMut.mutate({
              propertyId: scopePropertyId || null,
              settings: draft,
            })
          }
          className={`flex-1 min-h-[46px] rounded-xl text-sm font-medium transition-colors ${
            dirty
              ? 'bg-[#006A62] hover:bg-[#005142] text-white cursor-pointer'
              : 'bg-[#DEE5E1] text-[#52655F] cursor-not-allowed'
          }`}
        >
          {saveMut.isPending ? 'Saving...' : 'Save changes'}
        </button>
      </div>

      {/* Discard Changes Dialog */}
      <OwnerConfirmDialog
        open={pendingScope !== null}
        onClose={() => setPendingScope(null)}
        title="Discard unsaved changes?"
        message="You have unsaved rule changes in the current scope."
        confirmLabel="Discard"
        destructive
        onConfirm={() => {
          const next = pendingScope;
          setPendingScope(null);
          setDirty(false);
          setScopePropertyId(next);
        }}
      />
    </div>
  );
}
