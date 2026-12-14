import mongoose from 'mongoose';

const floorSchema = new mongoose.Schema(
  {
    organization: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    property: { type: mongoose.Schema.Types.ObjectId, ref: 'Property', required: true, index: true },
    building: { type: mongoose.Schema.Types.ObjectId, ref: 'Building', required: true, index: true },
    floorNumber: { type: Number, required: true },
    label: { type: String, required: true, trim: true },
    genderRestricted: { type: String, enum: ['ALL', 'BOYS', 'GIRLS'], default: 'ALL' },
    status: { type: String, enum: ['ACTIVE', 'MAINTENANCE', 'INACTIVE'], default: 'ACTIVE' },
  },
  { timestamps: true }
);

floorSchema.index({ building: 1, floorNumber: 1 }, { unique: true });

export default mongoose.model('Floor', floorSchema);
