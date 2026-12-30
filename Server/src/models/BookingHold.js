import mongoose from 'mongoose';

const bookingHoldSchema = new mongoose.Schema(
  {
    holdNumber: { type: String, unique: true, sparse: true, uppercase: true, trim: true },
    booking: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', required: true, unique: true },
    organization: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    property: { type: mongoose.Schema.Types.ObjectId, ref: 'Property', required: true, index: true },
    room: { type: mongoose.Schema.Types.ObjectId, ref: 'Room', default: null },
    bed: { type: mongoose.Schema.Types.ObjectId, ref: 'Bed', required: true, index: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    customerName: { type: String, default: '' },
    customerPhone: { type: String, default: '' },
    customerEmail: { type: String, default: '' },
    status: {
      type: String,
      enum: ['ACTIVE', 'CONVERTED', 'RELEASED', 'CANCELLED', 'EXPIRED'],
      default: 'ACTIVE',
      index: true,
    },
    startedAt: { type: Date, default: Date.now },
    originalExpiresAt: { type: Date, default: null },
    expiresAt: { type: Date, required: true },
    extensionCount: { type: Number, default: 0, min: 0 },
    totalExtendedHours: { type: Number, default: 0, min: 0 },
    cancelledAt: { type: Date, default: null },
    cancelledBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    cancelledByRole: { type: String, enum: ['CUSTOMER', 'OWNER', 'SYSTEM', ''], default: '' },
    cancelReasonCode: {
      type: String,
      enum: ['NO_ANSWER_2_CALLS', 'OFFLINE_CUSTOMER', 'CUSTOMER_CANCELLED', 'OTHER', ''],
      default: '',
    },
    cancelReasonText: { type: String, default: '' },
  },
  { timestamps: true }
);

// Keep expired holds for 30 days so the 2-minute cron job can cleanly expire
// associated bookings and release beds before TTL purges audit history.
bookingHoldSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 30 * 24 * 3600 });
bookingHoldSchema.index({ bed: 1, status: 1 });
bookingHoldSchema.index({ user: 1, status: 1, expiresAt: -1 });

export default mongoose.model('BookingHold', bookingHoldSchema);
