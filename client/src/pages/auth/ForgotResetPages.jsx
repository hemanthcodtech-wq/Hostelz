import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { authService } from '../../services/auth.service';
import { getErrorMessage } from '../../utils/format';

export function ForgotPasswordPage() {
  const [identifier, setIdentifier] = useState('');
  const [sent, setSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    try {
      await authService.forgotPassword(identifier);
      setSent(true);
      toast.success('Reset instructions issued if an account exists.');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col justify-center px-6 sm:px-10 py-8 max-w-md w-full mx-auto">
      <h1 className="font-heading text-2xl font-extrabold text-[#101820] text-center">Forgot Password</h1>
      <p className="text-sm text-[#64748B] text-center mt-1 mb-6">
        Enter your registered email or mobile number to receive a password reset link.
      </p>
      {sent ? (
        <div className="hz-card p-5 text-center space-y-3">
          <p className="text-sm text-[#101820] font-medium">
            {import.meta.env.DEV
              ? 'Check your email (or server dev logs when SMTP is unconfigured) for the reset token link.'
              : 'If an account matches that email or mobile number, we have sent password reset instructions.'}
          </p>
          <Link to="/login" className="inline-block text-sm font-bold text-[#007F80] hover:underline">
            Return to Login
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <input
            required
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            placeholder="Email or Mobile Number"
            className="w-full px-4 py-3 rounded-[14px] border border-slate-200 text-sm"
          />
          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3.5 rounded-full hz-primary-gradient text-white font-bold text-sm cursor-pointer disabled:opacity-60"
          >
            {submitting ? 'Sending...' : 'Send Reset Link'}
          </button>
        </form>
      )}
      <div className="mt-5 text-center">
        <Link to="/login" className="text-xs font-semibold text-[#007F80] hover:underline">
          ← Back to Login
        </Link>
      </div>
    </div>
  );
}

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [token, setToken] = useState(searchParams.get('token') || '');
  const [newPassword, setNewPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    try {
      await authService.resetPassword({ token, newPassword });
      toast.success('Password updated! Please log in.');
      navigate('/login');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col justify-center px-6 sm:px-10 py-8 max-w-md w-full mx-auto">
      <h1 className="font-heading text-2xl font-extrabold text-[#101820] text-center">Reset Password</h1>
      <form onSubmit={handleSubmit} className="space-y-4 mt-6">
        <input
          required
          value={token}
          onChange={(e) => setToken(e.target.value)}
          placeholder="Reset Token"
          className="w-full px-4 py-3 rounded-[14px] border border-slate-200 text-sm"
        />
        <input
          required
          type="password"
          minLength={6}
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          placeholder="New Password (min 6 chars)"
          className="w-full px-4 py-3 rounded-[14px] border border-slate-200 text-sm"
        />
        <button
          type="submit"
          disabled={submitting}
          className="w-full py-3.5 rounded-full hz-primary-gradient text-white font-bold text-sm cursor-pointer disabled:opacity-60"
        >
          {submitting ? 'Updating...' : 'Update Password'}
        </button>
      </form>
    </div>
  );
}
