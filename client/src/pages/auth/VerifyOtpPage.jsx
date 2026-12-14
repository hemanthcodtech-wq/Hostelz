import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { KeyRound, Mail } from 'lucide-react';
import { authService } from '../../services/auth.service';
import { useAuthStore } from '../../store/useAuthStore';
import { getErrorMessage } from '../../utils/format';

export default function VerifyOtpPage() {
  const navigate = useNavigate();
  const setAuth = useAuthStore((s) => s.setAuth);
  const [identifier, setIdentifier] = useState('');
  const [channel, setChannel] = useState('EMAIL');
  const [code, setCode] = useState('');
  const [step, setStep] = useState('REQUEST');
  const [loading, setLoading] = useState(false);

  const handleRequest = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await authService.requestOtp({ identifier, channel, purpose: 'LOGIN' });
      setStep('VERIFY');
      toast.success(`OTP sent via ${res.deliveryMode}. Expires in ${res.expiresInMinutes} mins.`);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleVerify = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await authService.verifyOtp({ identifier, purpose: 'LOGIN', code });
      if (res.accessToken && res.user) {
        setAuth({ user: res.user, memberships: res.memberships || [], accessToken: res.accessToken });
        toast.success('Signed in via OTP!');
        navigate('/', { replace: true });
      } else {
        toast.success('Verification complete! Please login.');
        navigate('/login');
      }
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col justify-center px-6 sm:px-10 py-8 max-w-md w-full mx-auto">
      <h1 className="font-heading text-2xl font-extrabold text-[#101820] text-center">OTP Verification</h1>
      <p className="text-sm text-[#64748B] text-center mt-1 mb-6">
        Sign in or verify your email/phone with a one-time passcode.
      </p>

      {step === 'REQUEST' ? (
        <form onSubmit={handleRequest} className="space-y-4">
          <div className="flex gap-2">
            {['EMAIL', 'PHONE'].map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setChannel(c)}
                className={`flex-1 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                  channel === c ? 'bg-[#063B49] text-white border-[#063B49]' : 'border-slate-200 text-[#64748B]'
                }`}
              >
                {c === 'EMAIL' ? 'Email OTP' : 'Mobile SMS OTP'}
              </button>
            ))}
          </div>
          <div className="relative">
            <Mail className="w-4 h-4 text-[#007F80] absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              required
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder={channel === 'EMAIL' ? 'Enter your email' : 'Enter mobile number'}
              className="w-full pl-11 pr-4 py-3 rounded-[14px] border border-slate-200 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 rounded-full hz-primary-gradient text-white font-bold text-sm cursor-pointer"
          >
            {loading ? 'Sending...' : 'Send 6-Digit OTP'}
          </button>
        </form>
      ) : (
        <form onSubmit={handleVerify} className="space-y-4">
          <div className="relative">
            <KeyRound className="w-4 h-4 text-[#19B84B] absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              required
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="Enter 6-digit OTP"
              className="w-full pl-11 pr-4 py-3 rounded-[14px] border border-slate-200 text-sm tracking-widest font-bold"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 rounded-full hz-primary-gradient text-white font-bold text-sm cursor-pointer"
          >
            {loading ? 'Verifying...' : 'Verify & Continue'}
          </button>
        </form>
      )}

      <div className="mt-5 text-center">
        <Link to="/login" className="text-xs font-semibold text-[#007F80] hover:underline">
          ← Back to Password Login
        </Link>
      </div>
    </div>
  );
}
