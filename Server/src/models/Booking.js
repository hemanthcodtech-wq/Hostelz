import mongoose from 'mongoose';
import { BOOKING_STATUS, PAYMENT_STATUS } from '../constants/index.js';

const bookingSchema = new mongoose.Schema(
  {
    bookingNumber: { type: String, required: true, unique: true, uppercase: true, trim: true },
    organization: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    property: { type: mongoose.Schema.Types.ObjectId, ref: 'Property', required: true, index: true },
    building: { type: mongoose.Schema.Types.ObjectId, ref: 'Building' },
    floor: { type: mongoose.Schema.Types.ObjectId, ref: 'Floor' },
    room: { type: mongoose.Schema.Types.ObjectId, ref: 'Room', required: true },
    bed: { type: mongoose.Schema.Types.ObjectId, ref: 'Bed', required: true, index: true },
    customer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    source: { type: String, enum: ['MARKETPLACE', 'WALK_IN', 'OWNER_INVITE'], default: 'MARKETPLACE' },
    idempotencyKey: { type: String, required: true, unique: true },
    moveInDate: { type: Date, required: true },
    intendedStayMonths: { type: Number, default: 1, min: 1 },
    residentDetails: {
      fullName: { type: String, required: true },
      email: { type: String, default: '' },
      phone: { type: String, required: true },
      gender: { type: String, default: '' },
      occupation: { type: String, default: '' },
      emergencyContactName: { type: String, default: '' },
      emergencyContactPhone: { type: String, default: '' },
    },
    pricing: {
      monthlyRentPaise: { type: Number, required: true, min: 0 },
      securityDepositPaise: { type: Number, default: 0, min: 0 },
      bookingAdvancePaise: { type: Number, default: 0, min: 0 },
      maintenanceChargePaise: { type: Number, default: 0, min: 0 },
      discountPaise: { type: Number, default: 0, min: 0 },
      couponCode: { type: String, default: '' },
      payableNowPaise: { type: Number, required: true, min: 0 },
      paidPaise: { type: Number, default: 0, min: 0 },
    },
    paymentPolicy: {
      type: String,
      enum: ['ADVANCE_ONLY', 'FIRST_MONTH_AND_DEPOSIT', 'PAY_AT_PROPERTY'],
      default: 'ADVANCE_ONLY',
    },
    status: {
      type: String,
      enum: Object.values(BOOKING_STATUS),
      default: BOOKING_STATUS.HOLD,
      index: true,
    },
    paymentStatus: {
      type: String,
      enum: Object.values(PAYMENT_STATUS),
      default: PAYMENT_STATUS.UNPAID,
      index: true,
    },
    holdExpiresAt: { type: Date, default: null, index: true },
    approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    approvedAt: { type: Date, default: null },
    rejectionReason: { type: String, default: '' },
    cancellationReason: { type: String, default: '' },
    cancelledBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    cancelledAt: { type: Date, default: null },
    checkedInAt: { type: Date, default: null },
    completedAt: { type: Date, default: null },
    termsAcceptedAt: { type: Date, required: true },
    disputeFlag: { type: Boolean, default: false },
    disputeReason: { type: String, default: '' },
    disputeNotes: { type: String, default: '' },
    notes: { type: String, default: '' },
  },
  { timestamps: true }
);

bookingSchema.index({ customer: 1, status: 1, createdAt: -1 });
bookingSchema.index({ organization: 1, property: 1, status: 1, createdAt: -1 });

export default mongoose.model('Booking', bookingSchema);
