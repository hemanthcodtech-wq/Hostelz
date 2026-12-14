import mongoose from 'mongoose';
import { ROLES } from '../constants/index.js';

const organizationMembershipSchema = new mongoose.Schema(
  {
    organization: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    role: {
      type: String,
      enum: [
        ROLES.OWNER,
        ROLES.PROPERTY_MANAGER,
        ROLES.WARDEN,
        ROLES.ACCOUNTANT,
        ROLES.KITCHEN_STAFF,
        ROLES.HOUSEKEEPING_STAFF,
        ROLES.MAINTENANCE_STAFF,
      ],
      required: true,
    },
    allProperties: { type: Boolean, default: false },
    properties: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Property' }],
    customPermissions: [{ type: String }],
    status: { type: String, enum: ['ACTIVE', 'INVITED', 'SUSPENDED'], default: 'ACTIVE' },
    invitedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

organizationMembershipSchema.index({ organization: 1, user: 1 }, { unique: true });

export default mongoose.model('OrganizationMembership', organizationMembershipSchema);
