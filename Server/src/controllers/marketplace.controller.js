import Offer from '../models/Offer.js';
import Amenity from '../models/Amenity.js';
import Coupon from '../models/Coupon.js';
import Review from '../models/Review.js';
import Booking from '../models/Booking.js';
import Property from '../models/Property.js';
import SubscriptionPlan from '../models/SubscriptionPlan.js';
import {
  getMarketplaceHomeData,
  getPublicPropertyDetails,
  listSavedProperties,
  revealPropertyContactAndLogLead,
  searchMarketplaceProperties,
  toggleSavedProperty,
} from '../services/property.service.js';
import {
  getPublicContentPageBySlug,
  listPublicContentPages,
} from '../services/admin.service.js';
import logger from '../utils/logger.js';
import { asyncHandler, sendResponse } from '../utils/http.js';
import { badRequest, notFound } from '../utils/ApiError.js';
import { BOOKING_STATUS } from '../constants/index.js';

export const homeCtrl = asyncHandler(async (req, res) => {
  const data = await getMarketplaceHomeData({
    city: req.query.city || 'Hyderabad',
    userId: req.user?._id || null,
  });
  return sendResponse(res, { data });
});

export const searchPropertiesCtrl = asyncHandler(async (req, res) => {
  const { items, meta } = await searchMarketplaceProperties(req.query, req.user?._id || null);
  return sendResponse(res, { data: { properties: items }, meta });
});

export const propertyDetailsCtrl = asyncHandler(async (req, res) => {
  const data = await getPublicPropertyDetails(req.params.slugOrId, req.user?._id || null);
  return sendResponse(res, { data });
});

export const toggleSavedPropertyCtrl = asyncHandler(async (req, res) => {
  const data = await toggleSavedProperty(req.user._id, req.params.propertyId);
  return sendResponse(res, {
    message: data.saved ? 'Property saved to favorites' : 'Property removed from favorites',
    data,
  });
});

export const listSavedPropertiesCtrl = asyncHandler(async (req, res) => {
  const properties = await listSavedProperties(req.user._id);
  return sendResponse(res, { data: { properties } });
});

export const revealPropertyContactCtrl = asyncHandler(async (req, res) => {
  const data = await revealPropertyContactAndLogLead(
    req.user._id,
    req.params.propertyId,
    req.body?.action || 'PHONE_REVEAL'
  );
  return sendResponse(res, { message: 'Contact details unlocked', data });
});

export const listPublicOffersAndCouponsCtrl = asyncHandler(async (req, res) => {
  const now = new Date();
  const offers = await Offer.find({
    scope: 'ORGANIZATION',
    isActive: true,
    validFrom: { $lte: now },
    validUntil: { $gte: now },
  }).lean();
  return sendResponse(res, { data: { offers, coupons: [] } });
});

export const listPublicContentPagesCtrl = asyncHandler(async (req, res) => {
  const data = await listPublicContentPages();
  return sendResponse(res, { data });
});

export const getPublicContentPageCtrl = asyncHandler(async (req, res) => {
  const page = await getPublicContentPageBySlug(req.params.slug);
  return sendResponse(res, { data: { page } });
});

export const reportClientErrorCtrl = asyncHandler(async (req, res) => {
  logger.error('Client UI error', {
    path: String(req.body?.path || '').slice(0, 200),
    message: String(req.body?.message || '').slice(0, 500),
    stack: String(req.body?.stack || '').slice(0, 1500),
    userId: req.user?._id ? String(req.user._id) : null,
  });
  return sendResponse(res, { statusCode: 202, data: { logged: true } });
});

export const listPublicPlansCtrl = asyncHandler(async (req, res) => {
  const plans = await SubscriptionPlan.find({ isActive: true }).sort({ displayOrder: 1 }).lean();
  return sendResponse(res, { data: { plans } });
});

export const listPublicAmenitiesCtrl = asyncHandler(async (req, res) => {
  const amenities = await Amenity.find({ isActive: { $ne: false } })
    .sort({ category: 1, name: 1 })
    .lean();
  return sendResponse(res, { data: { amenities } });
});

export const createReviewCtrl = asyncHandler(async (req, res) => {
  const { propertyId, bookingId, rating, cleanliness, food, safety, title, comment } = req.body;
  const parsedRating = Number(rating);
  if (!Number.isInteger(parsedRating) || parsedRating < 1 || parsedRating > 5) {
    throw badRequest('Rating must be an integer between 1 and 5');
  }
  const cleanComment = String(comment || '').trim();
  if (!cleanComment) {
    throw badRequest('Please write a short review comment');
  }
  const clampSub = (v) => {
    if (v === undefined || v === null || v === '') return undefined;
    const n = Number(v);
    if (!Number.isFinite(n) || n < 1 || n > 5) return undefined;
    return Math.round(n);
  };

  const property = await Property.findById(propertyId);
  if (!property || !property.reviewsEnabled) {
    throw badRequest('Reviews are not enabled for this property');
  }

  const booking = await Booking.findOne({
    _id: bookingId,
    customer: req.user._id,
    property: property._id,
    status: { $in: [BOOKING_STATUS.CHECKED_IN, BOOKING_STATUS.COMPLETED] },
  });
  if (!booking) {
    throw badRequest('You can submit a review only after staying at this property');
  }

  const review = await Review.findOneAndUpdate(
    { property: property._id, user: req.user._id },
    {
      $set: {
        organization: property.organization,
        booking: booking._id,
        rating: parsedRating,
        cleanliness: clampSub(cleanliness),
        food: clampSub(food),
        safety: clampSub(safety),
        title: String(title || '').trim().slice(0, 120),
        comment: cleanComment.slice(0, 2000),
        moderationStatus: 'PUBLISHED',
      },
    },
    { upsert: true, new: true, runValidators: true }
  );

  const stats = await Review.aggregate([
    { $match: { property: property._id, moderationStatus: 'PUBLISHED' } },
    { $group: { _id: '$property', avg: { $avg: '$rating' }, count: { $sum: 1 } } },
  ]);

  if (stats.length > 0) {
    property.ratingAvg = Math.round(stats[0].avg * 10) / 10;
    property.reviewsCount = stats[0].count;
    await property.save();
  }

  return sendResponse(res, { statusCode: 201, message: 'Thank you for your review!', data: { review } });
});
