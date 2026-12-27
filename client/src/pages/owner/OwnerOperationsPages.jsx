import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Check,
  CheckCircle2,
  ChevronRight,
  Download,
  Gift,
  HelpCircle,
  Megaphone,
  Users,
  Utensils,
} from 'lucide-react';
import { toast } from 'sonner';
import { ownerService } from '../../services/owner.service';
import { useAuthStore } from '../../store/useAuthStore';
import { PageSkeleton } from '../../components/common/StateFeedback';
import { formatDateIN, formatINR, getErrorMessage } from '../../utils/format';
import { OwnerSheet, OwnerStatusBadge } from '../../components/owner/OwnerStitchUI';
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
          <Utensils className="w-6 h-6 text-[#006A62]" /> Food Management & Cost Analytics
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
        <div className="hz-card p-4 border-l-4 border-l-[#006A62]">
          <div className="text-xs font-semibold text-[#64748B]">Measured Kitchen Savings</div>
          <div className="font-heading text-xl font-extrabold text-[#006A62] mt-1">{formatINR(totalMeasuredSavings)}</div>
          <div className="text-[11px] text-[#64748B]">Based on logged prepared vs baseline cost</div>
        </div>
        <div className="hz-card p-4 border-l-4 border-l-[#06281F]">
          <div className="text-xs font-semibold text-[#64748B]">Logged Food Waste</div>
          <div className="font-heading text-xl font-extrabold text-[#06281F] mt-1">{totalWasted} Portions</div>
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
                <span className="font-bold text-[#008B80]">{m.date} • {m.mealType}</span>
                <span className="text-[#64748B]">{m.property?.name}</span>
              </div>
              <div className="font-semibold text-[#101820]">{m.items?.join(', ')}</div>
              <div className="grid grid-cols-4 gap-2 bg-[#F3FFF9] p-2.5 rounded-xl text-center">
                <div><div className="font-bold text-[#006A62]">{prod.yesCount ?? 0}</div><div>Yes</div></div>
                <div><div className="font-bold text-amber-600">{prod.maybeCount ?? 0}</div><div>Maybe</div></div>
                <div><div className="font-bold text-rose-600">{prod.noCount ?? 0}</div><div>No</div></div>
                <div><div className="font-bold text-[#06281F]">{prod.plannedServings ?? 0}</div><div>Planned</div></div>
              </div>
              <div className="flex items-center justify-between text-[11px] text-[#64748B]">
                <span>Est. Savings (NO RSVPs): <strong className="text-[#006A62]">{formatINR(prod.estimatedSavingsPaise)}</strong></span>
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
                className="px-3 py-1.5 rounded-lg bg-[#06281F] text-white font-bold cursor-pointer"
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
              <div className="text-xs font-bold text-[#008B80]">{c.ticketNumber} • {c.category} • {c.priority}</div>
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
        <Users className="w-6 h-6 text-[#008B80]" /> Staff Management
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
            <div className="font-bold text-[#008B80]">{st.employeeCode} • {st.role}</div>
            <div className="font-heading font-bold text-base text-[#101820]">{st.user?.fullName}</div>
            <div className="text-[#64748B]">{st.user?.phone} • {st.shiftTiming}</div>
            <div className="font-bold text-[#006A62] pt-1">Salary: {formatINR(st.monthlySalaryPaise)}/mo</div>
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
                className="px-2.5 py-1 rounded-lg bg-[#06281F] text-white font-bold cursor-pointer"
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

const PLAN_ENTITLEMENT_LABELS = [
  { key: 'automatedRent', label: 'Automated monthly rent invoices & reminders' },
  { key: 'foodManagement', label: 'Food menu, meal RSVP & kitchen analytics' },
  { key: 'staffManagement', label: 'Staff roster, attendance & payroll records' },
  { key: 'reportsExport', label: 'CSV & Excel financial reports export' },
  { key: 'communityChat', label: 'Resident community chat & moderation' },
  { key: 'customOffers', label: 'Custom property offers & promo coupons' },
];

function getPlanPricePaise(plan, cycle) {
  if (!plan?.billingCycles) return 0;
  if (cycle === 'ANNUAL') return plan.billingCycles.annualPaise || 0;
  if (cycle === 'QUARTERLY') return plan.billingCycles.quarterlyPaise || 0;
  return plan.billingCycles.monthlyPaise || 0;
}

function getCycleSuffix(cycle) {
  if (cycle === 'ANNUAL') return '/year';
  if (cycle === 'QUARTERLY') return '/quarter';
  return '/month';
}

export function OwnerSubscriptionPage() {
  const queryClient = useQueryClient();
  const location = useLocation();
  const isCommissionsRoute = location.pathname.startsWith('/owner/commissions');
  const { activeOrganizationId } = useAuthStore();

  const q = useQuery({
    queryKey: ['owner', 'subscription', activeOrganizationId],
    queryFn: ownerService.getSubscriptionAndCommissions,
    enabled: Boolean(activeOrganizationId),
  });
  const propsQ = useQuery({
    queryKey: ['owner', 'properties', activeOrganizationId],
    queryFn: ownerService.listProperties,
    enabled: Boolean(activeOrganizationId),
  });

  const [selectedCycle, setSelectedCycle] = useState('');
  const [confirmPlan, setConfirmPlan] = useState(null);

  const changeMut = useMutation({
    mutationFn: ownerService.changeSubscriptionPlan,
    onSuccess: () => {
      toast.success('Subscription plan updated');
      setConfirmPlan(null);
      queryClient.invalidateQueries({ queryKey: ['owner', 'subscription'] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  if (q.isLoading) return <PageSkeleton rows={3} />;
  const { currentSubscription, plans = [], invoices = [], commissions = [] } = q.data || {};
  const properties = propsQ.data?.properties || [];
  const billingCycle = selectedCycle || currentSubscription?.billingCycle || 'MONTHLY';
  const currentPlanId = currentSubscription?.plan?._id || currentSubscription?.plan;

  const commissionsCard = (
    <section
      aria-label="Marketplace commissions"
      className="bg-white rounded-2xl border border-[#DEE5E1] p-4 flex flex-col gap-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-heading text-base font-semibold text-[#06281F]">
            Marketplace commissions
          </h2>
          <p className="text-xs text-[#52655F]">
            First-month rent only — recurring monthly rent is exempt
          </p>
        </div>
        <a
          href={ownerService.getExportUrl('commissions', 'csv')}
          target="_blank"
          rel="noreferrer"
          className="min-h-[38px] px-3 rounded-xl bg-[#E6F7F2] text-[#006A62] text-xs font-medium inline-flex items-center gap-1.5"
        >
          <Download className="w-3.5 h-3.5" />
          Export CSV
        </a>
      </div>

      {commissions.length > 0 ? (
        <div className="divide-y divide-[#DEE5E1] border-t border-[#DEE5E1]">
          {commissions.map((c) => (
            <div key={c._id} className="py-3 flex items-center justify-between gap-3 text-xs">
              <div className="min-w-0">
                <div className="font-semibold text-[#06281F] truncate">
                  {c.commissionNumber} · {c.property?.name || 'Property'}
                </div>
                <div className="text-[#52655F] tabular-nums">
                  Booking {c.booking?.bookingNumber || '—'} · Base {formatINR(c.baseAmountPaise)} @{' '}
                  {c.commissionRatePercent}%
                </div>
              </div>
              <div className="text-right shrink-0 flex flex-col items-end gap-1">
                <span className="font-bold text-[#06281F] tabular-nums">
                  {formatINR(c.netCommissionPaise)}
                </span>
                <OwnerStatusBadge tone={c.status === 'SETTLED' ? 'mint' : 'warning'}>
                  {c.status}
                </OwnerStatusBadge>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-xs text-[#52655F] py-2">No marketplace commissions accrued yet.</p>
      )}
    </section>
  );

  return (
    <div className="flex flex-col gap-4 max-w-5xl">
      <div className="hidden md:block">
        <h1 className="font-heading text-2xl font-semibold text-[#06281F]">
          {isCommissionsRoute ? 'Commissions & plans' : 'Plans & subscription'}
        </h1>
        <p className="text-xs text-[#52655F] mt-0.5">
          Manage your Hostelzzz plan limits, billing history &amp; marketplace commissions
        </p>
      </div>

      {/* A) Current Plan Dark Card */}
      {currentSubscription && (
        <section className="bg-[#153D32] rounded-2xl border border-[#31574B] p-5 flex flex-col gap-3 text-white">
          <div className="flex items-start justify-between gap-3 flex-wrap">
            <div>
              <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#06281F] text-[#02D8B4] text-[11px] font-medium mb-1.5">
                Current plan · {currentSubscription.status}
              </span>
              <h2 className="font-heading text-xl font-semibold text-white">
                {currentSubscription.plan?.name || 'Active Plan'}
              </h2>
              <p className="text-xs text-[#ABCEC0] tabular-nums mt-0.5">
                {currentSubscription.plan?.limits?.maxProperties ?? '—'} properties ·{' '}
                {currentSubscription.plan?.limits?.maxBeds ?? '—'} beds ·{' '}
                {currentSubscription.plan?.limits?.maxStaff ?? '—'} staff
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs text-white tabular-nums">
            <Gift className="w-4 h-4 text-[#02D8B4] shrink-0" />
            <span>
              {currentSubscription.status === 'TRIAL' ? 'Trial period active until' : 'Valid until'}{' '}
              {formatDateIN(currentSubscription.currentPeriodEnd)}
            </span>
          </div>

          <div className="pt-3 border-t border-[#31574B] flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 font-medium text-white">
              <CheckCircle2 className="w-4 h-4 text-[#02D8B4] shrink-0" />
              {currentSubscription.autoRenew ? 'Auto-renew enabled' : 'Manual renewal'} ·{' '}
              {currentSubscription.billingCycle}
            </span>
            <span className="text-[#ABCEC0] tabular-nums">
              {formatINR(
                currentSubscription.pricePaise ||
                  getPlanPricePaise(currentSubscription.plan, currentSubscription.billingCycle)
              )}{' '}
              + GST
            </span>
          </div>
        </section>
      )}

      {isCommissionsRoute && commissionsCard}

      {/* B) Billing Cycle Toggle & Tax Note */}
      <section className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Billing cycle"
          className="bg-white rounded-xl border border-[#DEE5E1] p-1 inline-grid grid-cols-3 gap-1"
        >
          {[
            { key: 'MONTHLY', label: 'Monthly' },
            { key: 'QUARTERLY', label: 'Quarterly' },
            { key: 'ANNUAL', label: 'Annual' },
          ].map((c) => {
            const active = billingCycle === c.key;
            return (
              <button
                key={c.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedCycle(c.key)}
                className={`min-h-[38px] px-3.5 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                  active ? 'bg-[#06281F] text-white' : 'text-[#52655F] hover:text-[#06281F]'
                }`}
              >
                {c.label}
              </button>
            );
          })}
        </div>
        <p className="text-xs text-[#52655F]">Prices are in INR, excluding 18% GST.</p>
      </section>

      {/* C) Plan Cards */}
      <section aria-label="Available plans" className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {plans.map((p) => {
          const isCurrent =
            String(p._id) === String(currentPlanId) &&
            billingCycle === currentSubscription?.billingCycle;
          const pricePaise = getPlanPricePaise(p, billingCycle);
          const entitlements = PLAN_ENTITLEMENT_LABELS.filter((e) => p.entitlements?.[e.key]);

          return (
            <article
              key={p._id}
              className={`bg-white rounded-2xl p-5 flex flex-col gap-3 ${
                isCurrent
                  ? 'border-2 border-[#006A62]'
                  : 'border border-[#DEE5E1]'
              }`}
            >
              {(p.isFeatured || isCurrent) && (
                <div className="flex flex-wrap items-center gap-1.5">
                  {p.isFeatured && (
                    <span className="px-2.5 py-0.5 rounded-full bg-[#006A62] text-white text-[11px] font-medium">
                      Recommended
                    </span>
                  )}
                  {isCurrent && <OwnerStatusBadge tone="mint">Current</OwnerStatusBadge>}
                </div>
              )}

              <div>
                <h3 className="font-heading text-lg font-semibold text-[#06281F]">{p.name}</h3>
                {p.description && <p className="text-xs text-[#52655F] mt-0.5">{p.description}</p>}
              </div>

              <div className="flex items-baseline gap-1.5 tabular-nums">
                <span className="font-heading text-3xl font-semibold text-[#06281F]">
                  {formatINR(pricePaise)}
                </span>
                <span className="text-xs text-[#52655F]">{getCycleSuffix(billingCycle)}</span>
              </div>

              <p className="text-xs text-[#52655F] tabular-nums">
                Up to {p.limits?.maxProperties ?? 0} properties · {p.limits?.maxBeds ?? 0} beds ·{' '}
                {p.limits?.maxStaff ?? 0} staff
              </p>

              <ul className="flex flex-col gap-2 text-xs text-[#06281F] flex-1">
                {entitlements.map((e) => (
                  <li key={e.key} className="flex items-start gap-2">
                    <Check className="w-4 h-4 text-[#006A62] shrink-0 mt-0.5" />
                    <span>{e.label}</span>
                  </li>
                ))}
              </ul>

              {isCurrent ? (
                <button
                  type="button"
                  disabled
                  className="w-full min-h-[48px] rounded-xl bg-[#F8FAF9] border border-[#DEE5E1] text-[#52655F] text-xs font-medium mt-1 cursor-default"
                >
                  Current plan
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmPlan(p)}
                  className="w-full min-h-[48px] rounded-xl bg-white border border-[#006A62] text-[#006A62] hover:bg-[#E6F7F2] text-xs font-medium mt-1 cursor-pointer transition-colors"
                >
                  Switch to {p.name}
                </button>
              )}
            </article>
          );
        })}
      </section>

      {/* D) All Your Properties Card */}
      {properties.length > 0 && (
        <section className="bg-white rounded-2xl border border-[#DEE5E1] divide-y divide-[#DEE5E1] overflow-hidden">
          <div className="p-4">
            <h2 className="font-heading text-base font-semibold text-[#06281F]">
              All your properties
            </h2>
          </div>
          {properties.map((prop) => {
            const isLive = prop.isVerified && prop.isPublished;
            const statusLabel = isLive
              ? 'Live'
              : prop.verificationStatus === 'PENDING'
                ? 'Under review'
                : 'Draft';
            return (
              <Link
                key={prop._id}
                to="/owner/properties"
                className="p-4 flex items-center justify-between gap-2 hover:bg-[#F8FAF9] transition-colors"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[#06281F] truncate">{prop.name}</p>
                  <p className="text-xs text-[#52655F] tabular-nums">
                    {currentSubscription?.plan?.name || 'Active plan'} ·{' '}
                    {prop.totalBedsCount ?? prop.totalBeds ?? 0} beds
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <OwnerStatusBadge tone={isLive ? 'mint' : statusLabel === 'Under review' ? 'warning' : 'neutral'}>
                    {statusLabel}
                  </OwnerStatusBadge>
                  <ChevronRight className="w-4 h-4 text-[#52655F]" />
                </div>
              </Link>
            );
          })}
        </section>
      )}

      {/* E) Billing History Card */}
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
                    {inv.paidAt
                      ? `Paid ${formatDateIN(inv.paidAt)}`
                      : `Due ${formatDateIN(inv.dueDate)}`}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-bold text-[#06281F] tabular-nums">
                    {formatINR(inv.totalAmountPaise)}
                  </span>
                  <OwnerStatusBadge
                    tone={inv.status === 'PAID' ? 'mint' : inv.status === 'FAILED' ? 'error' : 'warning'}
                  >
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

      {!isCommissionsRoute && commissionsCard}

      {/* F) Help Row */}
      <Link
        to="/help"
        className="py-2 text-xs font-semibold text-[#006A62] inline-flex items-center justify-center gap-1.5 hover:underline"
      >
        <HelpCircle className="w-4 h-4" />
        Questions about plans? Contact support
      </Link>

      {/* Switch Plan Confirmation Sheet */}
      <OwnerSheet
        open={Boolean(confirmPlan)}
        onClose={() => setConfirmPlan(null)}
        title={confirmPlan ? `Switch to ${confirmPlan.name}` : 'Switch plan'}
        subtitle="Review billing cycle and limits before confirming"
        maxWidth="max-w-sm"
      >
        {confirmPlan && (() => {
          const basePaise = getPlanPricePaise(confirmPlan, billingCycle);
          const gstPaise = Math.round(basePaise * 0.18);
          return (
            <div className="flex flex-col gap-3.5 text-xs">
              <div className="bg-[#F8FAF9] rounded-xl border border-[#DEE5E1] p-3.5 flex flex-col gap-1.5 tabular-nums">
                <div className="flex justify-between">
                  <span className="text-[#52655F]">Billing cycle</span>
                  <span className="font-semibold text-[#06281F]">{billingCycle}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#52655F]">Plan price</span>
                  <span className="font-semibold text-[#06281F]">{formatINR(basePaise)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#52655F]">GST (18%)</span>
                  <span className="font-semibold text-[#06281F]">{formatINR(gstPaise)}</span>
                </div>
                <div className="flex justify-between pt-1.5 border-t border-[#DEE5E1] font-bold text-[#06281F]">
                  <span>Total invoice</span>
                  <span className="text-[#006A62]">{formatINR(basePaise + gstPaise)}</span>
                </div>
              </div>

              <p className="text-[#52655F] leading-relaxed">
                New limits: up to {confirmPlan.limits?.maxProperties ?? 0} properties,{' '}
                {confirmPlan.limits?.maxBeds ?? 0} beds, and {confirmPlan.limits?.maxStaff ?? 0}{' '}
                staff members.
              </p>

              <button
                type="button"
                disabled={changeMut.isPending}
                onClick={() =>
                  changeMut.mutate({ planId: confirmPlan._id, billingCycle })
                }
                className="w-full min-h-[48px] rounded-xl bg-[#006A62] hover:bg-[#005142] text-white text-sm font-medium cursor-pointer disabled:opacity-60"
              >
                {changeMut.isPending ? 'Updating...' : 'Confirm switch'}
              </button>
            </div>
          );
        })()}
      </OwnerSheet>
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
          <Megaphone className="w-6 h-6 text-[#008B80]" /> Resident Announcements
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
              <div className="font-bold text-sm text-[#06281F]">{a.title}</div>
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
              <div className="font-bold text-sm text-[#006A62]">{c.code}</div>
              <span className="text-xs font-semibold text-[#06281F]">Off {formatINR(c.discountValue)}</span>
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
            <span className="font-bold text-[#06281F]">Default Checkout Notice Period (Days)</span>
            <input
              type="number"
              value={orgSettings.defaultNoticePeriodDays}
              onChange={(e) => setOrgSettings({ ...orgSettings, defaultNoticePeriodDays: e.target.value })}
              className="w-full mt-1 px-3 py-2.5 rounded-xl border border-slate-200 text-sm"
            />
          </label>
          <label className="block">
            <span className="font-bold text-[#06281F]">Default Booking Payment Policy</span>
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
            <span className="font-bold text-[#06281F]">Default Food Grace Portions</span>
            <input
              type="number"
              value={orgSettings.defaultGracePortions}
              onChange={(e) => setOrgSettings({ ...orgSettings, defaultGracePortions: e.target.value })}
              className="w-full mt-1 px-3 py-2.5 rounded-xl border border-slate-200 text-sm"
            />
          </label>
          <label className="block">
            <span className="font-bold text-[#06281F]">Monthly Rent Invoice Day (1-28)</span>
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
