import mongoose from 'mongoose';

const refundSchema = new mongoose.Schema(
  {
    refundReference: { type: String, required: true, unique: true, uppercase: true },
    organization: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    property: { type: mongoose.Schema.Types.ObjectId, ref: 'Property', default: null },
    payment: { type: mongoose.Schema.Types.ObjectId, ref: 'Payment', required: true, index: true },
    booking: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', default: null },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    amountPaise: { type: Number, required: true, min: 1 },
    reason: { type: String, required: true },
    status: { type: String, enum: ['REQUESTED', 'APPROVED', 'PROCESSED', 'REJECTED', 'FAILED'], default: 'REQUESTED', index: true },
    gatewayRefundId: { type: String, default: '' },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    processedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

export default mongoose.model('Refund', refundSchema);
