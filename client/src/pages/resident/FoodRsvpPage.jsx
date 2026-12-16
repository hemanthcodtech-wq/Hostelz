import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Clock, Utensils } from 'lucide-react';
import { toast } from 'sonner';
import { residentService } from '../../services/resident.service';
import { EmptyState, PageSkeleton } from '../../components/common/StateFeedback';
import { getErrorMessage } from '../../utils/format';

export default function FoodRsvpPage() {
  const queryClient = useQueryClient();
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

  return (
    <div className="max-w-5xl mx-auto px-4 py-6 space-y-5">
      <div>
        <h1 className="font-heading text-2xl font-extrabold text-[#101820]">Food Menu & Meal RSVP</h1>
        <p className="text-xs text-[#64748B] mt-1">
          Mark Yes, No, or Maybe before the kitchen cutoff time to help reduce food waste.
        </p>
      </div>

      {menus.length === 0 ? (
        <EmptyState icon={Utensils} title="No food menus published yet" description="Your hostel kitchen has not posted menus for upcoming days." />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {menus.map((m) => (
            <div key={m._id} className="hz-card p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-bold text-[#008B80]">{m.date}</span>
                  <h3 className="font-heading font-bold text-base text-[#101820]">{m.mealType}</h3>
                </div>
                <span className="inline-flex items-center gap-1 text-xs text-[#64748B]">
                  <Clock className="w-3.5 h-3.5" /> {m.startTime} – {m.endTime}
                </span>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {m.items?.map((item, idx) => (
                  <span key={idx} className="px-2.5 py-1 rounded-full bg-[#EAF9F6] text-[#06281F] text-xs font-medium">
                    {item}
                  </span>
                ))}
              </div>

              <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                <span className="text-[11px] text-[#64748B]">
                  {m.isCutoffPassed ? 'RSVP Cutoff Passed' : `Cutoff: ${new Date(m.rsvpCutoffAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`}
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
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer disabled:opacity-45 ${
                          active
                            ? choice === 'YES'
                              ? 'bg-[#006A62] text-white'
                              : choice === 'NO'
                                ? 'bg-[#DC2626] text-white'
                                : 'bg-[#F59E0B] text-white'
                            : 'bg-slate-100 text-[#101820] hover:bg-slate-200'
                        }`}
                      >
                        {choice}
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
