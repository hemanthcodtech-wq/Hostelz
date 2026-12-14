import mongoose from 'mongoose';

const paymentAttemptSchema = new mongoose.Schema(
  {
    payment: { type: mongoose.Schema.Types.ObjectId, ref: 'Payment', required: true, index: true },
    gateway: { type: String, enum: ['RAZORPAY', 'OFFLINE'], default: 'RAZORPAY' },
    orderId: { type: String, default: '' },
    gatewayPaymentId: { type: String, default: '' },
    amountPaise: { type: Number, required: true, min: 0 },
    status: { type: String, enum: ['CREATED', 'CAPTURED', 'FAILED'], default: 'CREATED' },
    errorCode: { type: String, default: '' },
    errorDescription: { type: String, default: '' },
    metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

export default mongoose.model('PaymentAttempt', paymentAttemptSchema);
