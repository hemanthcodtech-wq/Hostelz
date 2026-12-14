import mongoose from 'mongoose';

const staySchema = new mongoose.Schema(
  {
    stayNumber: { type: String, required: true, unique: true, uppercase: true },
    organization: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    property: { type: mongoose.Schema.Types.ObjectId, ref: 'Property', required: true, index: true },
    building: { type: mongoose.Schema.Types.ObjectId, ref: 'Building' },
    floor: { type: mongoose.Schema.Types.ObjectId, ref: 'Floor' },
    room: { type: mongoose.Schema.Types.ObjectId, ref: 'Room', required: true },
    bed: { type: mongoose.Schema.Types.ObjectId, ref: 'Bed', required: true, index: true },
    resident: { type: mongoose.Schema.Types.ObjectId, ref: 'Resident', required: true, index: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    booking: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', default: null },
    checkInDate: { type: Date, required: true },
    expectedCheckoutDate: { type: Date, required: true },
    actualCheckoutDate: { type: Date, default: null },
    monthlyRentPaise: { type: Number, required: true, min: 0 },
    securityDepositPaise: { type: Number, default: 0, min: 0 },
    outstandingDuesPaise: { type: Number, default: 0, min: 0 },
    status: {
      type: String,
      enum: ['UPCOMING', 'ACTIVE', 'NOTICE_PERIOD', 'COMPLETED', 'CANCELLED'],
      default: 'ACTIVE',
      index: true,
    },
    activatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    communityOptIn: { type: Boolean, default: true },
  },
  { timestamps: true }
);

staySchema.index({ user: 1, status: 1 });
staySchema.index({ property: 1, status: 1 });

export default mongoose.model('Stay', staySchema);
