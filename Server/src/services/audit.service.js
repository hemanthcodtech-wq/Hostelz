import AuditLog from '../models/AuditLog.js';
import logger from '../utils/logger.js';

export async function recordAudit({
  req = null,
  actorId = null,
  actorRoles = [],
  organizationId = null,
  propertyId = null,
  action,
  resourceType,
  resourceId = '',
  changes = {},
  status = 'SUCCESS',
}) {
  try {
    await AuditLog.create({
      actor: actorId || req?.user?._id || null,
      actorRoles: actorRoles.length ? actorRoles : req?.user?.roles || [],
      organization: organizationId || req?.tenant?.organizationId || null,
      property: propertyId || req?.tenant?.propertyId || null,
      action,
      resourceType,
      resourceId: resourceId ? resourceId.toString() : '',
      ipAddress: req?.ip || '',
      userAgent: req?.get?.('user-agent') || '',
      changes,
      status,
    });
  } catch (err) {
    logger.warn('Failed to write audit log', { action, error: err.message });
  }
}
