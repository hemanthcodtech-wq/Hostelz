import mongoose from 'mongoose';

const foodExpenseSchema = new mongoose.Schema(
  {
    organization: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    property: { type: mongoose.Schema.Types.ObjectId, ref: 'Property', required: true, index: true },
    date: { type: String, required: true, index: true },
    category: { type: String, enum: ['GROCERIES', 'VEGETABLES', 'DAIRY', 'MEAT', 'GAS_FUEL', 'COOKING_STAFF', 'OTHER'], default: 'GROCERIES' },
    description: { type: String, required: true, trim: true },
    amountPaise: { type: Number, required: true, min: 1 },
    vendor: { type: String, default: '' },
    receiptUrl: { type: String, default: '' },
    recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

export default mongoose.model('FoodExpense', foodExpenseSchema);
