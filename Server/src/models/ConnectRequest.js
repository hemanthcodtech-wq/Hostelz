import mongoose from 'mongoose';

const connectRequestSchema = new mongoose.Schema(
  {
    pairKey: { type: String, required: true, index: true },
    fromUser: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    toUser: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    status: {
      type: String,
      enum: ['PENDING', 'ACCEPTED', 'DECLINED', 'CANCELLED'],
      default: 'PENDING',
      index: true,
    },
    note: { type: String, trim: true, maxlength: 200, default: '' },
    respondedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

connectRequestSchema.index({ fromUser: 1, createdAt: -1 });
connectRequestSchema.index({ toUser: 1, status: 1 });
connectRequestSchema.index({ pairKey: 1, status: 1 });

export default mongoose.model('ConnectRequest', connectRequestSchema);
