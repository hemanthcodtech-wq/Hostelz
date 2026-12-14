import mongoose from 'mongoose';

const inventoryLockSchema = new mongoose.Schema(
  {
    organization: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true },
    property: { type: mongoose.Schema.Types.ObjectId, ref: 'Property', required: true },
    bed: { type: mongoose.Schema.Types.ObjectId, ref: 'Bed', required: true },
    lockedByUser: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    booking: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', default: null },
    lockType: { type: String, enum: ['BOOKING_HOLD', 'OWNER_ALLOCATION', 'CHECKIN'], required: true },
    idempotencyKey: { type: String, required: true, unique: true },
    active: { type: Boolean, default: true },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true }
);

inventoryLockSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
// Enforce at most one active lock per bed at DB level
inventoryLockSchema.index({ bed: 1, active: 1 }, { unique: true, partialFilterExpression: { active: true } });

export default mongoose.model('InventoryLock', inventoryLockSchema);
