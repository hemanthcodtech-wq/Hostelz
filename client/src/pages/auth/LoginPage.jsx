import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowRight, Eye, EyeOff, Globe, Lock, Mail, ShieldCheck, Sparkles } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { useQuery } from '@tanstack/react-query';
import { authService } from '../../services/auth.service';
import { appEnv } from '../../config/env';
import { useAuthStore } from '../../store/useAuthStore';
import { getErrorMessage } from '../../utils/format';
import HostelzzzLogo from '../../components/common/HostelzzzLogo';
import StitchCustomerAuthFlow from '../../components/auth/StitchCustomerAuthFlow';

const schema = z.object({
  identifier: z.string().min(3, 'Enter your email or mobile number'),
  password: z.string().min(1, 'Password is required'),
  mfaCode: z.string().optional(),
});

export default function LoginPage({ portal = 'CUSTOMER' }) {
  if (portal === 'CUSTOMER') {
    return <StitchCustomerAuthFlow key="CUSTOMER" initialStep="email" initialRole="CUSTOMER" embedded />;
  }

  if (portal === 'OWNER') {
    return <StitchCustomerAuthFlow key="OWNER" initialStep="email" initialRole="OWNER" embedded />;
  }

  return <PortalPasswordLogin portal={portal} />;
}

function PortalPasswordLogin({ portal = 'OWNER' }) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const setAuth = useAuthStore((s) => s.setAuth);
  const [showPassword, setShowPassword] = useState(false);
  const [mfaPrompt, setMfaPrompt] = useState(false);

  const capabilitiesQuery = useQuery({
    queryKey: ['auth', 'capabilities'],
    queryFn: authService.getCapabilities,
    staleTime: 60000,
  });

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const authError = params.get('authError');
    if (authError) {
      toast.error(authError);
      params.delete('authError');
      const nextSearch = params.toString();
      navigate(`${location.pathname}${nextSearch ? `?${nextSearch}` : ''}`, { replace: true });
    }
  }, [location.pathname, location.search, navigate]);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { identifier: '', password: '', mfaCode: '' },
  });

  const redirectAfterLogin = (data) => {
    const roles = data.user?.roles || [];
    const memberships = data.memberships || [];
    const fromState = location.state?.from;
    const fromPath = fromState?.pathname
      ? `${fromState.pathname}${fromState.search || ''}${fromState.hash || ''}`
      : '';
    if (fromPath) {
      navigate(fromPath, { replace: true });
      return;
    }
    const isAdmin = roles.includes('SUPER_ADMIN') || roles.some((r) => r.startsWith('PLATFORM_'));
    const isOwner =
      memberships.length > 0 ||
      roles.some((r) =>
        [
          'OWNER',
          'PROPERTY_MANAGER',
          'WARDEN',
          'ACCOUNTANT',
          'KITCHEN_STAFF',
          'HOUSEKEEPING_STAFF',
          'MAINTENANCE_STAFF',
        ].includes(r)
      );
    if (isAdmin) {
      navigate('/admin/dashboard', { replace: true });
    } else if (isOwner) {
      navigate('/owner/dashboard', { replace: true });
    } else {
      navigate('/', { replace: true });
    }
  };

  const onSubmit = async (values) => {
    try {
      const data = await authService.login({ ...values, portal });
      if (data.mfaRequired) {
        setMfaPrompt(true);
        toast.info('Enter the 6-digit authenticator code for your Admin account.');
        return;
      }
      setAuth({
        user: data.user,
        memberships: data.memberships || [],
        accessToken: data.accessToken,
      });
      toast.success(`Welcome back, ${data.user.fullName}!`);
      redirectAfterLogin(data);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Login failed'));
    }
  };

  const handleGoogleLogin = () => {
    if (import.meta.env.VITE_STANDALONE_DEMO === 'true') {
      toast.info('Standalone UI Mode: Click one of the Demo Accounts below to sign in instantly.');
      return;
    }
    if (!capabilitiesQuery.data?.integrations?.googleOAuth) {
      toast.warning(
        import.meta.env.DEV
          ? 'Google OAuth is not configured on this server (missing GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET). Please login with email/mobile & password.'
          : 'Google sign-in is currently unavailable. Please login with your email or mobile number and password.'
      );
      return;
    }
    window.location.href = `${appEnv.apiBaseUrl}/auth/google?portal=${portal}`;
  };

  const fillDemo = (email, password) => {
    setValue('identifier', email);
    setValue('password', password);
  };

  const portalTitle =
    portal === 'ADMIN'
      ? 'Super Admin Portal'
      : portal === 'OWNER'
        ? 'Property Owner Portal'
        : t('welcomeBack');

  return (
    <div className="flex-1 flex flex-col justify-between bg-white overflow-x-hidden">
      {/* Mobile Branded Hero Header (Stitch HZ-RES-004) */}
      <div className="lg:hidden bg-[#06281F] text-white px-5 pt-5 pb-7">
        <div className="flex items-center justify-between">
          <HostelzzzLogo theme="dark" size="sm" showTagline={false} />
          <div className="relative inline-flex items-center">
            <Globe className="w-3.5 h-3.5 text-[#ABCEC0] absolute left-3 pointer-events-none" />
            <select
              aria-label="Select Language"
              value={i18n.language}
              onChange={(e) => {
                i18n.changeLanguage(e.target.value);
                localStorage.setItem('hz_lang', e.target.value);
              }}
              className="pl-8 pr-3 py-1 rounded-full bg-[#16362C] text-white text-xs font-medium border border-[#2D4D42] cursor-pointer [&>option]:text-[#06281F]"
            >
              <option value="en">EN</option>
              <option value="hi">HI</option>
              <option value="te">TE</option>
            </select>
          </div>
        </div>
        <div className="mt-5">
          <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#02D8B4]">
            {portal === 'CUSTOMER' ? "LET'S GET STARTED" : portal === 'OWNER' ? 'OWNER PORTAL' : 'ADMIN PORTAL'}
          </p>
          <h1 className="font-heading text-2xl font-semibold text-white mt-1">
            {portal === 'CUSTOMER' ? 'Your next stay starts here.' : portalTitle}
          </h1>
        </div>
      </div>

      {/* Desktop Top Controls */}
      <div className="hidden lg:flex items-center justify-between px-10 pt-8">
        <Link to="/" className="text-xs font-medium text-[#006A62] hover:underline">
          ← Explore as guest
        </Link>
        <select
          aria-label="Language"
          value={i18n.language}
          onChange={(e) => {
            i18n.changeLanguage(e.target.value);
            localStorage.setItem('hz_lang', e.target.value);
          }}
          className="px-3 py-1.5 rounded-full border border-slate-200 text-xs font-medium text-[#101820]"
        >
          <option value="en">English</option>
          <option value="hi">हिन्दी</option>
          <option value="te">తెలుగు</option>
        </select>
      </div>

      {/* Main Centered Auth Card Content */}
      <div className="px-6 sm:px-10 py-4 lg:py-8 max-w-md w-full mx-auto flex-1 flex flex-col justify-center">
        <div className="hidden lg:block text-center mb-6">
          {portal !== 'CUSTOMER' && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#E6F7F2] text-[#006A62] text-[11px] font-medium mb-2">
              <ShieldCheck className="w-3.5 h-3.5 text-[#006A62]" />
              {portal === 'OWNER' ? 'Multi-Property Management Workspace' : 'Central Governance & Monetization'}
            </span>
          )}
          <h1 className="font-heading text-2xl sm:text-3xl font-semibold text-[#06281F]">
            {portalTitle}
          </h1>
          <p className="text-sm text-[#52655F] mt-1.5 leading-relaxed">
            {portal === 'CUSTOMER' ? (
              <>
                {t('loginSubtitle')} <strong className="text-[#101820]">Hostelzzz</strong>.
              </>
            ) : portal === 'OWNER' ? (
              'Manage properties, beds, residents, rent & meals with Hostelzzz.'
            ) : (
              'Platform governance, verification, commissions & settlements.'
            )}
          </p>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-3.5" noValidate>
          <div>
            <div className="relative">
              <Mail className="w-5 h-5 text-[#006A62] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                autoComplete="username"
                placeholder="Email / Mobile Number"
                {...register('identifier')}
                className="w-full pl-12 pr-4 py-3.5 rounded-xl border border-[#D2E7DF] bg-[#F3FFF9] focus:bg-white focus:border-[#006A62] text-sm text-[#06281F] transition"
              />
            </div>
            {errors.identifier && (
              <p className="text-xs text-[#DC2626] mt-1 pl-1">{errors.identifier.message}</p>
            )}
          </div>

          <div>
            <div className="relative">
              <Lock className="w-5 h-5 text-[#006A62] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="Password"
                {...register('password')}
                className="w-full pl-12 pr-12 py-3.5 rounded-xl border border-[#D2E7DF] bg-[#F3FFF9] focus:bg-white focus:border-[#006A62] text-sm text-[#06281F] transition"
              />
              <button
                type="button"
                onClick={() => setShowPassword((s) => !s)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#101820] p-1 cursor-pointer"
              >
                {showPassword ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
              </button>
            </div>
            {errors.password && (
              <p className="text-xs text-[#DC2626] mt-1 pl-1">{errors.password.message}</p>
            )}
          </div>

          {mfaPrompt && (
            <div>
              <div className="relative">
                <ShieldCheck className="w-5 h-5 text-[#007F80] absolute left-4 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  maxLength={6}
                  placeholder="6-digit Authenticator Code"
                  {...register('mfaCode')}
                  className="w-full pl-12 pr-4 py-3.5 rounded-[14px] border border-[#007F80] bg-[#EAF9F6]/50 text-sm tracking-widest font-semibold"
                />
              </div>
            </div>
          )}

          <div className="flex items-center justify-between text-xs">
            <Link to="/verify-otp" className="text-[#64748B] hover:text-[#007F80] font-medium">
              Login with OTP
            </Link>
            <Link to="/forgot-password" className="text-[#007F80] font-semibold hover:underline">
              {t('forgotPassword')}
            </Link>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full py-3.5 rounded-full bg-[#006A62] hover:bg-[#005049] text-white font-heading font-semibold text-sm transition inline-flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
          >
            <span>{isSubmitting ? 'Signing in...' : t('loginBtn')}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        {/* Divider & Google OAuth */}
        <div className="my-5 flex items-center gap-3">
          <div className="flex-1 h-px bg-slate-200" />
          <span className="text-xs text-[#64748B]">or continue with</span>
          <div className="flex-1 h-px bg-slate-200" />
        </div>

        <button
          type="button"
          onClick={handleGoogleLogin}
          className="w-full py-3 rounded-[14px] border border-slate-200 bg-white hover:bg-slate-50 text-sm font-semibold text-[#101820] flex items-center justify-center gap-2.5 shadow-xs transition cursor-pointer"
        >
          <svg className="w-5 h-5" viewBox="0 0 24 24" aria-hidden="true">
            <path fill="#EA4335" d="M12 10.2v3.9h5.4c-.2 1.3-1.5 3.9-5.4 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.5 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12S6.8 21.5 12 21.5c6.9 0 9.1-4.8 9.1-7.3 0-.5-.1-.9-.1-1.3H12z" />
            <path fill="#34A853" d="M3.6 7.4l3.2 2.3C7.7 7.6 9.7 6 12 6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.5 14.6 2.5 12 2.5c-3.7 0-6.9 2.1-8.4 4.9z" />
            <path fill="#FBBC05" d="M12 21.5c2.5 0 4.6-.8 6.2-2.3l-2.9-2.4c-.8.5-1.9.9-3.3.9-2.5 0-4.7-1.7-5.5-4l-3.2 2.5c1.5 3 4.7 5.3 8.7 5.3z" />
            <path fill="#4285F4" d="M21.1 14.2c0-.5-.1-.9-.1-1.3H12v3.9h5.4c-.3 1.4-1.1 2.4-2.1 3l2.9 2.4c1.7-1.6 2.9-4.1 2.9-8z" />
          </svg>
          {t('continueGoogle')}
        </button>

        <div className="mt-5 text-center text-sm text-[#64748B]">
          {t('newToHostelzzz')}{' '}
          <Link
            to={portal === 'OWNER' ? '/owner/register' : '/register'}
            className="text-[#007F80] font-bold hover:underline"
          >
            {t('createAccount')}
          </Link>
        </div>

        <div className="mt-4 flex items-center justify-between text-xs text-[#52655F]">
          <Link to="/" className="font-medium text-[#006A62] hover:underline">
            Explore as guest
          </Link>
          <div className="flex items-center gap-2">
            <Link to="/login" className={portal === 'CUSTOMER' ? 'font-semibold text-[#006A62]' : 'hover:text-[#006A62]'}>
              Customer
            </Link>
            <span>•</span>
            <Link to="/owner/login" className={portal === 'OWNER' ? 'font-semibold text-[#006A62]' : 'hover:text-[#006A62]'}>
              Owner
            </Link>
            <span>•</span>
            <Link to="/admin/login" className={portal === 'ADMIN' ? 'font-semibold text-[#006A62]' : 'hover:text-[#006A62]'}>
              Admin
            </Link>
          </div>
        </div>

        {import.meta.env.VITE_SHOW_DEMO_ACCOUNTS !== 'false' && (
          <div className="mt-4 p-3 rounded-2xl bg-[#E6F7F2] border border-[#D2E7DF] space-y-2">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#06281F]">
              <Sparkles className="w-3.5 h-3.5 text-[#006A62]" />
              Demo Accounts (Click to Autofill)
            </div>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => fillDemo('customer@hostelzzz.in', 'Customer@2026')}
                className="px-2.5 py-1 rounded-lg bg-white border border-emerald-200 text-[11px] font-semibold text-[#063B49] hover:bg-emerald-50 cursor-pointer"
              >
                Customer (Aarav)
              </button>
              <button
                type="button"
                onClick={() => fillDemo('ravi.kumar@gmail.com', 'Resident@2026')}
                className="px-2.5 py-1 rounded-lg bg-white border border-emerald-200 text-[11px] font-semibold text-[#063B49] hover:bg-emerald-50 cursor-pointer"
              >
                Resident (Ravi)
              </button>
              <button
                type="button"
                onClick={() => fillDemo('owner@deccanstays.in', 'Owner@2026')}
                className="px-2.5 py-1 rounded-lg bg-white border border-emerald-200 text-[11px] font-semibold text-[#063B49] hover:bg-emerald-50 cursor-pointer"
              >
                Owner (Vikram)
              </button>
              <button
                type="button"
                onClick={() => fillDemo('superadmin@hostelzzz.in', 'Hostelzzz@Admin2026')}
                className="px-2.5 py-1 rounded-lg bg-white border border-emerald-200 text-[11px] font-semibold text-[#063B49] hover:bg-emerald-50 cursor-pointer"
              >
                Super Admin
              </button>
            </div>
            <div className="text-[10px] text-[#64748B] leading-relaxed">
              Customer: <code className="text-[#063B49] font-semibold">customer@hostelzzz.in</code> / <code className="text-[#063B49] font-semibold">Customer@2026</code>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Cityscape Mint Footer Silhouette (matching Reference Image 2) */}
      <div className="w-full overflow-hidden pointer-events-none mt-2">
        <svg viewBox="0 0 390 48" preserveAspectRatio="none" className="w-full h-11">
          <path d="M0 48 V34 Q90 22 195 36 T390 30 V48 Z" fill="#EAF9F6" />
          <rect x="45" y="18" width="28" height="30" rx="2" fill="#A7F3D0" opacity="0.6" />
          <rect x="78" y="24" width="22" height="24" rx="2" fill="#6EE7B7" opacity="0.45" />
          <rect x="270" y="14" width="38" height="34" rx="3" fill="#A7F3D0" opacity="0.6" />
          <rect x="314" y="22" width="24" height="26" rx="2" fill="#6EE7B7" opacity="0.5" />
          <circle cx="32" cy="36" r="8" fill="#4ADE80" opacity="0.6" />
          <circle cx="352" cy="34" r="10" fill="#22C55E" opacity="0.55" />
        </svg>
      </div>
    </div>
  );
}
