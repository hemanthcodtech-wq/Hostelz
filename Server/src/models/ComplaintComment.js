import mongoose from 'mongoose';

const complaintCommentSchema = new mongoose.Schema(
  {
    complaint: { type: mongoose.Schema.Types.ObjectId, ref: 'Complaint', required: true, index: true },
    author: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    authorRole: { type: String, default: 'RESIDENT' },
    message: { type: String, required: true, trim: true },
    isInternalNote: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export default mongoose.model('ComplaintComment', complaintCommentSchema);
