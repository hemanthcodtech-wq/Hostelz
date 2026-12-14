import mongoose from 'mongoose';

const staffSalarySchema = new mongoose.Schema(
  {
    organization: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    property: { type: mongoose.Schema.Types.ObjectId, ref: 'Property', default: null },
    staff: { type: mongoose.Schema.Types.ObjectId, ref: 'Staff', required: true, index: true },
    month: { type: String, required: true }, // YYYY-MM
    baseSalaryPaise: { type: Number, required: true, min: 0 },
    bonusPaise: { type: Number, default: 0, min: 0 },
    deductionsPaise: { type: Number, default: 0, min: 0 },
    netPayablePaise: { type: Number, required: true, min: 0 },
    status: { type: String, enum: ['PENDING', 'PAID'], default: 'PENDING' },
    paidAt: { type: Date, default: null },
    paymentMethod: { type: String, enum: ['BANK_TRANSFER', 'UPI', 'CASH', ''], default: '' },
    reference: { type: String, default: '' },
    processedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

staffSalarySchema.index({ staff: 1, month: 1 }, { unique: true });

export default mongoose.model('StaffSalary', staffSalarySchema);
