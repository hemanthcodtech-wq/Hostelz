import mongoose from 'mongoose';

const checkoutNoticeSchema = new mongoose.Schema(
  {
    organization: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    property: { type: mongoose.Schema.Types.ObjectId, ref: 'Property', required: true, index: true },
    stay: { type: mongoose.Schema.Types.ObjectId, ref: 'Stay', required: true, index: true },
    resident: { type: mongoose.Schema.Types.ObjectId, ref: 'Resident', required: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    noticeSubmittedAt: { type: Date, default: Date.now },
    requestedCheckoutDate: { type: Date, required: true },
    noticePeriodDaysRequired: { type: Number, default: 30 },
    meetsNoticePeriodPolicy: { type: Boolean, default: true },
    reason: { type: String, default: '' },
    settlement: {
      depositHeldPaise: { type: Number, default: 0, min: 0 },
      pendingRentPaise: { type: Number, default: 0, min: 0 },
      deductionsPaise: { type: Number, default: 0, min: 0 },
      deductionNotes: { type: String, default: '' },
      netRefundablePaise: { type: Number, default: 0, min: 0 },
      netDueFromResidentPaise: { type: Number, default: 0, min: 0 },
      refundStatus: { type: String, enum: ['NOT_APPLICABLE', 'PENDING', 'INITIATED', 'COMPLETED'], default: 'NOT_APPLICABLE' },
    },
    status: {
      type: String,
      enum: ['SUBMITTED', 'APPROVED', 'SETTLED', 'COMPLETED', 'REJECTED', 'WITHDRAWN'],
      default: 'SUBMITTED',
      index: true,
    },
    approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    completedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

export default mongoose.model('CheckoutNotice', checkoutNoticeSchema);
