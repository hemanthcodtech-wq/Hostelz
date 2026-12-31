import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  ArrowLeft,
  ArrowRight,
  BedDouble,
  Building2,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Compass,
  Eye,
  EyeOff,
  Globe,
  IndianRupee,
  Info,
  Loader2,
  Lock,
  Mail,
  MapPin,
  Navigation,
  Phone,
  Search,
  ShieldCheck,
  Sparkles,
  User,
  UtensilsCrossed,
} from 'lucide-react';
import { toast } from 'sonner';
import HostelzzzLogo from '../common/HostelzzzLogo';
import SimulatedMobileVerifyFlow from './SimulatedMobileVerifyFlow';
import { appEnv } from '../../config/env';
import { authService } from '../../services/auth.service';
import { mapsService } from '../../services/maps.service';
import { formatAccuracy, formatPlaceLocation, getAccurateCurrentPosition } from '../../utils/geolocation';
import { useAppStore } from '../../store/useAppStore';
import { useAuthStore } from '../../store/useAuthStore';
import { getErrorMessage } from '../../utils/format';

const LANGUAGES = [
  { code: 'en', badge: 'A', label: 'English', sub: 'English (Default)' },
  { code: 'te', badge: 'తె', label: 'తెలుగు', sub: 'Telugu' },
  { code: 'hi', badge: 'अ', label: 'हिन्दी', sub: 'Hindi' },
];

const POPULAR_CITIES = [
  { name: 'Visakhapatnam', icon: Compass },
  { name: 'Hyderabad', icon: Building2 },
  { name: 'Vijayawada', icon: MapPin },
  { name: 'Bengaluru', icon: Building2 },
  { name: 'Chennai', icon: MapPin },
  { name: 'Pune', icon: Building2 },
];

const OCCUPATIONS = ['Student', 'Working professional', 'Other'];
const OWNER_PORTAL_ROLES = [
  'OWNER',
  'PROPERTY_MANAGER',
  'WARDEN',
  'ACCOUNTANT',
  'KITCHEN_STAFF',
  'HOUSEKEEPING_STAFF',
  'MAINTENANCE_STAFF',
];
const MAX_AVATAR_BYTES = 1.5 * 1024 * 1024;

function isValidEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || '').trim());
}

/**
 * Complete Stitch HZ-RES-002-V2 -> HZ-RES-007 Auth Flow with Role Selection (Customer vs Owner)
 * Customer: Email OTP + SMTP delivery via backend API.
 * Owner: Email/Mobile + Password login via backend API (or Owner registration).
 */
export default function StitchCustomerAuthFlow({
  initialStep = 'welcome', // 'welcome' | 'language' | 'email' | 'otp' | 'profile' | 'location'
  initialRole = 'CUSTOMER', // 'CUSTOMER' | 'OWNER'
  onComplete,
  onExploreGuest,
  embedded = false, // true when rendered inside /login or /owner/login or /register
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const { i18n, t } = useTranslation();
  const { city, setCity, completeOnboarding } = useAppStore();
  const setAuth = useAuthStore((s) => s.setAuth);

  const normalizedInitialStep = initialStep === 'phone' ? 'email' : initialStep;

  const [step, setStep] = useState(normalizedInitialStep);
  const [selectedRole, setSelectedRole] = useState(initialRole);
  const [prevInitialRole, setPrevInitialRole] = useState(initialRole);
  if (prevInitialRole !== initialRole) {
    setPrevInitialRole(initialRole);
    setSelectedRole(initialRole);
  }
  const [ownerAuthMode, setOwnerAuthMode] = useState('PASSWORD'); // 'PASSWORD' | 'OTP'
  const [authError, setAuthError] = useState('');
  const [selectedLang, setSelectedLang] = useState(i18n.language || 'en');
  const [langMenuOpen, setLangMenuOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [ownerIdentifier, setOwnerIdentifier] = useState('');
  const [ownerPassword, setOwnerPassword] = useState('');
  const [showOwnerPassword, setShowOwnerPassword] = useState(false);
  const [isSigningInOwner, setIsSigningInOwner] = useState(false);
  const [phone, setPhone] = useState('');
  const [phoneOtpSent, setPhoneOtpSent] = useState(false);
  const [phoneOtpCode, setPhoneOtpCode] = useState('');
  const [phoneOtpInfo, setPhoneOtpInfo] = useState(null);
  const [isSendingPhoneOtp, setIsSendingPhoneOtp] = useState(false);
  const [isVerifyingPhoneOtp, setIsVerifyingPhoneOtp] = useState(false);
  const [pendingIsNewUser, setPendingIsNewUser] = useState(false);
  const [otpDigits, setOtpDigits] = useState(['', '', '', '', '', '']);
  const [resendSeconds, setResendSeconds] = useState(30);
  const [isSendingOtp, setIsSendingOtp] = useState(false);
  const [isVerifyingOtp, setIsVerifyingOtp] = useState(false);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [deliveryInfo, setDeliveryInfo] = useState(null);
  const [avatarPreview, setAvatarPreview] = useState('');
  const [fullName, setFullName] = useState('');
  const [occupation, setOccupation] = useState('Student');
  const [selectedCity, setSelectedCity] = useState(city || 'Visakhapatnam');
  const [citySearch, setCitySearch] = useState('');
  const [isDetectingLocation, setIsDetectingLocation] = useState(false);

  const otpRefs = useRef([]);
  const langMenuRef = useRef(null);

  useEffect(() => {
    if (!langMenuOpen) return undefined;
    const handleOutsideClick = (event) => {
      if (langMenuRef.current && !langMenuRef.current.contains(event.target)) {
        setLangMenuOpen(false);
      }
    };
    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        setLangMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [langMenuOpen]);

  const capabilitiesQuery = useQuery({
    queryKey: ['auth', 'capabilities'],
    queryFn: authService.getCapabilities,
    staleTime: 60000,
    enabled: !appEnv.standaloneDemo,
  });

  const googleOAuthEnabled = Boolean(capabilitiesQuery.data?.integrations?.googleOAuth);
  const realSmsOtpEnabled = Boolean(capabilitiesQuery.data?.integrations?.otp);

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

  useEffect(() => {
    if (step !== 'otp' || resendSeconds <= 0) return undefined;
    const t = setTimeout(() => setResendSeconds((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [step, resendSeconds]);

  const handleLanguagePick = (code) => {
    setSelectedLang(code);
    setLangMenuOpen(false);
    i18n.changeLanguage(code);
    localStorage.setItem('hz_lang', code);
  };

  const navigateOutOfAuth = (targetPath, options) => {
    completeOnboarding();
    navigate(targetPath, options);
  };

  const getFromPath = () => {
    const fromState = location.state?.from;
    return fromState?.pathname
      ? `${fromState.pathname}${fromState.search || ''}${fromState.hash || ''}`
      : '';
  };

  const handleOwnerLogin = async (e) => {
    e.preventDefault();
    setAuthError('');
    const cleanIdentifier = ownerIdentifier.trim();
    if (cleanIdentifier.length < 3) {
      setAuthError('Please enter your owner email or mobile number.');
      return;
    }
    if (!ownerPassword) {
      setAuthError('Please enter your password.');
      return;
    }

    setIsSigningInOwner(true);
    try {
      const data = await authService.login({
        identifier: cleanIdentifier,
        password: ownerPassword,
        portal: 'OWNER',
      });
      if (data.mfaRequired) {
        toast.info('Two-factor authentication is enabled for this account. Please complete MFA verification.');
        return;
      }
      const roles = data.user?.roles || [];
      const memberships = data.memberships || [];
      const hasOwnerAccess =
        roles.some((r) => OWNER_PORTAL_ROLES.includes(r)) ||
        memberships.some((m) => OWNER_PORTAL_ROLES.includes(m.role));

      if (!hasOwnerAccess) {
        setAuthError(
          'No property owner workspace found for this account. Register your property or sign in as a Customer.'
        );
        return;
      }

      setAuth({
        user: data.user,
        memberships,
        accessToken: data.accessToken,
      });
      completeOnboarding();
      toast.success(`Welcome back, ${data.user?.fullName || 'Partner'}!`);
      const fromPath = getFromPath();
      if (fromPath && fromPath.startsWith('/owner')) {
        navigate(fromPath, { replace: true });
      } else {
        navigate('/owner/dashboard', { replace: true });
      }
    } catch (err) {
      setAuthError(getErrorMessage(err, 'Owner sign-in failed.'));
    } finally {
      setIsSigningInOwner(false);
    }
  };

  const handleGuestExplore = () => {
    completeOnboarding();
    if (onExploreGuest) {
      onExploreGuest();
    } else if (onComplete) {
      onComplete();
    } else {
      navigate('/', { replace: true });
    }
  };

  const requestEmailOtp = async (cleanEmail, { isResend = false } = {}) => {
    setAuthError('');
    setIsSendingOtp(true);
    try {
      const res = await authService.requestOtp({
        identifier: cleanEmail,
        channel: 'EMAIL',
        purpose: 'LOGIN',
      });
      setDeliveryInfo({
        deliveryMode: res?.deliveryMode || (appEnv.standaloneDemo ? 'console' : 'smtp'),
        devOtp: res?.devOtp || (appEnv.standaloneDemo ? res?.otpPreview : undefined),
        expiresInMinutes: res?.expiresInMinutes || Math.ceil((res?.expiresInSeconds || 600) / 60),
      });
      setOtpDigits(['', '', '', '', '', '']);
      setResendSeconds(30);
      if (!isResend) {
        setStep('otp');
      }
      setTimeout(() => otpRefs.current[0]?.focus(), 50);

      if (res?.deliveryMode === 'smtp') {
        toast.success(`Verification code sent to ${cleanEmail}`);
      } else if (res?.devOtp) {
        toast.info(`SMTP not configured yet — Dev OTP: ${res.devOtp}`, { duration: 10000 });
      } else if (appEnv.standaloneDemo && res?.otpPreview) {
        toast.info(`Standalone demo OTP: ${res.otpPreview}`, { duration: 10000 });
      } else {
        toast.success(`Verification code sent to ${cleanEmail}`);
      }
    } catch (err) {
      setAuthError(getErrorMessage(err, 'Failed to send verification code.'));
    } finally {
      setIsSendingOtp(false);
    }
  };

  const handleSendOtp = async (e) => {
    e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    if (!isValidEmail(cleanEmail)) {
      setAuthError(t('auth.invalidEmail'));
      return;
    }
    setEmail(cleanEmail);
    await requestEmailOtp(cleanEmail);
  };

  const handleResendOtp = async () => {
    if (isSendingOtp || resendSeconds > 0) return;
    const cleanEmail = email.trim().toLowerCase();
    if (!isValidEmail(cleanEmail)) {
      setStep('email');
      return;
    }
    await requestEmailOtp(cleanEmail, { isResend: true });
  };

  const handleOtpChange = (idx, val) => {
    const digitsOnly = val.replace(/\D/g, '');
    if (digitsOnly.length > 1) {
      const next = [...otpDigits];
      for (let i = 0; i < digitsOnly.length && idx + i < 6; i += 1) {
        next[idx + i] = digitsOnly[i];
      }
      setOtpDigits(next);
      const focusIdx = Math.min(idx + digitsOnly.length - 1, 5);
      otpRefs.current[focusIdx]?.focus();
      return;
    }
    const clean = digitsOnly.slice(-1);
    const next = [...otpDigits];
    next[idx] = clean;
    setOtpDigits(next);
    if (clean && idx < 5) {
      otpRefs.current[idx + 1]?.focus();
    }
  };

  const handleOtpPaste = (e) => {
    const pasted = e.clipboardData?.getData('text')?.replace(/\D/g, '').slice(0, 6);
    if (!pasted) return;
    e.preventDefault();
    const next = ['', '', '', '', '', ''];
    for (let i = 0; i < pasted.length; i += 1) {
      next[i] = pasted[i];
    }
    setOtpDigits(next);
    otpRefs.current[Math.min(pasted.length - 1, 5)]?.focus();
  };

  const handleOtpKeyDown = (idx, e) => {
    if (e.key === 'Backspace' && !otpDigits[idx] && idx > 0) {
      otpRefs.current[idx - 1]?.focus();
    }
  };

  const finishAuthenticatedRedirect = (userObj, isNewUserFlag) => {
    if (isNewUserFlag) {
      setSelectedCity(userObj?.preferredCity || city || 'Visakhapatnam');
      toast.success('Verified! Tell us a bit about you.');
      setStep('profile');
      return;
    }

    if (userObj?.preferredCity) {
      setCity(userObj.preferredCity);
    }
    completeOnboarding();
    toast.success(`Welcome back, ${userObj?.fullName || 'there'}!`);

    const fromPath = getFromPath();
    if (selectedRole === 'OWNER') {
      if (fromPath && fromPath.startsWith('/owner')) {
        navigate(fromPath, { replace: true });
      } else {
        navigate('/owner/dashboard', { replace: true });
      }
      return;
    }

    if (fromPath && !fromPath.startsWith('/owner') && !fromPath.startsWith('/admin')) {
      navigate(fromPath, { replace: true });
    } else if (onComplete) {
      onComplete();
    } else {
      navigate('/', { replace: true });
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setAuthError('');
    const code = otpDigits.join('');
    if (code.length !== 6) {
      setAuthError('Enter the 6-digit verification code.');
      return;
    }
    const cleanEmail = email.trim().toLowerCase();
    setIsVerifyingOtp(true);
    try {
      const data = await authService.verifyOtp({
        identifier: cleanEmail,
        purpose: 'LOGIN',
        code,
        preferredLanguage: selectedLang,
        portal: selectedRole === 'OWNER' ? 'OWNER' : 'CUSTOMER',
      });

      setAuth({
        user: data.user,
        memberships: data.memberships || [],
        accessToken: data.accessToken,
      });

      if (!data.user?.isPhoneVerified && (selectedRole !== 'OWNER' || !appEnv.standaloneDemo)) {
        setPendingIsNewUser(Boolean(data.isNewUser));
        const existingDigits = String(data.user?.phone || '').replace(/\D/g, '').slice(-10);
        if (existingDigits.length === 10) setPhone(existingDigits);
        setPhoneOtpSent(false);
        setPhoneOtpCode('');
        setPhoneOtpInfo(null);
        setAuthError('');
        toast.info('Please verify your mobile number to continue.');
        setStep('phoneVerify');
        return;
      }

      finishAuthenticatedRedirect(data.user, Boolean(data.isNewUser));
    } catch (err) {
      setAuthError(getErrorMessage(err, 'Invalid or expired verification code.'));
    } finally {
      setIsVerifyingOtp(false);
    }
  };

  const handleSendPhoneOtp = async () => {
    setAuthError('');
    const digits = phone.replace(/\D/g, '').slice(-10);
    if (digits.length !== 10 || !/^[6-9]\d{9}$/.test(digits)) {
      setAuthError('Please enter a valid 10-digit Indian mobile number.');
      return;
    }
    setIsSendingPhoneOtp(true);
    try {
      const res = await authService.requestPhoneOtp(digits);
      setPhoneOtpSent(true);
      setPhoneOtpInfo(res);
      if (res?.devOtp) {
        toast.info(`Dev / Test SMS OTP: ${res.devOtp}`, { duration: 10000 });
      } else {
        toast.success(`Verification code sent to +91 ${digits}`);
      }
    } catch (err) {
      setAuthError(getErrorMessage(err, 'Could not send mobile OTP.'));
    } finally {
      setIsSendingPhoneOtp(false);
    }
  };

  const handleVerifyPhoneOtp = async (e) => {
    e.preventDefault();
    setAuthError('');
    const digits = phone.replace(/\D/g, '').slice(-10);
    const code = phoneOtpCode.replace(/\D/g, '').slice(0, 6);
    if (digits.length !== 10) {
      setAuthError('Enter your 10-digit mobile number first.');
      return;
    }
    if (code.length !== 6) {
      setAuthError('Enter the 6-digit SMS verification code.');
      return;
    }
    setIsVerifyingPhoneOtp(true);
    try {
      const res = await authService.verifyPhoneOtp({ phone: digits, code });
      const currentAuth = useAuthStore.getState();
      const updatedUser = res?.user || { ...currentAuth.user, phone: `+91${digits}`, isPhoneVerified: true };
      setAuth({
        user: updatedUser,
        memberships: currentAuth.memberships || [],
        accessToken: currentAuth.accessToken,
      });
      toast.success('Mobile number verified!');
      finishAuthenticatedRedirect(updatedUser, pendingIsNewUser);
    } catch (err) {
      setAuthError(getErrorMessage(err, 'Invalid or expired mobile OTP.'));
    } finally {
      setIsVerifyingPhoneOtp(false);
    }
  };

  const handleAvatarUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_AVATAR_BYTES) {
      toast.error('Please select an image smaller than 1.5 MB.');
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setAvatarPreview(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleProfileContinue = async (e) => {
    e.preventDefault();
    const trimmedName = fullName.trim();
    if (trimmedName.length < 2) {
      toast.error('Please enter your full name (at least 2 characters).');
      return;
    }

    const cleanPhone = phone.replace(/\D/g, '').slice(0, 10);
    if (cleanPhone.length > 0 && cleanPhone.length !== 10) {
      toast.error('Please enter a valid 10-digit mobile number or leave it blank.');
      return;
    }

    const payload = {
      fullName: trimmedName,
      occupation,
      preferredLanguage: selectedLang,
      preferredCity: selectedCity,
      ...(cleanPhone.length === 10 ? { phone: `+91${cleanPhone}` } : {}),
      ...(avatarPreview ? { avatarUrl: avatarPreview } : {}),
    };

    setIsSavingProfile(true);
    try {
      const data = await authService.updateProfile(payload);
      const currentAuth = useAuthStore.getState();
      setAuth({
        user: data?.user || { ...currentAuth.user, ...payload },
        memberships: currentAuth.memberships || [],
        accessToken: currentAuth.accessToken,
      });
      toast.success(`Welcome, ${trimmedName}!`);
      setStep('location');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not save your profile details.'));
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleFinishLocation = (chosenCity) => {
    const finalCity = chosenCity || selectedCity || 'Visakhapatnam';
    setCity(finalCity);
    completeOnboarding();
    if (useAuthStore.getState().accessToken) {
      authService.updateProfile({ preferredCity: finalCity }).catch(() => {});
    }
    if (onComplete) {
      onComplete();
    } else {
      navigate('/', { replace: true });
    }
  };

  const handleUseCurrentLocation = async () => {
    if (!('geolocation' in navigator)) {
      toast.error('Location detection is not supported by your browser.');
      return;
    }
    setIsDetectingLocation(true);
    try {
      const { lat, lng, accuracyMeters, isApproximate } = await getAccurateCurrentPosition();
      let place = null;
      try {
        place = await mapsService.reverseGeocode(lat, lng);
      } catch {
        // Keep GPS coordinates even if reverse geocoding is unavailable
      }
      const formatted = formatPlaceLocation(place);
      const detectedCity = formatted?.city || selectedCity || 'Visakhapatnam';
      setSelectedCity(detectedCity);
      if (formatted) {
        useAppStore.getState().setDetectedLocation({
          ...formatted,
          lat,
          lng,
          accuracyMeters,
          source: 'gps',
        });
      } else {
        setCity(detectedCity);
      }
      completeOnboarding();
      if (useAuthStore.getState().accessToken) {
        authService.updateProfile({ preferredCity: detectedCity }).catch(() => {});
      }
      const label = formatted?.fullAddress || detectedCity;
      if (isApproximate) {
        toast.warning(
          `Approximate device location (${formatAccuracy(accuracyMeters)}): ${label}. You can search your exact area on Explore.`
        );
      } else {
        toast.success(
          `Location detected: ${label}${accuracyMeters ? ` (${formatAccuracy(accuracyMeters)})` : ''}`
        );
      }
      const qs = new URLSearchParams({ lat: String(lat), lng: String(lng) });
      if (formatted?.shortLabel) qs.set('locLabel', formatted.shortLabel);
      if (formatted?.fullAddress) qs.set('locFull', formatted.fullAddress);
      if (accuracyMeters) qs.set('acc', String(accuracyMeters));
      if (onComplete) onComplete();
      navigate(`/explore?${qs.toString()}`, { replace: true });
    } catch {
      toast.error('Could not detect your location. Please allow browser location access or pick a city below.');
    } finally {
      setIsDetectingLocation(false);
    }
  };

  const containerClass = embedded
    ? 'flex-1 flex flex-col bg-[#06281F] min-h-dvh lg:min-h-full'
    : 'fixed inset-0 z-50 bg-[#06281F] flex flex-col overflow-y-auto';

  // HZ-RES-002-V2: Welcome Screen
  if (step === 'welcome') {
    return (
      <div className={containerClass}>
        <div className="relative h-64 sm:h-72 shrink-0 overflow-hidden bg-[#06281F]">
          <img
            src="/images/room-lakeview.jpg"
            alt="Modern Hostelzzz co-living space"
            className="absolute inset-0 w-full h-full object-cover opacity-75"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#06281F]/80 via-[#06281F]/45 to-[#06281F]/90" />

          <div className="relative z-10 flex items-center justify-end px-5 pt-5">
            <button
              type="button"
              onClick={() => setStep('language')}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#16362C] border border-[#2D4D42] text-xs font-medium text-white cursor-pointer"
            >
              <Globe className="w-3.5 h-3.5 text-[#02D8B4]" />
              {(selectedLang || 'en').toUpperCase()}
            </button>
          </div>

          <div className="relative z-10 flex justify-center mt-5">
            <HostelzzzLogo theme="dark" size="lg" showTagline showCategories flankTagline />
          </div>
        </div>

        <div className="flex-1 bg-white rounded-t-3xl -mt-5 relative z-10 px-6 pt-7 pb-8 flex flex-col justify-between max-w-lg w-full mx-auto">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#006A62]">
              A BETTER WAY TO STAY
            </p>
            <h1 className="font-heading text-[26px] font-semibold text-[#06281F] leading-tight mt-1.5">
              {t('auth.welcomeTitle')}
            </h1>
            <p className="text-xs text-[#52655F] mt-2 leading-relaxed">
              {t('auth.welcomeSubtitle')}
            </p>

            <div className="mt-6 grid grid-cols-3 gap-2.5 text-center">
              {[
                { icon: Compass, title: 'Discover stays' },
                { icon: BedDouble, title: 'Easy booking' },
                { icon: Building2, title: 'Manage your stay' },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div key={item.title} className="p-3 rounded-xl bg-[#F3FFF9] border border-[#D2E7DF] flex flex-col items-center gap-1.5">
                    <div className="w-8 h-8 rounded-lg bg-[#E6F7F2] text-[#006A62] flex items-center justify-center">
                      <Icon className="w-4 h-4" />
                    </div>
                    <span className="text-[11px] font-medium text-[#06281F] leading-tight">{item.title}</span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-7 space-y-3">
            <button
              type="button"
              onClick={() => setStep('language')}
              className="w-full py-3.5 rounded-full bg-[#06281F] hover:bg-[#16362C] text-white font-medium text-sm inline-flex items-center justify-center gap-2 transition cursor-pointer"
            >
              <span>{t('auth.getStarted')}</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <div className="text-center text-xs text-[#52655F]">
              Already have an account?{' '}
              <button
                type="button"
                onClick={() => setStep('email')}
                className="font-semibold text-[#006A62] hover:underline cursor-pointer"
              >
                Log in
              </button>
            </div>

            <button
              type="button"
              onClick={handleGuestExplore}
              className="w-full py-1.5 text-xs font-medium text-[#52655F] hover:text-[#006A62] transition cursor-pointer"
            >
              Explore as guest
            </button>
          </div>
        </div>
      </div>
    );
  }

  // HZ-RES-003: Language Selection
  if (step === 'language') {
    return (
      <div className={containerClass}>
        <div className="px-5 pt-5 pb-6 text-white max-w-lg w-full mx-auto">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => setStep('welcome')}
              aria-label="Back"
              className="p-2 -ml-2 rounded-full hover:bg-white/10 cursor-pointer"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <HostelzzzLogo theme="dark" size="sm" showTagline={false} />
            <div className="w-9" />
          </div>

          <div className="mt-5 flex items-center justify-between gap-4">
            <div>
              <h1 className="font-heading text-2xl font-semibold leading-tight">
                Your language.
                <span className="block text-[#02D8B4]">Your experience.</span>
              </h1>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-[#16362C] border border-[#2D4D42] flex items-center justify-center shrink-0">
              <Globe className="w-6 h-6 text-[#02D8B4]" />
            </div>
          </div>
        </div>

        <div className="flex-1 bg-white rounded-t-3xl px-6 pt-7 pb-8 flex flex-col justify-between max-w-lg w-full mx-auto">
          <div>
            <h2 className="font-heading text-base font-semibold text-[#06281F]">Choose your language</h2>
            <p className="text-xs text-[#52655F] mt-0.5 mb-5">Select your preferred language to continue.</p>

            <div className="space-y-3">
              {LANGUAGES.map((lang) => {
                const active = selectedLang === lang.code;
                return (
                  <button
                    key={lang.code}
                    type="button"
                    onClick={() => handleLanguagePick(lang.code)}
                    className={`w-full flex items-center justify-between p-3.5 rounded-2xl border text-left transition cursor-pointer ${
                      active ? 'border-[#006A62] bg-[#E6F7F2]/60' : 'border-[#D2E7DF] bg-white hover:bg-[#F3FFF9]'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className={`w-9 h-9 rounded-xl flex items-center justify-center text-sm font-semibold ${
                          active ? 'bg-[#006A62] text-white' : 'bg-[#F3FFF9] text-[#06281F] border border-[#D2E7DF]'
                        }`}
                      >
                        {lang.badge}
                      </span>
                      <div>
                        <div className="font-heading font-semibold text-sm text-[#06281F]">{lang.label}</div>
                        <div className="text-xs text-[#52655F]">{lang.sub}</div>
                      </div>
                    </div>
                    <span
                      className={`w-5 h-5 rounded-full border flex items-center justify-center ${
                        active ? 'bg-[#006A62] border-[#006A62] text-white' : 'border-[#81958E]'
                      }`}
                    >
                      {active && <Check className="w-3 h-3" />}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="mt-4 flex items-center gap-2 text-[11px] text-[#52655F]">
              <Info className="w-3.5 h-3.5 text-[#008B80] shrink-0" />
              <span>You can change this anytime in Settings.</span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setStep('email')}
            className="mt-6 w-full py-3.5 rounded-full bg-[#06281F] hover:bg-[#16362C] text-white font-medium text-sm inline-flex items-center justify-center gap-2 transition cursor-pointer"
          >
            <span>Continue</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  // HZ-RES-004 (Upgraded): Role-Selection + Customer OTP / Owner Password Auth
  if (step === 'email') {
    const isCustomer = selectedRole === 'CUSTOMER';
    const emailReady = isValidEmail(email);
    const ownerReady = ownerIdentifier.trim().length >= 3 && ownerPassword.length > 0;
    const googlePortal = isCustomer ? 'CUSTOMER' : 'OWNER';

    return (
      <div className={containerClass}>
        {/* Deep Forest Header */}
        <div className="w-full bg-[#06281F] text-white shrink-0">
          <div className="max-w-lg w-full mx-auto px-5 pt-5 pb-8">
            <div className="flex items-center justify-between gap-3">
              {/* Brand Lockup using official Hostelzzz logo */}
              <div className="min-w-0 shrink">
                <HostelzzzLogo theme="dark" size="sm" />
              </div>

              {/* Language Switcher Pill */}
              <div className="relative" ref={langMenuRef}>
                <button
                  type="button"
                  onClick={() => setLangMenuOpen((open) => !open)}
                  aria-haspopup="listbox"
                  aria-expanded={langMenuOpen}
                  aria-label="Select language"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#10362B] hover:bg-[#164236] border border-[#244E42] text-xs font-semibold text-white transition cursor-pointer"
                >
                  <Globe className="w-3.5 h-3.5 text-[#02D8B4]" />
                  <span>{(selectedLang || 'en').toUpperCase()}</span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 text-[#ABCEC0] transition-transform ${
                      langMenuOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {langMenuOpen && (
                  <div
                    role="listbox"
                    aria-label="Languages"
                    className="absolute right-0 mt-2 w-40 rounded-2xl bg-white border border-[#D2E7DF] shadow-lg py-1.5 z-30 text-[#06281F]"
                  >
                    {LANGUAGES.map((lang) => {
                      const active = selectedLang === lang.code;
                      return (
                        <button
                          key={lang.code}
                          type="button"
                          role="option"
                          aria-selected={active}
                          onClick={() => handleLanguagePick(lang.code)}
                          className={`w-full px-3.5 py-2 text-left text-xs flex items-center justify-between transition cursor-pointer ${
                            active
                              ? 'bg-[#E6F7F2] text-[#006A62] font-semibold'
                              : 'hover:bg-[#F3FFF9] text-[#06281F]'
                          }`}
                        >
                          <span>{lang.label}</span>
                          {active && <Check className="w-3.5 h-3.5 text-[#006A62]" />}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Minimal Role-Aware Line-Art Illustration */}
            <div className="mt-6 flex justify-center">
              {isCustomer ? (
                <svg
                  width="240"
                  height="96"
                  viewBox="0 0 240 96"
                  fill="none"
                  aria-hidden="true"
                  className="max-w-full"
                >
                  <circle cx="118" cy="18" r="11" stroke="#4D7E70" strokeWidth="1.2" />
                  <path
                    d="M119.5 11.5a6.5 6.5 0 1 0 3.5 11.2 5.4 5.4 0 0 1-3.5-11.2Z"
                    stroke="#02D8B4"
                    strokeWidth="1.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <line x1="20" y1="86" x2="220" y2="86" stroke="#1D4B3E" strokeWidth="1.5" strokeLinecap="round" />
                  {/* Minimalist bed frame */}
                  <path d="M58 46v40" stroke="#02D8B4" strokeWidth="2.2" strokeLinecap="round" />
                  <path d="M148 64v22" stroke="#02D8B4" strokeWidth="2.2" strokeLinecap="round" />
                  <path d="M58 76h90" stroke="#02D8B4" strokeWidth="2.2" strokeLinecap="round" />
                  <path
                    d="M58 67h84a6 6 0 0 1 6 6v3H58v-9Z"
                    stroke="#02D8B4"
                    strokeWidth="2"
                    strokeLinejoin="round"
                  />
                  {/* Pillow */}
                  <rect
                    x="65"
                    y="57"
                    width="24"
                    height="9"
                    rx="4.5"
                    stroke="#FFFFFF"
                    strokeWidth="1.8"
                  />
                  {/* Rolling suitcase */}
                  <path
                    d="M167 48v-5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v5"
                    stroke="#FFFFFF"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                  />
                  <rect
                    x="159"
                    y="48"
                    width="26"
                    height="33"
                    rx="6"
                    stroke="#FFFFFF"
                    strokeWidth="2"
                  />
                  <rect
                    x="167"
                    y="61"
                    width="10"
                    height="12"
                    rx="2.5"
                    stroke="#02D8B4"
                    strokeWidth="1.6"
                  />
                  <circle cx="165" cy="83.5" r="2" fill="#FFFFFF" />
                  <circle cx="179" cy="83.5" r="2" fill="#FFFFFF" />
                </svg>
              ) : (
                <svg
                  width="240"
                  height="96"
                  viewBox="0 0 240 96"
                  fill="none"
                  aria-hidden="true"
                  className="max-w-full"
                >
                  <line x1="20" y1="86" x2="220" y2="86" stroke="#1D4B3E" strokeWidth="1.5" strokeLinecap="round" />
                  {/* Side wing building */}
                  <rect x="58" y="42" width="32" height="44" rx="3" stroke="#4D7E70" strokeWidth="1.8" />
                  <rect x="66" y="51" width="6" height="6" rx="1" stroke="#02D8B4" strokeWidth="1.4" />
                  <rect x="76" y="51" width="6" height="6" rx="1" stroke="#02D8B4" strokeWidth="1.4" />
                  <rect x="66" y="63" width="6" height="6" rx="1" stroke="#FFFFFF" strokeWidth="1.3" />
                  <rect x="76" y="63" width="6" height="6" rx="1" stroke="#02D8B4" strokeWidth="1.4" />
                  {/* Main hostel/PG tower */}
                  <rect x="90" y="18" width="60" height="68" rx="4" stroke="#02D8B4" strokeWidth="2.2" />
                  <line x1="106" y1="12" x2="134" y2="12" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" />
                  <rect x="102" y="29" width="10" height="8" rx="1.5" stroke="#FFFFFF" strokeWidth="1.6" />
                  <rect x="128" y="29" width="10" height="8" rx="1.5" stroke="#02D8B4" strokeWidth="1.6" />
                  <rect x="102" y="44" width="10" height="8" rx="1.5" stroke="#02D8B4" strokeWidth="1.6" />
                  <rect x="128" y="44" width="10" height="8" rx="1.5" stroke="#FFFFFF" strokeWidth="1.6" />
                  <rect x="102" y="59" width="10" height="8" rx="1.5" stroke="#FFFFFF" strokeWidth="1.6" />
                  <rect x="128" y="59" width="10" height="8" rx="1.5" stroke="#02D8B4" strokeWidth="1.6" />
                  <path
                    d="M113 86v-10a7 7 0 0 1 14 0v10"
                    stroke="#02D8B4"
                    strokeWidth="2"
                  />
                  {/* Right wing building */}
                  <rect x="150" y="48" width="32" height="38" rx="3" stroke="#FFFFFF" strokeWidth="1.8" />
                  <rect x="158" y="57" width="6" height="6" rx="1" stroke="#02D8B4" strokeWidth="1.4" />
                  <rect x="168" y="57" width="6" height="6" rx="1" stroke="#02D8B4" strokeWidth="1.4" />
                  <rect x="158" y="69" width="6" height="6" rx="1" stroke="#4D7E70" strokeWidth="1.4" />
                  <rect x="168" y="69" width="6" height="6" rx="1" stroke="#02D8B4" strokeWidth="1.4" />
                </svg>
              )}
            </div>
          </div>
        </div>

        {/* White Rounded-Top Sheet */}
        <div className="flex-1 w-full bg-white rounded-t-[28px] -mt-3 relative z-10 flex flex-col">
          <div className="max-w-lg w-full mx-auto px-4 sm:px-6 pt-6 pb-8 flex-1 flex flex-col justify-between">
            <div>
              {/* Role Selection Cards */}
              <div
                role="radiogroup"
                aria-label="Select account role"
                className="grid grid-cols-2 gap-2.5 sm:gap-3 mb-6"
              >
                {/* Option 1: Customer (Default) */}
                <button
                  type="button"
                  role="radio"
                  aria-checked={isCustomer}
                  onClick={() => {
                    setSelectedRole('CUSTOMER');
                    setAuthError('');
                  }}
                  className={`relative rounded-2xl p-3 sm:p-3.5 text-left transition flex items-center justify-between gap-2 cursor-pointer min-w-0 ${
                    isCustomer
                      ? 'bg-[#06281F] border-2 border-[#02D8B4] shadow-[0_6px_20px_rgba(2,216,180,0.16)]'
                      : 'bg-white border border-[#DEE5E1] hover:border-[#9ADAC9] hover:bg-[#F7FDFB]'
                  }`}
                >
                  <span className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
                    <span
                      className={`w-9 h-9 sm:w-10 sm:h-10 rounded-full flex items-center justify-center shrink-0 transition ${
                        isCustomer
                          ? 'bg-[#02D8B4] text-[#06281F]'
                          : 'bg-[#E6F7F2] text-[#006A62]'
                      }`}
                    >
                      <BedDouble className="w-4 h-4 sm:w-5 sm:h-5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span
                        className={`block font-heading text-[13px] sm:text-sm font-bold leading-snug ${
                          isCustomer ? 'text-white' : 'text-[#06281F]'
                        }`}
                      >
                        {t('auth.lookingForStay')}
                      </span>
                      <span
                        className={`block text-[11px] sm:text-xs font-medium mt-0.5 leading-tight ${
                          isCustomer ? 'text-[#ABCEC0]' : 'text-[#52655F]'
                        }`}
                      >
                        {t('auth.customer')}
                      </span>
                    </span>
                  </span>
                  {isCustomer && (
                    <span className="w-5 h-5 rounded-full bg-[#02D8B4] text-[#06281F] flex items-center justify-center shrink-0 self-start">
                      <Check className="w-3 h-3 stroke-[3]" />
                    </span>
                  )}
                </button>

                {/* Option 2: Property Owner */}
                <button
                  type="button"
                  role="radio"
                  aria-checked={!isCustomer}
                  onClick={() => {
                    setSelectedRole('OWNER');
                    setAuthError('');
                  }}
                  className={`relative rounded-2xl p-3 sm:p-3.5 text-left transition flex items-center justify-between gap-2 cursor-pointer min-w-0 ${
                    !isCustomer
                      ? 'bg-[#06281F] border-2 border-[#02D8B4] shadow-[0_6px_20px_rgba(2,216,180,0.16)]'
                      : 'bg-white border border-[#DEE5E1] hover:border-[#9ADAC9] hover:bg-[#F7FDFB]'
                  }`}
                >
                  <span className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
                    <span
                      className={`w-9 h-9 sm:w-10 sm:h-10 rounded-full flex items-center justify-center shrink-0 transition ${
                        !isCustomer
                          ? 'bg-[#02D8B4] text-[#06281F]'
                          : 'bg-[#E6F7F2] text-[#006A62]'
                      }`}
                    >
                      <Building2 className="w-4 h-4 sm:w-5 sm:h-5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span
                        className={`block font-heading text-[13px] sm:text-sm font-bold leading-snug ${
                          !isCustomer ? 'text-white' : 'text-[#06281F]'
                        }`}
                      >
                        {t('auth.ownProperty')}
                      </span>
                      <span
                        className={`block text-[11px] sm:text-xs font-medium mt-0.5 leading-tight ${
                          !isCustomer ? 'text-[#ABCEC0]' : 'text-[#52655F]'
                        }`}
                      >
                        {t('auth.ownerRoleSub')}
                      </span>
                    </span>
                  </span>
                  {!isCustomer && (
                    <span className="w-5 h-5 rounded-full bg-[#02D8B4] text-[#06281F] flex items-center justify-center shrink-0 self-start">
                      <Check className="w-3 h-3 stroke-[3]" />
                    </span>
                  )}
                </button>
              </div>

              {isCustomer ? (
                <>
                  {/* Customer Auth Section */}
                  <div>
                    <h1 className="font-heading text-2xl sm:text-[26px] font-bold text-[#06281F] tracking-tight">
                      {t('auth.findNextStay')}
                    </h1>
                    <p className="text-[13px] text-[#52655F] mt-1">
                      {t('auth.freeToUse')}
                    </p>
                  </div>

                  {/* Soft-Mint Trust Strip */}
                  <div className="mt-4 rounded-xl bg-[#EBF8F4] px-3 py-2.5 flex items-center justify-between gap-1 text-[11px] sm:text-xs font-semibold text-[#06281F]">
                    <span className="inline-flex items-center gap-1.5 min-w-0">
                      <ShieldCheck className="w-3.5 h-3.5 text-[#008073] shrink-0" />
                      <span className="truncate">Verified</span>
                    </span>
                    <span className="w-px h-3.5 bg-[#CBE5DC] shrink-0" aria-hidden="true" />
                    <span className="inline-flex items-center gap-1.5 min-w-0">
                      <BedDouble className="w-3.5 h-3.5 text-[#008073] shrink-0" />
                      <span className="truncate">Live beds</span>
                    </span>
                    <span className="w-px h-3.5 bg-[#CBE5DC] shrink-0" aria-hidden="true" />
                    <span className="inline-flex items-center gap-1.5 min-w-0">
                      <Clock className="w-3.5 h-3.5 text-[#008073] shrink-0" />
                      <span className="truncate">3-hr hold</span>
                    </span>
                  </div>

                  <form onSubmit={handleSendOtp} noValidate className="mt-5 space-y-3.5">
                    <div>
                      <label htmlFor="hz-email-input" className="block text-sm font-semibold text-[#06281F] mb-2">
                        {t('auth.emailAddress')}
                      </label>
                      <div className="flex items-center rounded-2xl border border-[#D4DFDB] bg-white focus-within:border-[#008073] focus-within:ring-2 focus-within:ring-[#008073]/10 overflow-hidden transition">
                        <Mail className="w-4 h-4 text-[#008073] ml-4 shrink-0 pointer-events-none" />
                        <input
                          id="hz-email-input"
                          type="email"
                          autoComplete="email"
                          required
                          aria-invalid={Boolean(authError)}
                          value={email}
                          onChange={(e) => {
                            setEmail(e.target.value);
                            if (authError) setAuthError('');
                          }}
                          placeholder="you@example.com"
                          className="flex-1 px-3 py-3.5 text-[15px] text-[#06281F] placeholder:text-[#7A8E87] bg-transparent focus:outline-none"
                        />
                      </div>
                      <p className="mt-2.5 text-xs text-[#52655F] flex items-center gap-1.5">
                        <Info className="w-3.5 h-3.5 text-[#52655F] shrink-0" />
                        <span>{t('auth.emailOtpHint')}</span>
                      </p>
                    </div>

                    {authError && (
                      <div role="alert" className="rounded-xl bg-[#FCEDEA] border border-[#F3B7B0] px-3.5 py-2.5 text-xs font-medium text-[#B42318]">
                        {authError}
                      </div>
                    )}

                    {appEnv.standaloneDemo && (
                      <div className="p-3 rounded-xl bg-[#E6F7F2] border border-[#D2E7DF] flex items-center justify-between gap-2 text-[11px] text-[#06281F]">
                        <span className="inline-flex items-center gap-1.5">
                          <Sparkles className="w-3.5 h-3.5 text-[#006A62] shrink-0" />
                          Standalone demo mode enabled
                        </span>
                        <button
                          type="button"
                          onClick={() => setEmail('customer@hostelzzz.in')}
                          className="font-semibold text-[#006A62] hover:underline shrink-0 cursor-pointer"
                        >
                          Use demo email
                        </button>
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={isSendingOtp || (!email.trim() && !emailReady)}
                      className="w-full py-3.5 rounded-2xl bg-[#008073] hover:bg-[#006A62] disabled:opacity-60 disabled:cursor-not-allowed text-white font-heading font-semibold text-[15px] inline-flex items-center justify-center gap-2 transition cursor-pointer"
                    >
                      {isSendingOtp ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Sending OTP...</span>
                        </>
                      ) : (
                        <>
                          <span>{t('auth.getOtp')}</span>
                          <ArrowRight className="w-4 h-4" />
                        </>
                      )}
                    </button>

                    {googleOAuthEnabled && (
                      <>
                        <div className="my-2 flex items-center gap-3">
                          <div className="flex-1 h-px bg-[#DEE5E1]" />
                          <span className="text-[11px] font-medium text-[#52655F]">or</span>
                          <div className="flex-1 h-px bg-[#DEE5E1]" />
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            window.location.href = `${appEnv.apiBaseUrl}/auth/google?portal=${googlePortal}`;
                          }}
                          className="w-full py-3 rounded-2xl border border-[#DEE5E1] bg-white hover:bg-[#F3FFF9] text-sm font-semibold text-[#06281F] flex items-center justify-center gap-2.5 transition cursor-pointer"
                        >
                          <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                            <path fill="#EA4335" d="M12 10.2v3.9h5.4c-.2 1.3-1.5 3.9-5.4 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.5 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12S6.8 21.5 12 21.5c6.9 0 9.1-4.8 9.1-7.3 0-.5-.1-.9-.1-1.3H12z" />
                            <path fill="#34A853" d="M3.6 7.4l3.2 2.3C7.7 7.6 9.7 6 12 6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.5 14.6 2.5 12 2.5c-3.7 0-6.9 2.1-8.4 4.9z" />
                            <path fill="#FBBC05" d="M12 21.5c2.5 0 4.6-.8 6.2-2.3l-2.9-2.4c-.8.5-1.9.9-3.3.9-2.5 0-4.7-1.7-5.5-4l-3.2 2.5c1.5 3 4.7 5.3 8.7 5.3z" />
                            <path fill="#4285F4" d="M21.1 14.2c0-.5-.1-.9-.1-1.3H12v3.9h5.4c-.3 1.4-1.1 2.4-2.1 3l2.9 2.4c1.7-1.6 2.9-4.1 2.9-8z" />
                          </svg>
                          <span>Continue with Google</span>
                        </button>
                      </>
                    )}
                  </form>

                  <div className="mt-7 text-center space-y-2">
                    <button
                      type="button"
                      onClick={handleGuestExplore}
                      className="text-[#008073] hover:text-[#005049] font-heading font-bold text-[15px] inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <span>{t('auth.exploreAsGuest')}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                    <p className="text-xs text-[#52655F] max-w-xs mx-auto leading-relaxed">
                      Log in only when you want to call or get directions to a hostel.
                    </p>
                  </div>
                </>
              ) : (
                <>
                  {/* Owner Auth Section */}
                  <div>
                    <h1 className="font-heading text-2xl sm:text-[26px] font-bold text-[#06281F] tracking-tight">
                      Manage your property
                    </h1>
                    <p className="text-[13px] text-[#52655F] mt-1">
                      List your hostel, get leads, manage beds. First 3 months free.
                    </p>
                  </div>

                  {/* Soft-Mint Owner Feature Strip */}
                  <div className="mt-4 rounded-xl bg-[#EBF8F4] px-3 py-2.5 flex items-center justify-between gap-1 text-[11px] sm:text-xs font-semibold text-[#06281F]">
                    <span className="inline-flex items-center gap-1.5 min-w-0">
                      <Building2 className="w-3.5 h-3.5 text-[#008073] shrink-0" />
                      <span className="truncate">List hostels</span>
                    </span>
                    <span className="w-px h-3.5 bg-[#CBE5DC] shrink-0" aria-hidden="true" />
                    <span className="inline-flex items-center gap-1.5 min-w-0">
                      <IndianRupee className="w-3.5 h-3.5 text-[#008073] shrink-0" />
                      <span className="truncate">Get leads</span>
                    </span>
                    <span className="w-px h-3.5 bg-[#CBE5DC] shrink-0" aria-hidden="true" />
                    <span className="inline-flex items-center gap-1.5 min-w-0">
                      <UtensilsCrossed className="w-3.5 h-3.5 text-[#008073] shrink-0" />
                      <span className="truncate">Manage beds</span>
                    </span>
                  </div>

                  {/* Owner Login Mode Toggle: Password | Email OTP */}
                  <div className="mt-4 grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-[#EBF8F4] border border-[#D2E7DF]" role="tablist" aria-label="Owner sign in method">
                    <button
                      type="button"
                      role="tab"
                      aria-selected={ownerAuthMode === 'PASSWORD'}
                      onClick={() => {
                        setOwnerAuthMode('PASSWORD');
                        setAuthError('');
                      }}
                      className={`py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
                        ownerAuthMode === 'PASSWORD'
                          ? 'bg-[#06281F] text-white'
                          : 'text-[#06281F] hover:bg-white/60'
                      }`}
                    >
                      Password
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={ownerAuthMode === 'OTP'}
                      onClick={() => {
                        setOwnerAuthMode('OTP');
                        setAuthError('');
                      }}
                      className={`py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
                        ownerAuthMode === 'OTP'
                          ? 'bg-[#06281F] text-white'
                          : 'text-[#06281F] hover:bg-white/60'
                      }`}
                    >
                      Email OTP
                    </button>
                  </div>

                  {ownerAuthMode === 'OTP' ? (
                    <form onSubmit={handleSendOtp} noValidate className="mt-4 space-y-3.5">
                      <div>
                        <label htmlFor="hz-owner-otp-email" className="block text-sm font-semibold text-[#06281F] mb-1.5">
                          Owner email address
                        </label>
                        <div className="flex items-center rounded-2xl border border-[#D4DFDB] bg-white focus-within:border-[#008073] focus-within:ring-2 focus-within:ring-[#008073]/10 overflow-hidden transition">
                          <Mail className="w-4 h-4 text-[#008073] ml-4 shrink-0 pointer-events-none" />
                          <input
                            id="hz-owner-otp-email"
                            type="email"
                            autoComplete="email"
                            required
                            value={email}
                            onChange={(e) => {
                              setEmail(e.target.value);
                              if (authError) setAuthError('');
                            }}
                            placeholder="owner@yourhostel.in"
                            className="flex-1 px-3 py-3.5 text-[15px] text-[#06281F] placeholder:text-[#7A8E87] bg-transparent focus:outline-none"
                          />
                        </div>
                        <p className="mt-2 text-xs text-[#52655F] flex items-center gap-1.5">
                          <Info className="w-3.5 h-3.5 shrink-0" />
                          <span>We&apos;ll email a 6-digit code to your registered owner email.</span>
                        </p>
                      </div>

                      {authError && (
                        <div role="alert" className="rounded-xl bg-[#FCEDEA] border border-[#F3B7B0] px-3.5 py-2.5 text-xs font-medium text-[#B42318]">
                          {authError}
                        </div>
                      )}

                      <button
                        type="submit"
                        disabled={!emailReady || isSendingOtp}
                        className="w-full py-3.5 rounded-2xl bg-[#008073] hover:bg-[#006A62] disabled:opacity-60 disabled:cursor-not-allowed text-white font-heading font-semibold text-[15px] inline-flex items-center justify-center gap-2 transition cursor-pointer"
                      >
                        {isSendingOtp ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin" />
                            <span>Sending OTP...</span>
                          </>
                        ) : (
                          <>
                            <span>Get Owner OTP</span>
                            <ArrowRight className="w-4 h-4" />
                          </>
                        )}
                      </button>
                    </form>
                  ) : (
                  <form onSubmit={handleOwnerLogin} noValidate className="mt-4 space-y-3.5">
                    <div>
                      <label htmlFor="hz-owner-identifier" className="block text-sm font-semibold text-[#06281F] mb-1.5">
                        Owner email or mobile
                      </label>
                      <div className="flex items-center rounded-2xl border border-[#D4DFDB] bg-white focus-within:border-[#008073] focus-within:ring-2 focus-within:ring-[#008073]/10 overflow-hidden transition">
                        <Mail className="w-4 h-4 text-[#008073] ml-4 shrink-0 pointer-events-none" />
                        <input
                          id="hz-owner-identifier"
                          type="text"
                          autoComplete="username"
                          required
                          value={ownerIdentifier}
                          onChange={(e) => setOwnerIdentifier(e.target.value)}
                          placeholder="owner@yourhostel.in or mobile"
                          className="flex-1 px-3 py-3.5 text-[15px] text-[#06281F] placeholder:text-[#7A8E87] bg-transparent focus:outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label htmlFor="hz-owner-password" className="block text-sm font-semibold text-[#06281F]">
                          Password
                        </label>
                        <button
                          type="button"
                          onClick={() => navigateOutOfAuth('/forgot-password')}
                          className="text-xs font-semibold text-[#008073] hover:underline cursor-pointer"
                        >
                          Forgot password?
                        </button>
                      </div>
                      <div className="relative flex items-center rounded-2xl border border-[#D4DFDB] bg-white focus-within:border-[#008073] focus-within:ring-2 focus-within:ring-[#008073]/10 overflow-hidden transition">
                        <Lock className="w-4 h-4 text-[#008073] ml-4 shrink-0 pointer-events-none" />
                        <input
                          id="hz-owner-password"
                          type={showOwnerPassword ? 'text' : 'password'}
                          autoComplete="current-password"
                          required
                          value={ownerPassword}
                          onChange={(e) => setOwnerPassword(e.target.value)}
                          placeholder="Enter your password"
                          className="flex-1 px-3 py-3.5 text-[15px] text-[#06281F] placeholder:text-[#7A8E87] bg-transparent focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => setShowOwnerPassword((prev) => !prev)}
                          aria-label={showOwnerPassword ? 'Hide password' : 'Show password'}
                          className="px-3.5 text-[#52655F] hover:text-[#06281F] cursor-pointer"
                        >
                          {showOwnerPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    {authError && (
                      <div role="alert" className="rounded-xl bg-[#FCEDEA] border border-[#F3B7B0] px-3.5 py-2.5 text-xs font-medium text-[#B42318]">
                        {authError}
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={!ownerReady || isSigningInOwner}
                      className="w-full py-3.5 rounded-2xl bg-[#008073] hover:bg-[#006A62] disabled:opacity-60 disabled:cursor-not-allowed text-white font-heading font-semibold text-[15px] inline-flex items-center justify-center gap-2 transition cursor-pointer"
                    >
                      {isSigningInOwner ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Signing in...</span>
                        </>
                      ) : (
                        <>
                          <span>Sign in to Owner Portal</span>
                          <ArrowRight className="w-4 h-4" />
                        </>
                      )}
                    </button>

                    {googleOAuthEnabled && (
                      <>
                        <div className="my-2 flex items-center gap-3">
                          <div className="flex-1 h-px bg-[#DEE5E1]" />
                          <span className="text-[11px] font-medium text-[#52655F]">or</span>
                          <div className="flex-1 h-px bg-[#DEE5E1]" />
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            window.location.href = `${appEnv.apiBaseUrl}/auth/google?portal=${googlePortal}`;
                          }}
                          className="w-full py-3 rounded-2xl border border-[#DEE5E1] bg-white hover:bg-[#F3FFF9] text-sm font-semibold text-[#06281F] flex items-center justify-center gap-2.5 transition cursor-pointer"
                        >
                          <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                            <path fill="#EA4335" d="M12 10.2v3.9h5.4c-.2 1.3-1.5 3.9-5.4 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.5 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12S6.8 21.5 12 21.5c6.9 0 9.1-4.8 9.1-7.3 0-.5-.1-.9-.1-1.3H12z" />
                            <path fill="#34A853" d="M3.6 7.4l3.2 2.3C7.7 7.6 9.7 6 12 6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.5 14.6 2.5 12 2.5c-3.7 0-6.9 2.1-8.4 4.9z" />
                            <path fill="#FBBC05" d="M12 21.5c2.5 0 4.6-.8 6.2-2.3l-2.9-2.4c-.8.5-1.9.9-3.3.9-2.5 0-4.7-1.7-5.5-4l-3.2 2.5c1.5 3 4.7 5.3 8.7 5.3z" />
                            <path fill="#4285F4" d="M21.1 14.2c0-.5-.1-.9-.1-1.3H12v3.9h5.4c-.3 1.4-1.1 2.4-2.1 3l2.9 2.4c1.7-1.6 2.9-4.1 2.9-8z" />
                          </svg>
                          <span>Continue with Google</span>
                        </button>
                      </>
                    )}

                    {appEnv.standaloneDemo && (
                      <div className="p-3 rounded-xl bg-[#E6F7F2] border border-[#D2E7DF] flex items-center justify-between gap-2 text-[11px] text-[#06281F]">
                        <span className="inline-flex items-center gap-1.5 min-w-0">
                          <Sparkles className="w-3.5 h-3.5 text-[#006A62] shrink-0" />
                          <span className="truncate">Demo Owner (Vikram)</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setOwnerIdentifier('owner@deccanstays.in');
                            setOwnerPassword('Owner@2026');
                          }}
                          className="font-semibold text-[#006A62] hover:underline shrink-0 cursor-pointer"
                        >
                          Autofill
                        </button>
                      </div>
                    )}
                  </form>
                  )}

                  <div className="mt-6 text-center space-y-1.5">
                    <div className="text-xs text-[#52655F]">New property owner?</div>
                    <button
                      type="button"
                      onClick={() => navigateOutOfAuth('/owner/register')}
                      className="text-[#008073] hover:text-[#005049] font-heading font-bold text-[15px] inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <span>Register your hostel / PG</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                    <p className="text-xs text-[#52655F] max-w-xs mx-auto leading-relaxed">
                      First 3 months free. List your hostel, get leads, and manage beds.
                    </p>
                  </div>
                </>
              )}
            </div>

            {/* Shared Legal Footer */}
            <p className="mt-8 pt-4 text-center text-xs text-[#52655F] leading-relaxed">
              By continuing, you agree to our{' '}
              <Link
                to="/terms"
                onClick={completeOnboarding}
                className="font-semibold text-[#008073] underline underline-offset-2"
              >
                Terms of Service
              </Link>{' '}
              and{' '}
              <Link
                to="/privacy"
                onClick={completeOnboarding}
                className="font-semibold text-[#008073] underline underline-offset-2"
              >
                Privacy Policy
              </Link>
              .
            </p>
          </div>
        </div>
      </div>
    );
  }

  // HZ-RES-005: Email OTP Verification
  if (step === 'otp') {
    const cleanEmail = email.trim().toLowerCase();
    const codeLen = otpDigits.join('').length;
    return (
      <div className={containerClass}>
        <div className="px-5 pt-5 pb-5 text-white max-w-lg w-full mx-auto flex items-center justify-between">
          <button
            type="button"
            onClick={() => setStep('email')}
            aria-label="Back"
            className="p-2 -ml-2 rounded-full hover:bg-white/10 cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <HostelzzzLogo theme="dark" size="sm" showTagline={false} />
          <div className="w-9" />
        </div>

        <div className="flex-1 bg-white rounded-t-3xl px-6 pt-7 pb-8 flex flex-col justify-between max-w-lg w-full mx-auto">
          <form onSubmit={handleVerifyOtp} className="space-y-5">
            <div className="w-10 h-10 rounded-xl bg-[#E6F7F2] text-[#006A62] flex items-center justify-center">
              <Mail className="w-5 h-5" />
            </div>

            <div>
              <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#006A62]">
                ONE QUICK STEP
              </p>
              <h1 className="font-heading text-2xl font-semibold text-[#06281F] mt-1">
                Verify your email address.
              </h1>
              <p className="text-xs text-[#52655F] mt-1.5">
                Enter the 6-digit verification code sent to your email.
              </p>
            </div>

            <div className="flex items-center justify-between gap-2 text-xs pt-1">
              <span className="font-semibold text-[#06281F] truncate">{cleanEmail}</span>
              <button
                type="button"
                onClick={() => setStep('email')}
                className="font-medium text-[#006A62] hover:underline shrink-0 cursor-pointer"
              >
                Edit email
              </button>
            </div>

            <div className="grid grid-cols-6 gap-2">
              {otpDigits.map((d, idx) => (
                <input
                  key={idx}
                  ref={(el) => {
                    otpRefs.current[idx] = el;
                  }}
                  type="text"
                  inputMode="numeric"
                  autoComplete={idx === 0 ? 'one-time-code' : 'off'}
                  maxLength={6}
                  value={d}
                  onChange={(e) => handleOtpChange(idx, e.target.value)}
                  onPaste={handleOtpPaste}
                  onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                  className="h-12 text-center rounded-xl bg-[#F3FFF9] border border-[#D2E7DF] font-heading font-semibold text-lg text-[#06281F] focus:outline-none focus:border-[#006A62]"
                />
              ))}
            </div>

            <div className="flex items-center justify-between text-xs text-[#52655F]">
              <span>Didn&apos;t receive the code?</span>
              {resendSeconds > 0 ? (
                <span className="font-medium text-[#006A62]">
                  Resend code in 00:{String(resendSeconds).padStart(2, '0')}
                </span>
              ) : (
                <button
                  type="button"
                  disabled={isSendingOtp}
                  onClick={handleResendOtp}
                  className="font-semibold text-[#006A62] hover:underline cursor-pointer disabled:opacity-50"
                >
                  {isSendingOtp ? 'Sending...' : 'Resend code'}
                </button>
              )}
            </div>

            {authError && (
              <div role="alert" className="rounded-xl bg-[#FCEDEA] border border-[#F3B7B0] px-3.5 py-2.5 text-xs font-medium text-[#B42318]">
                {authError}
              </div>
            )}

            <button
              type="submit"
              disabled={codeLen !== 6 || isVerifyingOtp}
              className={`w-full py-3.5 rounded-full font-medium text-sm inline-flex items-center justify-center gap-2 transition ${
                codeLen === 6 && !isVerifyingOtp
                  ? 'bg-[#006A62] hover:bg-[#005049] text-white cursor-pointer'
                  : 'bg-[#D2E7DF] text-[#52655F] cursor-not-allowed'
              }`}
            >
              {isVerifyingOtp ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Verifying...</span>
                </>
              ) : (
                <>
                  <span>Verify &amp; continue</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          {deliveryInfo?.deliveryMode === 'console' && deliveryInfo?.devOtp ? (
            <div className="mt-6 p-3 rounded-xl bg-[#FFF8E6] border border-[#F2D58B] text-[11px] text-[#5B4300] space-y-1">
              <p className="font-semibold">
                SMTP is not configured in <code className="font-mono">Server/.env</code> yet (dev mode).
              </p>
              <p>
                Use this one-time dev code to continue:{' '}
                <strong className="font-mono text-sm tracking-widest text-[#06281F]">
                  {deliveryInfo.devOtp}
                </strong>
              </p>
            </div>
          ) : (
            <p className="mt-6 text-center text-[11px] text-[#52655F]">
              Check your inbox and spam folder. Code expires in {deliveryInfo?.expiresInMinutes || 10} minutes.
            </p>
          )}
        </div>
      </div>
    );
  }

  // Mandatory Mobile Verification Step (non-skippable)
  // Customers use the simulated auto-detect flow until live SMS OTP is configured.
  if (step === 'phoneVerify') {
    const useSimulatedCustomerMobile = selectedRole !== 'OWNER' && !realSmsOtpEnabled;
    if (useSimulatedCustomerMobile) {
      return (
        <div className={containerClass}>
          <div className="px-5 pt-5 pb-5 text-white max-w-lg w-full mx-auto flex items-center justify-between">
            <div className="w-9" />
            <HostelzzzLogo theme="dark" size="sm" showTagline={false} />
            <div className="w-9" />
          </div>

          <div className="flex-1 bg-white rounded-t-3xl px-6 pt-7 pb-8 flex flex-col justify-between max-w-lg w-full mx-auto">
            <div className="space-y-5">
              <div className="w-10 h-10 rounded-xl bg-[#E6F7F2] text-[#006A62] flex items-center justify-center">
                <Phone className="w-5 h-5" />
              </div>

              <div>
                <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#006A62]">
                  REQUIRED SECURITY STEP
                </p>
                <h1 className="font-heading text-2xl font-semibold text-[#06281F] mt-1">
                  Verify your mobile number.
                </h1>
                <p className="text-xs text-[#52655F] mt-1.5">
                  Please enter your genuine 10-digit Indian mobile number so hostel owners can reach you for holds and check-ins.
                </p>
              </div>

              <SimulatedMobileVerifyFlow
                initialPhone={phone}
                user={useAuthStore.getState().user}
                onVerified={(updatedUser) => {
                  const currentAuth = useAuthStore.getState();
                  setAuth({
                    user: updatedUser,
                    memberships: currentAuth.memberships || [],
                    accessToken: currentAuth.accessToken,
                  });
                  toast.success('Number verified!');
                  finishAuthenticatedRedirect(updatedUser, pendingIsNewUser);
                }}
              />
            </div>

            <p className="mt-6 text-center text-[11px] text-[#52655F]">
              Your number is only used for account security and booking coordination.
            </p>
          </div>
        </div>
      );
    }

    const cleanPhoneDigits = phone.replace(/\D/g, '').slice(-10);
    return (
      <div className={containerClass}>
        <div className="px-5 pt-5 pb-5 text-white max-w-lg w-full mx-auto flex items-center justify-between">
          <div className="w-9" />
          <HostelzzzLogo theme="dark" size="sm" showTagline={false} />
          <div className="w-9" />
        </div>

        <div className="flex-1 bg-white rounded-t-3xl px-6 pt-7 pb-8 flex flex-col justify-between max-w-lg w-full mx-auto">
          <form onSubmit={handleVerifyPhoneOtp} className="space-y-5">
            <div className="w-10 h-10 rounded-xl bg-[#E6F7F2] text-[#006A62] flex items-center justify-center">
              <Phone className="w-5 h-5" />
            </div>

            <div>
              <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#006A62]">
                REQUIRED SECURITY STEP
              </p>
              <h1 className="font-heading text-2xl font-semibold text-[#06281F] mt-1">
                Verify your mobile number.
              </h1>
              <p className="text-xs text-[#52655F] mt-1.5">
                Every account must verify a 10-digit Indian mobile number before continuing.
              </p>
            </div>

            <div>
              <label htmlFor="hz-phone-verify" className="block text-xs font-semibold text-[#06281F] mb-1.5">
                Mobile number
              </label>
              <div className="flex gap-2">
                <div className="flex-1 flex items-center rounded-xl border border-[#D2E7DF] bg-[#F3FFF9] focus-within:border-[#006A62] focus-within:bg-white overflow-hidden transition">
                  <span className="px-3 py-2.5 text-sm font-medium text-[#06281F] border-r border-[#D2E7DF] bg-white/70 shrink-0">
                    +91
                  </span>
                  <input
                    id="hz-phone-verify"
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    value={phone}
                    onChange={(e) => {
                      setPhone(e.target.value.replace(/\D/g, '').slice(0, 10));
                      if (authError) setAuthError('');
                    }}
                    placeholder="9876543210"
                    className="flex-1 px-3 py-2.5 text-sm text-[#06281F] bg-transparent focus:outline-none"
                  />
                </div>
                <button
                  type="button"
                  disabled={cleanPhoneDigits.length !== 10 || isSendingPhoneOtp}
                  onClick={handleSendPhoneOtp}
                  className="px-4 rounded-xl bg-[#06281F] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer shrink-0"
                >
                  {isSendingPhoneOtp ? 'Sending...' : phoneOtpSent ? 'Resend' : 'Send OTP'}
                </button>
              </div>
            </div>

            {phoneOtpSent && (
              <div>
                <label htmlFor="hz-phone-otp-code" className="block text-xs font-semibold text-[#06281F] mb-1.5">
                  6-digit SMS OTP
                </label>
                <input
                  id="hz-phone-otp-code"
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={phoneOtpCode}
                  onChange={(e) => {
                    setPhoneOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6));
                    if (authError) setAuthError('');
                  }}
                  placeholder="Enter 6-digit code"
                  className="w-full h-12 px-4 rounded-xl bg-[#F3FFF9] border border-[#D2E7DF] text-center font-heading font-semibold text-lg tracking-widest text-[#06281F] focus:outline-none focus:border-[#006A62]"
                />
              </div>
            )}

            {phoneOtpInfo?.devOtp && (
              <div className="p-3 rounded-xl bg-[#FFF8E6] border border-[#F2D58B] text-[11px] text-[#5B4300]">
                SMS provider test mode — enter this code:{' '}
                <strong className="font-mono text-sm tracking-widest text-[#06281F]">
                  {phoneOtpInfo.devOtp}
                </strong>
              </div>
            )}

            {authError && (
              <div role="alert" className="rounded-xl bg-[#FCEDEA] border border-[#F3B7B0] px-3.5 py-2.5 text-xs font-medium text-[#B42318]">
                {authError}
              </div>
            )}

            <button
              type="submit"
              disabled={!phoneOtpSent || phoneOtpCode.length !== 6 || isVerifyingPhoneOtp}
              className={`w-full py-3.5 rounded-full font-medium text-sm inline-flex items-center justify-center gap-2 transition ${
                phoneOtpSent && phoneOtpCode.length === 6 && !isVerifyingPhoneOtp
                  ? 'bg-[#006A62] hover:bg-[#005049] text-white cursor-pointer'
                  : 'bg-[#D2E7DF] text-[#52655F] cursor-not-allowed'
              }`}
            >
              {isVerifyingPhoneOtp ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Verifying mobile...</span>
                </>
              ) : (
                <>
                  <span>Verify mobile &amp; continue</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          <p className="mt-6 text-center text-[11px] text-[#52655F]">
            Your number is only used for account security and booking coordination.
          </p>
        </div>
      </div>
    );
  }

  // HZ-RES-006: Profile Setup (New users after email verification)
  if (step === 'profile') {
    const cleanEmail = email.trim().toLowerCase();
    return (
      <div className={containerClass}>
        <div className="px-5 pt-5 pb-5 text-white max-w-lg w-full mx-auto flex items-center justify-between">
          <button
            type="button"
            onClick={() => setStep('otp')}
            aria-label="Back"
            className="p-2 -ml-2 rounded-full hover:bg-white/10 cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <HostelzzzLogo theme="dark" size="sm" showTagline={false} />
          <div className="w-9" />
        </div>

        <div className="flex-1 bg-white rounded-t-3xl px-6 pt-6 pb-8 flex flex-col justify-between max-w-lg w-full mx-auto">
          <form onSubmit={handleProfileContinue} className="space-y-4">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#E6F7F2] text-[#006A62] text-[11px] font-medium">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Email address verified
            </span>

            <div>
              <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#006A62]">
                LET&apos;S MAKE IT PERSONAL
              </p>
              <h1 className="font-heading text-2xl font-semibold text-[#06281F] mt-1">
                Nice to meet you. Let&apos;s get to know you.
              </h1>
              <p className="text-xs text-[#52655F] mt-1">
                A few details to make your Hostelzzz experience more personal.
              </p>
            </div>

            {/* Optional Profile Photo */}
            <label className="flex items-center gap-3.5 pt-1 cursor-pointer">
              <div className="relative w-14 h-14 rounded-full bg-[#E6F7F2] border border-[#D2E7DF] flex items-center justify-center overflow-hidden shrink-0">
                {avatarPreview ? (
                  <img src={avatarPreview} alt="Profile preview" className="w-full h-full object-cover" />
                ) : (
                  <User className="w-6 h-6 text-[#006A62]" />
                )}
                <span className="absolute bottom-0 right-0 w-5 h-5 rounded-full bg-[#06281F] text-white flex items-center justify-center">
                  <Camera className="w-3 h-3" />
                </span>
              </div>
              <div>
                <div className="text-xs font-semibold text-[#06281F]">Add a profile photo</div>
                <div className="text-[11px] text-[#52655F]">Optional (max 1.5 MB)</div>
              </div>
              <input type="file" accept="image/*" onChange={handleAvatarUpload} className="hidden" />
            </label>

            <div>
              <label className="block text-xs font-medium text-[#06281F] mb-1">
                Full name <span className="text-[#BA1A1A]">*</span>
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-[#52655F] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  required
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Enter your full name"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#F3FFF9] border border-[#D2E7DF] text-sm text-[#06281F] focus:outline-none focus:border-[#006A62]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#06281F] mb-1">Email address</label>
              <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-[#E6F7F2] border border-[#D2E7DF] text-sm text-[#06281F]">
                <span className="truncate">{cleanEmail}</span>
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#006A62] shrink-0">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Verified
                </span>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-medium text-[#06281F]">Mobile number</label>
                <span className="text-[11px] text-[#52655F]">Optional</span>
              </div>
              <div className="flex items-center rounded-xl border border-[#D2E7DF] bg-[#F3FFF9] focus-within:border-[#006A62] focus-within:bg-white overflow-hidden transition">
                <span className="px-3 py-2.5 text-sm font-medium text-[#06281F] border-r border-[#D2E7DF] bg-white/70 shrink-0 inline-flex items-center gap-1">
                  <Phone className="w-3.5 h-3.5 text-[#006A62]" />
                  +91
                </span>
                <input
                  type="tel"
                  inputMode="numeric"
                  maxLength={10}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                  placeholder="Enter 10-digit mobile number"
                  className="flex-1 px-3 py-2.5 text-sm text-[#06281F] bg-transparent focus:outline-none"
                />
              </div>
              <p className="text-[11px] text-[#52655F] mt-1">For booking updates and move-in coordination.</p>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-medium text-[#06281F]">I am a...</label>
                <span className="text-[11px] text-[#52655F]">Optional</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {OCCUPATIONS.map((occ) => {
                  const active = occupation === occ;
                  return (
                    <button
                      key={occ}
                      type="button"
                      onClick={() => setOccupation(occ)}
                      className={`px-3.5 py-2 rounded-full text-xs font-medium border transition cursor-pointer ${
                        active
                          ? 'bg-[#006A62] text-white border-[#006A62]'
                          : 'bg-white text-[#06281F] border-[#D2E7DF] hover:bg-[#F3FFF9]'
                      }`}
                    >
                      {occ}
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="submit"
              disabled={isSavingProfile}
              className="mt-2 w-full py-3.5 rounded-full bg-[#006A62] hover:bg-[#005049] disabled:opacity-60 text-white font-medium text-sm inline-flex items-center justify-center gap-2 transition cursor-pointer"
            >
              {isSavingProfile ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <>
                  <span>Continue</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          <p className="mt-5 text-center text-[11px] text-[#52655F]">
            You&apos;re in control of your profile information.
          </p>
        </div>
      </div>
    );
  }

  // HZ-RES-007: Location Selection
  const filteredCities = POPULAR_CITIES.filter((c) =>
    c.name.toLowerCase().includes(citySearch.toLowerCase())
  );

  return (
    <div className={containerClass}>
      <div className="px-5 pt-5 pb-6 text-white max-w-lg w-full mx-auto">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => setStep('profile')}
            aria-label="Back"
            className="p-2 -ml-2 rounded-full hover:bg-white/10 cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <HostelzzzLogo theme="dark" size="sm" showTagline={false} />
          <div className="w-9" />
        </div>

        <div className="mt-5 flex items-center justify-between gap-4">
          <h1 className="font-heading text-2xl font-semibold leading-tight">
            Your next home
            <span className="block text-[#02D8B4]">starts somewhere.</span>
          </h1>
          <div className="w-12 h-12 rounded-2xl bg-[#16362C] border border-[#2D4D42] flex items-center justify-center shrink-0">
            <MapPin className="w-6 h-6 text-[#02D8B4]" />
          </div>
        </div>
      </div>

      <div className="flex-1 bg-white rounded-t-3xl px-6 pt-6 pb-8 flex flex-col justify-between max-w-lg w-full mx-auto">
        <div>
          <h2 className="font-heading text-base font-semibold text-[#06281F]">Where are you looking?</h2>
          <p className="text-xs text-[#52655F] mt-0.5 mb-4">
            Choose a city or locality to discover stays around your preferred location.
          </p>

          <div className="relative">
            <Search className="w-4 h-4 text-[#52655F] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={citySearch}
              onChange={(e) => setCitySearch(e.target.value)}
              placeholder="Search city, area or landmark"
              className="w-full pl-10 pr-4 py-3 rounded-xl bg-[#F3FFF9] border border-[#D2E7DF] text-sm text-[#06281F] placeholder:text-[#81958E] focus:outline-none focus:border-[#006A62]"
            />
          </div>

          <button
            type="button"
            disabled={isDetectingLocation}
            onClick={handleUseCurrentLocation}
            className="w-full mt-3 px-4 py-3 rounded-xl bg-[#E6F7F2] border border-[#D2E7DF] text-[#06281F] flex items-center justify-between hover:bg-[#D2E7DF]/60 transition cursor-pointer disabled:opacity-60"
          >
            <div className="flex items-center gap-3 text-left">
              <div className="w-8 h-8 rounded-full bg-white text-[#006A62] flex items-center justify-center shrink-0">
                {isDetectingLocation ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Navigation className="w-4 h-4" />
                )}
              </div>
              <div>
                <div className="text-xs font-semibold text-[#06281F]">
                  {isDetectingLocation ? 'Detecting your location...' : 'Use my current location'}
                </div>
                <div className="text-[11px] text-[#52655F]">Discover stays near you</div>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 text-[#006A62]" />
          </button>

          <p className="mt-5 mb-2.5 text-xs font-semibold text-[#06281F]">Popular cities</p>
          <div className="grid grid-cols-3 gap-2.5">
            {filteredCities.map((c) => {
              const Icon = c.icon;
              const active = selectedCity === c.name;
              return (
                <button
                  key={c.name}
                  type="button"
                  onClick={() => setSelectedCity(c.name)}
                  className={`p-3 rounded-xl border flex flex-col items-center gap-1.5 text-center transition cursor-pointer ${
                    active ? 'border-[#006A62] bg-[#E6F7F2]' : 'border-[#D2E7DF] bg-white hover:bg-[#F3FFF9]'
                  }`}
                >
                  <Icon className={`w-5 h-5 ${active ? 'text-[#006A62]' : 'text-[#52655F]'}`} />
                  <span className="text-[11px] font-medium text-[#06281F] truncate w-full">{c.name}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-7 space-y-2.5">
          <button
            type="button"
            onClick={() => handleFinishLocation(selectedCity)}
            className="w-full py-3.5 rounded-full bg-[#006A62] hover:bg-[#005049] text-white font-medium text-sm inline-flex items-center justify-center gap-2 transition cursor-pointer"
          >
            <span>Continue</span>
            <ArrowRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => handleFinishLocation(selectedCity)}
            className="w-full py-2 text-xs font-medium text-[#52655F] hover:text-[#006A62] transition cursor-pointer"
          >
            I&apos;ll choose later
          </button>
        </div>
      </div>
    </div>
  );
}
