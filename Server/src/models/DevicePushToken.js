import mongoose from 'mongoose';

const devicePushTokenSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    token: { type: String, required: true, unique: true, trim: true },
    platform: { type: String, enum: ['android', 'ios'], required: true },
    deviceName: { type: String, default: '', maxlength: 160 },
    appVersion: { type: String, default: '', maxlength: 40 },
    isActive: { type: Boolean, default: true, index: true },
    lastDeliveredAt: { type: Date, default: null },
  },
  { timestamps: true }
);

devicePushTokenSchema.index({ user: 1, isActive: 1 });

export default mongoose.model('DevicePushToken', devicePushTokenSchema);
