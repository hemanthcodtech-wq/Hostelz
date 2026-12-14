import mongoose from 'mongoose';
import { ROLES } from '../constants/index.js';

const staffSchema = new mongoose.Schema(
  {
    organization: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    membership: { type: mongoose.Schema.Types.ObjectId, ref: 'OrganizationMembership' },
    employeeCode: { type: String, required: true, trim: true },
    role: {
      type: String,
      enum: [
        ROLES.PROPERTY_MANAGER,
        ROLES.WARDEN,
        ROLES.ACCOUNTANT,
        ROLES.KITCHEN_STAFF,
        ROLES.HOUSEKEEPING_STAFF,
        ROLES.MAINTENANCE_STAFF,
      ],
      required: true,
    },
    assignedProperties: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Property' }],
    monthlySalaryPaise: { type: Number, default: 0, min: 0 },
    joiningDate: { type: Date, default: Date.now },
    shiftTiming: { type: String, default: '09:00 AM - 06:00 PM' },
    emergencyContact: { type: String, default: '' },
    status: { type: String, enum: ['ACTIVE', 'ON_LEAVE', 'INACTIVE'], default: 'ACTIVE' },
  },
  { timestamps: true }
);

staffSchema.index({ organization: 1, employeeCode: 1 }, { unique: true });

export default mongoose.model('Staff', staffSchema);
