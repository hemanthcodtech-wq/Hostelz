import { ROLE_PERMISSIONS } from '../constants/index.js';
import { forbidden, unauthorized } from '../utils/ApiError.js';

export function hasPermission(userRoles = [], membership = null, requiredPermission) {
  if (userRoles.includes('SUPER_ADMIN')) return true;

  const effectivePermissions = new Set();

  // Owner-scoped permissions MUST be evaluated exclusively from the active tenant
  // organization membership — never from global user.roles (prevents cross-tenant escalation).
  if (requiredPermission.startsWith('owner:')) {
    if (!membership) return false;
    for (const perm of ROLE_PERMISSIONS[membership.role] || []) {
      effectivePermissions.add(perm);
    }
    for (const perm of membership.customPermissions || []) {
      effectivePermissions.add(perm);
    }
  } else {
    for (const role of userRoles) {
      for (const perm of ROLE_PERMISSIONS[role] || []) {
        effectivePermissions.add(perm);
      }
    }
    if (membership) {
      for (const perm of ROLE_PERMISSIONS[membership.role] || []) {
        effectivePermissions.add(perm);
      }
      for (const perm of membership.customPermissions || []) {
        effectivePermissions.add(perm);
      }
    }
  }

  if (effectivePermissions.has('*')) return true;
  const [prefix] = requiredPermission.split(':');
  if (effectivePermissions.has(`${prefix}:*`)) return true;
  return effectivePermissions.has(requiredPermission);
}

export function requirePermission(requiredPermission) {
  return (req, res, next) => {
    if (!req.user) {
      return next(unauthorized('Authentication required'));
    }
    const ok = hasPermission(req.user.roles, req.tenant?.membership, requiredPermission);
    if (!ok) {
      return next(forbidden(`Missing required permission: ${requiredPermission}`, 'PERMISSION_DENIED'));
    }
    return next();
  };
}
