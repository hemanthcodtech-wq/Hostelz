import mongoose from 'mongoose';

const serviceRequestSchema = new mongoose.Schema(
  {
    requestNumber: { type: String, required: true, unique: true, uppercase: true },
    organization: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    property: { type: mongoose.Schema.Types.ObjectId, ref: 'Property', required: true, index: true },
    stay: { type: mongoose.Schema.Types.ObjectId, ref: 'Stay', required: true },
    resident: { type: mongoose.Schema.Types.ObjectId, ref: 'Resident', required: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    serviceType: { type: String, enum: ['LAUNDRY', 'HOUSEKEEPING', 'MAINTENANCE', 'OTHER'], required: true, index: true },
    title: { type: String, required: true, trim: true },
    notes: { type: String, default: '' },
    preferredSlot: { type: String, default: '' },
    status: { type: String, enum: ['REQUESTED', 'SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'], default: 'REQUESTED', index: true },
    assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    completedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

export default mongoose.model('ServiceRequest', serviceRequestSchema);
