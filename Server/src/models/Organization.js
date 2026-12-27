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
    assignedExecutive: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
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
      allowHoldExtension: { type: Boolean, default: true },
      rentRemindersEnabled: { type: Boolean, default: true },
      remindDaysBeforeDue: { type: Number, default: 3, min: 1, max: 14 },
      lateFeeEnabled: { type: Boolean, default: false },
      dailyLateFeePaise: { type: Number, default: 10000, min: 0 },
      lateFeeGraceDays: { type: Number, default: 3, min: 0, max: 30 },
      mealCutoffTime: { type: String, default: '19:00' },
      mealGracePortions: { type: Number, default: 5, min: 0, max: 100 },
      complaintSlaHours: {
        HIGH: { type: Number, default: 24 },
        MEDIUM: { type: Number, default: 48 },
        LOW: { type: Number, default: 72 },
      },
    },
    customRoles: { type: [mongoose.Schema.Types.Mixed], default: [] },
  },
  { timestamps: true }
);

export default mongoose.model('Organization', organizationSchema);
