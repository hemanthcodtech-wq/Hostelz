import mongoose from 'mongoose';
import Stay from '../models/Stay.js';
import Booking from '../models/Booking.js';
import Property from '../models/Property.js';
import PropertyPolicy from '../models/PropertyPolicy.js';
import Deposit from '../models/Deposit.js';
import RentInvoice from '../models/RentInvoice.js';
import Payment from '../models/Payment.js';
import Receipt from '../models/Receipt.js';
import StayExtension from '../models/StayExtension.js';
import CheckoutNotice from '../models/CheckoutNotice.js';
import FoodMenu from '../models/FoodMenu.js';
import MealRSVP from '../models/MealRSVP.js';
import MealProduction from '../models/MealProduction.js';
import Complaint from '../models/Complaint.js';
import ComplaintComment from '../models/ComplaintComment.js';
import ServiceRequest from '../models/ServiceRequest.js';
import Announcement from '../models/Announcement.js';
import Conversation from '../models/Conversation.js';
import Message from '../models/Message.js';
import MessageReport from '../models/MessageReport.js';
import Bed from '../models/Bed.js';
import BedAllocation from '../models/BedAllocation.js';
import Resident from '../models/Resident.js';
import OrganizationMembership from '../models/OrganizationMembership.js';
import { BED_STATUS, BOOKING_STATUS, COMPLAINT_STATUS, ROLES } from '../constants/index.js';
import { badRequest, conflict, forbidden, notFound } from '../utils/ApiError.js';
import { generateReference } from '../utils/security.js';
import { notifyUser, notifyUsers } from './notification.service.js';
import { emitToInventory, emitToOrganization, emitToProperty, emitToResidentProperty, emitToUser } from '../config/socket.js';
import { getEffectivePropertySubscription } from '../middleware/subscription.middleware.js';

export async function getResidentStaysOverview(userId) {
  const [stays, upcomingBookings] = await Promise.all([
    Stay.find({ user: userId })
      .populate('property', 'name slug city locality addressLine images hasWifi hasFood houseRules noticePeriodDays emergencyContacts contactPhoneMasked communityEnabled')
      .populate('building', 'name code')
      .populate('floor', 'label floorNumber')
      .populate('room', 'roomNumber sharingType isAc hasAttachedBath')
      .populate('bed', 'bedNumber bedLabel monthlyRentPaise')
      .sort({ checkInDate: -1 })
      .lean(),
    Booking.find({
      customer: userId,
      status: { $in: [BOOKING_STATUS.APPROVED, BOOKING_STATUS.CONFIRMED] },
    })
      .populate('property', 'name slug city locality images')
      .populate('room', 'roomNumber sharingType')
      .populate('bed', 'bedNumber bedLabel monthlyRentPaise')
      .sort({ moveInDate: 1 })
      .lean(),
  ]);

  const currentStays = stays.filter((s) => ['ACTIVE', 'NOTICE_PERIOD'].includes(s.status));
  const pastStays = stays.filter((s) => s.status === 'COMPLETED');

  let activeStayDetails = null;
  if (currentStays.length > 0) {
    const primary = currentStays[0];
    const staySub = await getEffectivePropertySubscription(primary.organization, primary.property._id);
    const eliteEnabled = Boolean(staySub?.plan?.entitlements?.myStay);
    const currentPlanCode = staySub?.plan?.code || 'START';
    const currentPlanName = staySub?.plan?.name || 'Start';

    const [privateProp, policy, deposit, openInvoices, checkoutNotice, announcements] = await Promise.all([
      Property.findById(primary.property._id).select('+wifiDetails.password +contactPhonePrivate').lean(),
      PropertyPolicy.findOne({ property: primary.property._id }).lean(),
      Deposit.findOne({ stay: primary._id }).lean(),
      RentInvoice.find({ stay: primary._id }).sort({ dueDate: -1 }).limit(6).lean(),
      CheckoutNotice.findOne({ stay: primary._id, status: { $in: ['SUBMITTED', 'APPROVED'] } }).lean(),
      eliteEnabled
        ? Announcement.find({
            organization: primary.organization,
            $or: [{ property: primary.property._id }, { property: null }],
            audience: { $in: ['RESIDENTS', 'ALL'] },
            status: { $nin: ['DRAFT', 'SCHEDULED'] },
          })
            .sort({ isPinned: -1, createdAt: -1 })
            .limit(10)
            .lean()
        : Promise.resolve([]),
    ]);

    const outstandingDuesPaise = openInvoices
      .filter((inv) => ['ISSUED', 'PARTIALLY_PAID', 'OVERDUE'].includes(inv.status))
      .reduce((sum, inv) => sum + inv.balanceAmountPaise, 0);

    const remainingDays = Math.max(
      0,
      Math.ceil((new Date(primary.expectedCheckoutDate).getTime() - Date.now()) / (24 * 60 * 60 * 1000))
    );

    let communityChannel = null;
    if (eliteEnabled) {
      const groupConv = await Conversation.findOne({
        property: primary.property._id,
        type: 'PROPERTY_GROUP',
      }).lean();
      if (groupConv) {
        const [totalPosts, pinnedCount, recentPosts] = await Promise.all([
          Message.countDocuments({ conversation: groupConv._id, isHiddenByModeration: false }),
          Message.countDocuments({ conversation: groupConv._id, isHiddenByModeration: false, isPinned: true }),
          Message.find({ conversation: groupConv._id, isHiddenByModeration: false })
            .populate('sender', 'fullName avatarUrl roles')
            .sort({ isPinned: -1, pinnedAt: -1, createdAt: -1 })
            .limit(5)
            .lean(),
        ]);
        communityChannel = {
          conversationId: groupConv._id,
          communityEnabled: primary.property?.communityEnabled !== false,
          totalPosts,
          pinnedCount,
          recentPosts,
        };
      } else {
        communityChannel = {
          conversationId: null,
          communityEnabled: primary.property?.communityEnabled !== false,
          totalPosts: 0,
          pinnedCount: 0,
          recentPosts: [],
        };
      }
    }

    const myStayLockedMessage = eliteEnabled
      ? ''
      : `${primary.property?.name || 'Your hostel'} is currently on the ${currentPlanName} plan. My Stay features (food menu, Wi-Fi, announcements, complaints, and hostel community channel) are available on the Elite plan.`;

    activeStayDetails = {
      ...primary,
      remainingDays,
      outstandingDuesPaise,
      deposit,
      policy,
      checkoutNotice,
      announcements: eliteEnabled ? announcements : [],
      recentInvoices: openInvoices,
      wifiCredentials: eliteEnabled ? (privateProp?.wifiDetails || null) : null,
      hostContactPhone: privateProp?.contactPhonePrivate || primary.property.contactPhoneMasked || '',
      eliteEnabled,
      currentPlanCode,
      currentPlanName,
      myStayLockedMessage,
      communityChannel,
    };
  }

  return {
    currentStays,
    activeStayDetails,
    upcomingBookings,
    pastStays,
    counts: {
      current: currentStays.length,
      upcoming: upcomingBookings.length,
      past: pastStays.length,
    },
  };
}

export async function requestStayExtension(stay, userId, payload) {
  const requestedDate = new Date(payload.requestedCheckoutDate);
  if (Number.isNaN(requestedDate.getTime()) || requestedDate <= new Date(stay.expectedCheckoutDate)) {
    throw badRequest('Requested checkout date must be after current expected checkout date');
  }

  const ext = await StayExtension.create({
    organization: stay.organization,
    property: stay.property._id,
    stay: stay._id,
    requestedBy: userId,
    previousCheckoutDate: stay.expectedCheckoutDate,
    requestedCheckoutDate: requestedDate,
    additionalMonths: payload.additionalMonths || 1,
    reason: payload.reason || '',
  });

  const staff = await OrganizationMembership.find({
    organization: stay.organization,
    status: 'ACTIVE',
    role: { $in: [ROLES.OWNER, ROLES.PROPERTY_MANAGER, ROLES.WARDEN] },
  })
    .select('user')
    .lean();

  await notifyUsers(
    staff.map((m) => m.user),
    {
      organizationId: stay.organization,
      propertyId: stay.property._id,
      type: 'BOOKING',
      title: 'Stay Extension Request',
      message: `Resident requested stay extension for ${stay.stayNumber}.`,
      actionUrl: '/owner/residents',
    }
  );

  return ext;
}

export async function submitCheckoutNotice(stay, userId, payload) {
  const existing = await CheckoutNotice.findOne({
    stay: stay._id,
    status: { $in: ['SUBMITTED', 'APPROVED'] },
  });
  if (existing) {
    throw conflict('A checkout notice has already been submitted for this stay');
  }

  const property = await Property.findById(stay.property._id).lean();
  const requiredDays = property?.noticePeriodDays ?? 30;
  const requestedDate = new Date(payload.requestedCheckoutDate);
  const diffDays = Math.ceil((requestedDate.getTime() - Date.now()) / (24 * 60 * 60 * 1000));
  const meetsNoticePeriodPolicy = diffDays >= requiredDays;

  const [openInvoices, deposit] = await Promise.all([
    RentInvoice.find({
      stay: stay._id,
      status: { $in: ['ISSUED', 'PARTIALLY_PAID', 'OVERDUE'] },
    }).lean(),
    Deposit.findOne({ stay: stay._id }).lean(),
  ]);

  const pendingRentPaise = openInvoices.reduce((sum, i) => sum + i.balanceAmountPaise, 0);
  const depositHeldPaise = deposit?.amountHeldPaise || stay.securityDepositPaise || 0;
  const netRefundablePaise = Math.max(0, depositHeldPaise - pendingRentPaise);
  const netDueFromResidentPaise = Math.max(0, pendingRentPaise - depositHeldPaise);

  const session = await mongoose.startSession();
  let noticeDoc;

  try {
    await session.withTransaction(async () => {
    const [created] = await CheckoutNotice.create(
      [
        {
          organization: stay.organization,
          property: stay.property._id,
          stay: stay._id,
          resident: stay.resident,
          user: userId,
          requestedCheckoutDate: requestedDate,
          noticePeriodDaysRequired: requiredDays,
          meetsNoticePeriodPolicy,
          reason: payload.reason || '',
          settlement: {
            depositHeldPaise,
            pendingRentPaise,
            deductionsPaise: 0,
            netRefundablePaise,
            netDueFromResidentPaise,
            refundStatus: netRefundablePaise > 0 ? 'PENDING' : 'NOT_APPLICABLE',
          },
          status: 'SUBMITTED',
        },
      ],
      { session }
    );
    noticeDoc = created;

    await Stay.findByIdAndUpdate(stay._id, { $set: { status: 'NOTICE_PERIOD' } }, { session });
    await Resident.findByIdAndUpdate(stay.resident, { $set: { status: 'NOTICE_PERIOD' } }, { session });
    await Bed.findByIdAndUpdate(stay.bed._id, { $set: { status: BED_STATUS.NOTICE_PERIOD } }, { session });
    });
  } finally {
    await session.endSession();
  }

  emitToInventory(stay.property._id.toString(), 'inventory:updated', { propertyId: stay.property._id.toString() });
  return noticeDoc;
}

export async function listResidentPaymentsAndInvoices(userId) {
  const [invoices, payments, receipts, deposits] = await Promise.all([
    RentInvoice.find({ user: userId })
      .populate('property', 'name city locality')
      .sort({ dueDate: -1 })
      .lean(),
    Payment.find({ user: userId })
      .populate('property', 'name city locality')
      .sort({ createdAt: -1 })
      .lean(),
    Receipt.find({ user: userId })
      .populate('payment')
      .populate('property', 'name addressLine city')
      .sort({ issuedAt: -1 })
      .lean(),
    Deposit.find({ user: userId }).populate('property', 'name city').lean(),
  ]);

  return { invoices, payments, receipts, deposits };
}

export async function syncMealProductionCounts(foodMenuId, propertyId, organizationId, date, mealType) {
  const [rsvps, activeResidentCount, menu] = await Promise.all([
    MealRSVP.find({ foodMenu: foodMenuId }).lean(),
    Stay.countDocuments({ property: propertyId, status: { $in: ['ACTIVE', 'NOTICE_PERIOD'] } }),
    FoodMenu.findById(foodMenuId).lean(),
  ]);

  const yesCount = rsvps.filter((r) => r.response === 'YES').length;
  const maybeCount = rsvps.filter((r) => r.response === 'MAYBE').length;
  const noCount = rsvps.filter((r) => r.response === 'NO').length;
  const nonRespondingCount = Math.max(0, activeResidentCount - rsvps.length);
  const gracePortions = menu?.gracePortions ?? 5;
  const plannedServings = yesCount + Math.ceil(maybeCount * 0.5) + gracePortions;
  const estimatedSavingsPaise = noCount * (menu?.estimatedCostPerPortionPaise ?? 5500);

  return MealProduction.findOneAndUpdate(
    { foodMenu: foodMenuId },
    {
      $set: {
        organization: organizationId,
        property: propertyId,
        date,
        mealType,
        yesCount,
        maybeCount,
        noCount,
        nonRespondingCount,
        gracePortions,
        plannedServings,
        estimatedSavingsPaise,
      },
    },
    { upsert: true, new: true }
  );
}

export async function listFoodMenusForStay(stay, userId, dateFilter = null) {
  const filter = { property: stay.property._id };
  if (dateFilter) filter.date = dateFilter;

  const menus = await FoodMenu.find(filter).sort({ date: 1, mealType: 1 }).lean();
  const menuIds = menus.map((m) => m._id);
  const myRsvps = await MealRSVP.find({ stay: stay._id, foodMenu: { $in: menuIds } }).lean();
  const rsvpMap = new Map(myRsvps.map((r) => [r.foodMenu.toString(), r]));

  const now = new Date();
  return menus.map((m) => {
    const rsvp = rsvpMap.get(m._id.toString());
    return {
      ...m,
      myRsvp: rsvp?.response || null,
      respondedAt: rsvp?.respondedAt || null,
      isCutoffPassed: now > new Date(m.rsvpCutoffAt),
    };
  });
}

export async function submitMealRsvp(stay, userId, { foodMenuId, response }) {
  const menu = await FoodMenu.findOne({ _id: foodMenuId, property: stay.property._id });
  if (!menu) throw notFound('Food menu item not found for your property');

  if (new Date() > new Date(menu.rsvpCutoffAt)) {
    throw badRequest('Meal RSVP cutoff time has already passed for this meal', 'RSVP_CUTOFF_PASSED');
  }

  const rsvp = await MealRSVP.findOneAndUpdate(
    { property: stay.property._id, stay: stay._id, date: menu.date, mealType: menu.mealType },
    {
      $set: {
        organization: stay.organization,
        foodMenu: menu._id,
        resident: stay.resident,
        user: userId,
        response,
        respondedAt: new Date(),
      },
    },
    { upsert: true, new: true }
  );

  await syncMealProductionCounts(menu._id, stay.property._id, stay.organization, menu.date, menu.mealType);
  emitToOrganization(stay.organization.toString(), 'food:rsvp-updated', {
    propertyId: stay.property._id.toString(),
    date: menu.date,
    mealType: menu.mealType,
  });

  return rsvp;
}

export async function createResidentComplaint(stay, userId, payload) {
  const complaint = await Complaint.create({
    ticketNumber: generateReference('CMP'),
    organization: stay.organization,
    property: stay.property._id,
    stay: stay._id,
    resident: stay.resident,
    user: userId,
    room: stay.room._id,
    bed: stay.bed._id,
    category: payload.category,
    priority: payload.priority || 'MEDIUM',
    title: payload.title,
    description: payload.description,
    attachments: payload.attachments || [],
    status: COMPLAINT_STATUS.OPEN,
  });

  const staff = await OrganizationMembership.find({
    organization: stay.organization,
    status: 'ACTIVE',
    role: { $in: [ROLES.OWNER, ROLES.PROPERTY_MANAGER, ROLES.WARDEN, ROLES.MAINTENANCE_STAFF] },
  })
    .select('user')
    .lean();

  await notifyUsers(
    staff.map((s) => s.user),
    {
      organizationId: stay.organization,
      propertyId: stay.property._id,
      type: 'COMPLAINT',
      title: `New ${complaint.category} Complaint`,
      message: `${complaint.ticketNumber}: ${complaint.title}`,
      actionUrl: '/owner/complaints',
    }
  );

  emitToOrganization(stay.organization.toString(), 'complaint:new', complaint);
  return complaint;
}

export async function listResidentComplaints(stay, userId) {
  return Complaint.find({ property: stay.property._id, user: userId })
    .sort({ createdAt: -1 })
    .lean();
}

export async function getComplaintWithComments(complaintId, userId, isStaff = false, organizationId = null) {
  const filter = isStaff ? { _id: complaintId, organization: organizationId } : { _id: complaintId, user: userId };
  const complaint = await Complaint.findOne(filter)
    .populate('property', 'name')
    .populate('room', 'roomNumber')
    .populate('bed', 'bedNumber')
    .populate('assignedTo', 'fullName phone')
    .lean();
  if (!complaint) throw notFound('Complaint not found');

  const commentFilter = isStaff ? { complaint: complaint._id } : { complaint: complaint._id, isInternalNote: false };
  const comments = await ComplaintComment.find(commentFilter)
    .populate('author', 'fullName avatarUrl roles')
    .sort({ createdAt: 1 })
    .lean();

  return { complaint, comments };
}

export async function addComplaintComment({ complaintId, userId, authorRole, message, isInternalNote = false, organizationId = null }) {
  const filter = organizationId ? { _id: complaintId, organization: organizationId } : { _id: complaintId, user: userId };
  const complaint = await Complaint.findOne(filter);
  if (!complaint) throw notFound('Complaint not found');

  const comment = await ComplaintComment.create({
    complaint: complaint._id,
    author: userId,
    authorRole,
    message,
    isInternalNote,
  });

  emitToUser(complaint.user.toString(), 'complaint:updated', { complaintId: complaint._id.toString() });
  return comment;
}

export async function createResidentServiceRequest(stay, userId, payload) {
  return ServiceRequest.create({
    requestNumber: generateReference('SRV'),
    organization: stay.organization,
    property: stay.property._id,
    stay: stay._id,
    resident: stay.resident,
    user: userId,
    serviceType: payload.serviceType,
    title: payload.title,
    notes: payload.notes || '',
    preferredSlot: payload.preferredSlot || '',
  });
}

export async function listResidentServiceRequests(stay, userId) {
  return ServiceRequest.find({ property: stay.property._id, user: userId })
    .sort({ createdAt: -1 })
    .lean();
}

export async function getCommunityDashboard(stay, userId) {
  if (!stay.communityOptIn) {
    return { optedIn: false, conversations: [], peers: [] };
  }

  // Ensure property group chat exists
  let groupChat = await Conversation.findOne({
    property: stay.property._id,
    type: 'PROPERTY_GROUP',
  });

  if (!groupChat) {
    groupChat = await Conversation.create({
      organization: stay.organization,
      property: stay.property._id,
      type: 'PROPERTY_GROUP',
      title: `${stay.property.name} Residents Lounge`,
      participants: [userId],
    });
  } else if (!groupChat.participants.some((p) => p.toString() === userId.toString())) {
    groupChat.participants.push(userId);
    await groupChat.save();
  }

  const [conversations, activePeers] = await Promise.all([
    Conversation.find({
      property: stay.property._id,
      participants: userId,
      isActive: true,
    })
      .populate('participants', 'fullName avatarUrl')
      .sort({ lastMessageAt: -1 })
      .lean(),
    Stay.find({
      property: stay.property._id,
      status: { $in: ['ACTIVE', 'NOTICE_PERIOD'] },
      communityOptIn: true,
      user: { $ne: null, $ne: userId },
    })
      .populate('user', 'fullName avatarUrl')
      .populate('room', 'roomNumber')
      .lean(),
  ]);

  return {
    optedIn: true,
    conversations,
    peers: activePeers.filter((p) => p.user).map((p) => ({
      userId: p.user._id,
      fullName: p.user.fullName,
      avatarUrl: p.user.avatarUrl,
      roomNumber: p.room?.roomNumber || '',
    })),
  };
}

export async function ensurePropertyChannel(organizationId, propertyId, propertyName = 'Hostel') {
  let conv = await Conversation.findOne({
    property: propertyId,
    type: 'PROPERTY_GROUP',
  });
  if (!conv) {
    conv = await Conversation.create({
      organization: organizationId,
      property: propertyId,
      type: 'PROPERTY_GROUP',
      title: `${propertyName} Residents Channel`,
      participants: [],
      isActive: true,
    });
  }
  return conv;
}

export async function getHostelChannelForResident(stay, userId, requestedPropertyId = null) {
  const stayPropId = stay.property?._id || stay.property;
  if (requestedPropertyId && String(requestedPropertyId) !== String(stayPropId)) {
    throw forbidden('You can only access the community channel of your current hostel', 'OTHER_HOSTEL_FORBIDDEN');
  }

  const prop = await Property.findById(stayPropId).select('name communityEnabled organization').lean();
  const conv = await ensurePropertyChannel(stay.organization, stayPropId, prop?.name || stay.property?.name || 'Hostel');
  if (!conv.participants.some((p) => String(p) === String(userId))) {
    conv.participants.push(userId);
    await conv.save();
  }

  const posts = await Message.find({
    conversation: conv._id,
    isHiddenByModeration: false,
  })
    .populate('sender', 'fullName avatarUrl roles')
    .sort({ isPinned: -1, pinnedAt: -1, createdAt: 1 })
    .limit(100)
    .lean();

  return {
    conversationId: conv._id,
    propertyId: stayPropId,
    propertyName: prop?.name || stay.property?.name || 'Hostel',
    communityEnabled: prop?.communityEnabled !== false,
    posts,
  };
}

export async function postToHostelChannelForResident(stay, userId, body, requestedPropertyId = null) {
  const stayPropId = stay.property?._id || stay.property;
  if (requestedPropertyId && String(requestedPropertyId) !== String(stayPropId)) {
    throw forbidden('You can only post to the community channel of your current hostel', 'OTHER_HOSTEL_FORBIDDEN');
  }
  const cleanBody = String(body || '').trim();
  if (!cleanBody) {
    throw badRequest('Message text is required');
  }
  if (cleanBody.length > 2000) {
    throw badRequest('Message must be 2000 characters or fewer');
  }

  const prop = await Property.findById(stayPropId).select('name communityEnabled organization').lean();
  if (prop && prop.communityEnabled === false) {
    throw forbidden('Community channel is currently paused by the hostel owner', 'COMMUNITY_DISABLED');
  }

  const conv = await ensurePropertyChannel(stay.organization, stayPropId, prop?.name || stay.property?.name || 'Hostel');
  if (!conv.participants.some((p) => String(p) === String(userId))) {
    conv.participants.push(userId);
  }

  const msg = await Message.create({
    conversation: conv._id,
    property: stayPropId,
    sender: userId,
    authorRole: 'RESIDENT',
    body: cleanBody,
    readBy: [userId],
  });

  conv.lastMessageAt = new Date();
  conv.lastMessagePreview = cleanBody.slice(0, 120);
  await conv.save();

  const populated = await Message.findById(msg._id).populate('sender', 'fullName avatarUrl roles').lean();
  const payload = { conversationId: conv._id.toString(), propertyId: stayPropId.toString(), message: populated };
  emitToResidentProperty(stayPropId.toString(), 'community:message', payload);
  emitToOrganization(stay.organization.toString(), 'community:message', payload);
  emitToProperty(stayPropId.toString(), 'community:message', payload);

  return populated;
}

export async function reportHostelChannelPost(stay, userId, messageId, reason) {
  const stayPropId = stay.property?._id || stay.property;
  const cleanReason = String(reason || '').trim();
  if (!cleanReason) {
    throw badRequest('Please provide a reason for reporting this post');
  }
  const msg = await Message.findById(messageId);
  if (!msg) throw notFound('Post not found');
  if (String(msg.property) !== String(stayPropId)) {
    throw forbidden('You cannot report messages from another hostel', 'OTHER_HOSTEL_FORBIDDEN');
  }

  msg.isFlagged = true;
  await msg.save();

  const report = await MessageReport.create({
    message: msg._id,
    conversation: msg.conversation,
    property: stayPropId,
    reportedBy: userId,
    reason: cleanReason,
  });

  const staff = await OrganizationMembership.find({
    organization: stay.organization,
    status: 'ACTIVE',
    role: { $in: [ROLES.OWNER, ROLES.PROPERTY_MANAGER, ROLES.WARDEN] },
  })
    .select('user')
    .lean();

  await notifyUsers(
    staff.map((s) => s.user),
    {
      organizationId: stay.organization,
      propertyId: stayPropId,
      type: 'COMMUNITY',
      title: 'Community Post Reported',
      message: `A post in your hostel channel was reported: ${cleanReason.slice(0, 120)}`,
      actionUrl: '/owner/community',
    }
  );

  return report;
}

export async function getConversationMessages(stay, userId, conversationId) {
  const existingConv = await Conversation.findById(conversationId);
  if (!existingConv) throw notFound('Conversation not found');
  if (String(existingConv.property) !== String(stay.property._id)) {
    throw forbidden('You cannot access conversations from another hostel', 'OTHER_HOSTEL_FORBIDDEN');
  }
  const isParticipant = existingConv.participants.some((p) => String(p) === String(userId));
  if (!isParticipant && existingConv.type !== 'PROPERTY_GROUP') {
    throw forbidden('You are not a participant in this conversation', 'OTHER_HOSTEL_FORBIDDEN');
  }

  const messages = await Message.find({
    conversation: existingConv._id,
    isHiddenByModeration: false,
  })
    .populate('sender', 'fullName avatarUrl roles')
    .sort({ isPinned: -1, pinnedAt: -1, createdAt: 1 })
    .limit(100)
    .lean();

  return { conversation: existingConv, messages };
}

export async function sendCommunityMessage(stay, userId, conversationId, body) {
  if (!stay.communityOptIn) {
    throw forbidden('Community messaging is disabled in your stay preferences');
  }
  const conv = await Conversation.findById(conversationId);
  if (!conv || !conv.isActive) throw notFound('Conversation not found');
  if (String(conv.property) !== String(stay.property._id)) {
    throw forbidden('You cannot access conversations from another hostel', 'OTHER_HOSTEL_FORBIDDEN');
  }
  const isParticipant = conv.participants.some((p) => String(p) === String(userId));
  if (!isParticipant) {
    throw forbidden('You are not a participant in this conversation', 'OTHER_HOSTEL_FORBIDDEN');
  }

  const blocked = (conv.blockedPairs || []).some(
    (b) => b.blocker.toString() === userId.toString() || b.blocked.toString() === userId.toString()
  );
  if (conv.type === 'DIRECT' && blocked) {
    throw forbidden('Messaging is blocked in this conversation');
  }

  const msg = await Message.create({
    conversation: conv._id,
    property: stay.property._id,
    sender: userId,
    authorRole: 'RESIDENT',
    body,
    readBy: [userId],
  });

  conv.lastMessageAt = new Date();
  conv.lastMessagePreview = body.slice(0, 120);
  await conv.save();

  const populated = await Message.findById(msg._id).populate('sender', 'fullName avatarUrl roles').lean();
  const payload = { conversationId: conv._id.toString(), message: populated };
  if (conv.type === 'DIRECT') {
    for (const participantId of conv.participants || []) {
      emitToUser(participantId.toString(), 'community:message', payload);
    }
  } else {
    emitToResidentProperty(stay.property._id.toString(), 'community:message', payload);
  }
  return populated;
}

export async function startDirectCommunityChat(stay, userId, peerUserId) {
  if (!stay.communityOptIn) {
    throw forbidden('Enable community participation before starting a direct chat');
  }
  if (!peerUserId || String(peerUserId) === String(userId)) {
    throw badRequest('Cannot start a direct chat with yourself');
  }
  const peerStay = await Stay.findOne({
    property: stay.property._id,
    user: peerUserId,
    status: { $in: ['ACTIVE', 'NOTICE_PERIOD'] },
    communityOptIn: true,
  });
  if (!peerStay) {
    throw forbidden('Target resident is not currently active or opted into community chat at this property');
  }

  let conv = await Conversation.findOne({
    property: stay.property._id,
    type: 'DIRECT',
    participants: { $all: [userId, peerUserId], $size: 2 },
  }).populate('participants', 'fullName avatarUrl');

  if (!conv) {
    conv = await Conversation.create({
      organization: stay.organization,
      property: stay.property._id,
      type: 'DIRECT',
      participants: [userId, peerUserId],
    });
    conv = await Conversation.findById(conv._id).populate('participants', 'fullName avatarUrl');
  }
  return conv;
}

export async function reportCommunityMessage(stay, userId, messageId, reason) {
  const msg = await Message.findById(messageId);
  if (!msg) throw notFound('Message not found');
  if (String(msg.property) !== String(stay.property._id)) {
    throw forbidden('You cannot report messages from another hostel', 'OTHER_HOSTEL_FORBIDDEN');
  }
  const conv = await Conversation.findOne({
    _id: msg.conversation,
    property: stay.property._id,
    $or: [{ type: 'PROPERTY_GROUP' }, { participants: userId }],
  })
    .select('_id')
    .lean();
  if (!conv) throw forbidden('You are not authorized to report this message');
  msg.isFlagged = true;
  await msg.save();
  return MessageReport.create({
    message: msg._id,
    conversation: msg.conversation,
    property: stay.property._id,
    reportedBy: userId,
    reason,
  });
}

export async function toggleBlockPeerInConversation(stay, userId, conversationId, targetUserId) {
  const conv = await Conversation.findOne({
    _id: conversationId,
    property: stay.property._id,
    participants: userId,
  });
  if (!conv) throw notFound('Conversation not found');

  const idx = (conv.blockedPairs || []).findIndex(
    (b) => b.blocker.toString() === userId.toString() && b.blocked.toString() === targetUserId.toString()
  );
  if (idx >= 0) {
    conv.blockedPairs.splice(idx, 1);
  } else {
    conv.blockedPairs.push({ blocker: userId, blocked: targetUserId });
  }
  await conv.save();
  return { blocked: idx < 0 };
}
