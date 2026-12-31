import mongoose from 'mongoose';
import env from '../config/env.js';
import {
  getRazorpayClient,
  verifyRazorpaySignature,
  verifyRazorpayWebhookSignature,
} from '../config/razorpay.js';
import Booking from '../models/Booking.js';
import Bed from '../models/Bed.js';
import RentInvoice from '../models/RentInvoice.js';
import SubscriptionInvoice from '../models/SubscriptionInvoice.js';
import Subscription from '../models/Subscription.js';
import OrganizationMembership from '../models/OrganizationMembership.js';
import Stay from '../models/Stay.js';
import Payment from '../models/Payment.js';
import PaymentAttempt from '../models/PaymentAttempt.js';
import PaymentWebhookEvent from '../models/PaymentWebhookEvent.js';
import Receipt from '../models/Receipt.js';
import Refund from '../models/Refund.js';
import { BED_STATUS, BOOKING_STATUS, PAYMENT_STATUS, ROLES } from '../constants/index.js';
import { addCalendarMonths } from '../constants/planFeatures.js';
import { badRequest, forbidden, notFound, serviceUnavailable } from '../utils/ApiError.js';
import { generateReference } from '../utils/security.js';
import { appendLedgerEntry } from './ledger.service.js';
import { notifyUser, notifyUsers } from './notification.service.js';
import { emitToInventory, emitToUser } from '../config/socket.js';

async function resolvePayableEntity({ purpose, targetId, userId, organizationId = null }) {
  if (purpose === 'BOOKING_ADVANCE') {
    const booking = await Booking.findOne({ _id: targetId, customer: userId });
    if (!booking) throw notFound('Booking not found');
    if (booking.status !== BOOKING_STATUS.APPROVED && booking.status !== BOOKING_STATUS.HOLD) {
      throw badRequest(`Booking in status ${booking.status} cannot accept payment`);
    }
    if (booking.paymentStatus === PAYMENT_STATUS.PAID) {
      throw badRequest('Booking is already paid');
    }
    return {
      amountPaise: booking.pricing.payableNowPaise,
      organizationId: booking.organization,
      propertyId: booking.property,
      bookingId: booking._id,
      receiptSeed: booking.bookingNumber,
    };
  }

  if (purpose === 'RENT_INVOICE') {
    const invoice = await RentInvoice.findById(targetId);
    if (!invoice) throw notFound('Rent invoice not found');
    if (invoice.user?.toString() !== userId.toString()) {
      throw forbidden('You can only pay your own rent invoices');
    }
    if (invoice.balanceAmountPaise <= 0 || invoice.status === PAYMENT_STATUS.PAID) {
      throw badRequest('Invoice is already settled');
    }
    return {
      amountPaise: invoice.balanceAmountPaise,
      organizationId: invoice.organization,
      propertyId: invoice.property,
      residentId: invoice.resident,
      rentInvoiceId: invoice._id,
      receiptSeed: invoice.invoiceNumber,
    };
  }

  if (purpose === 'SUBSCRIPTION') {
    const inv = await SubscriptionInvoice.findOne({ _id: targetId, organization: organizationId });
    if (!inv) throw notFound('Subscription invoice not found');
    if (inv.status === 'PAID') throw badRequest('Subscription invoice already paid');
    return {
      amountPaise: inv.totalAmountPaise,
      organizationId: inv.organization,
      subscriptionInvoiceId: inv._id,
      receiptSeed: inv.invoiceNumber,
    };
  }

  throw badRequest('Unsupported payment purpose');
}

export async function createRazorpayOrder({ userId, organizationId = null, purpose, targetId, idempotencyKey }) {
  if (purpose === 'BOOKING_ADVANCE' || purpose === 'RENT_INVOICE') {
    throw badRequest(
      'Rent, advance, and deposits are settled directly with the hostel owner. Hostelzzz does not collect customer payments.',
      'IN_APP_CUSTOMER_PAYMENTS_DISABLED'
    );
  }

  const client = getRazorpayClient();
  if (!client) {
    throw serviceUnavailable(
      'Razorpay online payment gateway is not configured in environment variables (RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET).',
      'RAZORPAY_NOT_CONFIGURED'
    );
  }

  const target = await resolvePayableEntity({ purpose, targetId, userId, organizationId });
  if (target.amountPaise <= 0) {
    throw badRequest('Payable amount must be greater than zero');
  }

  if (idempotencyKey) {
    const existing = await Payment.findOne({ idempotencyKey, user: userId }).lean();
    if (existing) {
      return {
        payment: existing,
        orderId: existing.razorpayOrderId,
        keyId: env.RAZORPAY_KEY_ID,
        amountPaise: existing.amountPaise,
        currency: existing.currency,
      };
    }
  }

  const order = await client.orders.create({
    amount: target.amountPaise,
    currency: 'INR',
    receipt: target.receiptSeed,
    notes: { purpose, targetId: String(targetId), userId: String(userId) },
  });

  const payment = await Payment.create({
    paymentReference: generateReference('PAY'),
    organization: target.organizationId,
    property: target.propertyId || null,
    user: userId,
    resident: target.residentId || null,
    booking: target.bookingId || null,
    rentInvoice: target.rentInvoiceId || null,
    subscriptionInvoice: target.subscriptionInvoiceId || null,
    purpose,
    channel: 'ONLINE',
    method: 'RAZORPAY',
    amountPaise: target.amountPaise,
    currency: 'INR',
    status: PAYMENT_STATUS.PENDING,
    razorpayOrderId: order.id,
    idempotencyKey: idempotencyKey || undefined,
  });

  await PaymentAttempt.create({
    payment: payment._id,
    gateway: 'RAZORPAY',
    orderId: order.id,
    amountPaise: target.amountPaise,
    status: 'CREATED',
  });

  return {
    payment,
    orderId: order.id,
    keyId: env.RAZORPAY_KEY_ID,
    amountPaise: target.amountPaise,
    currency: 'INR',
  };
}

export async function finalizeCapturedPayment({ razorpayOrderId, razorpayPaymentId, amountPaise = null }) {
  const session = await mongoose.startSession();
  let finalizedPayment;
  let receiptDoc;

  try {
    await session.withTransaction(async () => {
    const payment = await Payment.findOne({ razorpayOrderId }).session(session);
    if (!payment) throw notFound('Payment order not found');

    if (payment.status === PAYMENT_STATUS.PAID) {
      // Idempotent duplicate callback guard
      finalizedPayment = payment;
      receiptDoc = await Receipt.findOne({ payment: payment._id }).session(session);
      return;
    }

    if (amountPaise !== null && Number(amountPaise) !== payment.amountPaise) {
      throw badRequest('Captured payment amount mismatch', 'AMOUNT_MISMATCH');
    }

    payment.status = PAYMENT_STATUS.PAID;
    payment.razorpayPaymentId = razorpayPaymentId;
    payment.paidAt = new Date();
    await payment.save({ session });

    await PaymentAttempt.create(
      [
        {
          payment: payment._id,
          gateway: 'RAZORPAY',
          orderId: razorpayOrderId,
          gatewayPaymentId: razorpayPaymentId,
          amountPaise: payment.amountPaise,
          status: 'CAPTURED',
        },
      ],
      { session }
    );

    const [receipt] = await Receipt.create(
      [
        {
          receiptNumber: generateReference('RCPT'),
          organization: payment.organization,
          property: payment.property,
          payment: payment._id,
          user: payment.user,
          amountPaise: payment.amountPaise,
          breakdown: { purpose: payment.purpose, method: payment.method },
        },
      ],
      { session }
    );
    receiptDoc = receipt;

    if (payment.booking) {
      const booking = await Booking.findById(payment.booking).session(session);
      if (booking) {
        booking.paymentStatus = PAYMENT_STATUS.PAID;
        booking.pricing.paidPaise = (booking.pricing.paidPaise || 0) + payment.amountPaise;
        if ([BOOKING_STATUS.APPROVED, BOOKING_STATUS.HOLD].includes(booking.status)) {
          booking.status = BOOKING_STATUS.CONFIRMED;
          booking.holdExpiresAt = null;
        }
        await booking.save({ session });

        await Bed.findByIdAndUpdate(
          booking.bed,
          { $set: { status: BED_STATUS.CONFIRMED, holdExpiresAt: null } },
          { session }
        );
      }
      await appendLedgerEntry(
        {
          organizationId: payment.organization,
          propertyId: payment.property,
          entryType: 'CREDIT',
          accountHead: 'BOOKING_ADVANCE',
          amountPaise: payment.amountPaise,
          referenceModel: 'Payment',
          referenceId: payment._id,
          description: `Online booking payment ${payment.paymentReference}`,
          createdBy: payment.user,
        },
        session
      );
    }

    if (payment.rentInvoice) {
      const invoice = await RentInvoice.findById(payment.rentInvoice).session(session);
      if (invoice) {
        invoice.paidAmountPaise += payment.amountPaise;
        invoice.balanceAmountPaise = Math.max(0, invoice.totalAmountPaise - invoice.paidAmountPaise);
        invoice.status = invoice.balanceAmountPaise === 0 ? PAYMENT_STATUS.PAID : PAYMENT_STATUS.PARTIALLY_PAID;
        await invoice.save({ session });

        await Stay.findByIdAndUpdate(
          invoice.stay,
          [{ $set: { outstandingDuesPaise: { $max: [0, { $subtract: ['$outstandingDuesPaise', payment.amountPaise] }] } } }],
          { session }
        );
      }
      await appendLedgerEntry(
        {
          organizationId: payment.organization,
          propertyId: payment.property,
          entryType: 'CREDIT',
          accountHead: 'RENT_COLLECTION',
          amountPaise: payment.amountPaise,
          referenceModel: 'Payment',
          referenceId: payment._id,
          description: `Online rent payment ${payment.paymentReference}`,
          createdBy: payment.user,
        },
        session
      );
    }

    if (payment.subscriptionInvoice) {
      const subInv = await SubscriptionInvoice.findById(payment.subscriptionInvoice).session(session);
      if (subInv) {
        subInv.status = 'PAID';
        subInv.paidAt = new Date();
        await subInv.save({ session });
        await Subscription.updateMany(
          {
            organization: subInv.organization,
            _id: { $ne: subInv.subscription },
            status: { $in: ['TRIAL', 'ACTIVE', 'GRACE_PERIOD'] },
          },
          { $set: { status: 'CANCELLED', cancelledAt: new Date() } },
          { session }
        );
        await Subscription.findByIdAndUpdate(
          subInv.subscription,
          { $set: { status: 'ACTIVE' } },
          { session }
        );
      }
      await appendLedgerEntry(
        {
          organizationId: payment.organization,
          entryType: 'CREDIT',
          accountHead: 'SUBSCRIPTION',
          amountPaise: payment.amountPaise,
          referenceModel: 'Payment',
          referenceId: payment._id,
          description: `Subscription payment ${payment.paymentReference}`,
          createdBy: payment.user,
        },
        session
      );
    }

    finalizedPayment = payment;
    });
  } finally {
    await session.endSession();
  }

  if (finalizedPayment.user) {
    await notifyUser({
      userId: finalizedPayment.user,
      organizationId: finalizedPayment.organization,
      propertyId: finalizedPayment.property,
      type: 'PAYMENT',
      title: 'Payment Confirmed',
      message: `Payment ${finalizedPayment.paymentReference} completed. Receipt ${receiptDoc?.receiptNumber || ''} generated.`,
      actionUrl: finalizedPayment.booking ? `/bookings/${finalizedPayment.booking}` : '/my-stay/payments',
    });
    emitToUser(finalizedPayment.user.toString(), 'payment:confirmed', finalizedPayment);
  }
  if (finalizedPayment.property) {
    emitToInventory(finalizedPayment.property.toString(), 'inventory:updated', {
      propertyId: finalizedPayment.property.toString(),
    });
  }

  return { payment: finalizedPayment, receipt: receiptDoc };
}

export async function verifyAndCaptureRazorpayPayment({ orderId, paymentId, signature, userId = null }) {
  if (!env.integrations.razorpay) {
    throw serviceUnavailable('Razorpay integration is not configured', 'RAZORPAY_NOT_CONFIGURED');
  }
  if (!orderId || !paymentId || !signature) {
    throw badRequest('orderId, paymentId, and signature are required');
  }
  if (userId) {
    const payment = await Payment.findOne({ razorpayOrderId: orderId }).select('user').lean();
    if (!payment) throw notFound('Payment order not found');
    if (payment.user && payment.user.toString() !== userId.toString()) {
      throw forbidden('Not authorized to verify this payment order');
    }
  }
  const valid = verifyRazorpaySignature({ orderId, paymentId, signature });
  if (!valid) {
    throw badRequest('Invalid Razorpay payment signature', 'INVALID_PAYMENT_SIGNATURE');
  }
  return finalizeCapturedPayment({ razorpayOrderId: orderId, razorpayPaymentId: paymentId });
}

export async function processRazorpayWebhook({ rawBody, signature, parsedBody, headerEventId = null }) {
  const verified = verifyRazorpayWebhookSignature(rawBody, signature);
  if (!verified) {
    throw badRequest('Invalid Razorpay webhook signature', 'INVALID_WEBHOOK_SIGNATURE');
  }

  const entityId =
    parsedBody?.payload?.subscription?.entity?.id ||
    parsedBody?.payload?.payment?.entity?.id ||
    parsedBody?.created_at ||
    Date.now();
  const eventId =
    (typeof headerEventId === 'string' && headerEventId.trim()) ||
    `${parsedBody.event}:${entityId}`;

  const existing = await PaymentWebhookEvent.findOne({ eventId });
  if (existing?.processed) {
    return { duplicate: true, eventId };
  }

  let eventRecord = existing;
  if (!eventRecord) {
    try {
      eventRecord = await PaymentWebhookEvent.create({
        provider: 'RAZORPAY',
        eventId,
        eventType: parsedBody.event,
        payload: parsedBody,
        signatureVerified: true,
      });
    } catch (err) {
      if (err?.code === 11000) {
        return { duplicate: true, eventId };
      }
      throw err;
    }
  }

  const now = new Date();
  const subEntity = parsedBody.payload?.subscription?.entity;
  const notifyOrgOwners = async (orgId, propertyId, title, message) => {
    const members = await OrganizationMembership.find({
      organization: orgId,
      status: 'ACTIVE',
      role: { $in: [ROLES.OWNER, ROLES.PROPERTY_MANAGER] },
    })
      .select('user')
      .lean();
    await notifyUsers(
      members.map((m) => m.user),
      {
        organizationId: orgId,
        propertyId: propertyId || null,
        type: 'SUBSCRIPTION',
        title,
        message,
        actionUrl: '/owner/subscription',
      }
    );
  };

  if (parsedBody.event === 'payment.captured' || parsedBody.event === 'order.paid') {
    const paymentEntity = parsedBody.payload?.payment?.entity;
    if (paymentEntity?.order_id && paymentEntity?.id) {
      await finalizeCapturedPayment({
        razorpayOrderId: paymentEntity.order_id,
        razorpayPaymentId: paymentEntity.id,
        amountPaise: paymentEntity.amount,
      });
    }
  } else if (parsedBody.event === 'payment.failed') {
    const paymentEntity = parsedBody.payload?.payment?.entity;
    if (paymentEntity?.order_id) {
      await Payment.findOneAndUpdate(
        { razorpayOrderId: paymentEntity.order_id, status: PAYMENT_STATUS.PENDING },
        { $set: { status: PAYMENT_STATUS.FAILED } }
      );
    }
    const rzpSubId = paymentEntity?.subscription_id || subEntity?.id;
    if (rzpSubId) {
      const failedSub = await Subscription.findOneAndUpdate(
        { razorpaySubscriptionId: rzpSubId },
        { $set: { autoPayStatus: 'FAILED', status: 'GRACE_PERIOD' } },
        { new: true }
      );
      if (failedSub) {
        await notifyOrgOwners(
          failedSub.organization,
          failedSub.property,
          'AutoPay Payment Failed',
          'Your plan AutoPay charge failed. Please update your mandate to avoid losing paid features.'
        );
      }
    }
  } else if (
    (parsedBody.event === 'subscription.authenticated' || parsedBody.event === 'subscription.activated') &&
    subEntity?.id
  ) {
    const sub = await Subscription.findOne({ razorpaySubscriptionId: subEntity.id });
    if (sub) {
      await Subscription.updateMany(
        {
          organization: sub.organization,
          property: sub.property || null,
          _id: { $ne: sub._id },
          status: { $in: ['TRIAL', 'ACTIVE', 'GRACE_PERIOD', 'PENDING_PAYMENT'] },
        },
        { $set: { status: 'CANCELLED', autoRenew: false, autoPayStatus: 'CANCELLED', cancelledAt: now } }
      );
      sub.autoPayStatus = 'ACTIVE';
      sub.autoRenew = true;
      sub.status = sub.freePeriodEndsAt && sub.freePeriodEndsAt > now ? 'TRIAL' : 'ACTIVE';
      await sub.save();
      await notifyOrgOwners(
        sub.organization,
        sub.property,
        'AutoPay Confirmed',
        'Your plan AutoPay mandate is now active.'
      );
    }
  } else if (parsedBody.event === 'subscription.charged' && subEntity?.id) {
    const sub = await Subscription.findOne({ razorpaySubscriptionId: subEntity.id });
    if (sub) {
      const months = sub.billingCycle === 'ANNUAL' ? 12 : 1;
      const baseEnd = sub.currentPeriodEnd && sub.currentPeriodEnd > now ? sub.currentPeriodEnd : now;
      sub.status = 'ACTIVE';
      sub.autoPayStatus = 'ACTIVE';
      sub.autoRenew = true;
      sub.currentPeriodEnd = addCalendarMonths(baseEnd, months);
      await sub.save();

      await SubscriptionInvoice.create({
        invoiceNumber: generateReference('SUB'),
        organization: sub.organization,
        property: sub.property || null,
        subscription: sub._id,
        plan: sub.plan,
        billingCycle: sub.billingCycle,
        amountPaise: sub.pricePaise,
        taxPaise: Math.round(sub.pricePaise * 0.18),
        totalAmountPaise: Math.round(sub.pricePaise * 1.18),
        status: 'PAID',
        dueDate: now,
        paidAt: now,
      });
      await notifyOrgOwners(
        sub.organization,
        sub.property,
        'Plan Charge Successful',
        'Your recurring Hostelzzz plan payment succeeded.'
      );
    }
  } else if (
    (parsedBody.event === 'subscription.halted' || parsedBody.event === 'subscription.pending') &&
    subEntity?.id
  ) {
    const sub = await Subscription.findOneAndUpdate(
      { razorpaySubscriptionId: subEntity.id },
      { $set: { autoPayStatus: 'FAILED', status: 'GRACE_PERIOD' } },
      { new: true }
    );
    if (sub) {
      await notifyOrgOwners(
        sub.organization,
        sub.property,
        'AutoPay Action Needed',
        'Your plan AutoPay payment is pending or halted. Please review your payment method.'
      );
    }
  } else if (parsedBody.event === 'subscription.cancelled' && subEntity?.id) {
    const sub = await Subscription.findOneAndUpdate(
      { razorpaySubscriptionId: subEntity.id },
      { $set: { autoPayStatus: 'CANCELLED', autoRenew: false, cancelledAt: now } },
      { new: true }
    );
    if (sub) {
      await notifyOrgOwners(
        sub.organization,
        sub.property,
        'AutoPay Cancelled',
        'Your plan AutoPay mandate has been cancelled.'
      );
    }
  }

  eventRecord.processed = true;
  eventRecord.processedAt = new Date();
  await eventRecord.save();

  return { duplicate: false, eventId, processed: true };
}

export async function recordOfflinePayment({
  organizationId,
  actorId,
  purpose,
  bookingId = null,
  rentInvoiceId = null,
  amountPaise,
  method,
  offlineReference = '',
  notes = '',
}) {
  if (!['CASH', 'UPI', 'BANK_TRANSFER', 'CARD'].includes(method)) {
    throw badRequest('Invalid offline payment method');
  }
  const cleanAmountPaise = Number(amountPaise);
  if (!Number.isInteger(cleanAmountPaise) || cleanAmountPaise <= 0) {
    throw badRequest('Payment amount must be a positive integer in paise');
  }
  amountPaise = cleanAmountPaise;

  const session = await mongoose.startSession();
  let paymentDoc;
  let receiptDoc;

  try {
    await session.withTransaction(async () => {
    let propertyId = null;
    let residentId = null;
    let targetUserId = null;

    if (purpose === 'RENT_INVOICE' && rentInvoiceId) {
      const invoice = await RentInvoice.findOne({ _id: rentInvoiceId, organization: organizationId }).session(session);
      if (!invoice) throw notFound('Rent invoice not found');
      if (amountPaise > invoice.balanceAmountPaise) {
        throw badRequest('Payment exceeds invoice balance');
      }
      propertyId = invoice.property;
      residentId = invoice.resident;
      targetUserId = invoice.user;

      invoice.paidAmountPaise += amountPaise;
      invoice.balanceAmountPaise = Math.max(0, invoice.totalAmountPaise - invoice.paidAmountPaise);
      invoice.status = invoice.balanceAmountPaise === 0 ? PAYMENT_STATUS.PAID : PAYMENT_STATUS.PARTIALLY_PAID;
      await invoice.save({ session });

      await Stay.findByIdAndUpdate(
        invoice.stay,
        [{ $set: { outstandingDuesPaise: { $max: [0, { $subtract: ['$outstandingDuesPaise', amountPaise] }] } } }],
        { session }
      );
    } else if (purpose === 'BOOKING_ADVANCE' && bookingId) {
      const booking = await Booking.findOne({ _id: bookingId, organization: organizationId }).session(session);
      if (!booking) throw notFound('Booking not found');
      propertyId = booking.property;
      targetUserId = booking.customer;

      booking.pricing.paidPaise = (booking.pricing.paidPaise || 0) + amountPaise;
      booking.paymentStatus =
        booking.pricing.paidPaise >= booking.pricing.payableNowPaise
          ? PAYMENT_STATUS.PAID
          : PAYMENT_STATUS.PARTIALLY_PAID;
      if (booking.status === BOOKING_STATUS.APPROVED) {
        booking.status = BOOKING_STATUS.CONFIRMED;
        booking.holdExpiresAt = null;
        await Bed.findByIdAndUpdate(booking.bed, { $set: { status: BED_STATUS.CONFIRMED, holdExpiresAt: null } }, { session });
      }
      await booking.save({ session });
    } else {
      throw badRequest('Valid rentInvoiceId or bookingId is required for offline payment');
    }

    const [payment] = await Payment.create(
      [
        {
          paymentReference: generateReference('PAY'),
          organization: organizationId,
          property: propertyId,
          user: targetUserId,
          resident: residentId,
          booking: bookingId,
          rentInvoice: rentInvoiceId,
          purpose,
          channel: 'OFFLINE',
          method,
          amountPaise,
          status: PAYMENT_STATUS.PAID,
          offlineReference,
          recordedBy: actorId,
          paidAt: new Date(),
          notes,
        },
      ],
      { session }
    );
    paymentDoc = payment;

    const [receipt] = await Receipt.create(
      [
        {
          receiptNumber: generateReference('RCPT'),
          organization: organizationId,
          property: propertyId,
          payment: payment._id,
          user: targetUserId,
          amountPaise,
          breakdown: { purpose, method, offlineReference, recordedBy: actorId },
        },
      ],
      { session }
    );
    receiptDoc = receipt;

    await appendLedgerEntry(
      {
        organizationId,
        propertyId,
        entryType: 'CREDIT',
        accountHead: purpose === 'RENT_INVOICE' ? 'RENT_COLLECTION' : 'BOOKING_ADVANCE',
        amountPaise,
        referenceModel: 'Payment',
        referenceId: payment._id,
        description: `Offline ${method} payment ${payment.paymentReference} (Ref: ${offlineReference || 'N/A'})`,
        createdBy: actorId,
      },
      session
    );
    });
  } finally {
    await session.endSession();
  }

  return { payment: paymentDoc, receipt: receiptDoc };
}

export async function processRefundRequest({ refundId, decision, actorId }) {
  const refund = await Refund.findById(refundId);
  if (!refund) throw notFound('Refund request not found');
  if (refund.status !== 'REQUESTED' && refund.status !== 'APPROVED') {
    throw badRequest(`Refund is already ${refund.status}`);
  }

  if (decision === 'REJECT') {
    refund.status = 'REJECTED';
    refund.reviewedBy = actorId;
    await refund.save();
    return refund;
  }

  const payment = await Payment.findById(refund.payment);
  if (!payment) throw notFound('Original payment not found');

  if (payment.channel === 'ONLINE' && payment.razorpayPaymentId && env.integrations.razorpay) {
    const client = getRazorpayClient();
    const gwRefund = await client.payments.refund(payment.razorpayPaymentId, {
      amount: refund.amountPaise,
    });
    refund.gatewayRefundId = gwRefund.id;
  }

  refund.status = 'PROCESSED';
  refund.reviewedBy = actorId;
  refund.processedAt = new Date();
  await refund.save();

  payment.status = PAYMENT_STATUS.REFUNDED;
  await payment.save();

  await appendLedgerEntry({
    organizationId: refund.organization,
    propertyId: refund.property,
    entryType: 'DEBIT',
    accountHead: 'REFUND',
    amountPaise: refund.amountPaise,
    referenceModel: 'Refund',
    referenceId: refund._id,
    description: `Refund ${refund.refundReference} processed`,
    createdBy: actorId,
  });

  await notifyUser({
    userId: refund.user,
    organizationId: refund.organization,
    propertyId: refund.property,
    type: 'PAYMENT',
    title: 'Refund Processed',
    message: `Refund ${refund.refundReference} has been processed.`,
    actionUrl: '/my-stay/payments',
  });

  return refund;
}
