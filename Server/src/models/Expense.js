import mongoose from 'mongoose';
import { EXPENSE_CATEGORIES } from '../constants/index.js';

const expenseSchema = new mongoose.Schema(
  {
    organization: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    property: { type: mongoose.Schema.Types.ObjectId, ref: 'Property', required: true, index: true },
    category: { type: String, enum: EXPENSE_CATEGORIES, required: true, index: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    amountPaise: { type: Number, required: true, min: 1 },
    expenseDate: { type: Date, required: true, index: true },
    paymentMethod: { type: String, enum: ['CASH', 'UPI', 'BANK_TRANSFER', 'CARD'], required: true },
    vendorName: { type: String, default: '' },
    receiptUrl: { type: String, default: '' },
    receiptKey: { type: String, default: '' },
    recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

export default mongoose.model('Expense', expenseSchema);
