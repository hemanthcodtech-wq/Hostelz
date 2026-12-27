import mongoose from 'mongoose';

const residentSchema = new mongoose.Schema(
  {
    organization: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    property: { type: mongoose.Schema.Types.ObjectId, ref: 'Property', required: true, index: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    residentCode: { type: String, required: true, trim: true },
    fullName: { type: String, required: true, trim: true },
    email: { type: String, trim: true, lowercase: true, default: '' },
    phone: { type: String, required: true, trim: true },
    gender: { type: String, default: '' },
    dateOfBirth: { type: Date, default: null },
    occupation: { type: String, default: '' },
    organizationOrCollege: { type: String, default: '' },
    emergencyContact: {
      name: { type: String, default: '' },
      relation: { type: String, default: '' },
      phone: { type: String, default: '' },
    },
    kycStatus: { type: String, enum: ['PENDING', 'SUBMITTED', 'VERIFIED', 'REJECTED'], default: 'PENDING' },
    kycDocuments: [
      {
        docType: String,
        docNumberLast4: String,
        key: String,
        url: String,
        verifiedAt: Date,
      },
    ],
    inviteTokenHash: { type: String, select: false },
    inviteStatus: { type: String, enum: ['NONE', 'INVITED', 'ACTIVATED'], default: 'NONE' },
    myStayRestricted: { type: Boolean, default: false },
    status: { type: String, enum: ['UPCOMING', 'ACTIVE', 'NOTICE_PERIOD', 'CHECKED_OUT'], default: 'ACTIVE', index: true },
  },
  { timestamps: true }
);

residentSchema.index({ property: 1, residentCode: 1 }, { unique: true });

export default mongoose.model('Resident', residentSchema);
