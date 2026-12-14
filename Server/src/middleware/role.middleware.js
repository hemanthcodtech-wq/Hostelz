import { forbidden, unauthorized } from '../utils/ApiError.js';

export function requireRoles(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return next(unauthorized('Authentication required'));
    }
    const userRoles = req.user.roles || [];
    const hasMatch = userRoles.some((role) => allowedRoles.includes(role));
    if (!hasMatch) {
      return next(forbidden('You do not have the required role for this action', 'ROLE_FORBIDDEN'));
    }
    return next();
  };
}
