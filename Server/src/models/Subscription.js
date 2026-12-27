import mongoose from 'mongoose';

const subscriptionSchema = new mongoose.Schema(
  {
    organization: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    plan: { type: mongoose.Schema.Types.ObjectId, ref: 'SubscriptionPlan', required: true },
    billingCycle: { type: String, enum: ['MONTHLY', 'QUARTERLY', 'ANNUAL'], required: true },
    pricePaise: { type: Number, required: true, min: 0 },
    status: { type: String, enum: ['PENDING_PAYMENT', 'TRIAL', 'ACTIVE', 'GRACE_PERIOD', 'EXPIRED', 'CANCELLED'], default: 'ACTIVE', index: true },
    currentPeriodStart: { type: Date, required: true },
    currentPeriodEnd: { type: Date, required: true, index: true },
    graceEndsAt: { type: Date, default: null },
    autoRenew: { type: Boolean, default: true },
    renewalReminderSentAt: { type: Date, default: null },
    cancelledAt: { type: Date, default: null },
  },
  { timestamps: true }
);

export default mongoose.model('Subscription', subscriptionSchema);
