import mongoose from 'mongoose';

const financialLedgerSchema = new mongoose.Schema(
  {
    entryNumber: { type: String, required: true, unique: true, uppercase: true },
    organization: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', default: null, index: true },
    property: { type: mongoose.Schema.Types.ObjectId, ref: 'Property', default: null, index: true },
    entryType: { type: String, enum: ['CREDIT', 'DEBIT'], required: true },
    accountHead: {
      type: String,
      enum: ['BOOKING_ADVANCE', 'RENT_COLLECTION', 'DEPOSIT_HOLD', 'DEPOSIT_REFUND', 'EXPENSE', 'SUBSCRIPTION', 'COMMISSION', 'SETTLEMENT', 'REFUND'],
      required: true,
    },
    amountPaise: { type: Number, required: true, min: 0 },
    currency: { type: String, default: 'INR' },
    referenceModel: { type: String, default: '' },
    referenceId: { type: mongoose.Schema.Types.ObjectId, default: null },
    description: { type: String, required: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

function rejectMutation() {
  throw new Error('FinancialLedger entries are immutable and cannot be modified or deleted');
}

financialLedgerSchema.pre('updateOne', rejectMutation);
financialLedgerSchema.pre('updateMany', rejectMutation);
financialLedgerSchema.pre('findOneAndUpdate', rejectMutation);
financialLedgerSchema.pre('deleteOne', rejectMutation);
financialLedgerSchema.pre('deleteMany', rejectMutation);
financialLedgerSchema.pre('findOneAndDelete', rejectMutation);

export default mongoose.model('FinancialLedger', financialLedgerSchema);
