import mongoose from 'mongoose';

const subscriptionPlanSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    name: { type: String, required: true, trim: true },
    tagline: { type: String, default: '' },
    description: { type: String, default: '' },
    listMonthlyPaise: { type: Number, default: 0, min: 0 },
    showListPrice: { type: Boolean, default: false },
    extraBedPaisePerDay: { type: Number, default: 0, min: 0 },
    billingCycles: {
      monthlyPaise: { type: Number, required: true, min: 0 },
      quarterlyPaise: { type: Number, required: true, min: 0 },
      annualPaise: { type: Number, required: true, min: 0 },
    },
    limits: {
      maxProperties: { type: Number, required: true, min: 1 },
      maxBeds: { type: Number, required: true, min: 1 },
      maxStaff: { type: Number, required: true, min: 1 },
    },
    entitlements: {
      foodManagement: { type: Boolean, default: true },
      staffManagement: { type: Boolean, default: true },
      reportsExport: { type: Boolean, default: true },
      communityChat: { type: Boolean, default: true },
      customOffers: { type: Boolean, default: true },
      automatedRent: { type: Boolean, default: true },
    },
    gracePeriodDays: { type: Number, default: 7, min: 0 },
    isFeatured: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
    displayOrder: { type: Number, default: 0 },
  },
  { timestamps: true }
);

export default mongoose.model('SubscriptionPlan', subscriptionPlanSchema);
