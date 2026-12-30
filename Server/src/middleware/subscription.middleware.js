import Subscription from '../models/Subscription.js';
import SubscriptionPlan from '../models/SubscriptionPlan.js';
import Property from '../models/Property.js';
import Staff from '../models/Staff.js';
import {
  DEFAULT_PLAN_DEFINITIONS,
  PLAN_FEATURE_LABELS,
  getNextPlanCode,
  normalizePlanEntitlements,
} from '../constants/planFeatures.js';
import { forbidden } from '../utils/ApiError.js';

function hydrateSubWithNormalizedPlan(sub) {
  if (!sub || !sub.plan) return null;
  const planObj = typeof sub.plan.toObject === 'function' ? sub.plan.toObject() : { ...sub.plan };
  const normalizedEntitlements = normalizePlanEntitlements(planObj.entitlements);
  const now = new Date();
  let effectiveStatus = sub.status;
  if (sub.status === 'ACTIVE' || sub.status === 'TRIAL') {
    if (sub.currentPeriodEnd && now > new Date(sub.currentPeriodEnd)) {
      if (sub.graceEndsAt && now <= new Date(sub.graceEndsAt)) {
        effectiveStatus = 'GRACE_PERIOD';
      } else {
        return null;
      }
    }
  }
  return {
    ...sub,
    effectiveStatus,
    plan: {
      ...planObj,
      entitlements: normalizedEntitlements,
    },
    nextPlanCode: getNextPlanCode(planObj.code),
  };
}

async function buildStartFallback(organizationId, propertyId = null) {
  const startPlanDoc = await SubscriptionPlan.findOne({ code: 'START' }).lean();
  const baseDef = DEFAULT_PLAN_DEFINITIONS[0];
  const plan = startPlanDoc
    ? { ...startPlanDoc, entitlements: normalizePlanEntitlements(startPlanDoc.entitlements) }
    : { ...baseDef, _id: null, entitlements: normalizePlanEntitlements(baseDef.entitlements) };
  return {
    _id: null,
    organization: organizationId,
    property: propertyId || null,
    plan,
    billingCycle: 'MONTHLY',
    pricePaise: 0,
    status: 'ACTIVE',
    effectiveStatus: 'ACTIVE',
    autoPayStatus: 'NOT_STARTED',
    autoRenew: false,
    freePeriodMonths: 0,
    freePeriodEndsAt: null,
    currentPeriodStart: null,
    currentPeriodEnd: null,
    isFallbackStart: true,
    nextPlanCode: getNextPlanCode(plan.code),
  };
}

export async function getActiveOrgSubscription(organizationId) {
  const sub = await Subscription.findOne({
    organization: organizationId,
    property: null,
    status: { $in: ['TRIAL', 'ACTIVE', 'GRACE_PERIOD'] },
  })
    .populate('plan')
    .sort({ createdAt: -1 })
    .lean();

  const hydrated = hydrateSubWithNormalizedPlan(sub);
  if (hydrated) return hydrated;

  const anySub = await Subscription.findOne({
    organization: organizationId,
    status: { $in: ['TRIAL', 'ACTIVE', 'GRACE_PERIOD'] },
  })
    .populate('plan')
    .sort({ createdAt: -1 })
    .lean();

  return hydrateSubWithNormalizedPlan(anySub) || buildStartFallback(organizationId, null);
}

export async function getEffectivePropertySubscription(organizationId, propertyId = null) {
  if (propertyId) {
    const propSub = await Subscription.findOne({
      organization: organizationId,
      property: propertyId,
      status: { $in: ['TRIAL', 'ACTIVE', 'GRACE_PERIOD'] },
    })
      .populate('plan')
      .sort({ createdAt: -1 })
      .lean();

    const hydratedProp = hydrateSubWithNormalizedPlan(propSub);
    if (hydratedProp) return hydratedProp;
  }

  const orgSub = await Subscription.findOne({
    organization: organizationId,
    property: null,
    status: { $in: ['TRIAL', 'ACTIVE', 'GRACE_PERIOD'] },
  })
    .populate('plan')
    .sort({ createdAt: -1 })
    .lean();

  const hydratedOrg = hydrateSubWithNormalizedPlan(orgSub);
  if (hydratedOrg) return hydratedOrg;

  return buildStartFallback(organizationId, propertyId);
}

export async function hasOrgFeatureOnAnyProperty(organizationId, featureKey) {
  const properties = await Property.find({ organization: organizationId, status: { $ne: 'INACTIVE' } })
    .select('_id')
    .lean();

  if (properties.length === 0) {
    const fallbackSub = await getEffectivePropertySubscription(organizationId, null);
    return {
      allowed: Boolean(fallbackSub?.plan?.entitlements?.[featureKey]),
      entitledPropertyIds: [],
      subscription: fallbackSub,
    };
  }

  const entitledPropertyIds = [];
  let matchedSub = null;
  for (const p of properties) {
    const sub = await getEffectivePropertySubscription(organizationId, p._id);
    if (sub?.plan?.entitlements?.[featureKey]) {
      entitledPropertyIds.push(p._id);
      if (!matchedSub) matchedSub = sub;
    }
  }

  return {
    allowed: entitledPropertyIds.length > 0,
    entitledPropertyIds,
    subscription: matchedSub || (await getEffectivePropertySubscription(organizationId, null)),
  };
}

export function requireSubscriptionEntitlement(featureKey) {
  return async (req, res, next) => {
    try {
      const orgId = req.tenant?.organizationId;
      if (!orgId) return next();

      const explicitPropertyId =
        req.tenant?.propertyId ||
        req.params?.propertyId ||
        req.body?.propertyId ||
        req.query?.propertyId ||
        null;

      if (explicitPropertyId) {
        const sub = await getEffectivePropertySubscription(orgId, explicitPropertyId);
        if (!sub?.plan?.entitlements?.[featureKey]) {
          const label = PLAN_FEATURE_LABELS[featureKey] || featureKey;
          return next(
            forbidden(
              `Your current plan (${sub?.plan?.name || 'Start'}) does not include ${label}. Upgrade your hostel plan to unlock it.`,
              'SUBSCRIPTION_ENTITLEMENT_REQUIRED'
            )
          );
        }
        req.subscription = sub;
        req.entitledPropertyIds = [explicitPropertyId];
        return next();
      }

      const check = await hasOrgFeatureOnAnyProperty(orgId, featureKey);
      if (!check.allowed) {
        const label = PLAN_FEATURE_LABELS[featureKey] || featureKey;
        return next(
          forbidden(
            `Your current plan (${check.subscription?.plan?.name || 'Start'}) does not include ${label}. Upgrade your hostel plan to unlock it.`,
            'SUBSCRIPTION_ENTITLEMENT_REQUIRED'
          )
        );
      }

      req.subscription = check.subscription;
      req.entitledPropertyIds = check.entitledPropertyIds;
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

      // Plans are per-hostel; adding a new hostel is always allowed (starts on free Start plan).
      if (resourceType === 'property') {
        return next();
      }

      const propertyId = req.tenant?.propertyId || req.params?.propertyId || req.body?.propertyId || null;
      const sub = await getEffectivePropertySubscription(orgId, propertyId);

      // Pro & Elite allow unlimited beds above 100 with daily extra-bed metering.
      if (resourceType === 'bed') {
        if ((sub?.plan?.extraBedPaisePerDay || 0) > 0) {
          req.subscription = sub;
          return next();
        }
        return next();
      }

      if (resourceType === 'staff') {
        const limits = sub?.plan?.limits || {};
        const maxStaff = Number(limits.maxStaff || 1);
        const count = await Staff.countDocuments({ organization: orgId, status: 'ACTIVE' });
        if (count >= maxStaff) {
          return next(
            forbidden(
              `Staff limit (${maxStaff}) reached on ${sub?.plan?.name || 'Start'} plan. Please upgrade.`,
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
