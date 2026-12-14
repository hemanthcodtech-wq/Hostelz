import mongoose from 'mongoose';

const amenitySchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    name: { type: String, required: true, trim: true },
    icon: { type: String, default: 'CheckCircle' },
    category: { type: String, enum: ['ESSENTIAL', 'FOOD', 'SAFETY', 'LIFESTYLE'], default: 'ESSENTIAL' },
    isActive: { type: Boolean, default: true },
    displayOrder: { type: Number, default: 0 },
  },
  { timestamps: true }
);

export default mongoose.model('Amenity', amenitySchema);
