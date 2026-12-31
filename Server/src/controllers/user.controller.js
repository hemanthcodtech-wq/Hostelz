import mongoose from 'mongoose';
import User from '../models/User.js';
import Notification from '../models/Notification.js';
import SupportTicket from '../models/SupportTicket.js';
import OwnerLead from '../models/OwnerLead.js';
import { asyncHandler, sendResponse } from '../utils/http.js';
import { generateReference } from '../utils/security.js';
import { badRequest, conflict, notFound } from '../utils/ApiError.js';
import env from '../config/env.js';
import { normalizeIndianPhone } from '../utils/phone.js';
import { deleteUserAccount } from '../services/auth.service.js';

export const updateProfileCtrl = asyncHandler(async (req, res) => {
  const allowed = ['occupation', 'gender', 'preferredCity', 'preferredLanguage', 'avatarUrl', 'notificationPreferences'];
  const update = {};
  for (const k of allowed) {
    if (req.body[k] !== undefined) update[k] = req.body[k];
  }
  if (typeof req.body.fullName === 'string') {
    const cleanName = req.body.fullName.trim();
    if (cleanName.length >= 2) {
      update.fullName = cleanName;
    }
  }
  if (typeof req.body.phone === 'string') {
    const rawPhone = req.body.phone.trim();
    if (rawPhone) {
      const normalized = normalizeIndianPhone(rawPhone);
      if (!normalized) {
        throw badRequest('Please enter a valid 10-digit Indian mobile number', 'INVALID_PHONE');
      }
      const existing = await User.findOne({
        phone: normalized,
        _id: { $ne: req.user._id },
        status: { $ne: 'DELETED' },
      }).select('_id');
      if (existing) {
        throw conflict('This mobile number is already linked to another account', 'PHONE_ALREADY_IN_USE');
      }
      update.phone = normalized;
      if (normalized !== req.user.phone) {
        update.isPhoneVerified = false;
        update.phoneVerificationMethod = 'NONE';
      }
    }
  }
  const user = await User.findByIdAndUpdate(req.user._id, { $set: update }, { new: true }).lean();
  return sendResponse(res, { message: 'Profile updated', data: { user } });
});

export const addAddressCtrl = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);
  if (req.body.isDefault) {
    for (const addr of user.savedAddresses) addr.isDefault = false;
  }
  user.savedAddresses.push(req.body);
  await user.save();
  return sendResponse(res, { statusCode: 201, message: 'Address saved', data: { addresses: user.savedAddresses } });
});

export const deleteAddressCtrl = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);
  user.savedAddresses = user.savedAddresses.filter((a) => a._id.toString() !== req.params.addressId);
  await user.save();
  return sendResponse(res, { message: 'Address removed', data: { addresses: user.savedAddresses } });
});

export const listNotificationsCtrl = asyncHandler(async (req, res) => {
  const [notifications, unreadCount] = await Promise.all([
    Notification.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(50).lean(),
    Notification.countDocuments({ user: req.user._id, isRead: false }),
  ]);
  return sendResponse(res, { data: { notifications, unreadCount } });
});

export const markNotificationsReadCtrl = asyncHandler(async (req, res) => {
  if (req.params.id && req.params.id !== 'all') {
    await Notification.findOneAndUpdate(
      { _id: req.params.id, user: req.user._id },
      { $set: { isRead: true, readAt: new Date() } }
    );
  } else {
    await Notification.updateMany({ user: req.user._id, isRead: false }, { $set: { isRead: true, readAt: new Date() } });
  }
  return sendResponse(res, { message: 'Notifications updated' });
});

export const createSupportTicketCtrl = asyncHandler(async (req, res) => {
  const rawBookingId = req.body.bookingId || req.body.relatedBooking;
  const bookingId = rawBookingId && mongoose.isValidObjectId(rawBookingId) ? rawBookingId : null;
  const ticket = await SupportTicket.create({
    ticketNumber: generateReference('SUP'),
    user: req.user._id,
    portal: req.body.portal || 'CUSTOMER',
    category: req.body.category || 'OTHER',
    priority: req.body.priority || 'MEDIUM',
    subject: req.body.subject,
    description: req.body.description,
    booking: bookingId,
  });
  return sendResponse(res, { statusCode: 201, message: 'Support ticket submitted', data: { ticket } });
});

export const listMySupportTicketsCtrl = asyncHandler(async (req, res) => {
  const tickets = await SupportTicket.find({ user: req.user._id }).sort({ createdAt: -1 }).lean();
  return sendResponse(res, { data: { tickets } });
});

export const replySupportTicketCtrl = asyncHandler(async (req, res) => {
  const ticket = await SupportTicket.findOne({ _id: req.params.id, user: req.user._id });
  if (!ticket) throw notFound('Support ticket not found');
  ticket.replies.push({ author: req.user._id, message: req.body.message });
  await ticket.save();
  return sendResponse(res, { message: 'Reply added', data: { ticket } });
});

export const createPartnerLeadCtrl = asyncHandler(async (req, res) => {
  const allowedLead = {
    name: String(req.body.name || req.body.fullName || '').trim(),
    propertyName: String(req.body.propertyName || req.body.organizationName || '').trim(),
    email: String(req.body.email || '').toLowerCase().trim(),
    phone: String(req.body.phone || '').trim(),
    city: String(req.body.city || 'Visakhapatnam').trim(),
    propertyCount: Math.max(1, Number(req.body.propertyCount || 1) || 1),
    totalBedsEstimate: Math.max(1, Number(req.body.totalBedsEstimate || req.body.totalBeds || 20) || 20),
    notes: String(req.body.notes || req.body.message || '').trim().slice(0, 1000),
  };
  const lead = await OwnerLead.create(allowedLead);
  return sendResponse(res, {
    statusCode: 201,
    message: 'Thank you! Our Hostelzzz partner onboarding team will contact you shortly.',
    data: { lead },
  });
});

export const deleteMyAccountCtrl = asyncHandler(async (req, res) => {
  const result = await deleteUserAccount(req.user._id, req);
  res.clearCookie('hz_refresh_token', {
    httpOnly: true,
    secure: env.COOKIE_SECURE,
    sameSite: env.COOKIE_SAME_SITE,
    path: '/api/v1/auth',
  });
  return sendResponse(res, {
    message: 'Your account has been deleted and all active sessions have been revoked.',
    data: result,
  });
});
