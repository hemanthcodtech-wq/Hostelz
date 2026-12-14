import mongoose from 'mongoose';

const settlementSchema = new mongoose.Schema(
  {
    settlementNumber: { type: String, required: true, unique: true, uppercase: true },
    organization: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    direction: { type: String, enum: ['PLATFORM_TO_OWNER', 'OWNER_TO_PLATFORM'], required: true },
    grossAmountPaise: { type: Number, required: true, min: 0 },
    commissionDeductedPaise: { type: Number, default: 0, min: 0 },
    adjustmentsPaise: { type: Number, default: 0 },
    netAmountPaise: { type: Number, required: true, min: 0 },
    commissions: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Commission' }],
    status: { type: String, enum: ['PENDING', 'PROCESSING', 'SETTLED', 'FAILED'], default: 'PENDING', index: true },
    utrReference: { type: String, default: '' },
    settledAt: { type: Date, default: null },
    processedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    reconciliationNotes: { type: String, default: '' },
  },
  { timestamps: true }
);

export default mongoose.model('Settlement', settlementSchema);
