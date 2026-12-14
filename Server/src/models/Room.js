import mongoose from 'mongoose';
import { SHARING_TYPES } from '../constants/index.js';

const roomSchema = new mongoose.Schema(
  {
    organization: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    property: { type: mongoose.Schema.Types.ObjectId, ref: 'Property', required: true, index: true },
    building: { type: mongoose.Schema.Types.ObjectId, ref: 'Building', required: true, index: true },
    floor: { type: mongoose.Schema.Types.ObjectId, ref: 'Floor', required: true, index: true },
    roomNumber: { type: String, required: true, trim: true },
    sharingType: { type: String, enum: SHARING_TYPES, required: true },
    capacity: { type: Number, required: true, min: 1, max: 20 },
    baseRentPaise: { type: Number, required: true, min: 0 },
    depositPaise: { type: Number, default: 0, min: 0 },
    isAc: { type: Boolean, default: true },
    hasAttachedBath: { type: Boolean, default: true },
    hasBalcony: { type: Boolean, default: false },
    amenities: [{ type: String }],
    images: [{ url: String, key: String }],
    status: { type: String, enum: ['ACTIVE', 'MAINTENANCE', 'INACTIVE'], default: 'ACTIVE' },
  },
  { timestamps: true }
);

roomSchema.index({ property: 1, roomNumber: 1 }, { unique: true });

export default mongoose.model('Room', roomSchema);
