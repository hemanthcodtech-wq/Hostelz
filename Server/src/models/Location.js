import mongoose from 'mongoose';

const locationSchema = new mongoose.Schema(
  {
    city: { type: String, required: true, trim: true },
    state: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true },
    localities: [{ name: String, pincode: String, isPopular: Boolean }],
    coordinates: {
      type: { type: String, enum: ['Point'], default: 'Point' },
      coordinates: { type: [Number], default: [78.4867, 17.385] },
    },
    isSupported: { type: Boolean, default: true },
    isPopular: { type: Boolean, default: false },
    displayOrder: { type: Number, default: 0 },
  },
  { timestamps: true }
);

locationSchema.index({ coordinates: '2dsphere' });
locationSchema.index({ city: 1 });

export default mongoose.model('Location', locationSchema);
