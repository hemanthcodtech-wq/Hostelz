import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowRight, Eye, EyeOff, Globe, Lock, Mail, ShieldCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { authService } from '../../services/auth.service';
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

function PortalPasswordLogin({ portal = 'ADMIN' }) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const setAuth = useAuthStore((s) => s.setAuth);
  const [showPassword, setShowPassword] = useState(false);
  const [mfaPrompt, setMfaPrompt] = useState(false);
  const [mfaMeta, setMfaMeta] = useState(null);
  const [authError, setAuthError] = useState('');
  const [isResendingMfa, setIsResendingMfa] = useState(false);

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
    getValues,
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
    setAuthError('');
    try {
      const data = await authService.login({ ...values, portal });
      if (data.mfaRequired) {
        setShowPassword(false);
        setMfaPrompt(true);
        setMfaMeta({
          mfaChannel: data.mfaChannel || 'TOTP',
          maskedEmail: data.maskedEmail || '',
          expiresInMinutes: data.expiresInMinutes || 10,
          devOtp: data.devOtp || '',
        });
        toast.info(
          data.mfaChannel === 'EMAIL'
            ? `Verification code sent to ${data.maskedEmail || 'your admin email'}.`
            : 'Enter the 6-digit authenticator code for your Admin account.'
        );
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
      setAuthError(getErrorMessage(err, 'Login failed'));
    }
  };

  const handleResendAdminOtp = async () => {
    setAuthError('');
    setIsResendingMfa(true);
    try {
      const vals = getValues();
      const data = await authService.login({
        identifier: vals.identifier,
        password: vals.password,
        portal,
      });
      if (data.mfaRequired) {
        setMfaMeta({
          mfaChannel: data.mfaChannel || 'EMAIL',
          maskedEmail: data.maskedEmail || '',
          expiresInMinutes: data.expiresInMinutes || 10,
          devOtp: data.devOtp || '',
        });
        setValue('mfaCode', '');
        toast.success(`New code sent to ${data.maskedEmail || 'your admin email'}.`);
      }
    } catch (err) {
      setAuthError(getErrorMessage(err, 'Could not resend verification code.'));
    } finally {
      setIsResendingMfa(false);
    }
  };

  const portalTitle = 'Super Admin Portal';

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
          <p className="font-heading text-2xl font-semibold text-white mt-1">
            {portal === 'CUSTOMER' ? 'Your next stay starts here.' : portalTitle}
          </p>
        </div>
      </div>

      {/* Desktop Top Controls */}
      <div className="hidden lg:flex items-center justify-end px-10 pt-8">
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
              'Platform governance, verification, plans & operations.'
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
                type={!mfaPrompt && showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="Password"
                {...register('password')}
                className="w-full pl-12 pr-12 py-3.5 rounded-xl border border-[#D2E7DF] bg-[#F3FFF9] focus:bg-white focus:border-[#006A62] text-sm text-[#06281F] transition"
              />
              {!mfaPrompt && (
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#101820] p-1 cursor-pointer"
                >
                  {showPassword ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                </button>
              )}
            </div>
            {errors.password && (
              <p className="text-xs text-[#DC2626] mt-1 pl-1">{errors.password.message}</p>
            )}
          </div>

          {mfaPrompt && (
            <div className="space-y-2.5 p-3.5 rounded-2xl bg-[#E6F7F2] border border-[#D2E7DF]">
              <div className="flex items-start justify-between gap-2">
                <p className="text-xs font-medium text-[#06281F]">
                  {mfaMeta?.mfaChannel === 'EMAIL'
                    ? `We sent a 6-digit code to ${mfaMeta?.maskedEmail || 'your admin email'}.`
                    : 'Enter the 6-digit code from your authenticator app.'}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setMfaPrompt(false);
                    setMfaMeta(null);
                    setValue('mfaCode', '');
                    setAuthError('');
                  }}
                  className="text-[11px] font-semibold text-[#006A62] hover:underline shrink-0 cursor-pointer"
                >
                  Change
                </button>
              </div>
              <div className="relative">
                <ShieldCheck className="w-5 h-5 text-[#006A62] absolute left-4 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  placeholder={mfaMeta?.mfaChannel === 'EMAIL' ? '6-digit Email OTP' : '6-digit Authenticator Code'}
                  {...register('mfaCode')}
                  className="w-full pl-12 pr-4 py-3 rounded-xl border border-[#006A62] bg-white text-sm tracking-widest font-semibold text-[#06281F] focus:outline-none"
                />
              </div>
              {mfaMeta?.devOtp && (
                <p className="text-[11px] text-[#5B4300] bg-[#FFF8E6] border border-[#F2D58B] rounded-lg px-2.5 py-1.5">
                  Dev/Test OTP:{' '}
                  <strong className="font-mono tracking-widest text-[#06281F]">{mfaMeta.devOtp}</strong>
                </p>
              )}
              {mfaMeta?.mfaChannel === 'EMAIL' && (
                <div className="flex items-center justify-between text-[11px] text-[#52655F]">
                  <span>Expires in {mfaMeta?.expiresInMinutes || 10} min</span>
                  <button
                    type="button"
                    disabled={isResendingMfa}
                    onClick={handleResendAdminOtp}
                    className="font-semibold text-[#006A62] hover:underline cursor-pointer disabled:opacity-50"
                  >
                    {isResendingMfa ? 'Sending...' : 'Resend code'}
                  </button>
                </div>
              )}
            </div>
          )}

          {authError && (
            <div role="alert" className="rounded-xl bg-[#FCEDEA] border border-[#F3B7B0] px-3.5 py-2.5 text-xs font-medium text-[#B42318]">
              {authError}
            </div>
          )}

          <div className="flex items-center justify-end text-xs">
            <Link to="/forgot-password" className="text-[#006A62] font-semibold hover:underline">
              {t('forgotPassword')}
            </Link>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full py-3.5 rounded-full bg-[#006A62] hover:bg-[#005049] text-white font-heading font-semibold text-sm transition inline-flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
          >
            <span>{isSubmitting ? 'Verifying...' : mfaPrompt ? 'Verify & Sign In' : t('loginBtn')}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>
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
