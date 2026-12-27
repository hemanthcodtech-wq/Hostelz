import mongoose from 'mongoose';

const propertyVerificationSchema = new mongoose.Schema(
  {
    organization: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    property: { type: mongoose.Schema.Types.ObjectId, ref: 'Property', required: true, index: true },
    submittedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    documents: [
      {
        docType: { type: String, required: true },
        url: { type: String, required: true },
        key: { type: String, default: '' },
        verified: { type: Boolean, default: false },
      },
    ],
    notes: { type: String, default: '' },
    status: { type: String, enum: ['PENDING', 'IN_REVIEW', 'INFO_REQUESTED', 'APPROVED', 'REJECTED'], default: 'PENDING', index: true },
    infoRequestReason: { type: String, default: '' },
    infoRequestMessage: { type: String, default: '' },
    checklist: { type: [String], default: [] },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    reviewedAt: { type: Date, default: null },
    rejectionReason: { type: String, default: '' },
  },
  { timestamps: true }
);

export default mongoose.model('PropertyVerification', propertyVerificationSchema);
