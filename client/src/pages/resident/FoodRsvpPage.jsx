import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Clock, Utensils } from 'lucide-react';
import { toast } from 'sonner';
import { residentService } from '../../services/resident.service';
import { EmptyState, PageSkeleton } from '../../components/common/StateFeedback';
import { getErrorMessage } from '../../utils/format';

const WEEK_DAYS = [
  { day: 'Mon', date: '14' },
  { day: 'Tue', date: '15' },
  { day: 'Wed', date: '16' },
  { day: 'Thu', date: '17' },
  { day: 'Fri', date: '18' },
  { day: 'Sat', date: '19' },
  { day: 'Sun', date: '20' },
];

export default function FoodRsvpPage() {
  const queryClient = useQueryClient();
  const [selectedDay, setSelectedDay] = useState('14');
  const [mealFilter, setMealFilter] = useState('ALL');
  const q = useQuery({ queryKey: ['resident', 'food-menu'], queryFn: () => residentService.getFoodMenus() });

  const rsvpMut = useMutation({
    mutationFn: (payload) => residentService.submitMealRsvp(payload),
    onSuccess: () => {
      toast.success('Meal RSVP updated!');
      queryClient.invalidateQueries({ queryKey: ['resident', 'food-menu'] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  if (q.isLoading) return <div className="max-w-4xl mx-auto p-4"><PageSkeleton rows={4} /></div>;
  const menus = q.data?.menus || [];
  const filteredMenus = mealFilter === 'ALL' ? menus : menus.filter((m) => m.mealType === mealFilter);

  const yesCount = menus.filter((m) => m.myRsvp === 'YES').length;
  const maybeCount = menus.filter((m) => m.myRsvp === 'MAYBE').length;
  const noCount = menus.filter((m) => m.myRsvp === 'NO').length;

  return (
    <div className="max-w-5xl mx-auto px-4 py-4 md:py-6 space-y-5">
      {/* Stitch HZ-RES-035-V5 Deep Forest Header */}
      <div className="bg-[#06281F] text-white rounded-2xl p-5 space-y-4">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#02D8B4]">
            FOOD &amp; DINING
          </p>
          <h1 className="font-heading text-2xl font-semibold mt-0.5">
            Good food. <span className="text-[#02D8B4]">Better days.</span>
          </h1>
          <p className="text-xs text-[#ABCEC0] mt-1">
            Plan your meals and help reduce food waste before kitchen cutoff.
          </p>
        </div>

        {/* 7-Day Meal Calendar Strip */}
        <div className="grid grid-cols-7 gap-1.5">
          {WEEK_DAYS.map((d) => {
            const active = selectedDay === d.date;
            return (
              <button
                key={d.date}
                type="button"
                onClick={() => setSelectedDay(d.date)}
                className={`py-2 rounded-xl flex flex-col items-center text-xs transition cursor-pointer ${
                  active
                    ? 'bg-[#02D8B4] text-[#06281F] font-semibold'
                    : 'bg-[#16362C] text-[#ABCEC0] border border-[#2D4D42]'
                }`}
              >
                <span className="text-[10px]">{d.day}</span>
                <span className="font-heading text-sm mt-0.5">{d.date}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Meal Plan Summary Card */}
      <div className="bg-white rounded-2xl border border-[#D2E7DF] p-4 grid grid-cols-3 gap-3 text-center">
        <div className="p-2.5 rounded-xl bg-[#E6F7F2]">
          <div className="font-heading text-lg font-semibold text-[#006A62] tabular-nums">{yesCount}</div>
          <div className="text-[11px] text-[#52655F]">Eating (Yes)</div>
        </div>
        <div className="p-2.5 rounded-xl bg-[#FEF3C7]/60">
          <div className="font-heading text-lg font-semibold text-[#B45309] tabular-nums">{maybeCount}</div>
          <div className="text-[11px] text-[#52655F]">Maybe</div>
        </div>
        <div className="p-2.5 rounded-xl bg-[#F3FFF9] border border-[#D2E7DF]">
          <div className="font-heading text-lg font-semibold text-[#06281F] tabular-nums">{noCount}</div>
          <div className="text-[11px] text-[#52655F]">Skipping (No)</div>
        </div>
      </div>

      {/* Meal Filter Pills */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
        {[
          { key: 'ALL', label: 'All meals' },
          { key: 'BREAKFAST', label: 'Breakfast' },
          { key: 'LUNCH', label: 'Lunch' },
          { key: 'DINNER', label: 'Dinner' },
        ].map((f) => (
          <button
            key={f.key}
            type="button"
            onClick={() => setMealFilter(f.key)}
            className={`px-4 py-1.5 rounded-full text-xs font-medium border cursor-pointer whitespace-nowrap transition ${
              mealFilter === f.key
                ? 'bg-[#06281F] text-white border-[#06281F]'
                : 'bg-white text-[#06281F] border-[#D2E7DF]'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {filteredMenus.length === 0 ? (
        <EmptyState icon={Utensils} title="No food menus published yet" description="Your hostel kitchen has not posted menus for upcoming days." />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredMenus.map((m) => (
            <div key={m._id} className="bg-white rounded-2xl border border-[#D2E7DF] overflow-hidden flex flex-col">
              <div className="p-4 space-y-3 flex-1">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-[11px] font-medium text-[#006A62]">{m.date}</span>
                    <h3 className="font-heading font-semibold text-base text-[#06281F]">{m.mealType}</h3>
                  </div>
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F3FFF9] border border-[#D2E7DF] text-[11px] text-[#52655F]">
                    <Clock className="w-3 h-3 text-[#006A62]" /> {m.startTime} – {m.endTime}
                  </span>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {m.items?.map((item, idx) => (
                    <span key={idx} className="px-2.5 py-1 rounded-full bg-[#E6F7F2] text-[#06281F] text-xs font-medium">
                      {item}
                    </span>
                  ))}
                </div>
              </div>

              <div className="px-4 py-3 bg-[#F3FFF9] border-t border-[#D2E7DF] flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] text-[#52655F]">
                  {m.isCutoffPassed
                    ? 'RSVP cutoff passed'
                    : `Cutoff: ${new Date(m.rsvpCutoffAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`}
                </span>
                <div className="flex gap-1.5">
                  {['YES', 'MAYBE', 'NO'].map((choice) => {
                    const active = m.myRsvp === choice;
                    return (
                      <button
                        key={choice}
                        type="button"
                        disabled={m.isCutoffPassed || rsvpMut.isPending}
                        onClick={() => rsvpMut.mutate({ foodMenuId: m._id, response: choice })}
                        className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition cursor-pointer disabled:opacity-45 ${
                          active
                            ? choice === 'YES'
                              ? 'bg-[#006A62] text-white'
                              : choice === 'NO'
                                ? 'bg-[#B42318] text-white'
                                : 'bg-[#B45309] text-white'
                            : 'bg-white border border-[#D2E7DF] text-[#06281F] hover:bg-[#E6F7F2]'
                        }`}
                      >
                        {choice === 'YES' ? 'Yes' : choice === 'MAYBE' ? 'Maybe' : 'No'}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
