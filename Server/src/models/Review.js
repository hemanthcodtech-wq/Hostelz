import mongoose from 'mongoose';

const reviewSchema = new mongoose.Schema(
  {
    organization: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true },
    property: { type: mongoose.Schema.Types.ObjectId, ref: 'Property', required: true, index: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    stay: { type: mongoose.Schema.Types.ObjectId, ref: 'Stay', default: null },
    booking: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', default: null },
    rating: { type: Number, required: true, min: 1, max: 5 },
    cleanliness: { type: Number, min: 1, max: 5 },
    food: { type: Number, min: 1, max: 5 },
    safety: { type: Number, min: 1, max: 5 },
    title: { type: String, trim: true, default: '' },
    comment: { type: String, required: true, trim: true, maxlength: 1500 },
    moderationStatus: { type: String, enum: ['PUBLISHED', 'FLAGGED', 'HIDDEN'], default: 'PUBLISHED', index: true },
    ownerReply: { type: String, default: '' },
    ownerRepliedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

reviewSchema.index({ property: 1, user: 1 }, { unique: true });

export default mongoose.model('Review', reviewSchema);
