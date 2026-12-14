import mongoose from 'mongoose';

const buildingSchema = new mongoose.Schema(
  {
    organization: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    property: { type: mongoose.Schema.Types.ObjectId, ref: 'Property', required: true, index: true },
    name: { type: String, required: true, trim: true },
    code: { type: String, required: true, trim: true, uppercase: true },
    totalFloors: { type: Number, default: 1, min: 1 },
    status: { type: String, enum: ['ACTIVE', 'MAINTENANCE', 'INACTIVE'], default: 'ACTIVE' },
  },
  { timestamps: true }
);

buildingSchema.index({ property: 1, code: 1 }, { unique: true });

export default mongoose.model('Building', buildingSchema);
