import mongoose from 'mongoose';

const connectReportSchema = new mongoose.Schema(
  {
    targetType: { type: String, enum: ['USER', 'MESSAGE', 'GROUP'], required: true },
    reportedUser: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    reportedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    conversation: { type: mongoose.Schema.Types.ObjectId, ref: 'ConnectConversation', default: null },
    message: { type: mongoose.Schema.Types.ObjectId, ref: 'ConnectMessage', default: null },
    reason: { type: String, required: true, trim: true, maxlength: 500 },
    reportedExcerpt: { type: String, trim: true, maxlength: 1000, default: '' },
    status: {
      type: String,
      enum: ['OPEN', 'REVIEWED', 'DISMISSED', 'ACTION_TAKEN'],
      default: 'OPEN',
      index: true,
    },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    actionNotes: { type: String, default: '' },
  },
  { timestamps: true }
);

export default mongoose.model('ConnectReport', connectReportSchema);
