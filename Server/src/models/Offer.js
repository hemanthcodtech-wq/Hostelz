import mongoose from 'mongoose';

const offerSchema = new mongoose.Schema(
  {
    scope: { type: String, enum: ['PLATFORM', 'ORGANIZATION'], required: true },
    organization: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', default: null, index: true },
    property: { type: mongoose.Schema.Types.ObjectId, ref: 'Property', default: null, index: true },
    bed: { type: mongoose.Schema.Types.ObjectId, ref: 'Bed', default: null },
    title: { type: String, required: true, trim: true },
    subtitle: { type: String, default: '' },
    badgeText: { type: String, default: 'New' },
    discountType: { type: String, enum: ['FLAT_PAISE', 'PERCENT'], required: true },
    discountValue: { type: Number, required: true, min: 1 },
    maxDiscountPaise: { type: Number, default: 0, min: 0 },
    newUsersOnly: { type: Boolean, default: false },
    validFrom: { type: Date, required: true },
    validUntil: { type: Date, required: true },
    isActive: { type: Boolean, default: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

export default mongoose.model('Offer', offerSchema);
