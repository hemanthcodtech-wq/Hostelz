import mongoose from 'mongoose';

const notificationSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    organization: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', default: null },
    property: { type: mongoose.Schema.Types.ObjectId, ref: 'Property', default: null },
    type: {
      type: String,
      enum: ['BOOKING', 'HOLD', 'LEAD', 'PAYMENT', 'RENT', 'COMPLAINT', 'ANNOUNCEMENT', 'COMMUNITY', 'SYSTEM', 'VERIFICATION', 'SUBSCRIPTION'],
      default: 'SYSTEM',
    },
    title: { type: String, required: true, trim: true },
    message: { type: String, required: true, trim: true },
    actionUrl: { type: String, default: '' },
    isRead: { type: Boolean, default: false, index: true },
    readAt: { type: Date, default: null },
    metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

notificationSchema.index({ user: 1, isRead: 1, createdAt: -1 });

export default mongoose.model('Notification', notificationSchema);
