import { Navigate, useLocation } from 'react-router-dom';
import { useAuthStore } from '../store/useAuthStore';
import { PageSkeleton } from '../components/common/StateFeedback';

export default function ProtectedRoute({ children, loginPath = '/login' }) {
  const location = useLocation();
  const { user, isBootstrapping } = useAuthStore();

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
