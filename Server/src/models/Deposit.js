import mongoose from 'mongoose';

const depositSchema = new mongoose.Schema(
  {
    organization: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    property: { type: mongoose.Schema.Types.ObjectId, ref: 'Property', required: true, index: true },
    stay: { type: mongoose.Schema.Types.ObjectId, ref: 'Stay', required: true, unique: true },
    resident: { type: mongoose.Schema.Types.ObjectId, ref: 'Resident', required: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    amountHeldPaise: { type: Number, required: true, min: 0 },
    deductionsPaise: { type: Number, default: 0, min: 0 },
    refundedPaise: { type: Number, default: 0, min: 0 },
    status: { type: String, enum: ['HELD', 'PARTIALLY_REFUNDED', 'REFUNDED', 'FORFEITED'], default: 'HELD' },
    notes: { type: String, default: '' },
  },
  { timestamps: true }
);

export default mongoose.model('Deposit', depositSchema);
