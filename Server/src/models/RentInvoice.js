import mongoose from 'mongoose';
import { PAYMENT_STATUS } from '../constants/index.js';

const rentInvoiceSchema = new mongoose.Schema(
  {
    invoiceNumber: { type: String, required: true, unique: true, uppercase: true },
    organization: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    property: { type: mongoose.Schema.Types.ObjectId, ref: 'Property', required: true, index: true },
    stay: { type: mongoose.Schema.Types.ObjectId, ref: 'Stay', required: true, index: true },
    resident: { type: mongoose.Schema.Types.ObjectId, ref: 'Resident', required: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    billingMonth: { type: String, required: true }, // YYYY-MM
    dueDate: { type: Date, required: true, index: true },
    lineItems: [
      {
        label: { type: String, required: true },
        type: { type: String, enum: ['RENT', 'MAINTENANCE', 'ELECTRICITY', 'LATE_FEE', 'CONCESSION', 'CREDIT', 'OTHER'], default: 'RENT' },
        amountPaise: { type: Number, required: true }, // negative for credit/concession
      },
    ],
    rentAmountPaise: { type: Number, required: true, min: 0 },
    lateFeePaise: { type: Number, default: 0, min: 0 },
    concessionPaise: { type: Number, default: 0, min: 0 },
    creditAppliedPaise: { type: Number, default: 0, min: 0 },
    totalAmountPaise: { type: Number, required: true, min: 0 },
    paidAmountPaise: { type: Number, default: 0, min: 0 },
    balanceAmountPaise: { type: Number, required: true, min: 0 },
    status: {
      type: String,
      enum: ['DRAFT', 'ISSUED', PAYMENT_STATUS.PARTIALLY_PAID, PAYMENT_STATUS.PAID, 'OVERDUE', 'VOID'],
      default: 'ISSUED',
      index: true,
    },
    reminderSentAt: { type: Date, default: null },
  },
  { timestamps: true }
);

rentInvoiceSchema.index({ stay: 1, billingMonth: 1 }, { unique: true });

export default mongoose.model('RentInvoice', rentInvoiceSchema);
