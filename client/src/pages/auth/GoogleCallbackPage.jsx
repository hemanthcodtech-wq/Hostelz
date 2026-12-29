import { useEffect, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { authService } from '../../services/auth.service';
import { useAuthStore } from '../../store/useAuthStore';
import { useAppStore } from '../../store/useAppStore';

const OWNER_ROLES = [
  'OWNER',
  'PROPERTY_MANAGER',
  'WARDEN',
  'ACCOUNTANT',
  'KITCHEN_STAFF',
  'HOUSEKEEPING_STAFF',
  'MAINTENANCE_STAFF',
];

export default function GoogleCallbackPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const setAuth = useAuthStore((s) => s.setAuth);
  const clearAuth = useAuthStore((s) => s.clearAuth);
  const completeOnboarding = useAppStore((s) => s.completeOnboarding);
  const ranRef = useRef(false);

  useEffect(() => {
    if (ranRef.current) return;
    ranRef.current = true;

    completeOnboarding();
    const portal = (searchParams.get('portal') || 'CUSTOMER').toUpperCase();
    const isNew = searchParams.get('new') === '1';

    localStorage.setItem('hz_has_session', '1');

    authService
      .getSessionOnce()
      .then((data) => {
        if (!data?.authenticated || !data?.user) {
          throw new Error('Missing authenticated session');
        }
        setAuth({
          user: data.user,
          memberships: data.memberships || [],
          accessToken: data.accessToken,
        });
        toast.success(`Welcome${isNew ? '' : ' back'}, ${data.user.fullName}!`);

        const roles = data.user.roles || [];
        const hasMembership = (data.memberships || []).length > 0;
        const isAdmin = roles.includes('SUPER_ADMIN') || roles.some((r) => r.startsWith('PLATFORM_'));
        const isOwner = hasMembership || roles.some((r) => OWNER_ROLES.includes(r));

        if (portal === 'ADMIN') {
          if (isAdmin) {
            navigate('/admin/dashboard', { replace: true });
          } else {
            toast.error('Platform admin privileges required for Admin portal.');
            navigate('/', { replace: true });
          }
        } else if (portal === 'OWNER') {
          if (isOwner) {
            navigate('/owner/dashboard', { replace: true });
          } else {
            toast.info('Complete your property setup to access the Owner portal.');
            navigate('/owner/register', { replace: true });
          }
        } else {
          navigate('/', { replace: true });
        }
      })
      .catch(() => {
        clearAuth();
        toast.error('Google sign-in could not be completed. Please try again.');
        navigate(
          portal === 'ADMIN' ? '/admin/login' : portal === 'OWNER' ? '/owner/login' : '/login',
          { replace: true }
        );
      });
  }, [completeOnboarding, searchParams, setAuth, clearAuth, navigate]);

  return (
    <div className="min-h-dvh bg-[#F3FFF9] flex flex-col items-center justify-center p-6 text-center gap-3">
      <Loader2 className="w-8 h-8 animate-spin text-[#006A62]" />
      <h1 className="font-heading text-lg font-semibold text-[#06281F]">Completing Google sign-in...</h1>
      <p className="text-xs text-[#52655F]">Please wait a moment while we secure your session.</p>
    </div>
  );
}
