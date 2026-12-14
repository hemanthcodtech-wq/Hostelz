import mongoose from 'mongoose';

const commissionInvoiceSchema = new mongoose.Schema(
  {
    invoiceNumber: { type: String, required: true, unique: true, uppercase: true },
    organization: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    billingMonth: { type: String, required: true },
    commissions: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Commission' }],
    totalCommissionPaise: { type: Number, required: true, min: 0 },
    paidAmountPaise: { type: Number, default: 0, min: 0 },
    status: { type: String, enum: ['ISSUED', 'PAID', 'PARTIALLY_PAID', 'DISPUTED', 'VOID'], default: 'ISSUED' },
    dueDate: { type: Date, required: true },
    paidAt: { type: Date, default: null },
  },
  { timestamps: true }
);

export default mongoose.model('CommissionInvoice', commissionInvoiceSchema);
