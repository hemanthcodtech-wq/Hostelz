import mongoose from 'mongoose';

const connectBlockSchema = new mongoose.Schema(
  {
    blocker: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    blocked: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    reason: { type: String, trim: true, maxlength: 200, default: '' },
  },
  { timestamps: true }
);

connectBlockSchema.index({ blocker: 1, blocked: 1 }, { unique: true });

export default mongoose.model('ConnectBlock', connectBlockSchema);
