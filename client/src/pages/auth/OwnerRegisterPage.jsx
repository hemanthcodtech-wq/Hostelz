import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowRight, Building2 } from 'lucide-react';
import { toast } from 'sonner';
import { authService } from '../../services/auth.service';
import { useAuthStore } from '../../store/useAuthStore';
import { useAppStore } from '../../store/useAppStore';
import { getErrorMessage } from '../../utils/format';
import HostelzzzLogo from '../../components/common/HostelzzzLogo';

const schema = z.object({
  fullName: z.string().min(2, 'Enter your full name (at least 2 characters)'),
  organizationName: z.string().min(2, 'Enter your organization or legal entity name'),
  brandName: z.string().optional(),
  email: z.string().email('Enter a valid business email address'),
  phone: z.string().min(8, 'Enter a valid mobile number (at least 8 digits)'),
  city: z.string().min(2, 'Enter your primary city').default('Hyderabad'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

export default function OwnerRegisterPage() {
  const navigate = useNavigate();
  const setAuth = useAuthStore((s) => s.setAuth);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema), defaultValues: { city: 'Hyderabad' } });

  const onSubmit = async (values) => {
    try {
      const data = await authService.registerOwner(values);
      setAuth({ user: data.user, memberships: data.memberships, accessToken: data.accessToken });
      useAppStore.getState().completeOnboarding();
      toast.success('Owner organization created with 14-day Partner trial!');
      navigate('/owner/dashboard', { replace: true });
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <div className="flex-1 flex flex-col justify-between bg-white overflow-x-hidden">
      {/* Mobile Branded Hero matching Customer Auth */}
      <div className="lg:hidden relative overflow-hidden">
        <div className="relative h-48 bg-[#052D3D]">
          <img
            src="/images/building-hero.jpg"
            alt="Hostelzzz Partner Property"
            className="w-full h-full object-cover opacity-85"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#042431]/90 via-[#052D3D]/55 to-transparent" />
          <div className="absolute inset-x-0 top-6 z-10 flex justify-center">
            <HostelzzzLogo theme="dark" size="sm" showTagline showCategories />
          </div>
          <svg
            viewBox="0 0 390 38"
            preserveAspectRatio="none"
            className="absolute bottom-0 left-0 right-0 w-full h-9 pointer-events-none"
          >
            <path d="M0 18 C110 0, 250 34, 390 10 L390 38 L0 38 Z" fill="#6EE7B7" fillOpacity="0.48" />
            <path d="M0 24 C125 6, 265 34, 390 16 L390 38 L0 38 Z" fill="#FFFFFF" />
          </svg>
        </div>
      </div>

      <div className="flex-1 flex flex-col justify-center px-6 sm:px-10 py-6 max-w-md w-full mx-auto">
      <div className="text-center mb-6">
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#EAF9F6] text-[#007F80] text-xs font-bold mb-2">
          <Building2 className="w-3.5 h-3.5" />
          Hostelzzz Property Partner
        </span>
        <h1 className="font-heading text-2xl font-extrabold text-[#101820]">Register Your Hostel / PG</h1>
        <p className="text-xs text-[#64748B] mt-1">
          Includes multi-property inventory, bed bookings, rent billing & food RSVP.
        </p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-3">
        <div>
          <input placeholder="Owner Full Name" {...register('fullName')} className="w-full px-4 py-3 rounded-[14px] border border-slate-200 text-sm" />
          {errors.fullName && <p className="text-xs text-red-600 mt-1">{errors.fullName.message}</p>}
        </div>

        <div>
          <input placeholder="Organization / Legal Entity Name" {...register('organizationName')} className="w-full px-4 py-3 rounded-[14px] border border-slate-200 text-sm" />
          {errors.organizationName && <p className="text-xs text-red-600 mt-1">{errors.organizationName.message}</p>}
        </div>

        <input placeholder="Brand Name (Optional)" {...register('brandName')} className="w-full px-4 py-3 rounded-[14px] border border-slate-200 text-sm" />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div>
            <input placeholder="Business Email" type="email" {...register('email')} className="w-full px-3.5 py-3 rounded-[14px] border border-slate-200 text-sm" />
            {errors.email && <p className="text-xs text-red-600 mt-1">{errors.email.message}</p>}
          </div>
          <div>
            <input placeholder="Mobile Number" {...register('phone')} className="w-full px-3.5 py-3 rounded-[14px] border border-slate-200 text-sm" />
            {errors.phone && <p className="text-xs text-red-600 mt-1">{errors.phone.message}</p>}
          </div>
        </div>

        <div>
          <input placeholder="Primary City" {...register('city')} className="w-full px-4 py-3 rounded-[14px] border border-slate-200 text-sm" />
          {errors.city && <p className="text-xs text-red-600 mt-1">{errors.city.message}</p>}
        </div>

        <div>
          <input placeholder="Password" type="password" {...register('password')} className="w-full px-4 py-3 rounded-[14px] border border-slate-200 text-sm" />
          {errors.password && <p className="text-xs text-red-600 mt-1">{errors.password.message}</p>}
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full py-3.5 rounded-full hz-primary-gradient text-white font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
        >
          {isSubmitting ? 'Creating Organization...' : 'Start Owner Workspace'}
          <ArrowRight className="w-4 h-4" />
        </button>
      </form>

      <p className="mt-5 text-center text-sm text-[#64748B]">
        Already registered?{' '}
        <Link to="/owner/login" className="text-[#007F80] font-bold hover:underline">
          Owner Login
        </Link>
      </p>
      </div>

      <div className="w-full overflow-hidden pointer-events-none mt-2">
        <svg viewBox="0 0 390 48" preserveAspectRatio="none" className="w-full h-11">
          <path d="M0 48 V34 Q90 22 195 36 T390 30 V48 Z" fill="#EAF9F6" />
          <rect x="45" y="18" width="28" height="30" rx="2" fill="#A7F3D0" opacity="0.6" />
          <rect x="270" y="14" width="38" height="34" rx="3" fill="#A7F3D0" opacity="0.6" />
          <circle cx="32" cy="36" r="8" fill="#4ADE80" opacity="0.6" />
        </svg>
      </div>
    </div>
  );
}
