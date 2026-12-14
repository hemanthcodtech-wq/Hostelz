import Subscription from '../models/Subscription.js';
import Property from '../models/Property.js';
import Bed from '../models/Bed.js';
import Staff from '../models/Staff.js';
import { forbidden } from '../utils/ApiError.js';

export async function getActiveOrgSubscription(organizationId) {
  const sub = await Subscription.findOne({
    organization: organizationId,
    status: { $in: ['TRIAL', 'ACTIVE', 'GRACE_PERIOD'] },
  })
    .populate('plan')
    .sort({ createdAt: -1 })
    .lean();

  if (!sub || !sub.plan) return null;

  const now = new Date();
  if (sub.status === 'ACTIVE' || sub.status === 'TRIAL') {
    if (sub.currentPeriodEnd && now > new Date(sub.currentPeriodEnd)) {
      if (sub.graceEndsAt && now <= new Date(sub.graceEndsAt)) {
        return { ...sub, effectiveStatus: 'GRACE_PERIOD' };
      }
      return null;
    }
  }
  return { ...sub, effectiveStatus: sub.status };
}

export function requireSubscriptionEntitlement(featureKey) {
  return async (req, res, next) => {
    try {
      const orgId = req.tenant?.organizationId;
      if (!orgId) return next();

      const sub = await getActiveOrgSubscription(orgId);
      if (!sub) {
        return next(
          forbidden(
            'An active Hostelzzz subscription is required to use this feature',
            'SUBSCRIPTION_REQUIRED'
          )
        );
      }

      if (featureKey && !sub.plan.entitlements?.[featureKey]) {
        return next(
          forbidden(
            `Your current plan (${sub.plan.name}) does not include ${featureKey}`,
            'SUBSCRIPTION_ENTITLEMENT_REQUIRED'
          )
        );
      }

      req.subscription = sub;
      return next();
    } catch (err) {
      return next(err);
    }
  };
}

export function enforceSubscriptionLimit(resourceType) {
  return async (req, res, next) => {
    try {
      const orgId = req.tenant?.organizationId;
      if (!orgId) return next();

      const sub = await getActiveOrgSubscription(orgId);
      if (!sub) {
        return next(
          forbidden('Active subscription required before adding resources', 'SUBSCRIPTION_REQUIRED')
        );
      }

      const limits = sub.plan.limits || {};
      if (resourceType === 'property') {
        const count = await Property.countDocuments({ organization: orgId, status: { $ne: 'INACTIVE' } });
        if (count >= limits.maxProperties) {
          return next(
            forbidden(
              `Property limit (${limits.maxProperties}) reached on ${sub.plan.name} plan. Please upgrade.`,
              'SUBSCRIPTION_LIMIT_EXCEEDED'
            )
          );
        }
      } else if (resourceType === 'bed') {
        const addCount = Number(req.body?.capacity || req.body?.bedsCount || 1);
        const count = await Bed.countDocuments({ organization: orgId });
        if (count + addCount > limits.maxBeds) {
          return next(
            forbidden(
              `Bed limit (${limits.maxBeds}) reached on ${sub.plan.name} plan. Please upgrade.`,
              'SUBSCRIPTION_LIMIT_EXCEEDED'
            )
          );
        }
      } else if (resourceType === 'staff') {
        const count = await Staff.countDocuments({ organization: orgId, status: 'ACTIVE' });
        if (count >= limits.maxStaff) {
          return next(
            forbidden(
              `Staff limit (${limits.maxStaff}) reached on ${sub.plan.name} plan. Please upgrade.`,
              'SUBSCRIPTION_LIMIT_EXCEEDED'
            )
          );
        }
      }

      req.subscription = sub;
      return next();
    } catch (err) {
      return next(err);
    }
  };
}
