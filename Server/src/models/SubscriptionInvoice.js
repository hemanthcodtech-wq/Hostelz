import mongoose from 'mongoose';

const subscriptionInvoiceSchema = new mongoose.Schema(
  {
    invoiceNumber: { type: String, required: true, unique: true, uppercase: true },
    organization: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    property: { type: mongoose.Schema.Types.ObjectId, ref: 'Property', default: null },
    subscription: { type: mongoose.Schema.Types.ObjectId, ref: 'Subscription', required: true },
    plan: { type: mongoose.Schema.Types.ObjectId, ref: 'SubscriptionPlan', required: true },
    billingCycle: { type: String, enum: ['MONTHLY', 'QUARTERLY', 'ANNUAL'], required: true },
    amountPaise: { type: Number, required: true, min: 0 },
    taxPaise: { type: Number, default: 0, min: 0 },
    totalAmountPaise: { type: Number, required: true, min: 0 },
    status: { type: String, enum: ['ISSUED', 'PAID', 'FAILED', 'VOID'], default: 'ISSUED', index: true },
    dueDate: { type: Date, required: true },
    paidAt: { type: Date, default: null },
  },
  { timestamps: true }
);

export default mongoose.model('SubscriptionInvoice', subscriptionInvoiceSchema);
