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
      quarterlyPaise: { type: Number, default: 0, min: 0 },
      annualPaise: { type: Number, required: true, min: 0 },
    },
    limits: {
      maxProperties: { type: Number, required: true, min: 1 },
      maxBeds: { type: Number, required: true, min: 1 },
      maxStaff: { type: Number, required: true, min: 1 },
    },
    entitlements: {
      // 13 central plan features
      leads: { type: Boolean, default: false },
      floorBedVacancy: { type: Boolean, default: false },
      requestHold: { type: Boolean, default: false },
      residents: { type: Boolean, default: false },
      rent: { type: Boolean, default: false },
      expenses: { type: Boolean, default: false },
      reports: { type: Boolean, default: false },
      myStay: { type: Boolean, default: false },
      food: { type: Boolean, default: false },
      wifi: { type: Boolean, default: false },
      announcements: { type: Boolean, default: false },
      complaints: { type: Boolean, default: false },
      communityChannel: { type: Boolean, default: false },
      // Always allowed on all 4 plans by default
      customOffers: { type: Boolean, default: true },
      // Legacy aliases retained for backward compatibility
      foodManagement: { type: Boolean, default: false },
      staffManagement: { type: Boolean, default: false },
      reportsExport: { type: Boolean, default: false },
      communityChat: { type: Boolean, default: false },
      automatedRent: { type: Boolean, default: false },
    },
    gracePeriodDays: { type: Number, default: 7, min: 0 },
    isFeatured: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
    displayOrder: { type: Number, default: 0 },
  },
  { timestamps: true }
);

export default mongoose.model('SubscriptionPlan', subscriptionPlanSchema);
