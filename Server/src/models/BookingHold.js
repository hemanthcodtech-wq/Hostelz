import mongoose from 'mongoose';

const bookingHoldSchema = new mongoose.Schema(
  {
    booking: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', required: true, unique: true },
    organization: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true },
    property: { type: mongoose.Schema.Types.ObjectId, ref: 'Property', required: true },
    bed: { type: mongoose.Schema.Types.ObjectId, ref: 'Bed', required: true, index: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    status: { type: String, enum: ['ACTIVE', 'CONVERTED', 'RELEASED', 'EXPIRED'], default: 'ACTIVE', index: true },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true }
);

// Keep expired holds for 30 days so the 2-minute cron job can cleanly expire
// associated bookings and release beds before TTL purges audit history.
bookingHoldSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 30 * 24 * 3600 });
bookingHoldSchema.index({ bed: 1, status: 1 });

export default mongoose.model('BookingHold', bookingHoldSchema);
