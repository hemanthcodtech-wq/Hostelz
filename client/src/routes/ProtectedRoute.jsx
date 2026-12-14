import { useEffect } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuthStore } from '../store/useAuthStore';
import { appEnv } from '../config/env';
import { getStandaloneSessionForPortal } from '../demo/standaloneApiAdapter';
import { PageSkeleton } from '../components/common/StateFeedback';

export default function ProtectedRoute({ children, loginPath = '/login' }) {
  const location = useLocation();
  const { user, isBootstrapping, setAuth } = useAuthStore();

  const portal =
    loginPath === '/owner/login' ? 'OWNER' : loginPath === '/admin/login' ? 'ADMIN' : 'CUSTOMER';

  useEffect(() => {
    if (!appEnv.standaloneDemo || user) return undefined;
    const timer = setTimeout(() => {
      const demoCtx = getStandaloneSessionForPortal(portal);
      if (demoCtx) setAuth(demoCtx);
    }, 0);
    return () => clearTimeout(timer);
  }, [user, portal, setAuth]);

  if (appEnv.standaloneDemo) {
    if (!user) {
      return (
        <div className="max-w-4xl mx-auto p-6">
          <PageSkeleton rows={4} />
        </div>
      );
    }
    return children;
  }

  if (isBootstrapping) {
    return (
      <div className="max-w-4xl mx-auto p-6">
        <PageSkeleton rows={4} />
      </div>
    );
  }

  if (!user) {
    return <Navigate to={loginPath} state={{ from: location }} replace />;
  }

  return children;
}
