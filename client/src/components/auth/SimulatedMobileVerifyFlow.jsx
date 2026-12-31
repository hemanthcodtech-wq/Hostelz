import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, CheckCircle2, Loader2, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { authService } from '../../services/auth.service';
import { getErrorMessage } from '../../utils/format';
import {
  extractIndianMobileDigits,
  formatIndianMobileDisplay,
  validateCustomerIndianMobile,
} from '../../utils/phoneValidation';

const SEND_DELAY_MS = 1250; // 1.0–1.5s sending spinner (no SMS API called)
const DETECT_DELAY_MS = 2800; // 2.5–3.5s auto-detect simulation
const DIGIT_STEP_MS = 115; // quick sequential 6-box fill
const VERIFIED_PAUSE_MS = 1100; // brief confirmation before moving on

function generateRandomSixDigits() {
  return Array.from({ length: 6 }, () => String(Math.floor(Math.random() * 10)));
}

export default function SimulatedMobileVerifyFlow({
  initialPhone = '',
  user = null,
  submitLabel = 'Send Verification Code',
  onVerified,
  onCancel = null,
  showSkipCurrentCheck = false,
}) {
  const [digits, setDigits] = useState(() => extractIndianMobileDigits(initialPhone));
  const [phase, setPhase] = useState('input'); // 'input' | 'sending' | 'detecting' | 'filling' | 'saving' | 'verified'
  const [otpDigits, setOtpDigits] = useState(['', '', '', '', '', '']);
  const [error, setError] = useState('');
  const timersRef = useRef([]);

  const clearTimers = useCallback(() => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
  }, []);

  const schedule = useCallback((fn, ms) => {
    const id = window.setTimeout(() => {
      timersRef.current = timersRef.current.filter((t) => t !== id);
      fn();
    }, ms);
    timersRef.current.push(id);
    return id;
  }, []);

  useEffect(() => clearTimers, [clearTimers]);

  const displayPhone = formatIndianMobileDisplay(digits);

  const persistVerifiedNumber = useCallback(
    async (normalizedPhone) => {
      setPhase('saving');
      try {
        const res = await authService.confirmSimulatedPhone(normalizedPhone);
        const savedUser = res?.user || {
          ...user,
          phone: normalizedPhone,
          isPhoneVerified: true,
          phoneVerificationMethod: 'SIMULATED',
        };
        setPhase('verified');
        schedule(() => {
          onVerified?.(savedUser);
        }, VERIFIED_PAUSE_MS);
      } catch (err) {
        const msg = getErrorMessage(err, 'Could not verify mobile number. Please try again.');
        setPhase('input');
        setOtpDigits(['', '', '', '', '', '']);
        setError(msg);
        toast.error(msg);
      }
    },
    [onVerified, schedule, user]
  );

  const startAutoDetectSimulation = useCallback(
    (normalizedPhone) => {
      setOtpDigits(['', '', '', '', '', '']);
      setPhase('detecting');

      schedule(() => {
        const generated = generateRandomSixDigits();
        setPhase('filling');

        generated.forEach((digit, idx) => {
          schedule(() => {
            setOtpDigits((prev) => {
              const next = [...prev];
              next[idx] = digit;
              return next;
            });
            if (idx === 5) {
              schedule(() => {
                persistVerifiedNumber(normalizedPhone);
              }, 260);
            }
          }, idx * DIGIT_STEP_MS);
        });
      }, DETECT_DELAY_MS);
    },
    [persistVerifiedNumber, schedule]
  );

  const handleSendCode = (e) => {
    e.preventDefault();
    const check = validateCustomerIndianMobile(digits);
    if (!check.valid) {
      setError(check.error);
      return;
    }
    if (!showSkipCurrentCheck && user?.phone === check.normalized && user?.isPhoneVerified) {
      setError('This mobile number is already verified on your account.');
      return;
    }

    setError('');
    setPhase('sending');
    schedule(() => {
      startAutoDetectSimulation(check.normalized);
    }, SEND_DELAY_MS);
  };

  const handleChangeNumber = () => {
    clearTimers();
    setPhase('input');
    setOtpDigits(['', '', '', '', '', '']);
    setError('');
  };

  if (phase === 'verified') {
    return (
      <div className="py-6 flex flex-col items-center text-center space-y-3" role="status" aria-live="polite">
        <div className="w-16 h-16 rounded-full bg-[#E6F7F2] border-2 border-[#02D8B4] flex items-center justify-center text-[#006A62]">
          <CheckCircle2 className="w-9 h-9" />
        </div>
        <div className="space-y-1">
          <h2 className="font-headline text-xl font-semibold text-[#06281F]">Number Verified</h2>
          <p className="text-sm font-medium text-[#006A62] tabular-nums">{displayPhone}</p>
          <p className="text-xs text-[#52655F]">
            Saved securely to your account. Continuing...
          </p>
        </div>
      </div>
    );
  }

  if (phase === 'detecting' || phase === 'filling' || phase === 'saving') {
    return (
      <div className="space-y-5" role="status" aria-live="polite">
        <div className="rounded-xl bg-[#F3FFF9] border border-[#D2E7DF] p-3.5 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <span className="block text-[11px] font-medium uppercase tracking-wider text-[#006A62]">
              Verifying mobile
            </span>
            <span className="block text-sm font-semibold text-[#06281F] truncate tabular-nums">
              {displayPhone}
            </span>
          </div>
          <button
            type="button"
            disabled={phase === 'saving'}
            onClick={handleChangeNumber}
            className="text-xs font-semibold text-[#006A62] hover:underline disabled:opacity-40 cursor-pointer shrink-0"
          >
            Change
          </button>
        </div>

        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#06281F]">6-digit verification code</span>
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#006A62]">
              <ShieldCheck className="w-3.5 h-3.5" />
              Auto-verify
            </span>
          </div>

          <div className="grid grid-cols-6 gap-2 sm:gap-2.5">
            {otpDigits.map((val, idx) => (
              <div
                key={idx}
                aria-label={`OTP digit ${idx + 1}`}
                className={`h-12 sm:h-14 rounded-xl border-2 flex items-center justify-center font-heading text-xl font-semibold tabular-nums transition-all duration-150 ${
                  val
                    ? 'border-[#008B80] bg-[#E6F7F2] text-[#06281F] scale-[1.03]'
                    : 'border-[#D2E7DF] bg-[#F3FFF9] text-[#81958E]'
                }`}
              >
                {val || '•'}
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl bg-[#E6F7F2]/80 border border-[#D2E7DF] px-4 py-3 flex items-center justify-center gap-2.5 text-xs sm:text-sm font-medium text-[#006A62]">
          <Loader2 className="w-4 h-4 animate-spin shrink-0" />
          <span>
            {phase === 'detecting'
              ? 'Auto-detecting SMS OTP...'
              : phase === 'filling'
                ? 'Reading verification code...'
                : 'Confirming and saving number...'}
          </span>
        </div>

        {onCancel && (
          <button
            type="button"
            disabled={phase === 'saving'}
            onClick={() => {
              clearTimers();
              onCancel();
            }}
            className="w-full h-11 rounded-xl bg-white border border-[#DEE5E1] text-[#06281F] text-sm font-medium hover:bg-[#F3FFF9] disabled:opacity-50 transition cursor-pointer"
          >
            Cancel
          </button>
        )}
      </div>
    );
  }

  return (
    <form onSubmit={handleSendCode} className="space-y-4" noValidate>
      <div className="space-y-1.5">
        <label htmlFor="sim-mobile-input" className="block text-xs font-semibold text-[#06281F]">
          Mobile number
        </label>
        <div className="flex items-stretch gap-2">
          <span className="h-12 px-3.5 rounded-xl bg-[#F3FFF9] border border-[#D2E7DF] text-sm font-medium text-[#06281F] inline-flex items-center shrink-0">
            +91
          </span>
          <input
            id="sim-mobile-input"
            type="tel"
            inputMode="numeric"
            autoComplete="tel-national"
            maxLength={10}
            disabled={phase === 'sending'}
            value={digits}
            onChange={(e) => {
              const next = e.target.value.replace(/\D/g, '').slice(0, 10);
              setDigits(next);
              if (error) setError('');
            }}
            placeholder="Enter 10-digit mobile number"
            aria-invalid={Boolean(error)}
            className={`flex-1 min-w-0 h-12 px-4 rounded-xl bg-[#F3FFF9] border text-sm text-[#06281F] tabular-nums focus:outline-none focus:bg-white transition ${
              error ? 'border-[#B42318]' : 'border-[#D2E7DF] focus:border-[#008B80]'
            }`}
          />
        </div>
        <p className="text-xs text-[#52655F]">
          Enter your genuine 10-digit Indian mobile number (starting with 6, 7, 8, or 9).
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl bg-[#FEF3F2] border border-[#FECDCA] px-3.5 py-2.5 text-xs font-medium text-[#B42318]"
        >
          {error}
        </div>
      )}

      <div className={`flex flex-col ${onCancel ? 'sm:flex-row' : ''} gap-2.5 pt-1`}>
        <button
          type="submit"
          disabled={phase === 'sending' || digits.length !== 10}
          className={`flex-1 h-12 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2 transition ${
            phase === 'sending' || digits.length === 10
              ? 'bg-[#02D8B4] text-[#06281F] hover:opacity-95 cursor-pointer'
              : 'bg-[#DEE5E1] text-[#52655F] cursor-not-allowed'
          }`}
        >
          {phase === 'sending' ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Sending verification code...</span>
            </>
          ) : (
            <>
              <span>{submitLabel}</span>
              <ArrowRight className="w-4 h-4" />
            </>
          )}
        </button>

        {onCancel && (
          <button
            type="button"
            disabled={phase === 'sending'}
            onClick={() => {
              clearTimers();
              onCancel();
            }}
            className="sm:w-32 h-12 rounded-xl bg-white border border-[#DEE5E1] text-[#06281F] text-sm font-medium hover:bg-[#F3FFF9] disabled:opacity-50 transition cursor-pointer"
          >
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
