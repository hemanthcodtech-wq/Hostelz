import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowRight, Building2, CheckCircle2, Eye, EyeOff, Phone } from 'lucide-react';
import { toast } from 'sonner';
import { authService } from '../../services/auth.service';
import { useAuthStore } from '../../store/useAuthStore';
import { useAppStore } from '../../store/useAppStore';
import { getErrorMessage } from '../../utils/format';
import HostelzzzLogo from '../../components/common/HostelzzzLogo';

const schema = z.object({
  fullName: z.string().min(2, 'Enter your full name (at least 2 characters)'),
  email: z.string().email('Enter a valid email address'),
  phone: z.string().regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number'),
  city: z.string().min(2, 'Enter your city'),
  password: z
    .string()
    .min(6, 'Password must be at least 6 characters')
    .optional()
    .or(z.literal('')),
});

export default function OwnerRegisterPage() {
  const navigate = useNavigate();
  const setAuth = useAuthStore((s) => s.setAuth);
  const [showPassword, setShowPassword] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [devOtpHint, setDevOtpHint] = useState('');
  const [isSendingOtp, setIsSendingOtp] = useState(false);

  const {
    register,
    handleSubmit,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { fullName: '', email: '', phone: '', city: '', password: '' },
  });

  const handleSendPhoneOtp = async () => {
    setSubmitError('');
    const rawPhone = String(getValues('phone') || '').replace(/\D/g, '').slice(-10);
    if (!/^[6-9]\d{9}$/.test(rawPhone)) {
      setSubmitError('Enter a valid 10-digit Indian mobile number first.');
      return;
    }
    setIsSendingOtp(true);
    try {
      const res = await authService.requestOtp({
        identifier: rawPhone,
        channel: 'PHONE',
        purpose: 'VERIFY_PHONE',
      });
      setOtpSent(true);
      setDevOtpHint(res?.devOtp || '');
      if (res?.devOtp) {
        toast.info(`SMS test mode — OTP: ${res.devOtp}`, { duration: 10000 });
      } else {
        toast.success(`Verification OTP sent to +91 ${rawPhone}`);
      }
    } catch (err) {
      setSubmitError(getErrorMessage(err, 'Could not send mobile OTP.'));
    } finally {
      setIsSendingOtp(false);
    }
  };

  const onSubmit = async (values) => {
    setSubmitError('');
    if (!otpSent || otpCode.trim().length !== 6) {
      setSubmitError('Please send and enter the 6-digit mobile OTP to verify your number.');
      return;
    }
    try {
      const payload = {
        fullName: values.fullName.trim(),
        email: values.email.trim().toLowerCase(),
        phone: values.phone.replace(/\D/g, '').slice(-10),
        city: values.city.trim(),
        otpCode: otpCode.trim(),
        ...(values.password && values.password.trim().length >= 6
          ? { password: values.password.trim() }
          : {}),
      };
      const data = await authService.registerOwner(payload);
      setAuth({ user: data.user, memberships: data.memberships, accessToken: data.accessToken });
      useAppStore.getState().completeOnboarding();
      toast.success('Owner account created! First 3 months free.');
      navigate('/owner/dashboard', { replace: true });
    } catch (err) {
      setSubmitError(getErrorMessage(err, 'Could not register owner account.'));
    }
  };

  return (
    <div className="flex-1 flex flex-col justify-between bg-white overflow-x-hidden">
      {/* Mobile Branded Header */}
      <div className="lg:hidden bg-[#06281F] text-white px-5 pt-6 pb-7">
        <div className="flex justify-center">
          <HostelzzzLogo theme="dark" size="sm" showTagline={false} />
        </div>
        <div className="text-center mt-4">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#16362C] border border-[#2D4D42] text-[#02D8B4] text-[11px] font-medium">
            <Building2 className="w-3.5 h-3.5" />
            First 3 months free
          </span>
        </div>
      </div>

      <div className="flex-1 flex flex-col justify-center px-6 sm:px-10 py-6 max-w-md w-full mx-auto">
        <div className="text-center mb-6">
          <span className="hidden lg:inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#E6F7F2] text-[#006A62] text-xs font-semibold mb-2">
            <Building2 className="w-3.5 h-3.5" />
            Hostelzzz Property Partner · First 3 months free
          </span>
          <h1 className="font-heading text-2xl font-bold text-[#06281F]">Register Your Hostel / PG</h1>
          <p className="text-xs text-[#52655F] mt-1">
            List your hostel, get leads, and manage beds in one place.
          </p>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-3.5">
          <div>
            <label htmlFor="or-fullname" className="block text-xs font-semibold text-[#06281F] mb-1">
              Owner Full Name
            </label>
            <input
              id="or-fullname"
              placeholder="Your full name"
              aria-invalid={Boolean(errors.fullName)}
              {...register('fullName')}
              className="w-full px-4 py-3 rounded-xl border border-[#D2E7DF] bg-[#F3FFF9] focus:bg-white focus:border-[#006A62] text-sm text-[#06281F] focus:outline-none"
            />
            {errors.fullName && <p role="alert" className="text-xs text-[#B42318] mt-1">{errors.fullName.message}</p>}
          </div>

          <div>
            <label htmlFor="or-email" className="block text-xs font-semibold text-[#06281F] mb-1">
              Email Address
            </label>
            <input
              id="or-email"
              placeholder="you@example.com"
              type="email"
              aria-invalid={Boolean(errors.email)}
              {...register('email')}
              className="w-full px-4 py-3 rounded-xl border border-[#D2E7DF] bg-[#F3FFF9] focus:bg-white focus:border-[#006A62] text-sm text-[#06281F] focus:outline-none"
            />
            {errors.email && <p role="alert" className="text-xs text-[#B42318] mt-1">{errors.email.message}</p>}
          </div>

          <div>
            <label htmlFor="or-phone" className="block text-xs font-semibold text-[#06281F] mb-1">
              Mobile Number (OTP required)
            </label>
            <div className="flex gap-2">
              <div className="flex-1 flex items-center rounded-xl border border-[#D2E7DF] bg-[#F3FFF9] focus-within:bg-white focus-within:border-[#006A62] overflow-hidden">
                <span className="px-3 py-3 text-sm font-medium text-[#06281F] border-r border-[#D2E7DF] bg-white/70 shrink-0 inline-flex items-center gap-1">
                  <Phone className="w-3.5 h-3.5 text-[#006A62]" /> +91
                </span>
                <input
                  id="or-phone"
                  type="tel"
                  inputMode="numeric"
                  maxLength={10}
                  placeholder="9876543210"
                  aria-invalid={Boolean(errors.phone)}
                  {...register('phone')}
                  className="flex-1 px-3 py-3 text-sm text-[#06281F] bg-transparent focus:outline-none"
                />
              </div>
              <button
                type="button"
                disabled={isSendingOtp}
                onClick={handleSendPhoneOtp}
                className="px-3.5 rounded-xl bg-[#06281F] text-white text-xs font-semibold hover:bg-[#006A62] disabled:opacity-50 transition cursor-pointer shrink-0"
              >
                {isSendingOtp ? 'Sending...' : otpSent ? 'Resend' : 'Send OTP'}
              </button>
            </div>
            {errors.phone && <p role="alert" className="text-xs text-[#B42318] mt-1">{errors.phone.message}</p>}
          </div>

          {otpSent && (
            <div className="space-y-1.5">
              <label htmlFor="or-otp" className="flex items-center gap-1.5 text-xs font-semibold text-[#006A62]">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Enter 6-digit Mobile OTP
              </label>
              <input
                id="or-otp"
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="123456"
                className="w-full px-4 py-3 rounded-xl border border-[#006A62] bg-white text-center font-heading font-semibold tracking-widest text-base text-[#06281F] focus:outline-none"
              />
              {devOtpHint && (
                <p className="rounded-lg bg-[#FFF8E6] border border-[#F2D58B] px-3 py-1.5 text-[11px] text-[#5B4300]">
                  SMS test mode — Dev OTP:{' '}
                  <strong className="font-mono tracking-widest text-[#06281F]">{devOtpHint}</strong>
                </p>
              )}
            </div>
          )}

          <div>
            <label htmlFor="or-city" className="block text-xs font-semibold text-[#06281F] mb-1">
              City
            </label>
            <input
              id="or-city"
              placeholder="e.g. Visakhapatnam"
              aria-invalid={Boolean(errors.city)}
              {...register('city')}
              className="w-full px-4 py-3 rounded-xl border border-[#D2E7DF] bg-[#F3FFF9] focus:bg-white focus:border-[#006A62] text-sm text-[#06281F] focus:outline-none"
            />
            {errors.city && <p role="alert" className="text-xs text-[#B42318] mt-1">{errors.city.message}</p>}
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label htmlFor="or-password" className="block text-xs font-semibold text-[#06281F]">
                Password
              </label>
              <span className="text-[11px] text-[#52655F]">Optional (you can also use Email OTP)</span>
            </div>
            <div className="relative">
              <input
                id="or-password"
                placeholder="Create a password (optional)"
                type={showPassword ? 'text' : 'password'}
                aria-invalid={Boolean(errors.password)}
                {...register('password')}
                className="w-full pl-4 pr-11 py-3 rounded-xl border border-[#D2E7DF] bg-[#F3FFF9] focus:bg-white focus:border-[#006A62] text-sm text-[#06281F] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#52655F] hover:text-[#06281F] cursor-pointer"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            {errors.password && <p role="alert" className="text-xs text-[#B42318] mt-1">{errors.password.message}</p>}
          </div>

          {submitError && (
            <div role="alert" className="rounded-xl bg-[#FCEDEA] border border-[#F3B7B0] px-3.5 py-2.5 text-xs font-medium text-[#B42318]">
              {submitError}
            </div>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full py-3.5 rounded-full bg-[#006A62] hover:bg-[#06281F] disabled:opacity-60 text-white font-semibold text-sm inline-flex items-center justify-center gap-2 transition cursor-pointer"
          >
            {isSubmitting ? 'Creating Workspace...' : 'Start Owner Workspace'}
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        <p className="mt-5 text-center text-sm text-[#52655F]">
          Already registered?{' '}
          <Link to="/owner/login" className="text-[#006A62] font-semibold hover:underline">
            Owner Login
          </Link>
        </p>
      </div>
    </div>
  );
}
