import mongoose from 'mongoose';

const messageReportSchema = new mongoose.Schema(
  {
    message: { type: mongoose.Schema.Types.ObjectId, ref: 'Message', required: true },
    conversation: { type: mongoose.Schema.Types.ObjectId, ref: 'Conversation', required: true },
    property: { type: mongoose.Schema.Types.ObjectId, ref: 'Property', required: true },
    reportedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    reason: { type: String, required: true, trim: true },
    status: { type: String, enum: ['OPEN', 'REVIEWED', 'DISMISSED', 'ACTION_TAKEN'], default: 'OPEN' },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    actionNotes: { type: String, default: '' },
  },
  { timestamps: true }
);

export default mongoose.model('MessageReport', messageReportSchema);
