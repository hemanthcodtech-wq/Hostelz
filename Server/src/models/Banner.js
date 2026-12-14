import mongoose from 'mongoose';

const bannerSchema = new mongoose.Schema(
  {
    placement: { type: String, enum: ['HOME_HERO', 'EXPLORE_HERO', 'OFFER_STRIP'], default: 'HOME_HERO', index: true },
    title: { type: String, required: true, trim: true },
    highlightText: { type: String, default: '' },
    subtitle: { type: String, default: '' },
    ctaText: { type: String, default: 'Explore Now' },
    ctaUrl: { type: String, default: '/explore' },
    imageUrl: { type: String, required: true },
    displayOrder: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
    validFrom: { type: Date, default: null },
    validUntil: { type: Date, default: null },
  },
  { timestamps: true }
);

export default mongoose.model('Banner', bannerSchema);
