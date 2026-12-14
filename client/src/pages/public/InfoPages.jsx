import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { useQuery } from '@tanstack/react-query';
import { CheckCircle2, Building2, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { authService } from '../../services/auth.service';
import { propertyService } from '../../services/property.service';
import { formatINR, getErrorMessage } from '../../utils/format';

export function StaticInfoPage({ title, subtitle, sections }) {
  return (
    <div className="max-w-4xl mx-auto px-4 py-4 md:py-8 space-y-5">
      <div className="hidden md:block hz-header-gradient text-white rounded-[24px] p-6 sm:p-8 shadow-md">
        <h1 className="font-heading text-2xl sm:text-3xl font-extrabold">{title}</h1>
        <p className="text-sm text-white/85 mt-2">{subtitle}</p>
      </div>
      <div className="hz-card p-5 sm:p-6 space-y-5">
        {sections.map((s) => (
          <div key={s.heading} className="pb-4 border-b border-slate-100 last:border-b-0 last:pb-0">
            <h2 className="font-heading font-bold text-base sm:text-lg text-[#063B49]">{s.heading}</h2>
            <p className="text-xs sm:text-sm text-[#64748B] mt-1.5 leading-relaxed">{s.body}</p>
          </div>
        ))}
        <div className="pt-2 flex flex-wrap items-center gap-2.5">
          <Link to="/explore" className="px-4 py-2 rounded-xl hz-primary-gradient text-white text-xs font-bold">
            Explore Verified Stays
          </Link>
          <Link to="/support" className="px-4 py-2 rounded-xl border border-slate-200 text-[#063B49] text-xs font-bold hover:bg-slate-50">
            Contact Support
          </Link>
        </div>
      </div>
    </div>
  );
}

export function PartnerWithUsPage() {
  const { register, handleSubmit, reset, formState: { isSubmitting } } = useForm();
  const plansQuery = useQuery({ queryKey: ['public-plans'], queryFn: propertyService.listPlans });

  const onSubmit = async (values) => {
    try {
      const res = await authService.submitPartnerLead({
        ...values,
        propertyCount: Number(values.propertyCount || 1),
        totalBedsEstimate: Number(values.totalBedsEstimate || 20),
      });
      toast.success(res.message);
      reset();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const plans = plansQuery.data?.plans || [];

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-10">
      <div className="hz-header-gradient text-white rounded-[28px] p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-7 space-y-4">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-xs font-bold text-[#00CFC1]">
            <Building2 className="w-4 h-4" /> Hostelzzz Partner + Marketplace
          </span>
          <h1 className="font-heading text-3xl sm:text-4xl font-extrabold">
            Digitize Your Hostel, PG or Co-Living Chain
          </h1>
          <p className="text-sm text-white/85 leading-relaxed">
            Manage rooms & bed-level inventory, automate monthly rent invoices, capture meal RSVPs before cooking, track staff attendance & expenses, and receive verified bookings.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link to="/owner/register" className="px-5 py-3 rounded-xl hz-primary-gradient text-white font-bold text-sm shadow-md">
              Start 14-Day Free Trial
            </Link>
            <Link to="/owner/login" className="px-5 py-3 rounded-xl bg-white/15 text-white font-bold text-sm">
              Owner Portal Login
            </Link>
          </div>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="lg:col-span-5 bg-white text-[#101820] rounded-2xl p-5 space-y-3 shadow-xl">
          <h2 className="font-heading font-bold text-lg">Request Partner Onboarding</h2>
          <input required placeholder="Your Full Name" {...register('name')} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm" />
          <input required type="email" placeholder="Business Email" {...register('email')} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm" />
          <div className="grid grid-cols-2 gap-2">
            <input required placeholder="Phone" {...register('phone')} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm" />
            <input required placeholder="City" {...register('city')} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm" />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <input type="number" placeholder="Properties Count" {...register('propertyCount')} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm" />
            <input type="number" placeholder="Approx Total Beds" {...register('totalBedsEstimate')} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm" />
          </div>
          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full py-3 rounded-xl hz-primary-gradient text-white font-bold text-sm cursor-pointer"
          >
            {isSubmitting ? 'Submitting...' : 'Request Demo & Callback'}
          </button>
        </form>
      </div>

      {/* Partner Subscription Plans */}
      <div className="space-y-4">
        <h2 className="font-heading text-2xl font-extrabold text-center text-[#101820]">
          Transparent Subscription Plans for Property Owners
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {plans.map((plan) => (
            <div
              key={plan._id}
              className={`hz-card p-6 flex flex-col justify-between ${
                plan.isFeatured ? 'ring-2 ring-[#19B84B]' : ''
              }`}
            >
              <div>
                <div className="flex items-center justify-between">
                  <h3 className="font-heading font-bold text-lg text-[#063B49]">{plan.name}</h3>
                  {plan.isFeatured && (
                    <span className="px-2.5 py-0.5 rounded-full bg-[#DCFCE7] text-[#15803D] text-[11px] font-bold">
                      Most Popular
                    </span>
                  )}
                </div>
                <p className="text-xs text-[#64748B] mt-1">{plan.description}</p>
                <div className="mt-4 font-heading text-3xl font-extrabold text-[#101820]">
                  {formatINR(plan.billingCycles?.monthlyPaise)}
                  <span className="text-xs font-medium text-[#64748B]">/month</span>
                </div>
                <ul className="mt-4 space-y-2 text-xs text-[#101820]">
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#19B84B]" /> Up to {plan.limits?.maxProperties} Properties
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#19B84B]" /> Up to {plan.limits?.maxBeds} Beds
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#19B84B]" /> Up to {plan.limits?.maxStaff} Staff Accounts
                  </li>
                  <li className="flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-[#007F80]" /> Automated Rent, Food RSVP & Reports
                  </li>
                </ul>
              </div>
              <Link
                to="/owner/register"
                className="mt-6 block text-center py-2.5 rounded-xl bg-[#063B49] text-white font-bold text-sm hover:bg-[#007F80] transition"
              >
                Choose {plan.name}
              </Link>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
