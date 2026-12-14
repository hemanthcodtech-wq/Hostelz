import mongoose from 'mongoose';
import { BED_STATUS } from '../constants/index.js';

const bedSchema = new mongoose.Schema(
  {
    organization: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    property: { type: mongoose.Schema.Types.ObjectId, ref: 'Property', required: true, index: true },
    building: { type: mongoose.Schema.Types.ObjectId, ref: 'Building', required: true },
    floor: { type: mongoose.Schema.Types.ObjectId, ref: 'Floor', required: true },
    room: { type: mongoose.Schema.Types.ObjectId, ref: 'Room', required: true, index: true },
    bedNumber: { type: String, required: true, trim: true },
    bedLabel: { type: String, default: '' },
    monthlyRentPaise: { type: Number, required: true, min: 0 },
    depositPaise: { type: Number, default: 0, min: 0 },
    status: {
      type: String,
      enum: Object.values(BED_STATUS),
      default: BED_STATUS.AVAILABLE,
      index: true,
    },
    availableFrom: { type: Date, default: Date.now },
    currentResident: { type: mongoose.Schema.Types.ObjectId, ref: 'Resident', default: null },
    currentBooking: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', default: null },
    holdExpiresAt: { type: Date, default: null },
    maintenanceNote: { type: String, default: '' },
    position: {
      row: { type: Number, default: 0 },
      col: { type: Number, default: 0 },
      isWindowSide: { type: Boolean, default: false },
      bunkPosition: { type: String, enum: ['SINGLE', 'LOWER', 'UPPER'], default: 'SINGLE' },
    },
  },
  { timestamps: true }
);

bedSchema.index({ property: 1, bedNumber: 1 }, { unique: true });
bedSchema.index({ property: 1, status: 1 });

export default mongoose.model('Bed', bedSchema);
