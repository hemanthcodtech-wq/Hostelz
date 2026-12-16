import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  ArrowLeft,
  ArrowRight,
  BedDouble,
  Building2,
  Camera,
  Check,
  CheckCircle2,
  Compass,
  Globe,
  Info,
  Mail,
  MapPin,
  Navigation,
  Search,
  Smartphone,
  Sparkles,
  User,
} from 'lucide-react';
import { toast } from 'sonner';
import HostelzzzLogo from '../common/HostelzzzLogo';
import { useAppStore } from '../../store/useAppStore';
import { useAuthStore } from '../../store/useAuthStore';

const LANGUAGES = [
  { code: 'en', badge: 'A', label: 'English', sub: 'English (Default)' },
  { code: 'te', badge: 'తె', label: 'తెలుగు', sub: 'Telugu' },
  { code: 'hi', badge: 'अ', label: 'हिन्दी', sub: 'Hindi' },
];

const POPULAR_CITIES = [
  { name: 'Hyderabad', icon: Building2 },
  { name: 'Visakhapatnam', icon: Compass },
  { name: 'Vijayawada', icon: MapPin },
  { name: 'Bengaluru', icon: Building2 },
  { name: 'Chennai', icon: MapPin },
  { name: 'Pune', icon: Building2 },
];

const OCCUPATIONS = ['Student', 'Working professional', 'Other'];

function maskIndianPhone(digits) {
  const clean = (digits || '9876543210').replace(/\D/g, '').slice(-10).padStart(10, '9');
  return `+91 ${clean.slice(0, 2)}••• ••${clean.slice(-3)}`;
}

/**
 * Complete Stitch HZ-RES-002-V2 -> HZ-RES-007 Customer Registration & Login Flow
 * Works 100% offline with demo data (no backend required).
 */
export default function StitchCustomerAuthFlow({
  initialStep = 'welcome', // 'welcome' | 'language' | 'phone' | 'otp' | 'profile' | 'location'
  onComplete,
  onExploreGuest,
  embedded = false, // true when rendered inside /login or /register
}) {
  const navigate = useNavigate();
  const { i18n } = useTranslation();
  const { city, setCity, completeOnboarding } = useAppStore();
  const setAuth = useAuthStore((s) => s.setAuth);

  const [step, setStep] = useState(initialStep);
  const [selectedLang, setSelectedLang] = useState(i18n.language || 'en');
  const [phone, setPhone] = useState('9876543210');
  const [otpDigits, setOtpDigits] = useState(['1', '2', '3', '4', '5', '6']);
  const [resendSeconds, setResendSeconds] = useState(29);
  const [avatarPreview, setAvatarPreview] = useState('');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [occupation, setOccupation] = useState('Student');
  const [selectedCity, setSelectedCity] = useState(city || 'Visakhapatnam');
  const [citySearch, setCitySearch] = useState('');

  const otpRefs = useRef([]);

  useEffect(() => {
    if (step !== 'otp' || resendSeconds <= 0) return undefined;
    const t = setTimeout(() => setResendSeconds((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [step, resendSeconds]);

  const handleLanguagePick = (code) => {
    setSelectedLang(code);
    i18n.changeLanguage(code);
    localStorage.setItem('hz_lang', code);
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

  const handleSendOtp = (e) => {
    e.preventDefault();
    const clean = phone.replace(/\D/g, '');
    if (clean.length !== 10) {
      toast.error('Please enter a valid 10-digit mobile number.');
      return;
    }
    setResendSeconds(29);
    toast.success(`Demo OTP 123456 sent to +91 ${clean}`);
    setStep('otp');
  };

  const handleOtpChange = (idx, val) => {
    const clean = val.replace(/\D/g, '').slice(-1);
    const next = [...otpDigits];
    next[idx] = clean;
    setOtpDigits(next);
    if (clean && idx < 5) {
      otpRefs.current[idx + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (idx, e) => {
    if (e.key === 'Backspace' && !otpDigits[idx] && idx > 0) {
      otpRefs.current[idx - 1]?.focus();
    }
  };

  const handleVerifyOtp = (e) => {
    e.preventDefault();
    const code = otpDigits.join('');
    if (code.length !== 6) {
      toast.error('Enter the 6-digit verification code.');
      return;
    }
    toast.success('Mobile number verified!');
    setStep('profile');
  };

  const handleAvatarUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setAvatarPreview(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleProfileContinue = (e) => {
    e.preventDefault();
    const trimmed = fullName.trim() || 'Alex Sharma';
    const cleanPhone = phone.replace(/\D/g, '').slice(-10) || '9876543210';
    const demoUser = {
      _id: `demo-user-${cleanPhone}`,
      fullName: trimmed,
      phone: `+91${cleanPhone}`,
      email: email.trim() || `${trimmed.toLowerCase().replace(/\s+/g, '.')}@hostelzzz.demo`,
      occupation,
      avatarUrl: avatarPreview || '',
      preferredCity: selectedCity,
      roles: ['CUSTOMER'],
      isPhoneVerified: true,
    };
    setAuth({
      user: demoUser,
      memberships: [],
      accessToken: `demo-token-${Date.now()}`,
    });
    toast.success(`Welcome, ${trimmed}!`);
    setStep('location');
  };

  const handleFinishLocation = (chosenCity) => {
    const finalCity = chosenCity || selectedCity || 'Visakhapatnam';
    setCity(finalCity);
    completeOnboarding();
    if (onComplete) {
      onComplete();
    } else {
      navigate('/', { replace: true });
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
            className="w-full h-full object-cover opacity-75"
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
              Find your stay. Feel at home.
            </h1>
            <p className="text-xs text-[#52655F] mt-2 leading-relaxed">
              Discover hostels, PGs and co-living spaces that fit your lifestyle, budget and everyday needs.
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
              <span>Get started</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <div className="text-center text-xs text-[#52655F]">
              Already have an account?{' '}
              <button
                type="button"
                onClick={() => setStep('phone')}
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
            onClick={() => setStep('phone')}
            className="mt-6 w-full py-3.5 rounded-full bg-[#06281F] hover:bg-[#16362C] text-white font-medium text-sm inline-flex items-center justify-center gap-2 transition cursor-pointer"
          >
            <span>Continue</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  // HZ-RES-004: Login / Sign Up with Mobile Number
  if (step === 'phone') {
    const cleanLen = phone.replace(/\D/g, '').length;
    return (
      <div className={containerClass}>
        <div className="px-5 pt-5 pb-6 text-white max-w-lg w-full mx-auto">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => setStep('language')}
              aria-label="Back"
              className="p-2 -ml-2 rounded-full hover:bg-white/10 cursor-pointer"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => setStep('language')}
              className="px-3 py-1 rounded-full bg-[#16362C] border border-[#2D4D42] text-xs font-medium text-white cursor-pointer"
            >
              {(selectedLang || 'en').toUpperCase()}
            </button>
          </div>
          <div className="mt-4 flex justify-center">
            <HostelzzzLogo theme="dark" size="md" showTagline showCategories />
          </div>
        </div>

        <div className="flex-1 bg-white rounded-t-3xl px-6 pt-7 pb-8 flex flex-col justify-between max-w-lg w-full mx-auto">
          <form onSubmit={handleSendOtp} className="space-y-4">
            <div>
              <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#006A62]">
                LET&apos;S GET STARTED
              </p>
              <h1 className="font-heading text-2xl font-semibold text-[#06281F] mt-1">
                Your next stay starts here.
              </h1>
              <p className="text-xs text-[#52655F] mt-1.5">
                Log in or create an account with your mobile number.
              </p>
            </div>

            <div className="pt-2">
              <label className="block text-xs font-medium text-[#06281F] mb-1.5">Mobile number</label>
              <div className="flex items-center rounded-xl border border-[#D2E7DF] bg-[#F3FFF9] focus-within:border-[#006A62] focus-within:bg-white overflow-hidden transition">
                <span className="px-3.5 py-3 text-sm font-medium text-[#06281F] border-r border-[#D2E7DF] bg-white/70 shrink-0">
                  🇮🇳 +91
                </span>
                <input
                  type="tel"
                  inputMode="numeric"
                  maxLength={10}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                  placeholder="Enter mobile number"
                  className="flex-1 px-3.5 py-3 text-sm text-[#06281F] bg-transparent focus:outline-none"
                />
              </div>
              <p className="mt-2 text-[11px] text-[#52655F] flex items-center gap-1.5">
                <Info className="w-3.5 h-3.5 text-[#008B80]" />
                We&apos;ll send you a one-time verification code.
              </p>
            </div>

            {/* Demo Mode Banner */}
            <div className="p-3 rounded-xl bg-[#E6F7F2] border border-[#D2E7DF] flex items-center justify-between gap-2 text-[11px] text-[#06281F]">
              <span className="inline-flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#006A62] shrink-0" />
                Demo mode: any 10-digit number works offline
              </span>
              <button
                type="button"
                onClick={() => setPhone('9876543210')}
                className="font-semibold text-[#006A62] hover:underline shrink-0 cursor-pointer"
              >
                Use demo
              </button>
            </div>

            <button
              type="submit"
              disabled={cleanLen !== 10}
              className={`w-full py-3.5 rounded-full font-medium text-sm inline-flex items-center justify-center gap-2 transition cursor-pointer ${
                cleanLen === 10
                  ? 'bg-[#006A62] hover:bg-[#005049] text-white'
                  : 'bg-[#D2E7DF] text-[#52655F] cursor-not-allowed'
              }`}
            >
              <span>Get OTP</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <div className="mt-6 space-y-3 text-center">
            <button
              type="button"
              onClick={handleGuestExplore}
              className="text-xs font-medium text-[#006A62] hover:underline cursor-pointer"
            >
              Explore as guest
            </button>
            <p className="text-[11px] text-[#52655F]">
              By continuing, you agree to our{' '}
              <Link to="/terms" className="underline text-[#06281F]">Terms of Service</Link> and{' '}
              <Link to="/privacy" className="underline text-[#06281F]">Privacy Policy</Link>.
            </p>
          </div>
        </div>
      </div>
    );
  }

  // HZ-RES-005: OTP Verification
  if (step === 'otp') {
    const codeLen = otpDigits.join('').length;
    return (
      <div className={containerClass}>
        <div className="px-5 pt-5 pb-5 text-white max-w-lg w-full mx-auto flex items-center justify-between">
          <button
            type="button"
            onClick={() => setStep('phone')}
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
              <Smartphone className="w-5 h-5" />
            </div>

            <div>
              <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#006A62]">
                ONE QUICK STEP
              </p>
              <h1 className="font-heading text-2xl font-semibold text-[#06281F] mt-1">
                Verify your mobile number.
              </h1>
              <p className="text-xs text-[#52655F] mt-1.5">
                Enter the 6-digit verification code sent to your mobile number.
              </p>
            </div>

            <div className="flex items-center justify-between text-xs pt-1">
              <span className="font-semibold text-[#06281F]">{maskIndianPhone(phone)}</span>
              <button
                type="button"
                onClick={() => setStep('phone')}
                className="font-medium text-[#006A62] hover:underline cursor-pointer"
              >
                Edit number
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
                  maxLength={1}
                  value={d}
                  onChange={(e) => handleOtpChange(idx, e.target.value)}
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
                  onClick={() => {
                    setResendSeconds(29);
                    setOtpDigits(['1', '2', '3', '4', '5', '6']);
                    toast.success('Demo OTP 123456 resent');
                  }}
                  className="font-semibold text-[#006A62] hover:underline cursor-pointer"
                >
                  Resend code
                </button>
              )}
            </div>

            <button
              type="submit"
              disabled={codeLen !== 6}
              className={`w-full py-3.5 rounded-full font-medium text-sm inline-flex items-center justify-center gap-2 transition cursor-pointer ${
                codeLen === 6
                  ? 'bg-[#006A62] hover:bg-[#005049] text-white'
                  : 'bg-[#D2E7DF] text-[#52655F] cursor-not-allowed'
              }`}
            >
              <span>Verify &amp; continue</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <p className="mt-6 text-center text-[11px] text-[#52655F]">
            Your verification code is for your use only. (Demo OTP: 123456)
          </p>
        </div>
      </div>
    );
  }

  // HZ-RES-006: Profile Setup
  if (step === 'profile') {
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
              Mobile number verified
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
                <div className="text-[11px] text-[#52655F]">Optional</div>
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
              <label className="block text-xs font-medium text-[#06281F] mb-1">Mobile number</label>
              <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[#E6F7F2] border border-[#D2E7DF] text-sm text-[#06281F]">
                <span>{maskIndianPhone(phone)}</span>
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#006A62]">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Verified
                </span>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-medium text-[#06281F]">Email address</label>
                <span className="text-[11px] text-[#52655F]">Optional</span>
              </div>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#52655F] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter your email address"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#F3FFF9] border border-[#D2E7DF] text-sm text-[#06281F] focus:outline-none focus:border-[#006A62]"
                />
              </div>
              <p className="text-[11px] text-[#52655F] mt-1">For booking updates and payment receipts.</p>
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
              className="mt-2 w-full py-3.5 rounded-full bg-[#006A62] hover:bg-[#005049] text-white font-medium text-sm inline-flex items-center justify-center gap-2 transition cursor-pointer"
            >
              <span>Continue</span>
              <ArrowRight className="w-4 h-4" />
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
            onClick={() => handleFinishLocation(selectedCity)}
            className="w-full mt-3 px-4 py-3 rounded-xl bg-[#E6F7F2] border border-[#D2E7DF] text-[#06281F] flex items-center justify-between hover:bg-[#D2E7DF]/60 transition cursor-pointer"
          >
            <div className="flex items-center gap-3 text-left">
              <div className="w-8 h-8 rounded-full bg-white text-[#006A62] flex items-center justify-center shrink-0">
                <Navigation className="w-4 h-4" />
              </div>
              <div>
                <div className="text-xs font-semibold text-[#06281F]">Use my current location</div>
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
