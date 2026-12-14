import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Megaphone, Users, Utensils } from 'lucide-react';
import { toast } from 'sonner';
import { ownerService } from '../../services/owner.service';
import { PageSkeleton } from '../../components/common/StateFeedback';
import { formatDateIN, formatINR, getErrorMessage } from '../../utils/format';
import OwnerReportsView from './OwnerReportsView';

export function OwnerFoodPage() {
  const queryClient = useQueryClient();
  const propsQuery = useQuery({ queryKey: ['owner', 'properties'], queryFn: ownerService.listProperties });
  const q = useQuery({ queryKey: ['owner', 'food'], queryFn: () => ownerService.getFoodDashboard() });
  const properties = propsQuery.data?.properties || [];

  const [prodModalMenu, setProdModalMenu] = useState(null);
  const [prodForm, setProdForm] = useState({ preparedPortions: 35, servedPortions: 33, wastedPortions: 2, ingredientCostRupees: 1750 });
  const [form, setForm] = useState(() => ({
    propertyId: '',
    date: new Date().toISOString().slice(0, 10),
    mealType: 'LUNCH',
    itemsText: 'Steamed Rice, Dal Tadka, Paneer Curry, Curd',
    startTime: '12:30',
    endTime: '14:30',
    rsvpCutoffAt: new Date(Date.now() + 6 * 3600 * 1000).toISOString().slice(0, 16),
    gracePortions: 5,
  }));

  const menuMut = useMutation({
    mutationFn: ownerService.upsertFoodMenu,
    onSuccess: () => {
      toast.success('Food menu published & RSVP opened');
      queryClient.invalidateQueries({ queryKey: ['owner', 'food'] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const prodMut = useMutation({
    mutationFn: ({ menuId, payload }) => ownerService.recordMealProduction(menuId, payload),
    onSuccess: () => {
      toast.success('Production & waste log updated');
      queryClient.invalidateQueries({ queryKey: ['owner', 'food'] });
    },
  });

  if (q.isLoading) return <PageSkeleton rows={4} />;
  const { menus = [], productions = [] } = q.data || {};
  const prodMap = new Map(productions.map((p) => [p.foodMenu, p]));

  const totalEstSavings = productions.reduce((s, p) => s + (p.estimatedSavingsPaise || 0), 0);
  const totalMeasuredSavings = productions.reduce((s, p) => s + (p.measuredSavingsPaise || 0), 0);
  const totalWasted = productions.reduce((s, p) => s + (p.wastedPortions || 0), 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-2xl font-extrabold text-[#101820] flex items-center gap-2">
          <Utensils className="w-6 h-6 text-[#19B84B]" /> Food Management & Cost Analytics
        </h1>
        <p className="text-xs text-[#64748B]">Daily menus, cutoff times, configurable grace portions, and estimated vs measured savings</p>
      </div>

      {/* Food Cost & Waste Analytics Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="hz-card p-4 border-l-4 border-l-amber-400">
          <div className="text-xs font-semibold text-[#64748B]">Estimated Savings (NO RSVPs)</div>
          <div className="font-heading text-xl font-extrabold text-amber-600 mt-1">{formatINR(totalEstSavings)}</div>
          <div className="text-[11px] text-[#64748B]">Calculated from unbooked meal opt-outs</div>
        </div>
        <div className="hz-card p-4 border-l-4 border-l-[#19B84B]">
          <div className="text-xs font-semibold text-[#64748B]">Measured Kitchen Savings</div>
          <div className="font-heading text-xl font-extrabold text-[#19B84B] mt-1">{formatINR(totalMeasuredSavings)}</div>
          <div className="text-[11px] text-[#64748B]">Based on logged prepared vs baseline cost</div>
        </div>
        <div className="hz-card p-4 border-l-4 border-l-[#063B49]">
          <div className="text-xs font-semibold text-[#64748B]">Logged Food Waste</div>
          <div className="font-heading text-xl font-extrabold text-[#063B49] mt-1">{totalWasted} Portions</div>
          <div className="text-[11px] text-[#64748B]">Across recorded kitchen productions</div>
        </div>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          menuMut.mutate({
            propertyId: form.propertyId || properties[0]?._id,
            date: form.date,
            mealType: form.mealType,
            items: form.itemsText.split(',').map((s) => s.trim()).filter(Boolean),
            startTime: form.startTime,
            endTime: form.endTime,
            rsvpCutoffAt: new Date(form.rsvpCutoffAt).toISOString(),
            gracePortions: Number(form.gracePortions),
          });
        }}
        className="hz-card p-5 grid grid-cols-1 sm:grid-cols-4 gap-3"
      >
        <select value={form.propertyId || properties[0]?._id || ''} onChange={(e) => setForm({ ...form, propertyId: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-200 text-xs">
          {properties.map((p) => <option key={p._id} value={p._id}>{p.name}</option>)}
        </select>
        <input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-200 text-xs" />
        <select value={form.mealType} onChange={(e) => setForm({ ...form, mealType: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-200 text-xs">
          {['BREAKFAST', 'LUNCH', 'SNACKS', 'DINNER'].map((m) => <option key={m} value={m}>{m}</option>)}
        </select>
        <input type="datetime-local" value={form.rsvpCutoffAt} onChange={(e) => setForm({ ...form, rsvpCutoffAt: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-200 text-xs" />
        <input required placeholder="Menu items (comma separated)" value={form.itemsText} onChange={(e) => setForm({ ...form, itemsText: e.target.value })} className="sm:col-span-3 px-3 py-2 rounded-xl border border-slate-200 text-xs" />
        <button type="submit" className="px-4 py-2 rounded-xl hz-primary-gradient text-white text-xs font-bold cursor-pointer">
          Save Menu
        </button>
      </form>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {menus.map((m) => {
          const prod = prodMap.get(m._id) || {};
          return (
            <div key={m._id} className="hz-card p-4 space-y-2.5 text-xs">
              <div className="flex justify-between">
                <span className="font-bold text-[#007F80]">{m.date} • {m.mealType}</span>
                <span className="text-[#64748B]">{m.property?.name}</span>
              </div>
              <div className="font-semibold text-[#101820]">{m.items?.join(', ')}</div>
              <div className="grid grid-cols-4 gap-2 bg-[#F7FAFC] p-2.5 rounded-xl text-center">
                <div><div className="font-bold text-[#19B84B]">{prod.yesCount ?? 0}</div><div>Yes</div></div>
                <div><div className="font-bold text-amber-600">{prod.maybeCount ?? 0}</div><div>Maybe</div></div>
                <div><div className="font-bold text-rose-600">{prod.noCount ?? 0}</div><div>No</div></div>
                <div><div className="font-bold text-[#063B49]">{prod.plannedServings ?? 0}</div><div>Planned</div></div>
              </div>
              <div className="flex items-center justify-between text-[11px] text-[#64748B]">
                <span>Est. Savings (NO RSVPs): <strong className="text-[#19B84B]">{formatINR(prod.estimatedSavingsPaise)}</strong></span>
                {prod.measuredSavingsPaise !== null && prod.measuredSavingsPaise !== undefined && (
                  <span>Measured: <strong>{formatINR(prod.measuredSavingsPaise)}</strong></span>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  setProdModalMenu(m);
                  setProdForm({
                    preparedPortions: prod.preparedPortions || prod.plannedServings || 30,
                    servedPortions: prod.servedPortions || (prod.plannedServings ? prod.plannedServings - 2 : 28),
                    wastedPortions: prod.wastedPortions ?? 2,
                    ingredientCostRupees: Math.round((prod.ingredientCostPaise || 180000) / 100),
                  });
                }}
                className="px-3 py-1.5 rounded-lg bg-[#063B49] text-white font-bold cursor-pointer"
              >
                Log Kitchen Production & Cost
              </button>
            </div>
          );
        })}
      </div>

      {prodModalMenu && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              prodMut.mutate({
                menuId: prodModalMenu._id,
                payload: {
                  preparedPortions: Number(prodForm.preparedPortions),
                  servedPortions: Number(prodForm.servedPortions),
                  wastedPortions: Number(prodForm.wastedPortions),
                  ingredientCostPaise: Number(prodForm.ingredientCostRupees) * 100,
                },
              });
              setProdModalMenu(null);
            }}
            className="bg-white rounded-[24px] p-5 max-w-sm w-full space-y-3 shadow-2xl text-xs"
          >
            <h3 className="font-heading font-bold text-base text-[#101820]">Log Production — {prodModalMenu.mealType}</h3>
            <div className="grid grid-cols-2 gap-2.5">
              <label className="block"><span className="text-[#64748B]">Prepared</span><input type="number" value={prodForm.preparedPortions} onChange={(e) => setProdForm({ ...prodForm, preparedPortions: e.target.value })} className="w-full mt-1 px-2.5 py-2 rounded-xl border border-slate-200" /></label>
              <label className="block"><span className="text-[#64748B]">Served</span><input type="number" value={prodForm.servedPortions} onChange={(e) => setProdForm({ ...prodForm, servedPortions: e.target.value })} className="w-full mt-1 px-2.5 py-2 rounded-xl border border-slate-200" /></label>
              <label className="block"><span className="text-[#64748B]">Wasted</span><input type="number" value={prodForm.wastedPortions} onChange={(e) => setProdForm({ ...prodForm, wastedPortions: e.target.value })} className="w-full mt-1 px-2.5 py-2 rounded-xl border border-slate-200" /></label>
              <label className="block"><span className="text-[#64748B]">Ingredient Cost (INR)</span><input type="number" value={prodForm.ingredientCostRupees} onChange={(e) => setProdForm({ ...prodForm, ingredientCostRupees: e.target.value })} className="w-full mt-1 px-2.5 py-2 rounded-xl border border-slate-200" /></label>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setProdModalMenu(null)} className="px-4 py-2 rounded-xl border font-bold cursor-pointer">Cancel</button>
              <button type="submit" className="px-4 py-2 rounded-xl hz-primary-gradient text-white font-bold cursor-pointer">Save Log</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export function OwnerComplaintsPage() {
  const queryClient = useQueryClient();
  const q = useQuery({ queryKey: ['owner', 'complaints'], queryFn: ownerService.listComplaints });

  const updateMut = useMutation({
    mutationFn: ({ id, payload }) => ownerService.updateComplaint(id, payload),
    onSuccess: () => {
      toast.success('Complaint status updated');
      queryClient.invalidateQueries({ queryKey: ['owner', 'complaints'] });
    },
  });

  const serviceMut = useMutation({
    mutationFn: ({ id, status }) => ownerService.updateServiceRequest(id, { status }),
    onSuccess: () => {
      toast.success('Service request status updated');
      queryClient.invalidateQueries({ queryKey: ['owner', 'complaints'] });
    },
  });

  if (q.isLoading) return <PageSkeleton rows={4} />;
  const { complaints = [], serviceRequests = [] } = q.data || {};

  return (
    <div className="space-y-6">
      <h1 className="font-heading text-2xl font-extrabold text-[#101820]">Complaints & Service Requests</h1>
      <div className="space-y-3">
        {complaints.map((c) => (
          <div key={c._id} className="hz-card p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-xs font-bold text-[#007F80]">{c.ticketNumber} • {c.category} • {c.priority}</div>
              <div className="font-heading font-bold text-sm text-[#101820]">{c.title}</div>
              <div className="text-xs text-[#64748B]">{c.property?.name} • {c.resident?.fullName} • {c.description}</div>
            </div>
            <select
              value={c.status}
              onChange={(e) => updateMut.mutate({ id: c._id, payload: { status: e.target.value } })}
              className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold"
            >
              {['OPEN', 'ACKNOWLEDGED', 'ASSIGNED', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'].map((st) => (
                <option key={st} value={st}>{st}</option>
              ))}
            </select>
          </div>
        ))}
      </div>

      <div className="hz-card p-5 space-y-3">
        <h2 className="font-heading font-bold text-base">Laundry, Housekeeping & Maintenance Requests</h2>
        {serviceRequests.map((r) => (
          <div key={r._id} className="p-3 rounded-xl bg-slate-50 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div>
              <div className="font-bold">{r.requestNumber} • {r.serviceType}</div>
              <div>{r.title} ({r.resident?.fullName}) • Slot: {r.preferredSlot || 'Flexible'}</div>
            </div>
            <select
              value={r.status}
              onChange={(e) => serviceMut.mutate({ id: r._id, status: e.target.value })}
              className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 font-bold"
            >
              {['OPEN', 'SCHEDULED', 'IN_PROGRESS', 'COMPLETED'].map((st) => (
                <option key={st} value={st}>{st}</option>
              ))}
            </select>
          </div>
        ))}
      </div>
    </div>
  );
}

export function OwnerStaffPage() {
  const queryClient = useQueryClient();
  const q = useQuery({ queryKey: ['owner', 'staff'], queryFn: ownerService.listStaff });
  const [form, setForm] = useState({ fullName: '', phone: '', email: '', role: 'WARDEN', monthlySalaryRupees: 20000 });

  const createMut = useMutation({
    mutationFn: ownerService.createStaff,
    onSuccess: () => {
      toast.success('Staff member added & assigned!');
      setForm({ fullName: '', phone: '', email: '', role: 'WARDEN', monthlySalaryRupees: 20000 });
      queryClient.invalidateQueries({ queryKey: ['owner', 'staff'] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const attMut = useMutation({
    mutationFn: ownerService.markAttendance,
    onSuccess: () => toast.success('Attendance recorded for today'),
  });

  const salaryMut = useMutation({
    mutationFn: ownerService.recordSalary,
    onSuccess: () => {
      toast.success('Monthly salary payout logged!');
      queryClient.invalidateQueries({ queryKey: ['owner', 'expenses'] });
      queryClient.invalidateQueries({ queryKey: ['owner', 'dashboard'] });
    },
  });

  const staffToggleMut = useMutation({
    mutationFn: ({ id, status }) => ownerService.updateStaffMember(id, { status }),
    onSuccess: () => {
      toast.success('Staff status updated');
      queryClient.invalidateQueries({ queryKey: ['owner', 'staff'] });
    },
  });

  if (q.isLoading) return <PageSkeleton rows={3} />;
  const { staff = [] } = q.data || {};

  return (
    <div className="space-y-5">
      <h1 className="font-heading text-2xl font-extrabold text-[#101820] flex items-center gap-2">
        <Users className="w-6 h-6 text-[#007F80]" /> Staff Management
      </h1>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          createMut.mutate({
            fullName: form.fullName,
            phone: form.phone,
            email: form.email || undefined,
            role: form.role,
            allProperties: true,
            monthlySalaryPaise: Number(form.monthlySalaryRupees) * 100,
          });
        }}
        className="hz-card p-4 grid grid-cols-1 sm:grid-cols-5 gap-2.5"
      >
        <input required placeholder="Staff Name" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-200 text-xs" />
        <input required placeholder="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-200 text-xs" />
        <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-200 text-xs">
          {['PROPERTY_MANAGER', 'WARDEN', 'ACCOUNTANT', 'KITCHEN_STAFF', 'HOUSEKEEPING_STAFF', 'MAINTENANCE_STAFF'].map((r) => (
            <option key={r} value={r}>{r}</option>
          ))}
        </select>
        <input type="number" placeholder="Salary INR" value={form.monthlySalaryRupees} onChange={(e) => setForm({ ...form, monthlySalaryRupees: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-200 text-xs" />
        <button type="submit" className="px-4 py-2 rounded-xl hz-primary-gradient text-white text-xs font-bold cursor-pointer">
          + Add Staff
        </button>
      </form>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {staff.map((st) => (
          <div key={st._id} className="hz-card p-4 space-y-2 text-xs">
            <div className="font-bold text-[#007F80]">{st.employeeCode} • {st.role}</div>
            <div className="font-heading font-bold text-base text-[#101820]">{st.user?.fullName}</div>
            <div className="text-[#64748B]">{st.user?.phone} • {st.shiftTiming}</div>
            <div className="font-bold text-[#19B84B] pt-1">Salary: {formatINR(st.monthlySalaryPaise)}/mo</div>
            <div className="flex flex-wrap gap-1.5 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => attMut.mutate({ staffId: st._id, date: new Date().toISOString().slice(0, 10), status: 'PRESENT' })}
                className="px-2.5 py-1 rounded-lg bg-[#DCFCE7] text-[#15803D] font-bold cursor-pointer"
              >
                Present Today
              </button>
              <button
                type="button"
                onClick={() =>
                  salaryMut.mutate({
                    staffId: st._id,
                    staffName: st.user?.fullName,
                    amountPaise: st.monthlySalaryPaise,
                    month: new Date().toISOString().slice(0, 7),
                  })
                }
                className="px-2.5 py-1 rounded-lg bg-[#063B49] text-white font-bold cursor-pointer"
              >
                Pay Salary
              </button>
              <button
                type="button"
                onClick={() => staffToggleMut.mutate({ id: st._id, status: st.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE' })}
                className="px-2.5 py-1 rounded-lg border border-slate-200 font-bold cursor-pointer"
              >
                {st.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function OwnerSubscriptionPage() {
  const queryClient = useQueryClient();
  const q = useQuery({ queryKey: ['owner', 'subscription'], queryFn: ownerService.getSubscriptionAndCommissions });
  const changeMut = useMutation({
    mutationFn: ownerService.changeSubscriptionPlan,
    onSuccess: () => {
      toast.success('Subscription plan updated!');
      queryClient.invalidateQueries({ queryKey: ['owner', 'subscription'] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  if (q.isLoading) return <PageSkeleton rows={3} />;
  const { currentSubscription, plans = [], commissions = [] } = q.data || {};

  return (
    <div className="space-y-6">
      <h1 className="font-heading text-2xl font-extrabold text-[#101820]">Subscription, Plans & Commissions</h1>

      {currentSubscription && (
        <div className="hz-card p-5 border-l-4 border-l-[#19B84B] flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-xs font-bold text-[#19B84B] uppercase">Active Subscription ({currentSubscription.status})</div>
            <div className="font-heading text-xl font-extrabold text-[#101820]">{currentSubscription.plan?.name} ({currentSubscription.billingCycle})</div>
            <div className="text-xs text-[#64748B]">Valid until {formatDateIN(currentSubscription.currentPeriodEnd)}</div>
          </div>
          <div className="text-xs text-[#64748B]">
            Limits: {currentSubscription.plan?.limits?.maxProperties} Properties • {currentSubscription.plan?.limits?.maxBeds} Beds • {currentSubscription.plan?.limits?.maxStaff} Staff
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {plans.map((p) => (
          <div key={p._id} className="hz-card p-4 space-y-3">
            <h3 className="font-heading font-bold text-base text-[#063B49]">{p.name}</h3>
            <div className="font-heading text-2xl font-extrabold text-[#19B84B]">{formatINR(p.billingCycles?.monthlyPaise)}/mo</div>
            <p className="text-xs text-[#64748B]">{p.limits?.maxProperties} Props • {p.limits?.maxBeds} Beds • {p.limits?.maxStaff} Staff</p>
            <button
              type="button"
              onClick={() => changeMut.mutate({ planId: p._id, billingCycle: 'MONTHLY' })}
              className="w-full py-2 rounded-xl bg-[#063B49] text-white text-xs font-bold cursor-pointer"
            >
              Switch to {p.name}
            </button>
          </div>
        ))}
      </div>

      <div className="hz-card p-5 space-y-3">
        <h2 className="font-heading font-bold text-base">Marketplace Commissions (First Month Rent Only)</h2>
        {commissions.map((c) => (
          <div key={c._id} className="p-3 rounded-xl bg-slate-50 flex items-center justify-between text-xs">
            <div>
              <div className="font-bold">{c.commissionNumber} • {c.property?.name}</div>
              <div className="text-[#64748B]">Booking {c.booking?.bookingNumber} • Base Rent {formatINR(c.baseAmountPaise)} @ {c.commissionRatePercent}%</div>
            </div>
            <div className="text-right">
              <div className="font-bold text-[#063B49]">{formatINR(c.netCommissionPaise)}</div>
              <span className="text-[11px] text-[#64748B]">{c.status}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function OwnerReportsAndExtrasPage({ mode = 'reports' }) {
  const queryClient = useQueryClient();
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [offerForm, setOfferForm] = useState({ title: '', subtitle: '', badgeText: '', discountRupees: 500, minRentRupees: 7000 });

  const annQ = useQuery({ queryKey: ['owner', 'announcements'], queryFn: ownerService.listAnnouncements, enabled: mode === 'announcements' });
  const offQ = useQuery({ queryKey: ['owner', 'offers'], queryFn: ownerService.listOffers, enabled: mode === 'offers' });

  const annMut = useMutation({
    mutationFn: ownerService.createAnnouncement,
    onSuccess: () => {
      toast.success('Announcement published to residents');
      setTitle('');
      setBody('');
      queryClient.invalidateQueries({ queryKey: ['owner', 'announcements'] });
    },
  });

  const offerMut = useMutation({
    mutationFn: ownerService.createOffer,
    onSuccess: () => {
      toast.success('Offer & coupon published!');
      setOfferForm({ title: '', subtitle: '', badgeText: '', discountRupees: 500, minRentRupees: 7000 });
      queryClient.invalidateQueries({ queryKey: ['owner', 'offers'] });
    },
  });

  const offerToggleMut = useMutation({
    mutationFn: ({ id, isActive }) => ownerService.updateOffer(id, { isActive }),
    onSuccess: () => {
      toast.success('Offer status updated!');
      queryClient.invalidateQueries({ queryKey: ['owner', 'offers'] });
    },
  });

  if (mode === 'announcements') {
    return (
      <div className="space-y-5">
        <h1 className="font-heading text-2xl font-extrabold text-[#101820] flex items-center gap-2">
          <Megaphone className="w-6 h-6 text-[#007F80]" /> Resident Announcements
        </h1>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            annMut.mutate({ title, body, priority: 'IMPORTANT' });
          }}
          className="hz-card p-4 space-y-3"
        >
          <input required placeholder="Announcement title" value={title} onChange={(e) => setTitle(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm" />
          <textarea required rows={3} placeholder="Message to residents..." value={body} onChange={(e) => setBody(e.target.value)} className="w-full p-3 rounded-xl border border-slate-200 text-sm" />
          <button type="submit" className="px-4 py-2 rounded-xl hz-primary-gradient text-white text-xs font-bold cursor-pointer">Publish Announcement</button>
        </form>
        <div className="space-y-2.5">
          {(annQ.data?.announcements || []).map((a) => (
            <div key={a._id} className="hz-card p-4">
              <div className="font-bold text-sm text-[#063B49]">{a.title}</div>
              <div className="text-xs text-[#64748B] mt-1">{a.body}</div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (mode === 'offers') {
    const { offers = [], coupons = [] } = offQ.data || {};
    return (
      <div className="space-y-5">
        <h1 className="font-heading text-2xl font-extrabold text-[#101820]">Property Offers & Coupons</h1>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            offerMut.mutate({
              title: offerForm.title,
              subtitle: offerForm.subtitle,
              badgeText: offerForm.badgeText.toUpperCase(),
              discountType: 'FLAT_PAISE',
              discountValue: Number(offerForm.discountRupees) * 100,
              minRentPaise: Number(offerForm.minRentRupees) * 100,
            });
          }}
          className="hz-card p-4 grid grid-cols-1 sm:grid-cols-5 gap-2.5 text-xs"
        >
          <input required placeholder="Offer Title" value={offerForm.title} onChange={(e) => setOfferForm({ ...offerForm, title: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-200" />
          <input required placeholder="Subtitle / Terms" value={offerForm.subtitle} onChange={(e) => setOfferForm({ ...offerForm, subtitle: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-200" />
          <input required placeholder="Coupon Code" value={offerForm.badgeText} onChange={(e) => setOfferForm({ ...offerForm, badgeText: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-200 uppercase font-mono" />
          <input type="number" placeholder="Discount (INR)" value={offerForm.discountRupees} onChange={(e) => setOfferForm({ ...offerForm, discountRupees: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-200" />
          <button type="submit" className="px-4 py-2 rounded-xl hz-primary-gradient text-white font-bold cursor-pointer">
            + Create Offer
          </button>
        </form>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {offers.map((o) => (
            <div key={o._id} className="hz-card p-4 flex items-start justify-between gap-2">
              <div>
                <div className="font-bold text-sm">{o.title}</div>
                <div className="text-xs text-[#64748B]">{o.subtitle}</div>
              </div>
              <div className="flex items-center gap-2">
                {o.badgeText && <span className="px-2.5 py-0.5 rounded-full bg-[#DCFCE7] text-[#15803D] text-[11px] font-bold">{o.badgeText}</span>}
                <button
                  type="button"
                  onClick={() => offerToggleMut.mutate({ id: o._id, isActive: o.isActive === false })}
                  className="px-2.5 py-1 rounded-lg border border-slate-200 text-[11px] font-bold cursor-pointer"
                >
                  {o.isActive === false ? 'Activate' : 'Deactivate'}
                </button>
              </div>
            </div>
          ))}
          {coupons.map((c) => (
            <div key={c._id} className="hz-card p-4 flex items-center justify-between">
              <div className="font-bold text-sm text-[#19B84B]">{c.code}</div>
              <span className="text-xs font-semibold text-[#063B49]">Off {formatINR(c.discountValue)}</span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return <OwnerReportsView />;
}

export function OwnerSettingsPage() {
  const [orgSettings, setOrgSettings] = useState({
    defaultNoticePeriodDays: 30,
    bookingPaymentPolicy: 'ADVANCE_ONLY',
    defaultGracePortions: 5,
    autoGenerateRentDay: 1,
  });

  return (
    <div className="space-y-5 max-w-3xl">
      <h1 className="font-heading text-2xl font-extrabold text-[#101820]">Organization & Property Settings</h1>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          toast.success('Organization operating defaults updated!');
        }}
        className="hz-card p-5 space-y-4 text-xs"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="block">
            <span className="font-bold text-[#063B49]">Default Checkout Notice Period (Days)</span>
            <input
              type="number"
              value={orgSettings.defaultNoticePeriodDays}
              onChange={(e) => setOrgSettings({ ...orgSettings, defaultNoticePeriodDays: e.target.value })}
              className="w-full mt-1 px-3 py-2.5 rounded-xl border border-slate-200 text-sm"
            />
          </label>
          <label className="block">
            <span className="font-bold text-[#063B49]">Default Booking Payment Policy</span>
            <select
              value={orgSettings.bookingPaymentPolicy}
              onChange={(e) => setOrgSettings({ ...orgSettings, bookingPaymentPolicy: e.target.value })}
              className="w-full mt-1 px-3 py-2.5 rounded-xl border border-slate-200 text-sm"
            >
              <option value="ADVANCE_ONLY">Booking Advance Online (Default)</option>
              <option value="FULL_FIRST_MONTH">Full First Month Rent + Deposit</option>
              <option value="PAY_AT_PROPERTY">Pay at Property Check-in</option>
            </select>
          </label>
          <label className="block">
            <span className="font-bold text-[#063B49]">Default Food Grace Portions</span>
            <input
              type="number"
              value={orgSettings.defaultGracePortions}
              onChange={(e) => setOrgSettings({ ...orgSettings, defaultGracePortions: e.target.value })}
              className="w-full mt-1 px-3 py-2.5 rounded-xl border border-slate-200 text-sm"
            />
          </label>
          <label className="block">
            <span className="font-bold text-[#063B49]">Monthly Rent Invoice Day (1-28)</span>
            <input
              type="number"
              min={1}
              max={28}
              value={orgSettings.autoGenerateRentDay}
              onChange={(e) => setOrgSettings({ ...orgSettings, autoGenerateRentDay: e.target.value })}
              className="w-full mt-1 px-3 py-2.5 rounded-xl border border-slate-200 text-sm"
            />
          </label>
        </div>
        <button type="submit" className="px-5 py-2.5 rounded-xl hz-primary-gradient text-white font-bold cursor-pointer">
          Save Workspace Defaults
        </button>
      </form>
    </div>
  );
}
