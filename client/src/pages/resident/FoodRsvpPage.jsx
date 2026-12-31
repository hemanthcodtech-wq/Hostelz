import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Bell,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  HeartHandshake,
  HelpCircle,
  Leaf,
  Lock,
  Moon,
  Sun,
  Sunrise,
  Utensils,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { useTranslation } from 'react-i18next';
import { residentService } from '../../services/resident.service';
import { PageSkeleton } from '../../components/common/StateFeedback';
import { getErrorMessage } from '../../utils/format';

function buildWeekDays(weekOffset = 0) {
  const now = new Date();
  const todayIso = now.toISOString().slice(0, 10);
  const start = new Date(now);
  const dayOfWeek = (start.getDay() + 6) % 7; // Monday = 0
  start.setDate(start.getDate() - dayOfWeek + weekOffset * 7);
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    const iso = d.toISOString().slice(0, 10);
    return {
      iso,
      day: d.toLocaleDateString('en-US', { weekday: 'short' }).toUpperCase(),
      date: String(d.getDate()).padStart(2, '0'),
      full: d.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' }),
      monthLabel: d.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }),
      isToday: iso === todayIso,
    };
  });
}

const MEAL_META = {
  BREAKFAST: { label: 'Breakfast', icon: Sunrise },
  LUNCH: { label: 'Lunch', icon: Sun },
  DINNER: { label: 'Dinner', icon: Moon },
};

export default function FoodRsvpPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [weekOffset, setWeekOffset] = useState(0);
  const [selectedIso, setSelectedIso] = useState(() => new Date().toISOString().slice(0, 10));
  const [mealFilter, setMealFilter] = useState('ALL');
  const weekDays = buildWeekDays(weekOffset);
  const stayQ = useQuery({ queryKey: ['my-stay'], queryFn: residentService.getMyStay, staleTime: 60000 });
  const q = useQuery({
    queryKey: ['resident', 'food-menu', selectedIso],
    queryFn: () => residentService.getFoodMenus(selectedIso),
  });

  const rsvpMut = useMutation({
    mutationFn: (payload) => residentService.submitMealRsvp(payload),
    onSuccess: () => {
      toast.success('Meal RSVP updated!');
      queryClient.invalidateQueries({ queryKey: ['resident', 'food-menu'] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  if (q.isLoading || stayQ.isLoading) {
    return (
      <div className="max-w-4xl mx-auto p-4">
        <PageSkeleton rows={4} />
      </div>
    );
  }

  const isEliteLocked =
    stayQ.data?.activeStayDetails?.eliteEnabled === false ||
    q.error?.response?.data?.code === 'ELITE_PLAN_REQUIRED';

  if (isEliteLocked) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-10">
        <div className="bg-white border border-[#DEE5E1] rounded-3xl p-8 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-[#E6F7F2] text-[#006A62] flex items-center justify-center mx-auto">
            <Lock className="w-6 h-6" />
          </div>
          <h1 className="font-heading text-xl font-semibold text-[#06281F]">
            Food menu &amp; RSVP requires Elite
          </h1>
          <p className="text-sm text-[#52655F] max-w-md mx-auto">
            {stayQ.data?.activeStayDetails?.myStayLockedMessage ||
              'Daily food menus and meal RSVP are available only for hostels on the Elite plan.'}
          </p>
          <Link
            to="/my-stay"
            className="inline-flex items-center justify-center min-h-11 px-5 rounded-full bg-[#006A62] text-white text-sm font-semibold hover:bg-[#06281F] transition"
          >
            Back to My Stay
          </Link>
        </div>
      </div>
    );
  }

  const menus = q.data?.menus || [];
  const propertyName = stayQ.data?.activeStayDetails?.property?.name || 'My Stay Dining';
  const filteredMenus = mealFilter === 'ALL' ? menus : menus.filter((m) => m.mealType === mealFilter);
  const activeDayMeta = weekDays.find((d) => d.iso === selectedIso) || {
    full: new Date(`${selectedIso}T00:00:00`).toLocaleDateString('en-IN', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    }),
  };

  const yesCount = menus.filter((m) => m.myRsvp === 'YES').length;
  const noRespCount = menus.filter((m) => !m.myRsvp).length;

  return (
    <div className="bg-white md:bg-[#F3FFF9] min-h-full">
      {/* 1. SIGNATURE PREMIUM DINING HEADER */}
      <header className="relative overflow-hidden bg-[#06281F] text-white pt-4 pb-6 md:pt-7 md:pb-8 rounded-b-[28px] md:rounded-b-none">
        <div className="relative z-10 max-w-[1280px] mx-auto px-4 md:px-6 lg:px-8 space-y-5">
          {/* Top Navigation Row */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => navigate('/my-stay')}
                aria-label="Go back to My Stay"
                className="w-11 h-11 rounded-full bg-[#16362C] border border-[#2D4D42] flex items-center justify-center text-white shrink-0 hover:bg-[#003732] transition cursor-pointer"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              <div className="min-w-0">
                <h1 className="font-headline text-lg font-semibold text-white leading-tight">Food &amp; Dining</h1>
                <p className="text-xs text-[#ABCEC0]">{propertyName}</p>
              </div>
            </div>

            <Link
              to="/notifications"
              aria-label="Notifications"
              className="relative w-11 h-11 rounded-full bg-[#16362C] border border-[#2D4D42] flex items-center justify-center text-white shrink-0 hover:bg-[#003732] transition md:hidden"
            >
              <Bell className="w-5 h-5" />
              <span className="absolute top-2.5 right-2.5 w-2 h-2 rounded-full bg-[#02D8B4]" />
            </Link>
          </div>

          {/* Editorial Headline + Compact Dining Illustration */}
          <div className="flex items-center justify-between gap-4 pt-1">
            <div className="space-y-1.5 min-w-0 flex-1">
              <span className="text-[11px] font-medium uppercase tracking-wider text-[#02D8B4] block">
                {t('stay.foodEyebrow')}
              </span>
              <h2 className="font-headline text-2xl sm:text-3xl font-semibold text-white leading-tight">
                {t('stay.goodFood')}{' '}
                <span className="block sm:inline text-[#02D8B4]">{t('stay.betterDays')}</span>
              </h2>
              <p className="text-xs sm:text-sm text-[#ABCEC0] max-w-md">
                {t('stay.foodSubtitle')}
              </p>
            </div>

            <div className="shrink-0 w-24 h-24 rounded-2xl bg-[#16362C] border border-[#2D4D42] flex items-center justify-center" aria-hidden="true">
              <svg className="w-20 h-20" viewBox="0 0 88 88" fill="none">
                <path d="M35 20C33.5 17 36.5 14 35 11" stroke="#02D8B4" strokeWidth="1.8" strokeLinecap="round" />
                <path d="M44 18C42.5 15 45.5 12 44 9" stroke="#E6F7F2" strokeWidth="1.8" strokeLinecap="round" strokeOpacity="0.7" />
                <path d="M53 20C51.5 17 54.5 14 53 11" stroke="#02D8B4" strokeWidth="1.8" strokeLinecap="round" />
                <path d="M16 30V41C16 43.2 17.8 45 20 45V68" stroke="#E6F7F2" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M20 30V45" stroke="#E6F7F2" strokeWidth="1.8" strokeLinecap="round" />
                <path d="M24 30V41C24 43.2 22.2 45 20 45" stroke="#E6F7F2" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                <circle cx="44" cy="49" r="18" fill="#06281F" stroke="#008B80" strokeWidth="2" />
                <circle cx="44" cy="49" r="12.5" stroke="#02D8B4" strokeWidth="1.5" strokeDasharray="3 3" />
                <circle cx="44" cy="49" r="5" fill="#008B80" fillOpacity="0.35" />
                <ellipse cx="68" cy="36" rx="3.5" ry="6" stroke="#E6F7F2" strokeWidth="1.8" />
                <path d="M68 42V68" stroke="#E6F7F2" strokeWidth="1.8" strokeLinecap="round" />
              </svg>
            </div>
          </div>
        </div>
      </header>

      {/* MAIN CONTENT */}
      <div className="max-w-[1280px] mx-auto px-4 md:px-6 lg:px-8 pt-5 pb-12 space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* LEFT / TOP: Calendar + Summary + Waste Awareness */}
          <div className="lg:col-span-4 space-y-5 lg:sticky lg:top-20">
            {/* 2. Weekly Meal Calendar */}
            <section className="bg-white border border-[#DEE5E1] rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-headline text-base sm:text-lg font-semibold text-[#06281F]">Your meal calendar</h2>
                <button
                  type="button"
                  onClick={() => {
                    setWeekOffset(0);
                    setSelectedIso(new Date().toISOString().slice(0, 10));
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#E6F7F2] border border-[#D2E7DF] px-3 py-1.5 text-xs font-medium text-[#006A62] hover:bg-[#F3FFF9] transition cursor-pointer"
                >
                  <Calendar className="w-3.5 h-3.5" />
                  <span>Today</span>
                </button>
              </div>

              <div className="flex items-center justify-between gap-2 text-xs text-[#52655F]">
                <span>{weekDays[0].monthLabel}</span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    aria-label="Previous week"
                    onClick={() => setWeekOffset((w) => w - 1)}
                    className="w-8 h-8 rounded-full bg-[#F3FFF9] border border-[#DEE5E1] flex items-center justify-center text-[#06281F] hover:bg-[#E6F7F2] cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="Next week"
                    onClick={() => setWeekOffset((w) => w + 1)}
                    className="w-8 h-8 rounded-full bg-[#F3FFF9] border border-[#DEE5E1] flex items-center justify-center text-[#06281F] hover:bg-[#E6F7F2] cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-7 gap-1" role="tablist" aria-label="Select meal date">
                {weekDays.map((d) => {
                  const active = selectedIso === d.iso;
                  return (
                    <button
                      key={d.iso}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setSelectedIso(d.iso)}
                      className={`min-h-14 rounded-xl py-2 px-1 flex flex-col items-center justify-center gap-0.5 transition cursor-pointer ${
                        active
                          ? 'bg-[#06281F] text-white'
                          : d.isToday
                            ? 'bg-white border border-[#008B80] text-[#06281F] hover:bg-[#F3FFF9]'
                            : 'bg-white border border-[#DEE5E1] text-[#06281F] hover:bg-[#F3FFF9]'
                      }`}
                    >
                      <span className={`text-[10px] font-medium ${active ? 'text-white' : d.isToday ? 'text-[#006A62]' : 'text-[#52655F]'}`}>
                        {d.day}
                      </span>
                      <span className={`font-headline text-sm font-semibold tabular-nums ${active ? 'text-[#02D8B4]' : 'text-[#06281F]'}`}>
                        {d.date}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* 3. Meal Planning Summary */}
            <section className="bg-[#E6F7F2] border border-[#D2E7DF] rounded-2xl p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-[11px] font-medium uppercase tracking-wider text-[#006A62] block">
                    YOUR MEAL PLAN
                  </span>
                  <h2 className="font-headline text-lg font-semibold text-[#06281F]">{activeDayMeta.full}</h2>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div className="bg-white border border-[#D2E7DF] rounded-xl p-3 space-y-1">
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-headline text-lg font-semibold text-[#06281F] tabular-nums">{menus.length}</span>
                    <Utensils className="w-4 h-4 text-[#006A62]" />
                  </div>
                  <span className="text-[11px] text-[#52655F] block leading-tight">Meals listed</span>
                </div>

                <div className="bg-white border border-[#D2E7DF] rounded-xl p-3 space-y-1">
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-headline text-lg font-semibold text-[#06281F] tabular-nums">{yesCount}</span>
                    <CheckCircle2 className="w-4 h-4 text-[#006B58]" />
                  </div>
                  <span className="text-[11px] text-[#52655F] block leading-tight">Attending</span>
                </div>

                <div className="bg-white border border-[#D2E7DF] rounded-xl p-3 space-y-1">
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-headline text-lg font-semibold text-[#06281F] tabular-nums">{noRespCount}</span>
                    <HelpCircle className="w-4 h-4 text-[#52655F]" />
                  </div>
                  <span className="text-[11px] text-[#52655F] block leading-tight">No response</span>
                </div>
              </div>

              <div className="border-t border-[#D2E7DF] pt-2.5 flex items-center gap-2 text-xs text-[#52655F]">
                <Clock className="w-4 h-4 shrink-0" />
                <span>Mark your response before kitchen cutoff.</span>
              </div>
            </section>

            {/* 6. Food-Waste Awareness Card */}
            <section className="hidden lg:flex bg-[#E6F7F2] border border-[#D2E7DF] rounded-2xl p-4 items-start gap-3">
              <span className="w-10 h-10 rounded-xl bg-white border border-[#D2E7DF] text-[#006A62] flex items-center justify-center shrink-0">
                <Leaf className="w-5 h-5" />
              </span>
              <div className="space-y-1">
                <span className="text-[10px] font-medium uppercase tracking-wider text-[#006A62] block">
                  SMALL CHOICES. BIG DIFFERENCE.
                </span>
                <h3 className="font-headline text-sm font-semibold text-[#06281F]">Good food shouldn&apos;t go to waste.</h3>
                <p className="text-xs text-[#52655F]">
                  Marking your meal attendance helps the kitchen plan portions and prepare food efficiently.
                </p>
              </div>
            </section>
          </div>

          {/* RIGHT / MAIN: Filters + Meal Cards */}
          <div className="lg:col-span-8 space-y-5">
            {/* 4. Meal Type Filter Pills */}
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5" role="group" aria-label="Meal type filters">
              {[
                { key: 'ALL', label: 'All meals', icon: Utensils },
                { key: 'BREAKFAST', label: 'Breakfast', icon: Sunrise },
                { key: 'LUNCH', label: 'Lunch', icon: Sun },
                { key: 'DINNER', label: 'Dinner', icon: Moon },
              ].map((f) => {
                const Icon = f.icon;
                const active = mealFilter === f.key;
                return (
                  <button
                    key={f.key}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setMealFilter(f.key)}
                    className={`shrink-0 min-h-10 rounded-full px-4 py-2 inline-flex items-center gap-1.5 text-xs font-medium transition cursor-pointer ${
                      active
                        ? 'bg-[#06281F] text-white'
                        : 'bg-white border border-[#DEE5E1] text-[#06281F] hover:bg-[#F3FFF9]'
                    }`}
                  >
                    <Icon className={`w-4 h-4 ${active ? 'text-[#02D8B4]' : 'text-[#006A62]'}`} />
                    <span>{f.label}</span>
                  </button>
                );
              })}
            </div>

            {/* 5. Daily Menu Section */}
            <section className="space-y-4">
              <div>
                <h2 className="font-headline text-xl font-semibold text-[#06281F]">On the menu</h2>
                <p className="text-xs text-[#52655F]">{activeDayMeta.full}, 2026</p>
              </div>

              {filteredMenus.length === 0 ? (
                <div className="bg-white border border-[#DEE5E1] rounded-2xl p-8 flex flex-col items-center text-center gap-2">
                  <span className="w-12 h-12 rounded-full bg-[#F3FFF9] border border-[#DEE5E1] text-[#52655F] flex items-center justify-center">
                    <Utensils className="w-5 h-5" />
                  </span>
                  <h3 className="font-headline text-base font-semibold text-[#06281F]">Menu not published yet</h3>
                  <p className="text-xs text-[#52655F] max-w-xs">
                    The kitchen has not published a meal schedule for this filter yet. Check back soon.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4">
                  {filteredMenus.map((m) => {
                    const meta = MEAL_META[m.mealType] || { label: m.mealType, icon: Utensils };
                    const Icon = meta.icon;
                    const myRsvp = m.myRsvp;
                    return (
                      <article
                        key={m._id}
                        className="bg-white border border-[#DEE5E1] rounded-2xl p-4 sm:p-5 flex flex-col gap-4"
                      >
                        {/* Header Row */}
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-3 min-w-0">
                            <span className="w-11 h-11 rounded-xl bg-[#E6F7F2] text-[#006A62] flex items-center justify-center shrink-0">
                              <Icon className="w-5 h-5" />
                            </span>
                            <div className="min-w-0">
                              <h3 className="font-headline text-lg font-semibold text-[#06281F]">{meta.label}</h3>
                              <div className="flex items-center gap-1 text-xs text-[#52655F] tabular-nums">
                                <Clock className="w-3.5 h-3.5" />
                                <span>{m.startTime} – {m.endTime}</span>
                              </div>
                            </div>
                          </div>

                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium shrink-0 border ${
                              myRsvp === 'YES'
                                ? 'bg-[#E6F7F2] border-[#D2E7DF] text-[#006A62]'
                                : myRsvp === 'MAYBE'
                                  ? 'bg-[#FEF3C7]/60 border-[#B45309]/30 text-[#B45309]'
                                  : myRsvp === 'NO'
                                    ? 'bg-[#F3FFF9] border-[#DEE5E1] text-[#B42318]'
                                    : 'bg-[#F3FFF9] border-[#DEE5E1] text-[#52655F]'
                            }`}
                          >
                            {myRsvp === 'YES' ? (
                              <CheckCircle2 className="w-3.5 h-3.5" />
                            ) : myRsvp === 'MAYBE' ? (
                              <HelpCircle className="w-3.5 h-3.5" />
                            ) : myRsvp === 'NO' ? (
                              <XCircle className="w-3.5 h-3.5" />
                            ) : (
                              <HelpCircle className="w-3.5 h-3.5" />
                            )}
                            <span>{myRsvp || 'No response'}</span>
                          </span>
                        </div>

                        {/* Menu Items */}
                        <div className="flex flex-wrap gap-1.5">
                          {m.items?.map((item, idx) => (
                            <span
                              key={idx}
                              className="rounded-full bg-[#E6F7F2] border border-[#D2E7DF] px-3 py-1.5 text-xs text-[#06281F]"
                            >
                              {item}
                            </span>
                          ))}
                        </div>

                        {/* Reusable 3-Card Meal RSVP Selector */}
                        <div className="border-t border-[#DEE5E1] pt-3.5 space-y-2.5">
                          <div className="flex items-start justify-between gap-2 flex-wrap">
                            <div>
                              <span className="block font-headline text-xs sm:text-sm font-semibold text-[#06281F]">
                                Will you be joining us?
                              </span>
                              <span className="block text-xs text-[#52655F]">
                                {m.isCutoffPassed
                                  ? 'RSVP closed for this meal'
                                  : `Cutoff: ${new Date(m.rsvpCutoffAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`}
                              </span>
                            </div>
                            {m.isCutoffPassed && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-[#F3FFF9] border border-[#DEE5E1] px-2.5 py-1 text-[11px] font-medium text-[#52655F]">
                                <Lock className="w-3 h-3" /> RSVP closed
                              </span>
                            )}
                          </div>

                          <div className="grid grid-cols-3 gap-2">
                            {[
                              { key: 'YES', title: 'Yes', sub: "I'll be there.", icon: CheckCircle2 },
                              { key: 'MAYBE', title: 'Maybe', sub: 'Not sure yet.', icon: HelpCircle },
                              { key: 'NO', title: 'No', sub: 'Skipping meal.', icon: XCircle },
                            ].map((opt) => {
                              const OptIcon = opt.icon;
                              const active = myRsvp === opt.key;
                              return (
                                <button
                                  key={opt.key}
                                  type="button"
                                  disabled={m.isCutoffPassed || rsvpMut.isPending}
                                  onClick={() => rsvpMut.mutate({ foodMenuId: m._id, response: opt.key })}
                                  className={`rounded-xl p-2.5 sm:p-3 flex flex-col items-center text-center gap-1 border transition ${
                                    active
                                      ? opt.key === 'YES'
                                        ? 'bg-[#E6F7F2] border-[#008B80] text-[#06281F]'
                                        : opt.key === 'MAYBE'
                                          ? 'bg-[#FEF3C7]/60 border-[#B45309] text-[#06281F]'
                                          : 'bg-[#FEE2E2]/40 border-[#B42318] text-[#06281F]'
                                      : 'bg-[#F3FFF9] border-[#DEE5E1] text-[#52655F] hover:bg-[#E6F7F2]'
                                  } ${m.isCutoffPassed ? 'opacity-65 cursor-not-allowed' : 'cursor-pointer'}`}
                                >
                                  <OptIcon
                                    className={`w-5 h-5 ${
                                      active
                                        ? opt.key === 'YES'
                                          ? 'text-[#006A62]'
                                          : opt.key === 'MAYBE'
                                            ? 'text-[#B45309]'
                                            : 'text-[#B42318]'
                                        : 'text-[#52655F]'
                                    }`}
                                  />
                                  <span className={`font-headline text-xs font-semibold ${active ? 'text-[#06281F]' : 'text-[#52655F]'}`}>
                                    {opt.title}
                                  </span>
                                  <span className="text-[10px] text-[#52655F] leading-tight hidden sm:block">
                                    {opt.sub}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Mobile Food-Waste Awareness Card */}
            <section className="lg:hidden bg-[#E6F7F2] border border-[#D2E7DF] rounded-2xl p-4 flex items-start gap-3">
              <span className="w-10 h-10 rounded-xl bg-white border border-[#D2E7DF] text-[#006A62] flex items-center justify-center shrink-0">
                <Leaf className="w-5 h-5" />
              </span>
              <div className="space-y-1">
                <span className="text-[10px] font-medium uppercase tracking-wider text-[#006A62] block">
                  SMALL CHOICES. BIG DIFFERENCE.
                </span>
                <h3 className="font-headline text-sm font-semibold text-[#06281F]">Good food shouldn&apos;t go to waste.</h3>
                <p className="text-xs text-[#52655F]">
                  Marking your meal attendance helps the kitchen plan portions and prepare food efficiently.
                </p>
              </div>
            </section>
          </div>
        </div>

        {/* 7. Brand Footer */}
        <footer className="pt-4 pb-2 flex flex-col items-center text-center gap-1.5">
          <span className="w-10 h-10 rounded-full bg-[#E6F7F2] text-[#006A62] flex items-center justify-center">
            <HeartHandshake className="w-5 h-5" />
          </span>
          <span className="font-headline text-sm font-semibold text-[#06281F]">
            Good meals. Great memories. <span className="text-[#006A62]">A place to belong.</span>
          </span>
        </footer>
      </div>
    </div>
  );
}
