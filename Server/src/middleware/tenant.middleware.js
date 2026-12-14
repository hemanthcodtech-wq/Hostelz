import OrganizationMembership from '../models/OrganizationMembership.js';
import Organization from '../models/Organization.js';
import Property from '../models/Property.js';
import { badRequest, forbidden, notFound, unauthorized } from '../utils/ApiError.js';
import { ROLES } from '../constants/index.js';

export async function requireTenantContext(req, res, next) {
  try {
    if (!req.user) {
      return next(unauthorized('Authentication required'));
    }

    const requestedOrgId =
      req.headers['x-organization-id'] ||
      req.params.organizationId ||
      req.query.organizationId ||
      req.body?.organizationId;

    const requestedPropertyId =
      req.headers['x-property-id'] ||
      req.params.propertyId ||
      req.query.propertyId ||
      req.body?.propertyId;

    // Platform super admin can inspect tenant context only if explicitly needed on admin routes;
    // owner portal routes validate OrganizationMembership records strictly.
    let membership;
    if (requestedOrgId) {
      membership = await OrganizationMembership.findOne({
        organization: requestedOrgId,
        user: req.user._id,
        status: 'ACTIVE',
      }).lean();
    } else {
      membership = await OrganizationMembership.findOne({
        user: req.user._id,
        status: 'ACTIVE',
      })
        .sort({ createdAt: 1 })
        .lean();
    }

    if (!membership) {
      return next(
        forbidden('No active organization membership found for your account', 'TENANT_ACCESS_DENIED')
      );
    }

    const org = await Organization.findById(membership.organization).lean();
    if (!org || org.status !== 'ACTIVE') {
      return next(forbidden('Organization is inactive or suspended', 'ORGANIZATION_INACTIVE'));
    }

    let property = null;
    if (requestedPropertyId) {
      property = await Property.findOne({
        _id: requestedPropertyId,
        organization: org._id,
      }).lean();

      if (!property) {
        return next(notFound('Property not found in your organization', 'PROPERTY_NOT_FOUND'));
      }

      const hasPropAccess =
        membership.role === ROLES.OWNER ||
        membership.allProperties ||
        (membership.properties || []).some((p) => p.toString() === property._id.toString());

      if (!hasPropAccess) {
        return next(forbidden('You are not assigned to this property', 'PROPERTY_ACCESS_DENIED'));
      }
    }

    // List of property IDs allowed for this member within this org
    let allowedPropertyIds = null; // null means all org properties
    if (membership.role !== ROLES.OWNER && !membership.allProperties) {
      allowedPropertyIds = (membership.properties || []).map((id) => id.toString());
    }

    req.tenant = {
      organizationId: org._id.toString(),
      organization: org,
      propertyId: property ? property._id.toString() : null,
      property,
      membership,
      role: membership.role,
      allowedPropertyIds,
    };

    return next();
  } catch (err) {
    if (err.name === 'CastError') {
      return next(badRequest('Invalid organization or property identifier', 'INVALID_ID'));
    }
    return next(err);
  }
}
