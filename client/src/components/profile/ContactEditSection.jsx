import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Info,
  Mail,
  Phone,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { toast } from 'sonner';
import { appEnv } from '../../config/env';
import { authService } from '../../services/auth.service';
import { getErrorMessage } from '../../utils/format';
import SimulatedMobileVerifyFlow from '../auth/SimulatedMobileVerifyFlow';

const EMAIL_REGEX = /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i;

function extractIndianDigits(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
  return digits.slice(-10);
}

export default function ContactEditSection({ mode = 'mobile', user, onUpdated, onCancel }) {
  const isMobile = mode === 'mobile';
  const capabilitiesQuery = useQuery({
    queryKey: ['auth', 'capabilities'],
    queryFn: authService.getCapabilities,
    staleTime: 60000,
    enabled: isMobile && !appEnv.standaloneDemo,
  });
  const isCustomerAccount = !user?.roles?.length || user.roles.includes('CUSTOMER');
  const realSmsOtpEnabled = Boolean(capabilitiesQuery.data?.integrations?.otp);
  const useSimulatedCustomerMobile = isMobile && isCustomerAccount && !realSmsOtpEnabled;

  const [mobileDigits, setMobileDigits] = useState(() => extractIndianDigits(user?.phone));
  const [emailInput, setEmailInput] = useState(() => String(user?.email || ''));
  const [step, setStep] = useState('input'); // 'input' | 'otp'
  const [otpCode, setOtpCode] = useState('');
  const [devOtpHint, setDevOtpHint] = useState('');
  const [deliveryMode, setDeliveryMode] = useState('');
  const [resendSeconds, setResendSeconds] = useState(0);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (resendSeconds <= 0) return undefined;
    const timer = window.setInterval(() => {
      setResendSeconds((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendSeconds]);

  const normalizedPhone = mobileDigits.length === 10 ? `+91${mobileDigits}` : '';
  const normalizedEmail = emailInput.trim().toLowerCase();
  const isVerified = isMobile ? Boolean(user?.isPhoneVerified) : Boolean(user?.isEmailVerified);
  const currentDisplay = isMobile
    ? user?.phone || 'Not added yet'
    : user?.email || 'Not added yet';

  const smsFallbackMode =
    isMobile && step === 'otp' && deliveryMode === 'console' && !devOtpHint;

  const validateInput = () => {
    if (isMobile) {
      if (!/^[6-9]\d{9}$/.test(mobileDigits)) {
        return 'Please enter a valid 10-digit Indian mobile number starting with 6–9.';
      }
      if (user?.phone === normalizedPhone && user?.isPhoneVerified) {
        return 'This mobile number is already verified on your account.';
      }
      return '';
    }
    if (!EMAIL_REGEX.test(normalizedEmail)) {
      return 'Please enter a valid email address.';
    }
    if (user?.email?.toLowerCase() === normalizedEmail && user?.isEmailVerified) {
      return 'This email address is already registered on your account.';
    }
    return '';
  };

  const handleRequestOtp = async (e) => {
    if (e) e.preventDefault();
    const validationErr = validateInput();
    if (validationErr) {
      setError(validationErr);
      return;
    }

    setError('');
    setSubmitting(true);
    try {
      const res = isMobile
        ? await authService.requestPhoneOtp(normalizedPhone)
        : await authService.requestEmailOtp(normalizedEmail);
      setDeliveryMode(res?.deliveryMode || '');
      setDevOtpHint(res?.devOtp || '');
      setOtpCode('');
      setStep('otp');
      setResendSeconds(30);
      if (isMobile && res?.deliveryMode === 'console' && !res?.devOtp) {
        toast.info('SMS OTP is pending provider setup. You can save this number now as Pending.');
      } else {
        toast.success(
          isMobile
            ? `Verification code sent to ${normalizedPhone}`
            : `Verification code sent to ${normalizedEmail}`
        );
      }
    } catch (err) {
      const msg = getErrorMessage(err, 'Could not send verification code. Please try again.');
      setError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyAndSave = async (e) => {
    e.preventDefault();
    const cleanOtp = otpCode.replace(/\D/g, '');
    if (!/^\d{6}$/.test(cleanOtp)) {
      setError('Please enter the 6-digit verification code.');
      return;
    }

    setError('');
    setSubmitting(true);
    try {
      const res = isMobile
        ? await authService.verifyPhoneOtp({ phone: normalizedPhone, code: cleanOtp })
        : await authService.verifyEmailOtp({ email: normalizedEmail, code: cleanOtp });
      toast.success(
        isMobile
          ? 'Mobile number verified and saved!'
          : 'Email address verified and updated!'
      );
      onUpdated(res.user);
    } catch (err) {
      const msg = getErrorMessage(err, 'Verification failed. Please check the code and try again.');
      setError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveMobilePending = async () => {
    const validationErr = validateInput();
    if (validationErr) {
      setError(validationErr);
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      const res = await authService.updateProfile({ phone: normalizedPhone });
      toast.success('Mobile number saved (verification pending).');
      onUpdated(res.user);
    } catch (err) {
      const msg = getErrorMessage(err, 'Could not save mobile number. Please try again.');
      setError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const Icon = isMobile ? Phone : Mail;

  return (
    <div className="space-y-6 px-4 lg:px-0 pb-24 lg:pb-0">
      {/* Deep Forest Header matching Profile Edit */}
      <header className="bg-[#06281F] text-white relative overflow-hidden p-5 sm:p-6 rounded-b-[28px] lg:rounded-2xl -mx-4 lg:mx-0">
        <svg
          className="absolute -right-6 -top-2 w-44 h-44 text-[#2D4D42] opacity-35 pointer-events-none"
          viewBox="0 0 180 180"
          fill="none"
          aria-hidden="true"
        >
          <path d="M24 160V78L90 26L156 78V160" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M60 160V104H120V160" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="90" cy="70" r="14" stroke="currentColor" strokeWidth="1.2" />
        </svg>

        <div className="relative z-10 flex flex-col gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onCancel}
              aria-label="Back to Edit Profile"
              className="w-11 h-11 rounded-full bg-[#16362C] border border-[#2D4D42] flex items-center justify-center text-white shrink-0 hover:bg-[#003732] transition cursor-pointer"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <span className="text-[11px] font-medium uppercase tracking-wider text-[#02D8B4] block">
                CONTACT SECURITY
              </span>
              <h1 className="font-headline text-xl sm:text-2xl font-semibold text-white">
                {isMobile ? 'Update mobile number' : 'Update email address'}
              </h1>
            </div>
          </div>
          <p className="text-xs sm:text-sm text-[#ABCEC0]">
            {isMobile
              ? 'We verify your mobile number so hostel owners can reach you for holds and check-ins.'
              : 'Your registered email is used for login verification codes, hold alerts, and receipts.'}
          </p>
        </div>
      </header>

      {/* Current Contact Card */}
      <section className="bg-white border border-[#DEE5E1] rounded-2xl p-4 sm:p-5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <span className="w-10 h-10 rounded-xl bg-[#E6F7F2] text-[#008B80] flex items-center justify-center shrink-0">
            <Icon className="w-5 h-5" />
          </span>
          <div className="min-w-0">
            <span className="block text-xs text-[#52655F]">
              {isMobile ? 'Current registered mobile' : 'Current registered email'}
            </span>
            <span className="block text-sm font-medium text-[#06281F] truncate tabular-nums">
              {currentDisplay}
            </span>
          </div>
        </div>
        <span
          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium shrink-0 ${
            isVerified
              ? 'bg-[#E6F7F2] border border-[#D2E7DF] text-[#006A62]'
              : 'bg-[#F4F8F6] border border-[#DEE5E1] text-[#52655F]'
          }`}
        >
          <CheckCircle2 className="w-3.5 h-3.5" />
          {isVerified ? 'Verified' : 'Pending'}
        </span>
      </section>

      {/* Edit / OTP Form Card */}
      <section className="bg-white border border-[#DEE5E1] rounded-2xl p-4 sm:p-5 space-y-5">
        {useSimulatedCustomerMobile ? (
          <SimulatedMobileVerifyFlow
            initialPhone={user?.phone || ''}
            user={user}
            onVerified={(updatedUser) => {
              toast.success('Mobile number verified and saved!');
              onUpdated(updatedUser);
            }}
            onCancel={onCancel}
          />
        ) : step === 'input' ? (
          <form onSubmit={handleRequestOtp} className="space-y-4" noValidate>
            {isMobile ? (
              <div className="space-y-1.5">
                <label htmlFor="contact-mobile-input" className="block text-xs font-medium text-[#06281F]">
                  New mobile number
                </label>
                <div className="flex items-stretch gap-2">
                  <span className="h-12 px-3.5 rounded-xl bg-[#F3FFF9] border border-[#DEE5E1] text-sm font-medium text-[#06281F] inline-flex items-center shrink-0">
                    +91
                  </span>
                  <input
                    id="contact-mobile-input"
                    type="tel"
                    inputMode="numeric"
                    autoComplete="tel-national"
                    maxLength={10}
                    value={mobileDigits}
                    onChange={(e) => {
                      const next = e.target.value.replace(/\D/g, '').slice(0, 10);
                      setMobileDigits(next);
                      if (error) setError('');
                    }}
                    placeholder="Enter 10-digit mobile number"
                    aria-invalid={Boolean(error)}
                    className={`flex-1 min-w-0 h-12 px-4 rounded-xl bg-white border text-sm text-[#06281F] tabular-nums focus:outline-none ${
                      error ? 'border-[#B42318]' : 'border-[#DEE5E1] focus:border-[#008B80]'
                    }`}
                  />
                </div>
                <p className="text-xs text-[#52655F]">
                  Enter a valid 10-digit Indian mobile number (saved as +91XXXXXXXXXX).
                </p>
              </div>
            ) : (
              <div className="space-y-1.5">
                <label htmlFor="contact-email-input" className="block text-xs font-medium text-[#06281F]">
                  New email address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#008B80] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="contact-email-input"
                    type="email"
                    autoComplete="email"
                    value={emailInput}
                    onChange={(e) => {
                      setEmailInput(e.target.value);
                      if (error) setError('');
                    }}
                    placeholder="you@example.com"
                    aria-invalid={Boolean(error)}
                    className={`w-full h-12 pl-10 pr-4 rounded-xl bg-white border text-sm text-[#06281F] focus:outline-none ${
                      error ? 'border-[#B42318]' : 'border-[#DEE5E1] focus:border-[#008B80]'
                    }`}
                  />
                </div>
                <p className="text-xs text-[#52655F]">
                  We&apos;ll send a 6-digit verification code to confirm this email belongs to you.
                </p>
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="rounded-xl bg-[#FEF3F2] border border-[#FECDCA] px-3.5 py-2.5 text-xs font-medium text-[#B42318]"
              >
                {error}
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
              <button
                type="submit"
                disabled={submitting}
                className="flex-1 h-12 rounded-xl bg-[#02D8B4] text-[#06281F] text-sm font-semibold inline-flex items-center justify-center gap-2 hover:opacity-95 disabled:opacity-60 transition cursor-pointer"
              >
                {submitting ? 'Sending code...' : 'Send verification code'}
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={onCancel}
                className="sm:w-32 h-12 rounded-xl bg-white border border-[#DEE5E1] text-[#06281F] text-sm font-medium hover:bg-[#F3FFF9] transition cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleVerifyAndSave} className="space-y-4" noValidate>
            <div className="rounded-xl bg-[#F3FFF9] border border-[#D2E7DF] p-3.5 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <span className="block text-[11px] font-medium uppercase tracking-wider text-[#006A62]">
                  {isMobile ? 'Mobile number' : 'Email address'}
                </span>
                <span className="block text-sm font-semibold text-[#06281F] truncate tabular-nums">
                  {isMobile ? normalizedPhone : normalizedEmail}
                </span>
              </div>
              <button
                type="button"
                disabled={submitting}
                onClick={() => {
                  setStep('input');
                  setOtpCode('');
                  setError('');
                  setDevOtpHint('');
                }}
                className="text-xs font-semibold text-[#006A62] hover:underline shrink-0 cursor-pointer"
              >
                Change
              </button>
            </div>

            {smsFallbackMode ? (
              <div className="space-y-4">
                <div className="rounded-xl bg-[#FFFBEB] border border-[#FDE68A] p-3.5 flex items-start gap-2.5 text-xs text-[#92400E] leading-relaxed">
                  <Info className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>
                    Live SMS OTP is not active yet. You can save <strong>{normalizedPhone}</strong> now with status <strong>Pending</strong>, and verify it once SMS OTP is enabled.
                  </span>
                </div>

                {error && (
                  <div
                    role="alert"
                    className="rounded-xl bg-[#FEF3F2] border border-[#FECDCA] px-3.5 py-2.5 text-xs font-medium text-[#B42318]"
                  >
                    {error}
                  </div>
                )}

                <div className="flex flex-col sm:flex-row gap-2.5">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={handleSaveMobilePending}
                    className="flex-1 h-12 rounded-xl bg-[#02D8B4] text-[#06281F] text-sm font-semibold inline-flex items-center justify-center gap-2 hover:opacity-95 disabled:opacity-60 transition cursor-pointer"
                  >
                    <Check className="w-4 h-4" />
                    <span>{submitting ? 'Saving...' : 'Save number (Pending verification)'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={onCancel}
                    className="sm:w-32 h-12 rounded-xl bg-white border border-[#DEE5E1] text-[#06281F] text-sm font-medium hover:bg-[#F3FFF9] transition cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className="space-y-1.5">
                  <label htmlFor="contact-otp-input" className="block text-xs font-medium text-[#06281F]">
                    6-digit verification code
                  </label>
                  <input
                    id="contact-otp-input"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    value={otpCode}
                    onChange={(e) => {
                      setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6));
                      if (error) setError('');
                    }}
                    placeholder="Enter 6-digit OTP"
                    aria-invalid={Boolean(error)}
                    className={`w-full h-12 px-4 rounded-xl bg-white border text-base tracking-[0.28em] font-semibold text-center text-[#06281F] tabular-nums focus:outline-none ${
                      error ? 'border-[#B42318]' : 'border-[#DEE5E1] focus:border-[#008B80]'
                    }`}
                  />
                  {devOtpHint && (
                    <div className="inline-flex items-center gap-1.5 rounded-lg bg-[#E6F7F2] border border-[#D2E7DF] px-2.5 py-1 text-xs font-medium text-[#006A62]">
                      <Info className="w-3.5 h-3.5" />
                      <span>Test OTP code: <strong className="tracking-wider">{devOtpHint}</strong></span>
                    </div>
                  )}
                </div>

                {error && (
                  <div
                    role="alert"
                    className="rounded-xl bg-[#FEF3F2] border border-[#FECDCA] px-3.5 py-2.5 text-xs font-medium text-[#B42318]"
                  >
                    {error}
                  </div>
                )}

                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#52655F]">Didn&apos;t receive the code?</span>
                  <button
                    type="button"
                    disabled={resendSeconds > 0 || submitting}
                    onClick={() => handleRequestOtp()}
                    className="inline-flex items-center gap-1 font-semibold text-[#006A62] disabled:text-[#81958E] cursor-pointer disabled:cursor-not-allowed"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>{resendSeconds > 0 ? `Resend in ${resendSeconds}s` : 'Resend code'}</span>
                  </button>
                </div>

                <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                  <button
                    type="submit"
                    disabled={submitting || otpCode.length !== 6}
                    className="flex-1 h-12 rounded-xl bg-[#02D8B4] text-[#06281F] text-sm font-semibold inline-flex items-center justify-center gap-2 hover:opacity-95 disabled:bg-[#DEE5E1] disabled:text-[#52655F] disabled:cursor-not-allowed transition cursor-pointer"
                  >
                    <Check className="w-4 h-4" />
                    <span>{submitting ? 'Verifying...' : 'Verify & Save'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={onCancel}
                    className="sm:w-32 h-12 rounded-xl bg-white border border-[#DEE5E1] text-[#06281F] text-sm font-medium hover:bg-[#F3FFF9] transition cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </>
            )}
          </form>
        )}
      </section>

      {/* Security note */}
      <div className="bg-[#E6F7F2] border border-[#D2E7DF] rounded-2xl p-4 flex items-start gap-3">
        <span className="w-10 h-10 rounded-xl bg-white text-[#008B80] flex items-center justify-center shrink-0">
          <ShieldCheck className="w-5 h-5" />
        </span>
        <div className="space-y-0.5">
          <h2 className="font-headline text-sm font-semibold text-[#06281F]">Protected with verification</h2>
          <p className="text-xs text-[#52655F]">
            Only one account can use each mobile number or email address. Updates apply everywhere across your Hostelzzz profile right away.
          </p>
        </div>
      </div>
    </div>
  );
}
