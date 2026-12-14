import mongoose from 'mongoose';

const stayExtensionSchema = new mongoose.Schema(
  {
    organization: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true },
    property: { type: mongoose.Schema.Types.ObjectId, ref: 'Property', required: true },
    stay: { type: mongoose.Schema.Types.ObjectId, ref: 'Stay', required: true, index: true },
    requestedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    previousCheckoutDate: { type: Date, required: true },
    requestedCheckoutDate: { type: Date, required: true },
    additionalMonths: { type: Number, default: 1, min: 1 },
    reason: { type: String, default: '' },
    status: { type: String, enum: ['PENDING', 'APPROVED', 'REJECTED'], default: 'PENDING' },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    reviewedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

export default mongoose.model('StayExtension', stayExtensionSchema);
