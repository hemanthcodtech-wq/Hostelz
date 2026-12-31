import User from '../models/User.js';
import Stay from '../models/Stay.js';
import { verifyAccessToken } from '../utils/security.js';
import { forbidden, unauthorized } from '../utils/ApiError.js';
import { getEffectivePropertySubscription } from './subscription.middleware.js';

export async function requireAuth(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const bearer = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
    const token = bearer || req.cookies?.hz_access_token;

    if (!token) {
      return next(unauthorized('Authentication token missing', 'AUTH_TOKEN_MISSING'));
    }

    const decoded = verifyAccessToken(token);
    if (decoded.tokenType !== 'access') {
      return next(unauthorized('Invalid token type', 'INVALID_TOKEN_TYPE'));
    }

    const user = await User.findById(decoded.sub).lean();
    if (!user) {
      return next(unauthorized('Account no longer exists', 'USER_NOT_FOUND'));
    }
    if (user.status !== 'ACTIVE') {
      return next(forbidden(`Account is ${user.status.toLowerCase()}`, 'ACCOUNT_INACTIVE'));
    }

    req.user = user;
    return next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return next(unauthorized('Access token expired', 'TOKEN_EXPIRED'));
    }
    return next(unauthorized('Invalid access token', 'INVALID_TOKEN'));
  }
}

export async function optionalAuth(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const bearer = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
    const token = bearer || req.cookies?.hz_access_token;
    if (!token) {
      req.user = null;
      return next();
    }
    const decoded = verifyAccessToken(token);
    const user = await User.findById(decoded.sub).lean();
    req.user = user && user.status === 'ACTIVE' ? user : null;
    return next();
  } catch {
    req.user = null;
    return next();
  }
}

/**
 * Resident access MUST depend on an active stay record in MongoDB,
 * never solely on a role string.
 */
export async function requireActiveStay(req, res, next) {
  try {
    if (!req.user) {
      return next(unauthorized('Authentication required'));
    }
    const requestedStayId = req.params.stayId || req.query.stayId || req.body?.stayId;
    const filter = {
      user: req.user._id,
      status: { $in: ['ACTIVE', 'NOTICE_PERIOD'] },
    };
    if (requestedStayId) {
      filter._id = requestedStayId;
    }

    const stay = await Stay.findOne(filter)
      .populate('property', 'name slug city locality addressLine isVerified contactPhoneMasked')
      .populate('room', 'roomNumber sharingType isAc hasAttachedBath')
      .populate('bed', 'bedNumber bedLabel monthlyRentPaise')
      .populate('resident', 'myStayRestricted')
      .sort({ checkInDate: -1 })
      .lean();

    if (!stay) {
      return next(
        forbidden(
          'Active residency at a property is required to access My Stay features',
          'ACTIVE_STAY_REQUIRED'
        )
      );
    }

    if (stay.resident?.myStayRestricted) {
      return next(
        forbidden(
          'Your My Stay access has been restricted by administration',
          'MY_STAY_RESTRICTED'
        )
      );
    }

    req.activeStay = stay;
    return next();
  } catch (err) {
    return next(err);
  }
}

export function requireStayFeature(featureKey = 'myStay') {
  return async (req, _res, next) => {
    try {
      if (!req.activeStay) {
        return next(
          forbidden(
            'Active residency at a property is required to access My Stay features',
            'ACTIVE_STAY_REQUIRED'
          )
        );
      }
      const propertyId = req.activeStay.property?._id || req.activeStay.property;
      const sub = await getEffectivePropertySubscription(req.activeStay.organization, propertyId);
      if (!sub?.plan?.entitlements?.[featureKey]) {
        return next(
          forbidden(
            'My Stay features are available only for hostels on the Elite plan. Your stay records remain safe.',
            'ELITE_PLAN_REQUIRED'
          )
        );
      }
      req.staySubscription = sub;
      return next();
    } catch (err) {
      return next(err);
    }
  };
}
