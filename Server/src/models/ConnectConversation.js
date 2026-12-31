import mongoose from 'mongoose';

const connectConversationSchema = new mongoose.Schema(
  {
    type: { type: String, enum: ['DIRECT', 'GROUP'], default: 'DIRECT', index: true },
    directPairKey: { type: String, sparse: true, unique: true, default: undefined },
    participants: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true }],
    title: { type: String, trim: true, maxlength: 80, default: '' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    lastMessageAt: { type: Date, default: Date.now, index: true },
    lastMessagePreview: { type: String, default: '' },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export default mongoose.model('ConnectConversation', connectConversationSchema);
