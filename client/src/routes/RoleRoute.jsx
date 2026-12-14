import { Navigate } from 'react-router-dom';
import { useAuthStore } from '../store/useAuthStore';

export default function RoleRoute({ children, allowedRoles = [] }) {
  const user = useAuthStore((s) => s.user);
  const memberships = useAuthStore((s) => s.memberships);

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  const userRoles = new Set([
    ...(user.roles || []),
    ...(memberships || []).map((m) => m.role),
  ]);

  const hasRole = allowedRoles.some((r) => userRoles.has(r));
  if (!hasRole) {
    return <Navigate to="/403" replace />;
  }

  return children;
}
