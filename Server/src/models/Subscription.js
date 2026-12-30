import mongoose from 'mongoose';

const subscriptionSchema = new mongoose.Schema(
  {
    organization: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    property: { type: mongoose.Schema.Types.ObjectId, ref: 'Property', default: null, index: true },
    plan: { type: mongoose.Schema.Types.ObjectId, ref: 'SubscriptionPlan', required: true },
    billingCycle: { type: String, enum: ['MONTHLY', 'QUARTERLY', 'ANNUAL'], required: true },
    pricePaise: { type: Number, required: true, min: 0 },
    status: {
      type: String,
      enum: ['PENDING_PAYMENT', 'TRIAL', 'ACTIVE', 'GRACE_PERIOD', 'EXPIRED', 'CANCELLED'],
      default: 'ACTIVE',
      index: true,
    },
    currentPeriodStart: { type: Date, required: true },
    currentPeriodEnd: { type: Date, default: null, index: true },
    freePeriodMonths: { type: Number, default: 3, min: 0 },
    freePeriodEndsAt: { type: Date, default: null },
    graceEndsAt: { type: Date, default: null },
    autoRenew: { type: Boolean, default: false },
    autoPayStatus: {
      type: String,
      enum: ['NOT_STARTED', 'PENDING', 'ACTIVE', 'FAILED', 'CANCELLED'],
      default: 'NOT_STARTED',
      index: true,
    },
    razorpayPlanId: { type: String, default: '' },
    razorpaySubscriptionId: { type: String, default: '', index: true },
    razorpayShortUrl: { type: String, default: '' },
    reminder7dSentAt: { type: Date, default: null },
    reminder1dSentAt: { type: Date, default: null },
    renewalReminderSentAt: { type: Date, default: null },
    cancelledAt: { type: Date, default: null },
  },
  { timestamps: true }
);

subscriptionSchema.index({ organization: 1, property: 1, status: 1 });

export default mongoose.model('Subscription', subscriptionSchema);
