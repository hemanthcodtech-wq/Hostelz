import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowRight, Lock, Mail, Phone, User } from 'lucide-react';
import { toast } from 'sonner';
import { authService } from '../../services/auth.service';
import { useAuthStore } from '../../store/useAuthStore';
import { getErrorMessage } from '../../utils/format';
import HostelzzzLogo from '../../components/common/HostelzzzLogo';

const schema = z.object({
  fullName: z.string().min(2, 'Enter your full name'),
  email: z.string().email('Enter a valid email address'),
  phone: z.string().min(10, 'Enter a valid 10-digit mobile number'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  preferredCity: z.string().default('Hyderabad'),
});

export default function RegisterPage() {
  const navigate = useNavigate();
  const setAuth = useAuthStore((s) => s.setAuth);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { preferredCity: 'Hyderabad' },
  });

  const onSubmit = async (values) => {
    try {
      const data = await authService.registerCustomer(values);
      setAuth({ user: data.user, memberships: [], accessToken: data.accessToken });
      toast.success('Account created! Welcome to Hostelzzz.');
      navigate('/', { replace: true });
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <div className="flex-1 flex flex-col justify-center px-6 sm:px-10 py-8 max-w-md w-full mx-auto">
      <div className="lg:hidden mb-6 flex justify-center">
        <HostelzzzLogo theme="light" size="md" />
      </div>

      <div className="mb-6 text-center">
        <h1 className="font-heading text-2xl sm:text-3xl font-extrabold text-[#101820]">
          Create Account
        </h1>
        <p className="text-sm text-[#64748B] mt-1">
          Book verified hostels, PGs & co-living spaces across India.
        </p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-3.5" noValidate>
        <div>
          <div className="relative">
            <User className="w-4 h-4 text-[#19B84B] absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Full Name"
              {...register('fullName')}
              className="w-full pl-11 pr-4 py-3 rounded-[14px] border border-[#E2E8F0] bg-[#F8FAFC] text-sm"
            />
          </div>
          {errors.fullName && <p className="text-xs text-[#DC2626] mt-1">{errors.fullName.message}</p>}
        </div>

        <div>
          <div className="relative">
            <Mail className="w-4 h-4 text-[#19B84B] absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="email"
              placeholder="Email Address"
              {...register('email')}
              className="w-full pl-11 pr-4 py-3 rounded-[14px] border border-[#E2E8F0] bg-[#F8FAFC] text-sm"
            />
          </div>
          {errors.email && <p className="text-xs text-[#DC2626] mt-1">{errors.email.message}</p>}
        </div>

        <div>
          <div className="relative">
            <Phone className="w-4 h-4 text-[#19B84B] absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="tel"
              placeholder="+91 Mobile Number"
              {...register('phone')}
              className="w-full pl-11 pr-4 py-3 rounded-[14px] border border-[#E2E8F0] bg-[#F8FAFC] text-sm"
            />
          </div>
          {errors.phone && <p className="text-xs text-[#DC2626] mt-1">{errors.phone.message}</p>}
        </div>

        <div>
          <div className="relative">
            <Lock className="w-4 h-4 text-[#19B84B] absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="password"
              placeholder="Create Password (min 6 chars)"
              {...register('password')}
              className="w-full pl-11 pr-4 py-3 rounded-[14px] border border-[#E2E8F0] bg-[#F8FAFC] text-sm"
            />
          </div>
          {errors.password && <p className="text-xs text-[#DC2626] mt-1">{errors.password.message}</p>}
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full py-3.5 rounded-full hz-primary-gradient text-white font-heading font-bold text-sm shadow-lg inline-flex items-center justify-center gap-2 cursor-pointer"
        >
          {isSubmitting ? 'Creating Account...' : 'Create Account'}
          <ArrowRight className="w-4 h-4" />
        </button>
      </form>

      <div className="mt-6 text-center text-sm text-[#64748B] space-y-2">
        <div>
          Already have an account?{' '}
          <Link to="/login" className="text-[#007F80] font-bold hover:underline">
            Login
          </Link>
        </div>
        <div>
          Are you a property owner?{' '}
          <Link to="/owner/register" className="text-[#19B84B] font-bold hover:underline">
            Register Property Organization
          </Link>
        </div>
      </div>
    </div>
  );
}
