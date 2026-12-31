import mongoose from 'mongoose';

const groupKeyBundleSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    keyVersion: { type: Number, required: true, min: 1 },
    wrappedKey: { type: String, required: true },
    iv: { type: String, required: true },
    wrappedByPublicKey: { type: mongoose.Schema.Types.Mixed, required: true },
  },
  { _id: false }
);

const connectConversationSchema = new mongoose.Schema(
  {
    type: { type: String, enum: ['DIRECT', 'GROUP'], default: 'DIRECT', index: true },
    directPairKey: { type: String, sparse: true, unique: true, default: undefined },
    participants: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true }],
    admins: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    title: { type: String, trim: true, maxlength: 80, default: '' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    groupKeyVersion: { type: Number, default: 1, min: 1 },
    groupKeyBundles: { type: [groupKeyBundleSchema], default: [] },
    lastMessageAt: { type: Date, default: Date.now, index: true },
    lastMessagePreview: { type: String, default: '' },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export default mongoose.model('ConnectConversation', connectConversationSchema);
