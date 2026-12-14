import mongoose from 'mongoose';

const paymentWebhookEventSchema = new mongoose.Schema(
  {
    provider: { type: String, default: 'RAZORPAY' },
    eventId: { type: String, required: true, unique: true },
    eventType: { type: String, required: true },
    payload: { type: mongoose.Schema.Types.Mixed, required: true },
    signatureVerified: { type: Boolean, required: true },
    processed: { type: Boolean, default: false },
    processedAt: { type: Date, default: null },
    processingError: { type: String, default: '' },
  },
  { timestamps: true }
);

export default mongoose.model('PaymentWebhookEvent', paymentWebhookEventSchema);
