import mongoose from 'mongoose';
import { PAYMENT_STATUS } from '../constants/index.js';

const paymentSchema = new mongoose.Schema(
  {
    paymentReference: { type: String, required: true, unique: true, uppercase: true },
    organization: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    property: { type: mongoose.Schema.Types.ObjectId, ref: 'Property', default: null, index: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    resident: { type: mongoose.Schema.Types.ObjectId, ref: 'Resident', default: null },
    booking: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', default: null, index: true },
    rentInvoice: { type: mongoose.Schema.Types.ObjectId, ref: 'RentInvoice', default: null, index: true },
    subscriptionInvoice: { type: mongoose.Schema.Types.ObjectId, ref: 'SubscriptionInvoice', default: null },
    commissionInvoice: { type: mongoose.Schema.Types.ObjectId, ref: 'CommissionInvoice', default: null },
    purpose: {
      type: String,
      enum: ['BOOKING_ADVANCE', 'RENT_INVOICE', 'SECURITY_DEPOSIT', 'SUBSCRIPTION', 'COMMISSION', 'OTHER'],
      required: true,
    },
    channel: { type: String, enum: ['ONLINE', 'OFFLINE'], required: true },
    method: { type: String, enum: ['RAZORPAY', 'UPI', 'CARD', 'NETBANKING', 'CASH', 'BANK_TRANSFER'], required: true },
    amountPaise: { type: Number, required: true, min: 1 },
    currency: { type: String, default: 'INR' },
    status: {
      type: String,
      enum: [PAYMENT_STATUS.PENDING, PAYMENT_STATUS.PAID, PAYMENT_STATUS.FAILED, PAYMENT_STATUS.REFUNDED],
      default: PAYMENT_STATUS.PENDING,
      index: true,
    },
    razorpayOrderId: { type: String, sparse: true, index: true },
    razorpayPaymentId: { type: String, sparse: true, unique: true },
    offlineReference: { type: String, default: '' },
    recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    paidAt: { type: Date, default: null },
    idempotencyKey: { type: String, sparse: true, unique: true },
    reconciled: { type: Boolean, default: false },
    reconciledAt: { type: Date, default: null },
    reconciledReference: { type: String, default: '' },
    creditNotePaise: { type: Number, default: 0, min: 0 },
    notes: { type: String, default: '' },
  },
  { timestamps: true }
);

export default mongoose.model('Payment', paymentSchema);
