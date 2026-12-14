import mongoose from 'mongoose';
import { COMPLAINT_CATEGORIES, COMPLAINT_STATUS } from '../constants/index.js';

const complaintSchema = new mongoose.Schema(
  {
    ticketNumber: { type: String, required: true, unique: true, uppercase: true },
    organization: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    property: { type: mongoose.Schema.Types.ObjectId, ref: 'Property', required: true, index: true },
    stay: { type: mongoose.Schema.Types.ObjectId, ref: 'Stay', required: true },
    resident: { type: mongoose.Schema.Types.ObjectId, ref: 'Resident', required: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    room: { type: mongoose.Schema.Types.ObjectId, ref: 'Room', default: null },
    bed: { type: mongoose.Schema.Types.ObjectId, ref: 'Bed', default: null },
    category: { type: String, enum: COMPLAINT_CATEGORIES, required: true, index: true },
    priority: { type: String, enum: ['LOW', 'MEDIUM', 'HIGH', 'URGENT'], default: 'MEDIUM' },
    title: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
    attachments: [{ url: String, key: String }],
    status: { type: String, enum: Object.values(COMPLAINT_STATUS), default: COMPLAINT_STATUS.OPEN, index: true },
    assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    escalated: { type: Boolean, default: false },
    resolutionNotes: { type: String, default: '' },
    resolvedAt: { type: Date, default: null },
    closedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

export default mongoose.model('Complaint', complaintSchema);
