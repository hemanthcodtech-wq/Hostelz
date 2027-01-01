import crypto from 'crypto';
import mongoose from 'mongoose';
import env from '../config/env.js';
import User from '../models/User.js';
import Session from '../models/Session.js';
import OtpVerification from '../models/OtpVerification.js';
import Organization from '../models/Organization.js';
import OrganizationMembership from '../models/OrganizationMembership.js';
import Brand from '../models/Brand.js';
import SubscriptionPlan from '../models/SubscriptionPlan.js';
import Subscription from '../models/Subscription.js';
import Stay from '../models/Stay.js';
import BookingHold from '../models/BookingHold.js';
import { OWNER_PORTAL_ROLES, ROLES } from '../constants/index.js';
import {
  badRequest,
  conflict,
  forbidden,
  notFound,
  serviceUnavailable,
  tooManyRequests,
  unauthorized,
} from '../utils/ApiError.js';
import { normalizeIndianPhone, validateGenuineIndianPhone } from '../utils/phone.js';
import { sendSmsOtp } from '../config/sms.js';
import {
  generateRandomCode,
  hashToken,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from '../utils/security.js';
import { slugify } from '../utils/format.js';
import { buildOtpAuthUri, generateBase32Secret, verifyTotpCode } from '../utils/totp.js';
import { buildOtpEmail, sendMail } from '../config/mail.js';
import logger from '../utils/logger.js';
import { recordAudit } from './audit.service.js';

function createReferralCode(prefix = 'HZU') {
  return `${prefix}${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
}

function sanitizeUser(userDoc) {
  if (!userDoc) return null;
  const obj = typeof userDoc.toObject === 'function' ? userDoc.toObject() : { ...userDoc };
  delete obj.passwordHash;
  delete obj.mfaSecret;
  delete obj.passwordResetTokenHash;
  delete obj.passwordResetExpiresAt;
  return obj;
}

async function createSessionTokens(user, req) {
  const familyId = crypto.randomUUID();
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  const session = new Session({
    user: user._id,
    familyId,
    refreshTokenHash: 'pending',
    userAgent: req?.get?.('user-agent') || '',
    ipAddress: req?.ip || '',
    expiresAt,
  });

  const refreshToken = signRefreshToken(user, session._id, familyId);
  session.refreshTokenHash = hashToken(refreshToken);
  await session.save();

  const accessToken = signAccessToken(user);
  return { accessToken, refreshToken, session };
}

export async function getUserAuthContext(userId) {
  const user = await User.findById(userId).lean();
  if (!user) return null;

  const memberships = await OrganizationMembership.find({
    user: user._id,
    status: 'ACTIVE',
  })
    .populate('organization', 'name slug verificationStatus status settings')
    .lean();

  return {
    user: sanitizeUser(user),
    memberships,
  };
}

export async function registerCustomer(payload, req) {
  const email = payload.email?.toLowerCase().trim();
  const phone = payload.phone?.trim();

  if (!email && !phone) {
    throw badRequest('Email or mobile number is required');
  }

  const orConditions = [];
  if (email) orConditions.push({ email });
  if (phone) orConditions.push({ phone });

  const existing = await User.findOne({ $or: orConditions });
  if (existing) {
    throw conflict('An account with this email or mobile number already exists');
  }

  const passwordHash = await User.hashPassword(payload.password);
  const referralCode = createReferralCode('HZU');

  let referredBy = null;
  if (payload.referralCode) {
    const referrer = await User.findOne({ referralCode: payload.referralCode.toUpperCase() }).select('_id');
    if (referrer) referredBy = referrer._id;
  }

  const user = await User.create({
    fullName: payload.fullName.trim(),
    email: email || undefined,
    phone: phone || undefined,
    passwordHash,
    roles: [ROLES.CUSTOMER],
    preferredCity: payload.preferredCity || 'Hyderabad',
    preferredLanguage: payload.preferredLanguage || 'en',
    referralCode,
    referredBy,
    lastLoginAt: new Date(),
  });

  const { accessToken, refreshToken } = await createSessionTokens(user, req);
  await recordAudit({
    req,
    actorId: user._id,
    actorRoles: user.roles,
    action: 'AUTH_REGISTER_CUSTOMER',
    resourceType: 'User',
    resourceId: user._id,
  });

  return {
    user: sanitizeUser(user),
    memberships: [],
    accessToken,
    refreshToken,
  };
}

export async function registerOwner(payload, req) {
  const email = payload.email.toLowerCase().trim();
  const normalizedPhone = normalizeIndianPhone(payload.phone);
  const phone = normalizedPhone || payload.phone.trim();

  const existing = await User.findOne({ $or: [{ email }, { phone }] });
  if (existing) {
    throw conflict('An account with this email or mobile number already exists');
  }

  let isPhoneVerified = false;
  if (payload.otpCode) {
    const otpRec = await OtpVerification.findOne({
      identifier: phone,
      purpose: 'VERIFY_PHONE',
      expiresAt: { $gt: new Date() },
    })
      .select('+otpHash')
      .sort({ createdAt: -1 });
    if (!otpRec) {
      throw badRequest('Mobile OTP has expired or was not requested', 'OTP_EXPIRED');
    }
    if (otpRec.verifiedAt) {
      isPhoneVerified = true;
    } else {
      if (otpRec.attempts >= otpRec.maxAttempts) {
        throw forbidden('Maximum OTP verification attempts exceeded', 'OTP_ATTEMPTS_EXCEEDED');
      }
      const expectedHash = hashToken(`${phone}:${String(payload.otpCode).trim()}`);
      if (otpRec.otpHash !== expectedHash) {
        await OtpVerification.findByIdAndUpdate(otpRec._id, { $inc: { attempts: 1 } });
        throw badRequest('Invalid mobile OTP code', 'INVALID_OTP');
      }
      otpRec.verifiedAt = new Date();
      await otpRec.save();
      isPhoneVerified = true;
    }
  }

  const orgName = (payload.organizationName || '').trim() || `${payload.fullName.trim()} Properties`;
  const resolvedBrandName = (payload.brandName || '').trim() || orgName;
  const resolvedCity = (payload.city || '').trim() || 'Visakhapatnam';
  const resolvedState = (payload.state || '').trim() || 'Andhra Pradesh';

  const session = await mongoose.startSession();
  let createdUser;
  let createdOrg;
  let createdMembership;

  try {
    await session.withTransaction(async () => {
    const userPayload = {
      fullName: payload.fullName.trim(),
      email,
      phone,
      isPhoneVerified,
      roles: [ROLES.OWNER, ROLES.CUSTOMER],
      preferredCity: resolvedCity,
      referralCode: createReferralCode('HZO'),
      lastLoginAt: new Date(),
    };
    if (payload.password && payload.password.trim().length >= 6) {
      userPayload.passwordHash = await User.hashPassword(payload.password.trim());
    }
    const [user] = await User.create([userPayload], { session });
    createdUser = user;

    const orgSlugBase = slugify(orgName);
    const orgSlug = `${orgSlugBase}-${crypto.randomBytes(2).toString('hex')}`;
    const [org] = await Organization.create(
      [
        {
          name: orgName,
          slug: orgSlug,
          ownerUser: user._id,
          contactEmail: email,
          contactPhone: phone,
          address: {
            city: resolvedCity,
            state: resolvedState,
          },
          verificationStatus: 'PENDING',
        },
      ],
      { session }
    );
    createdOrg = org;

    const [membership] = await OrganizationMembership.create(
      [
        {
          organization: org._id,
          user: user._id,
          role: ROLES.OWNER,
          allProperties: true,
          status: 'ACTIVE',
        },
      ],
      { session }
    );
    createdMembership = membership;

    await Brand.create(
      [
        {
          organization: org._id,
          name: resolvedBrandName,
          slug: slugify(resolvedBrandName),
          tagline: 'Verified Stays powered by Hostelzzz',
        },
      ],
      { session }
    );

    const startPlan =
      (await SubscriptionPlan.findOne({ code: 'START' }).session(session)) ||
      (await SubscriptionPlan.findOne({ isActive: true }).sort({ displayOrder: 1 }).session(session)) ||
      null;
    if (startPlan) {
      const now = new Date();
      await Subscription.create(
        [
          {
            organization: org._id,
            property: null,
            plan: startPlan._id,
            billingCycle: 'MONTHLY',
            pricePaise: 0,
            status: 'ACTIVE',
            currentPeriodStart: now,
            currentPeriodEnd: null,
            freePeriodMonths: 0,
            freePeriodEndsAt: null,
            graceEndsAt: null,
            autoRenew: false,
            autoPayStatus: 'NOT_STARTED',
          },
        ],
        { session }
      );
    }
    });
  } finally {
    await session.endSession();
  }

  const { accessToken, refreshToken } = await createSessionTokens(createdUser, req);
  await recordAudit({
    req,
    actorId: createdUser._id,
    actorRoles: createdUser.roles,
    organizationId: createdOrg._id,
    action: 'AUTH_REGISTER_OWNER',
    resourceType: 'Organization',
    resourceId: createdOrg._id,
  });

  return {
    user: sanitizeUser(createdUser),
    memberships: [{ ...createdMembership.toObject(), organization: createdOrg }],
    accessToken,
    refreshToken,
  };
}

function maskEmailAddress(emailAddress) {
  const raw = String(emailAddress || '').trim();
  if (!raw || !raw.includes('@')) return raw;
  const [local, domain] = raw.split('@');
  if (local.length <= 2) return `${local[0] || '*'}***@${domain}`;
  return `${local.slice(0, 2)}***@${domain}`;
}

function parseDeviceLabel(ua = '') {
  const s = String(ua || '');
  let browser = 'Browser';
  if (/Edg\//i.test(s)) browser = 'Edge';
  else if (/Chrome\//i.test(s)) browser = 'Chrome';
  else if (/Firefox\//i.test(s)) browser = 'Firefox';
  else if (/Safari\//i.test(s)) browser = 'Safari';

  let os = 'Device';
  if (/Windows/i.test(s)) os = 'Windows';
  else if (/Android/i.test(s)) os = 'Android';
  else if (/iPhone|iPad/i.test(s)) os = 'iPhone / iPad';
  else if (/Mac OS/i.test(s)) os = 'macOS';
  else if (/Linux/i.test(s)) os = 'Linux';
  return `${browser} on ${os}`;
}

export async function loginWithPassword({ identifier, password, mfaCode, portal }, req) {
  const clean = String(identifier || '').trim();
  const normalizedPhone = !clean.includes('@') ? normalizeIndianPhone(clean) : null;
  const query = clean.includes('@')
    ? { email: clean.toLowerCase() }
    : normalizedPhone
      ? { phone: { $in: [clean, normalizedPhone] } }
      : { phone: clean };

  const user = await User.findOne(query).select('+passwordHash +mfaSecret');
  if (!user) {
    throw unauthorized('Invalid credentials', 'INVALID_CREDENTIALS');
  }

  if (user.lockUntil && user.lockUntil > new Date()) {
    throw forbidden('Account temporarily locked due to failed login attempts. Try again later.', 'ACCOUNT_LOCKED');
  }

  if (user.status !== 'ACTIVE') {
    throw forbidden(`Account is ${user.status.toLowerCase()}`, 'ACCOUNT_INACTIVE');
  }

  if (!user.passwordHash) {
    throw unauthorized(
      'Password login is not set on this account. Please sign in with Email OTP.',
      'PASSWORD_NOT_SET'
    );
  }

  const matches = await user.comparePassword(password);
  if (!matches) {
    const attempts = (user.failedLoginAttempts || 0) + 1;
    const update = { failedLoginAttempts: attempts };
    if (attempts >= 5) {
      update.lockUntil = new Date(Date.now() + 15 * 60 * 1000);
      update.failedLoginAttempts = 0;
    }
    await User.findByIdAndUpdate(user._id, { $set: update });
    throw unauthorized('Invalid credentials', 'INVALID_CREDENTIALS');
  }

  if (portal === 'ADMIN') {
    const isAdminUser = user.roles.some((r) => r === ROLES.SUPER_ADMIN || r.startsWith('PLATFORM_'));
    if (!isAdminUser) {
      throw forbidden('Platform admin privileges required', 'ADMIN_ACCESS_REQUIRED');
    }
  }

  if (portal === 'OWNER') {
    const hasOwnerRole = user.roles.some((r) => OWNER_PORTAL_ROLES.includes(r));
    let hasOwnerMembership = false;
    if (!hasOwnerRole) {
      hasOwnerMembership = Boolean(
        await OrganizationMembership.exists({
          user: user._id,
          status: 'ACTIVE',
          role: { $in: OWNER_PORTAL_ROLES },
        })
      );
    }
    if (!hasOwnerRole && !hasOwnerMembership) {
      throw forbidden(
        'No property owner workspace found for this account. Register your property or sign in as a Customer.',
        'OWNER_ACCESS_REQUIRED'
      );
    }
  }

  if (user.mfaEnabled && user.mfaSecret) {
    if (!mfaCode) {
      return {
        mfaRequired: true,
        mfaChannel: 'TOTP',
        userId: user._id.toString(),
      };
    }
    const validTotp = verifyTotpCode(user.mfaSecret, mfaCode);
    if (!validTotp) {
      const attempts = (user.failedLoginAttempts || 0) + 1;
      const update = { failedLoginAttempts: attempts };
      if (attempts >= 5) {
        update.lockUntil = new Date(Date.now() + 15 * 60 * 1000);
        update.failedLoginAttempts = 0;
      }
      await User.findByIdAndUpdate(user._id, { $set: update });
      throw unauthorized('Invalid MFA authenticator code', 'INVALID_MFA_CODE');
    }
  } else if (portal === 'ADMIN') {
    const adminEmail = user.email;
    if (!adminEmail) {
      throw forbidden('Admin account requires a verified email address for OTP login', 'ADMIN_EMAIL_REQUIRED');
    }
    if (!mfaCode) {
      await OtpVerification.deleteMany({
        identifier: adminEmail,
        purpose: 'ADMIN_MFA',
        verifiedAt: null,
      });
      const code = generateRandomCode(6);
      const expiresAt = new Date(Date.now() + env.OTP_EXPIRY_MINUTES * 60 * 1000);
      await OtpVerification.create({
        identifier: adminEmail,
        channel: 'EMAIL',
        purpose: 'ADMIN_MFA',
        otpHash: hashToken(`${adminEmail}:${code}`),
        expiresAt,
      });
      const emailContent = buildOtpEmail({
        code,
        expiryMinutes: env.OTP_EXPIRY_MINUTES,
        appName: `${env.APP_NAME} Admin`,
      });
      let mailResult = { delivered: false };
      try {
        mailResult = await sendMail({ to: adminEmail, ...emailContent });
      } catch {
        if (env.NODE_ENV === 'production') {
          throw serviceUnavailable(
            'Unable to send admin verification OTP email. Check SMTP settings.',
            'SMTP_DELIVERY_FAILED'
          );
        }
      }
      if (!mailResult.delivered) {
        logger.info('Admin MFA Email OTP generated (dev/test fallback)', {
          email: adminEmail,
          otp: env.NODE_ENV !== 'production' ? code : '[REDACTED]',
        });
      }
      return {
        mfaRequired: true,
        mfaChannel: 'EMAIL',
        userId: user._id.toString(),
        maskedEmail: maskEmailAddress(adminEmail),
        expiresInMinutes: env.OTP_EXPIRY_MINUTES,
        ...(!mailResult.delivered && env.NODE_ENV === 'development' ? { devOtp: code } : {}),
      };
    }

    const otpRecord = await OtpVerification.findOne({
      identifier: adminEmail,
      purpose: 'ADMIN_MFA',
      verifiedAt: null,
    })
      .select('+otpHash')
      .sort({ createdAt: -1 });
    if (!otpRecord || otpRecord.expiresAt <= new Date()) {
      throw unauthorized('Verification code has expired. Please sign in again.', 'INVALID_MFA_CODE');
    }
    if (otpRecord.attempts >= otpRecord.maxAttempts) {
      throw forbidden('Maximum verification attempts exceeded. Please sign in again.', 'OTP_ATTEMPTS_EXCEEDED');
    }
    if (otpRecord.otpHash !== hashToken(`${adminEmail}:${String(mfaCode).trim()}`)) {
      await OtpVerification.findByIdAndUpdate(otpRecord._id, { $inc: { attempts: 1 } });
      throw unauthorized('Invalid 6-digit verification code', 'INVALID_MFA_CODE');
    }
    otpRecord.verifiedAt = new Date();
    await otpRecord.save();
  }

  await User.findByIdAndUpdate(user._id, {
    $set: { failedLoginAttempts: 0, lockUntil: null, lastLoginAt: new Date() },
  });

  const { accessToken, refreshToken } = await createSessionTokens(user, req);
  const memberships = await OrganizationMembership.find({ user: user._id, status: 'ACTIVE' })
    .populate('organization', 'name slug verificationStatus status')
    .lean();

  await recordAudit({
    req,
    actorId: user._id,
    actorRoles: user.roles,
    action: 'AUTH_LOGIN',
    resourceType: 'User',
    resourceId: user._id,
  });

  return {
    mfaRequired: false,
    user: sanitizeUser(user),
    memberships,
    accessToken,
    refreshToken,
  };
}

export async function refreshSession(rawRefreshToken, req) {
  if (!rawRefreshToken) {
    throw unauthorized('Refresh token missing', 'REFRESH_TOKEN_MISSING');
  }

  let decoded;
  try {
    decoded = verifyRefreshToken(rawRefreshToken);
  } catch {
    throw unauthorized('Invalid or expired refresh token', 'INVALID_REFRESH_TOKEN');
  }

  const session = await Session.findById(decoded.sid).select('+refreshTokenHash');
  if (!session) {
    throw unauthorized('Session not found', 'SESSION_NOT_FOUND');
  }

  const presentedHash = hashToken(rawRefreshToken);
  if (session.isRevoked || session.refreshTokenHash !== presentedHash) {
    // Reuse detection: revoke entire token family
    await Session.updateMany(
      { familyId: session.familyId },
      { $set: { isRevoked: true, revokedReason: 'REFRESH_TOKEN_REUSE_DETECTED' } }
    );
    throw unauthorized('Session compromised and revoked. Please log in again.', 'SESSION_REVOKED');
  }

  if (session.expiresAt <= new Date()) {
    throw unauthorized('Session expired. Please log in again.', 'SESSION_EXPIRED');
  }

  const user = await User.findById(session.user);
  if (!user || user.status !== 'ACTIVE') {
    throw unauthorized('User account unavailable', 'USER_INACTIVE');
  }

  // Rotate refresh token
  session.isRevoked = true;
  session.revokedReason = 'ROTATED';
  await session.save();

  const newExpiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  const nextSession = new Session({
    user: user._id,
    familyId: session.familyId,
    refreshTokenHash: 'pending',
    userAgent: req?.get?.('user-agent') || session.userAgent,
    ipAddress: req?.ip || session.ipAddress,
    expiresAt: newExpiresAt,
  });
  const nextRefreshToken = signRefreshToken(user, nextSession._id, session.familyId);
  nextSession.refreshTokenHash = hashToken(nextRefreshToken);
  await nextSession.save();

  const accessToken = signAccessToken(user);
  const memberships = await OrganizationMembership.find({ user: user._id, status: 'ACTIVE' })
    .populate('organization', 'name slug verificationStatus status')
    .lean();

  return {
    user: sanitizeUser(user),
    memberships,
    accessToken,
    refreshToken: nextRefreshToken,
  };
}

export async function logoutSession(rawRefreshToken, userId, allDevices = false) {
  if (allDevices && userId) {
    await Session.updateMany(
      { user: userId, isRevoked: false },
      { $set: { isRevoked: true, revokedReason: 'LOGOUT_ALL_DEVICES' } }
    );
    return { revokedAll: true };
  }

  if (rawRefreshToken) {
    try {
      const decoded = verifyRefreshToken(rawRefreshToken);
      await Session.findByIdAndUpdate(decoded.sid, {
        $set: { isRevoked: true, revokedReason: 'USER_LOGOUT' },
      });
    } catch {
      // Ignore invalid token on logout
    }
  }
  return { revokedAll: false };
}

function deriveNameFromEmail(emailAddress) {
  const localPart = String(emailAddress || '').split('@')[0] || '';
  const words = localPart
    .split(/[._+-]+/)
    .map((part) => part.replace(/[^a-zA-Z0-9]/g, ''))
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase());
  const candidate = words.join(' ').trim().slice(0, 100);
  return candidate.length >= 2 ? candidate : 'Hostelzzz Member';
}

export async function requestOtp({ identifier, channel, purpose }) {
  const cleanIdentifier =
    channel === 'EMAIL'
      ? identifier.toLowerCase().trim()
      : normalizeIndianPhone(identifier) || '';

  if (channel === 'PHONE' && !cleanIdentifier) {
    throw badRequest('Please enter a valid 10-digit Indian mobile number', 'INVALID_PHONE');
  }

  // Optional Play Store / App Store reviewer demo login (never exposes OTP, disabled unless env configured)
  const reviewEmails = String(env.APP_STORE_REVIEW_EMAIL || '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  const reviewOtp = String(env.APP_STORE_REVIEW_OTP || '').trim();
  if (
    channel === 'EMAIL' &&
    purpose === 'LOGIN' &&
    reviewEmails.length > 0 &&
    /^\d{6}$/.test(reviewOtp) &&
    reviewEmails.includes(cleanIdentifier)
  ) {
    await OtpVerification.deleteMany({
      identifier: cleanIdentifier,
      purpose,
      verifiedAt: null,
    });
    const expiresAt = new Date(Date.now() + env.OTP_EXPIRY_MINUTES * 60 * 1000);
    await OtpVerification.create({
      identifier: cleanIdentifier,
      channel: 'EMAIL',
      purpose,
      otpHash: hashToken(`${cleanIdentifier}:${reviewOtp}`),
      expiresAt,
    });
    logger.info('App Store / Play Store reviewer demo OTP prepared', { email: cleanIdentifier });
    return {
      sent: true,
      channel: 'EMAIL',
      expiresInMinutes: env.OTP_EXPIRY_MINUTES,
      deliveryMode: 'review',
    };
  }

  if (channel === 'EMAIL' && !env.integrations.smtp && env.NODE_ENV === 'production') {
    throw serviceUnavailable('Email SMTP service is not configured on the server', 'SMTP_NOT_CONFIGURED');
  }

  if (env.NODE_ENV !== 'test') {
    const recentOtp = await OtpVerification.findOne({ identifier: cleanIdentifier, purpose })
      .sort({ createdAt: -1 })
      .select('createdAt')
      .lean();
    if (recentOtp && Date.now() - new Date(recentOtp.createdAt).getTime() < 30 * 1000) {
      throw tooManyRequests('Please wait 30 seconds before requesting another OTP.');
    }
    const hourAgo = new Date(Date.now() - 60 * 60 * 1000);
    const hourlyCount = await OtpVerification.countDocuments({
      identifier: cleanIdentifier,
      createdAt: { $gte: hourAgo },
    });
    if (hourlyCount >= 5) {
      throw tooManyRequests('Too many OTP requests for this address. Please try again in an hour.');
    }
  }

  // Invalidate prior unverified OTP records for the same identifier + purpose
  await OtpVerification.deleteMany({
    identifier: cleanIdentifier,
    purpose,
    verifiedAt: null,
  });

  const code = generateRandomCode(6);
  const expiresAt = new Date(Date.now() + env.OTP_EXPIRY_MINUTES * 60 * 1000);

  const record = await OtpVerification.create({
    identifier: cleanIdentifier,
    channel,
    purpose,
    otpHash: hashToken(`${cleanIdentifier}:${code}`),
    expiresAt,
  });

  if (channel === 'EMAIL') {
    const emailContent = buildOtpEmail({
      code,
      expiryMinutes: env.OTP_EXPIRY_MINUTES,
      appName: env.APP_NAME,
    });
    let mailResult;
    try {
      mailResult = await sendMail({
        to: cleanIdentifier,
        ...emailContent,
      });
    } catch {
      await OtpVerification.deleteOne({ _id: record._id });
      throw serviceUnavailable(
        'Unable to send verification email via SMTP. Please check your SMTP settings.',
        'SMTP_DELIVERY_FAILED'
      );
    }

    if (!mailResult.delivered) {
      logger.info('Email OTP generated (SMTP not configured; dev console fallback)', {
        email: cleanIdentifier,
        purpose,
        otp: code,
      });
    }

    return {
      sent: true,
      channel: 'EMAIL',
      expiresInMinutes: env.OTP_EXPIRY_MINUTES,
      deliveryMode: mailResult.delivered ? 'smtp' : 'console',
      ...(mailResult.messageId ? { messageId: mailResult.messageId } : {}),
      ...(!mailResult.delivered && env.NODE_ENV === 'development' ? { devOtp: code } : {}),
    };
  }

  const smsResult = await sendSmsOtp({
    phone: cleanIdentifier,
    code,
    expiryMinutes: env.OTP_EXPIRY_MINUTES,
    appName: env.APP_NAME,
  });

  return {
    sent: true,
    channel: 'PHONE',
    phone: cleanIdentifier,
    expiresInMinutes: env.OTP_EXPIRY_MINUTES,
    deliveryMode: smsResult.deliveryMode,
    ...(!smsResult.delivered && (env.NODE_ENV === 'development' || String(env.OTP_PROVIDER).toLowerCase() === 'test')
      ? { devOtp: code }
      : {}),
  };
}

export async function verifyOtpCode({ identifier, purpose, code, preferredLanguage, portal }, req) {
  const isEmail = identifier.includes('@');
  const cleanIdentifier = isEmail
    ? identifier.toLowerCase().trim()
    : normalizeIndianPhone(identifier) || identifier.trim();

  const record = await OtpVerification.findOne({
    identifier: cleanIdentifier,
    purpose,
    verifiedAt: null,
  })
    .select('+otpHash')
    .sort({ createdAt: -1 });

  if (!record || record.expiresAt <= new Date()) {
    throw badRequest('OTP has expired or does not exist', 'OTP_EXPIRED');
  }

  if (record.attempts >= record.maxAttempts) {
    throw forbidden('Maximum OTP verification attempts exceeded', 'OTP_ATTEMPTS_EXCEEDED');
  }

  const expectedHash = hashToken(`${cleanIdentifier}:${String(code).trim()}`);
  if (record.otpHash !== expectedHash) {
    await OtpVerification.findByIdAndUpdate(record._id, { $inc: { attempts: 1 } });
    throw badRequest('Invalid OTP code', 'INVALID_OTP');
  }

  record.verifiedAt = new Date();
  await record.save();

  const query = isEmail ? { email: cleanIdentifier } : { phone: cleanIdentifier };
  const user = await User.findOne(query);
  if (user) {
    if (user.status !== 'ACTIVE') {
      throw forbidden(`Account is ${user.status.toLowerCase()}`, 'ACCOUNT_INACTIVE');
    }
    if (user.lockUntil && user.lockUntil > new Date()) {
      throw forbidden('Account temporarily locked. Please try again later.', 'ACCOUNT_LOCKED');
    }
    if (purpose === 'LOGIN' && user.mfaEnabled) {
      throw forbidden(
        'Two-factor authentication is enabled on this account. Please sign in with password and authenticator code.',
        'MFA_REQUIRED_PASSWORD_LOGIN'
      );
    }

    const memberships = await OrganizationMembership.find({ user: user._id, status: 'ACTIVE' })
      .populate('organization', 'name slug verificationStatus status')
      .lean();

    if (portal === 'OWNER' && purpose === 'LOGIN') {
      const hasOwnerRole = user.roles.some((r) => OWNER_PORTAL_ROLES.includes(r));
      const hasOwnerMembership = memberships.some((m) => OWNER_PORTAL_ROLES.includes(m.role));
      if (!hasOwnerRole && !hasOwnerMembership) {
        throw forbidden(
          'No property owner workspace found for this account. Register your property or sign in as a Customer.',
          'OWNER_ACCESS_REQUIRED'
        );
      }
    }

    if (isEmail) user.isEmailVerified = true;
    else user.isPhoneVerified = true;
    user.lastLoginAt = new Date();
    await user.save();

    if (purpose === 'LOGIN' || purpose === 'REGISTER') {
      const { accessToken, refreshToken } = await createSessionTokens(user, req);
      await recordAudit({
        req,
        actorId: user._id,
        actorRoles: user.roles,
        action: 'AUTH_OTP_LOGIN',
        resourceType: 'User',
        resourceId: user._id,
      });
      return {
        verified: true,
        isNewUser: false,
        user: sanitizeUser(user),
        memberships,
        accessToken,
        refreshToken,
      };
    }

    return { verified: true, isNewUser: false };
  }

  if (portal === 'OWNER' && purpose === 'LOGIN') {
    throw forbidden(
      'No property owner account found for this email. Register your property or sign in as a Customer.',
      'OWNER_ACCESS_REQUIRED'
    );
  }

  if (isEmail && (purpose === 'LOGIN' || purpose === 'REGISTER')) {
    const newUser = await User.create({
      fullName: deriveNameFromEmail(cleanIdentifier),
      email: cleanIdentifier,
      isEmailVerified: true,
      roles: [ROLES.CUSTOMER],
      preferredCity: 'Visakhapatnam',
      preferredLanguage: preferredLanguage || 'en',
      referralCode: createReferralCode('HZU'),
      lastLoginAt: new Date(),
    });

    const { accessToken, refreshToken } = await createSessionTokens(newUser, req);
    await recordAudit({
      req,
      actorId: newUser._id,
      actorRoles: newUser.roles,
      action: 'AUTH_OTP_REGISTER',
      resourceType: 'User',
      resourceId: newUser._id,
    });

    return {
      verified: true,
      isNewUser: true,
      user: sanitizeUser(newUser),
      memberships: [],
      accessToken,
      refreshToken,
    };
  }

  return { verified: true, isNewUser: false };
}

export async function forgotPassword(identifier) {
  const clean = String(identifier || '').trim();
  const query = clean.includes('@') ? { email: clean.toLowerCase() } : { phone: clean };
  const user = await User.findOne(query);

  if (!user) {
    return { sent: true };
  }

  const rawToken = crypto.randomBytes(24).toString('hex');
  user.passwordResetTokenHash = hashToken(rawToken);
  user.passwordResetExpiresAt = new Date(Date.now() + 30 * 60 * 1000);
  await user.save();

  if (user.email) {
    const resetLink = `${env.FRONTEND_URL}/reset-password?token=${rawToken}`;
    await sendMail({
      to: user.email,
      subject: 'Reset your Hostelzzz password',
      text: `Reset your password using this link (valid 30 mins): ${resetLink}`,
      html: `<p>Reset your Hostelzzz password using this link (valid 30 minutes):</p><p><a href="${resetLink}">${resetLink}</a></p>`,
    });
  }

  logger.info('Password reset issued', {
    userId: user._id.toString(),
    devToken: env.NODE_ENV !== 'production' ? rawToken : undefined,
  });

  return { sent: true };
}

export async function resetPassword({ token, newPassword }) {
  const tokenHash = hashToken(token);
  const user = await User.findOne({
    passwordResetTokenHash: tokenHash,
    passwordResetExpiresAt: { $gt: new Date() },
  }).select('+passwordResetTokenHash +passwordResetExpiresAt');

  if (!user) {
    throw badRequest('Password reset link is invalid or expired', 'INVALID_RESET_TOKEN');
  }

  user.passwordHash = await User.hashPassword(newPassword);
  user.passwordResetTokenHash = undefined;
  user.passwordResetExpiresAt = undefined;
  await user.save();

  // Revoke active sessions after password reset
  await Session.updateMany(
    { user: user._id, isRevoked: false },
    { $set: { isRevoked: true, revokedReason: 'PASSWORD_RESET' } }
  );

  return { reset: true };
}

export async function setupAdminMfa(userId) {
  const user = await User.findById(userId);
  if (!user) throw notFound('User not found');
  const secret = generateBase32Secret();
  user.mfaSecret = secret;
  await user.save();
  return {
    secret,
    otpauthUri: buildOtpAuthUri({ secret, accountName: user.email || user.phone || user.fullName }),
  };
}

export async function confirmAdminMfa(userId, code) {
  const user = await User.findById(userId).select('+mfaSecret');
  if (!user || !user.mfaSecret) {
    throw badRequest('MFA setup has not been initiated');
  }
  if (!verifyTotpCode(user.mfaSecret, code)) {
    throw badRequest('Invalid authenticator verification code');
  }
  user.mfaEnabled = true;
  await user.save();
  return { mfaEnabled: true };
}

export async function loginOrRegisterWithGoogle(
  { googleId, email, fullName, avatarUrl, portal = 'CUSTOMER' },
  req
) {
  const cleanEmail = String(email || '').toLowerCase().trim();
  if (!googleId || !cleanEmail) {
    throw badRequest('Google profile information is incomplete', 'INVALID_GOOGLE_PROFILE');
  }

  let user = await User.findOne({ $or: [{ googleId }, { email: cleanEmail }] });
  let isNewUser = false;

  if (user) {
    if (user.status !== 'ACTIVE') {
      throw forbidden(`Account is ${user.status.toLowerCase()}`, 'ACCOUNT_INACTIVE');
    }
    if (user.lockUntil && user.lockUntil > new Date()) {
      throw forbidden('Account temporarily locked. Please try again later.', 'ACCOUNT_LOCKED');
    }
    if (user.mfaEnabled) {
      throw forbidden(
        'Two-factor authentication is enabled on this account. Please sign in with password and authenticator code.',
        'MFA_REQUIRED_PASSWORD_LOGIN'
      );
    }
    if (portal === 'ADMIN') {
      const isAdminUser = user.roles.some(
        (r) => r === ROLES.SUPER_ADMIN || r.startsWith('PLATFORM_')
      );
      if (!isAdminUser) {
        throw forbidden('Platform admin privileges required', 'ADMIN_ACCESS_REQUIRED');
      }
    }
    if (!user.googleId) user.googleId = googleId;
    user.isEmailVerified = true;
    if (!user.avatarUrl && avatarUrl) user.avatarUrl = avatarUrl;
    user.lastLoginAt = new Date();
    await user.save();
  } else {
    if (portal === 'ADMIN' || portal === 'OWNER') {
      throw forbidden(
        'No registered portal account found for this Google email. Please register first.',
        'PORTAL_ACCOUNT_NOT_FOUND'
      );
    }
    isNewUser = true;
    const trimmedName = String(fullName || '').trim();
    const displayName =
      trimmedName.length >= 2 ? trimmedName.slice(0, 100) : deriveNameFromEmail(cleanEmail);
    user = await User.create({
      fullName: displayName,
      email: cleanEmail,
      googleId,
      avatarUrl: avatarUrl || '',
      isEmailVerified: true,
      roles: [ROLES.CUSTOMER],
      preferredCity: 'Visakhapatnam',
      preferredLanguage: 'en',
      referralCode: createReferralCode('HZU'),
      lastLoginAt: new Date(),
    });
  }

  const { accessToken, refreshToken } = await createSessionTokens(user, req);
  const memberships = await OrganizationMembership.find({ user: user._id, status: 'ACTIVE' })
    .populate('organization', 'name slug verificationStatus status')
    .lean();

  await recordAudit({
    req,
    actorId: user._id,
    actorRoles: user.roles,
    action: isNewUser ? 'AUTH_GOOGLE_REGISTER' : 'AUTH_GOOGLE_LOGIN',
    resourceType: 'User',
    resourceId: user._id,
  });

  return {
    user: sanitizeUser(user),
    memberships,
    accessToken,
    refreshToken,
    isNewUser,
  };
}

export async function requestUserPhoneOtp(userId, rawPhone) {
  const normalized = normalizeIndianPhone(rawPhone);
  if (!normalized) {
    throw badRequest('Please enter a valid 10-digit Indian mobile number', 'INVALID_PHONE');
  }
  const currentUser = await User.findById(userId).select('phone isPhoneVerified').lean();
  if (!currentUser) {
    throw notFound('User not found');
  }
  if (currentUser.phone === normalized && currentUser.isPhoneVerified) {
    throw badRequest('This mobile number is already verified on your account', 'PHONE_UNCHANGED');
  }
  const existing = await User.findOne({ phone: normalized, _id: { $ne: userId }, status: { $ne: 'DELETED' } })
    .select('_id')
    .lean();
  if (existing) {
    throw conflict('This mobile number is already linked to another account', 'PHONE_ALREADY_IN_USE');
  }
  return requestOtp({ identifier: normalized, channel: 'PHONE', purpose: 'VERIFY_PHONE' });
}

export async function verifyUserPhoneOtp(userId, rawPhone, code, req) {
  const normalized = normalizeIndianPhone(rawPhone);
  if (!normalized) {
    throw badRequest('Please enter a valid 10-digit Indian mobile number', 'INVALID_PHONE');
  }
  const record = await OtpVerification.findOne({
    identifier: normalized,
    purpose: 'VERIFY_PHONE',
    verifiedAt: null,
  })
    .select('+otpHash')
    .sort({ createdAt: -1 });
  if (!record || record.expiresAt <= new Date()) {
    throw badRequest('OTP has expired or does not exist', 'OTP_EXPIRED');
  }
  if (record.attempts >= record.maxAttempts) {
    throw forbidden('Maximum OTP verification attempts exceeded', 'OTP_ATTEMPTS_EXCEEDED');
  }
  if (record.otpHash !== hashToken(`${normalized}:${String(code).trim()}`)) {
    await OtpVerification.findByIdAndUpdate(record._id, { $inc: { attempts: 1 } });
    throw badRequest('Invalid OTP code', 'INVALID_OTP');
  }

  const otherUser = await User.findOne({
    phone: normalized,
    _id: { $ne: userId },
    status: { $ne: 'DELETED' },
  })
    .select('_id')
    .lean();
  if (otherUser) {
    throw conflict('This mobile number is already linked to another account', 'PHONE_ALREADY_IN_USE');
  }

  record.verifiedAt = new Date();
  await record.save();

  const user = await User.findByIdAndUpdate(
    userId,
    { $set: { phone: normalized, isPhoneVerified: true, phoneVerificationMethod: 'SMS_OTP' } },
    { new: true }
  );
  await recordAudit({
    req,
    actorId: userId,
    actorRoles: user?.roles || [],
    action: 'AUTH_PHONE_VERIFIED',
    resourceType: 'User',
    resourceId: userId,
    changes: { phone: normalized },
  });
  return { user: sanitizeUser(user) };
}

export async function confirmSimulatedCustomerPhone(userId, rawPhone, req) {
  if (env.integrations.otp) {
    throw forbidden(
      'Real SMS OTP verification is active on this server. Please verify using SMS OTP.',
      'SMS_OTP_REQUIRED'
    );
  }
  const currentUser = await User.findById(userId).select('roles phone isPhoneVerified').lean();
  if (!currentUser) {
    throw notFound('User not found');
  }
  if (!Array.isArray(currentUser.roles) || !currentUser.roles.includes(ROLES.CUSTOMER)) {
    throw forbidden(
      'Simulated mobile verification is only available for customer accounts',
      'CUSTOMER_ONLY'
    );
  }

  const check = validateGenuineIndianPhone(rawPhone);
  if (!check.valid) {
    throw badRequest(check.reason, check.code);
  }
  if (currentUser.phone === check.normalized && currentUser.isPhoneVerified) {
    throw badRequest('This mobile number is already verified on your account', 'PHONE_UNCHANGED');
  }
  const existing = await User.findOne({
    phone: check.normalized,
    _id: { $ne: userId },
    status: { $ne: 'DELETED' },
  })
    .select('_id')
    .lean();
  if (existing) {
    throw conflict('This mobile number is already linked to another account', 'PHONE_ALREADY_IN_USE');
  }

  const user = await User.findByIdAndUpdate(
    userId,
    {
      $set: {
        phone: check.normalized,
        isPhoneVerified: true,
        phoneVerificationMethod: 'SIMULATED',
      },
    },
    { new: true }
  );
  await recordAudit({
    req,
    actorId: userId,
    actorRoles: user?.roles || [],
    action: 'AUTH_PHONE_VERIFIED_SIMULATED',
    resourceType: 'User',
    resourceId: userId,
    changes: { phone: check.normalized, method: 'SIMULATED' },
  });
  return { user: sanitizeUser(user) };
}

const EMAIL_FORMAT_REGEX = /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i;

export async function requestUserEmailOtp(userId, rawEmail) {
  const normalized = String(rawEmail || '').trim().toLowerCase();
  if (!normalized || !EMAIL_FORMAT_REGEX.test(normalized)) {
    throw badRequest('Please enter a valid email address', 'INVALID_EMAIL');
  }
  const currentUser = await User.findById(userId).select('email isEmailVerified').lean();
  if (!currentUser) {
    throw notFound('User not found');
  }
  if (currentUser.email === normalized && currentUser.isEmailVerified) {
    throw badRequest('This email address is already registered on your account', 'EMAIL_UNCHANGED');
  }
  const existing = await User.findOne({ email: normalized, _id: { $ne: userId }, status: { $ne: 'DELETED' } })
    .select('_id')
    .lean();
  if (existing) {
    throw conflict('This email address is already linked to another account', 'EMAIL_ALREADY_IN_USE');
  }
  return requestOtp({ identifier: normalized, channel: 'EMAIL', purpose: 'VERIFY_EMAIL' });
}

export async function verifyUserEmailOtp(userId, rawEmail, code, req) {
  const normalized = String(rawEmail || '').trim().toLowerCase();
  if (!normalized || !EMAIL_FORMAT_REGEX.test(normalized)) {
    throw badRequest('Please enter a valid email address', 'INVALID_EMAIL');
  }
  const cleanCode = String(code || '').trim();
  if (!/^\d{6}$/.test(cleanCode)) {
    throw badRequest('Please enter a valid 6-digit verification code', 'INVALID_OTP');
  }
  const record = await OtpVerification.findOne({
    identifier: normalized,
    purpose: 'VERIFY_EMAIL',
    verifiedAt: null,
  })
    .select('+otpHash')
    .sort({ createdAt: -1 });
  if (!record || record.expiresAt <= new Date()) {
    throw badRequest('OTP has expired or does not exist', 'OTP_EXPIRED');
  }
  if (record.attempts >= record.maxAttempts) {
    throw forbidden('Maximum OTP verification attempts exceeded', 'OTP_ATTEMPTS_EXCEEDED');
  }
  if (record.otpHash !== hashToken(`${normalized}:${cleanCode}`)) {
    await OtpVerification.findByIdAndUpdate(record._id, { $inc: { attempts: 1 } });
    throw badRequest('Invalid OTP code', 'INVALID_OTP');
  }

  const otherUser = await User.findOne({
    email: normalized,
    _id: { $ne: userId },
    status: { $ne: 'DELETED' },
  })
    .select('_id')
    .lean();
  if (otherUser) {
    throw conflict('This email address is already linked to another account', 'EMAIL_ALREADY_IN_USE');
  }

  const currentUser = await User.findById(userId).select('email').lean();
  const previousEmail = currentUser?.email || '';

  record.verifiedAt = new Date();
  await record.save();

  const user = await User.findByIdAndUpdate(
    userId,
    { $set: { email: normalized, isEmailVerified: true } },
    { new: true }
  );
  await recordAudit({
    req,
    actorId: userId,
    actorRoles: user?.roles || [],
    action: 'AUTH_EMAIL_UPDATED',
    resourceType: 'User',
    resourceId: userId,
    changes: { previousEmail, email: normalized },
  });
  return { user: sanitizeUser(user) };
}

function getSessionIdFromToken(rawRefreshToken) {
  if (!rawRefreshToken) return null;
  try {
    const decoded = verifyRefreshToken(rawRefreshToken);
    return decoded?.sid ? String(decoded.sid) : null;
  } catch {
    return null;
  }
}

export async function listUserSessions(userId, rawRefreshToken) {
  const currentSid = getSessionIdFromToken(rawRefreshToken);
  const sessions = await Session.find({
    user: userId,
    isRevoked: false,
    expiresAt: { $gt: new Date() },
  })
    .sort({ lastUsedAt: -1, createdAt: -1 })
    .lean();

  return sessions.map((s) => ({
    _id: s._id,
    deviceLabel: parseDeviceLabel(s.userAgent),
    userAgent: s.userAgent || '',
    ipAddress: s.ipAddress || '',
    lastUsedAt: s.lastUsedAt || s.updatedAt || s.createdAt,
    createdAt: s.createdAt,
    isCurrent: Boolean(currentSid && String(s._id) === currentSid),
  }));
}

export async function revokeUserSession(userId, sessionId) {
  if (!mongoose.isValidObjectId(sessionId)) {
    throw badRequest('Invalid session ID', 'INVALID_SESSION_ID');
  }
  const session = await Session.findOneAndUpdate(
    { _id: sessionId, user: userId, isRevoked: false },
    { $set: { isRevoked: true, revokedReason: 'USER_REVOKED_DEVICE' } },
    { new: true }
  );
  if (!session) {
    throw notFound('Active session not found', 'SESSION_NOT_FOUND');
  }
  return { revoked: true, sessionId: String(session._id) };
}

export async function logoutOtherSessions(userId, rawRefreshToken) {
  const currentSid = getSessionIdFromToken(rawRefreshToken);
  const filter = { user: userId, isRevoked: false };
  if (currentSid && mongoose.isValidObjectId(currentSid)) {
    filter._id = { $ne: currentSid };
  }
  const result = await Session.updateMany(filter, {
    $set: { isRevoked: true, revokedReason: 'USER_LOGOUT_OTHERS' },
  });
  return { revokedCount: result.modifiedCount || 0 };
}

export async function deleteUserAccount(userId, req) {
  const user = await User.findById(userId);
  if (!user) throw notFound('User not found');

  const [activeStay, activeHold] = await Promise.all([
    Stay.exists({ user: userId, status: 'ACTIVE' }),
    BookingHold.exists({ user: userId, status: 'ACTIVE', expiresAt: { $gt: new Date() } }),
  ]);
  if (activeStay || activeHold) {
    throw conflict(
      'You have an active stay or active bed hold. Please complete checkout or cancel your hold before deleting your account.',
      'DELETE_ACCOUNT_BLOCKED'
    );
  }

  user.status = 'DELETED';
  user.fullName = 'Deleted User';
  user.email = `deleted_${user._id}@deleted.hostelzzz.in`;
  user.phone = undefined;
  user.passwordHash = undefined;
  user.googleId = undefined;
  user.avatarUrl = '';
  user.savedAddresses = [];
  user.isEmailVerified = false;
  user.isPhoneVerified = false;
  user.mfaEnabled = false;
  user.mfaSecret = undefined;
  await user.save();

  await Session.updateMany(
    { user: userId, isRevoked: false },
    { $set: { isRevoked: true, revokedReason: 'ACCOUNT_DELETED' } }
  );

  await recordAudit({
    req,
    actorId: userId,
    actorRoles: user.roles,
    action: 'USER_SELF_DELETE_ACCOUNT',
    resourceType: 'User',
    resourceId: userId,
  });

  return { deleted: true };
}
