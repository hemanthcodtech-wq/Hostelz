import mongoose from 'mongoose';

const conversationSchema = new mongoose.Schema(
  {
    organization: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    property: { type: mongoose.Schema.Types.ObjectId, ref: 'Property', required: true, index: true },
    type: { type: String, enum: ['DIRECT', 'PROPERTY_GROUP'], required: true },
    title: { type: String, default: '' },
    participants: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true }],
    blockedPairs: [
      {
        blocker: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        blocked: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      },
    ],
    lastMessageAt: { type: Date, default: Date.now },
    lastMessagePreview: { type: String, default: '' },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

conversationSchema.index({ property: 1, type: 1 });

export default mongoose.model('Conversation', conversationSchema);
