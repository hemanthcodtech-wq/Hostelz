import mongoose from 'mongoose';

const roughPointSchema = new mongoose.Schema(
  {
    type: { type: String, enum: ['Point'], required: true, default: 'Point' },
    coordinates: { type: [Number], required: true },
  },
  { _id: false }
);

const connectProfileSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true, index: true },
    ageConfirmed18Plus: { type: Boolean, default: false, index: true },
    ageConfirmedAt: { type: Date, default: null },
    discoveryEnabled: { type: Boolean, default: false, index: true },
    showPhoto: { type: Boolean, default: true },
    showBio: { type: Boolean, default: true },
    showInterests: { type: Boolean, default: true },
    showHostelName: { type: Boolean, default: false },
    bio: { type: String, trim: true, maxlength: 240, default: '' },
    interests: { type: [String], default: [] },
    roughLocation: { type: roughPointSchema, default: undefined },
    roughAreaLabel: { type: String, trim: true, maxlength: 100, default: '' },
    roughCity: { type: String, trim: true, maxlength: 80, default: '' },
    locationUpdatedAt: { type: Date, default: null },
    e2eePublicKey: { type: mongoose.Schema.Types.Mixed, default: null },
    e2eeKeyUpdatedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

connectProfileSchema.index({ roughLocation: '2dsphere' }, { sparse: true });
connectProfileSchema.index({ discoveryEnabled: 1, ageConfirmed18Plus: 1 });

export default mongoose.model('ConnectProfile', connectProfileSchema);
