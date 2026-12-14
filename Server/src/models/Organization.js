import mongoose from 'mongoose';

const organizationSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    legalName: { type: String, trim: true, default: '' },
    ownerUser: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    contactEmail: { type: String, trim: true, lowercase: true, required: true },
    contactPhone: { type: String, trim: true, required: true },
    gstNumber: { type: String, trim: true, default: '' },
    panNumber: { type: String, trim: true, default: '' },
    address: {
      line1: { type: String, default: '' },
      city: { type: String, default: 'Hyderabad' },
      state: { type: String, default: 'Telangana' },
      pincode: { type: String, default: '' },
    },
    verificationStatus: {
      type: String,
      enum: ['UNVERIFIED', 'PENDING', 'VERIFIED', 'REJECTED'],
      default: 'PENDING',
      index: true,
    },
    status: {
      type: String,
      enum: ['ACTIVE', 'SUSPENDED', 'INACTIVE'],
      default: 'ACTIVE',
      index: true,
    },
    bankDetails: {
      accountHolderName: { type: String, default: '' },
      accountNumberLast4: { type: String, default: '' },
      ifscCode: { type: String, default: '' },
      upiId: { type: String, default: '' },
    },
    settings: {
      defaultCurrency: { type: String, default: 'INR' },
      defaultNoticePeriodDays: { type: Number, default: 30 },
      autoGenerateRentInvoices: { type: Boolean, default: true },
      rentDueDayOfMonth: { type: Number, default: 5, min: 1, max: 28 },
    },
  },
  { timestamps: true }
);

export default mongoose.model('Organization', organizationSchema);
