import mongoose from 'mongoose';

const connectMessageSchema = new mongoose.Schema(
  {
    conversation: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ConnectConversation',
      required: true,
      index: true,
    },
    sender: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    encryption: {
      type: String,
      enum: ['ECDH-P256-AES-256-GCM', 'GROUP-AES-256-GCM'],
      default: 'ECDH-P256-AES-256-GCM',
      required: true,
    },
    ciphertext: { type: String, required: true, maxlength: 8192 },
    iv: { type: String, required: true, maxlength: 128 },
    senderPublicKey: { type: mongoose.Schema.Types.Mixed, required: true },
    recipientPublicKey: { type: mongoose.Schema.Types.Mixed, default: null },
    keyVersion: { type: Number, default: 1 },
    readBy: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    isFlagged: { type: Boolean, default: false },
    isHiddenByModeration: { type: Boolean, default: false },
  },
  { timestamps: true }
);

connectMessageSchema.index({ conversation: 1, createdAt: 1 });

export default mongoose.model('ConnectMessage', connectMessageSchema);
