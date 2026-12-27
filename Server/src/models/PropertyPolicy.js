import mongoose from 'mongoose';

const propertyPolicySchema = new mongoose.Schema(
  {
    organization: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true },
    property: { type: mongoose.Schema.Types.ObjectId, ref: 'Property', required: true, unique: true },
    cancellationRules: {
      fullRefundHoursBeforeMoveIn: { type: Number, default: 72 },
      partialRefundPercent: { type: Number, default: 50 },
      nonRefundableWindowHours: { type: Number, default: 24 },
      summary: { type: String, default: 'Full advance refund up to 72 hours before move-in.' },
    },
    lateFeePolicy: {
      graceDays: { type: Number, default: 5 },
      dailyLateFeePaise: { type: Number, default: 10000, min: 0 },
      maxMonthlyLateFeePaise: { type: Number, default: 100000, min: 0 },
    },
    checkInTime: { type: String, default: '12:00 PM' },
    checkOutTime: { type: String, default: '11:00 AM' },
    visitorPolicy: { type: String, default: 'Day visitors allowed at reception between 9 AM and 8 PM.' },
    curfewPolicy: { type: String, default: 'Biometric entry 24/7; quiet hours 10:30 PM - 6:00 AM.' },
    rsvpCutoffHoursBeforeMeal: { type: Number, default: 4 },
    allowHoldExtension: { type: Boolean, default: null },
    rentInvoiceDay: { type: Number, default: null, min: 1, max: 28 },
    rentRemindersEnabled: { type: Boolean, default: null },
    remindDaysBeforeDue: { type: Number, default: null, min: 1, max: 14 },
    lateFeeEnabled: { type: Boolean, default: null },
    mealCutoffTime: { type: String, default: '' },
    mealGracePortions: { type: Number, default: null, min: 0, max: 100 },
    complaintSlaHours: {
      HIGH: { type: Number, default: null },
      MEDIUM: { type: Number, default: null },
      LOW: { type: Number, default: null },
    },
  },
  { timestamps: true }
);

export default mongoose.model('PropertyPolicy', propertyPolicySchema);
