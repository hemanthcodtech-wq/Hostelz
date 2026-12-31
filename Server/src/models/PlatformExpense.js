import mongoose from 'mongoose';

export const PLATFORM_EXPENSE_CATEGORIES = Object.freeze([
  'HOSTING_AWS',
  'SMS_EMAIL',
  'MARKETING',
  'SALARIES',
  'SOFTWARE_TOOLS',
  'OFFICE_LEGAL',
  'OTHER',
]);

const platformExpenseSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 160 },
    category: {
      type: String,
      enum: PLATFORM_EXPENSE_CATEGORIES,
      default: 'OTHER',
      index: true,
    },
    amountPaise: { type: Number, required: true, min: 1 },
    expenseDate: { type: Date, required: true, default: Date.now, index: true },
    note: { type: String, default: '', maxlength: 1000 },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

platformExpenseSchema.index({ expenseDate: -1 });

export default mongoose.model('PlatformExpense', platformExpenseSchema);
