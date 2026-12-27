import mongoose from 'mongoose';

const announcementSchema = new mongoose.Schema(
  {
    organization: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    property: { type: mongoose.Schema.Types.ObjectId, ref: 'Property', default: null, index: true },
    title: { type: String, required: true, trim: true },
    body: { type: String, required: true, trim: true },
    priority: { type: String, enum: ['NORMAL', 'IMPORTANT', 'URGENT'], default: 'NORMAL' },
    category: { type: String, enum: ['GENERAL', 'EVENT', 'MAINTENANCE', 'PAYMENTS', 'FOOD', 'RULES'], default: 'GENERAL' },
    status: { type: String, enum: ['SENT', 'SCHEDULED', 'DRAFT'], default: 'SENT', index: true },
    scheduledFor: { type: Date, default: null },
    audience: { type: String, enum: ['RESIDENTS', 'STAFF', 'ALL'], default: 'RESIDENTS' },
    isPinned: { type: Boolean, default: false },
    expiresAt: { type: Date, default: null },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

export default mongoose.model('Announcement', announcementSchema);
