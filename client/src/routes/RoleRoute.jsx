import { useEffect } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuthStore } from '../store/useAuthStore';
import { appEnv } from '../config/env';
import { getStandaloneSessionForPortal } from '../demo/standaloneApiAdapter';
import { PageSkeleton } from '../components/common/StateFeedback';

export default function RoleRoute({ children, allowedRoles = [] }) {
  const user = useAuthStore((s) => s.user);
  const memberships = useAuthStore((s) => s.memberships);
  const setAuth = useAuthStore((s) => s.setAuth);

  const userRoles = new Set([
    ...(user?.roles || []),
    ...(memberships || []).map((m) => m.role),
  ]);

  const hasRole = allowedRoles.some((r) => userRoles.has(r));
  const targetPortal = allowedRoles.includes('SUPER_ADMIN') ? 'ADMIN' : 'OWNER';

  useEffect(() => {
    if (!appEnv.standaloneDemo || (user && hasRole)) return undefined;
    const timer = setTimeout(() => {
      const demoCtx = getStandaloneSessionForPortal(targetPortal);
      if (demoCtx) setAuth(demoCtx);
    }, 0);
    return () => clearTimeout(timer);
  }, [user, hasRole, targetPortal, setAuth]);

  if (appEnv.standaloneDemo) {
    if (!user || !hasRole) {
      return (
        <div className="max-w-5xl mx-auto p-6">
          <PageSkeleton rows={4} />
        </div>
      );
    }
    return children;
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (!hasRole) {
    return <Navigate to="/403" replace />;
  }

  return children;
}
