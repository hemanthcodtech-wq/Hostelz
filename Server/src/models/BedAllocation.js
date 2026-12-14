import mongoose from 'mongoose';

const bedAllocationSchema = new mongoose.Schema(
  {
    organization: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    property: { type: mongoose.Schema.Types.ObjectId, ref: 'Property', required: true, index: true },
    room: { type: mongoose.Schema.Types.ObjectId, ref: 'Room', required: true },
    bed: { type: mongoose.Schema.Types.ObjectId, ref: 'Bed', required: true, index: true },
    resident: { type: mongoose.Schema.Types.ObjectId, ref: 'Resident', required: true, index: true },
    stay: { type: mongoose.Schema.Types.ObjectId, ref: 'Stay', default: null },
    booking: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', default: null },
    startDate: { type: Date, required: true },
    endDate: { type: Date, default: null },
    status: { type: String, enum: ['ACTIVE', 'TRANSFERRED', 'RELEASED'], default: 'ACTIVE', index: true },
    allocatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    releasedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    releaseReason: { type: String, default: '' },
  },
  { timestamps: true }
);

bedAllocationSchema.index({ bed: 1, status: 1 });

export default mongoose.model('BedAllocation', bedAllocationSchema);
