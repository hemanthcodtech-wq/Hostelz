import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowRight, Building2 } from 'lucide-react';
import { toast } from 'sonner';
import { authService } from '../../services/auth.service';
import { useAuthStore } from '../../store/useAuthStore';
import { getErrorMessage } from '../../utils/format';

const schema = z.object({
  fullName: z.string().min(2),
  organizationName: z.string().min(2),
  brandName: z.string().optional(),
  email: z.string().email(),
  phone: z.string().min(8),
  city: z.string().default('Hyderabad'),
  password: z.string().min(6),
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
      toast.success('Owner organization created with 14-day SaaS trial!');
      navigate('/owner/dashboard', { replace: true });
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <div className="flex-1 flex flex-col justify-center px-6 sm:px-10 py-8 max-w-md w-full mx-auto">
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

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-3">
        <input placeholder="Owner Full Name" {...register('fullName')} className="w-full px-4 py-3 rounded-[14px] border border-slate-200 text-sm" />
        {errors.fullName && <p className="text-xs text-red-600">{errors.fullName.message}</p>}

        <input placeholder="Organization / Legal Entity Name" {...register('organizationName')} className="w-full px-4 py-3 rounded-[14px] border border-slate-200 text-sm" />
        <input placeholder="Brand Name (Optional)" {...register('brandName')} className="w-full px-4 py-3 rounded-[14px] border border-slate-200 text-sm" />

        <div className="grid grid-cols-2 gap-2.5">
          <input placeholder="Business Email" type="email" {...register('email')} className="w-full px-3.5 py-3 rounded-[14px] border border-slate-200 text-sm" />
          <input placeholder="Mobile Number" {...register('phone')} className="w-full px-3.5 py-3 rounded-[14px] border border-slate-200 text-sm" />
        </div>

        <input placeholder="Primary City" {...register('city')} className="w-full px-4 py-3 rounded-[14px] border border-slate-200 text-sm" />
        <input placeholder="Password" type="password" {...register('password')} className="w-full px-4 py-3 rounded-[14px] border border-slate-200 text-sm" />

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
  );
}
