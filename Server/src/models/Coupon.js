import mongoose from 'mongoose';

const couponSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    offer: { type: mongoose.Schema.Types.ObjectId, ref: 'Offer', default: null },
    scope: { type: String, enum: ['PLATFORM', 'ORGANIZATION'], default: 'PLATFORM' },
    organization: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', default: null },
    property: { type: mongoose.Schema.Types.ObjectId, ref: 'Property', default: null },
    discountType: { type: String, enum: ['FLAT_PAISE', 'PERCENT'], required: true },
    discountValue: { type: Number, required: true, min: 1 },
    maxDiscountPaise: { type: Number, default: 0, min: 0 },
    minBookingAmountPaise: { type: Number, default: 0, min: 0 },
    usageLimitTotal: { type: Number, default: 0 }, // 0 = unlimited
    usageLimitPerUser: { type: Number, default: 1 },
    usedCount: { type: Number, default: 0 },
    newUsersOnly: { type: Boolean, default: false },
    validFrom: { type: Date, required: true },
    validUntil: { type: Date, required: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export default mongoose.model('Coupon', couponSchema);
