import mongoose from 'mongoose';
import { MEAL_TYPES } from '../constants/index.js';

const foodMenuSchema = new mongoose.Schema(
  {
    organization: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    property: { type: mongoose.Schema.Types.ObjectId, ref: 'Property', required: true, index: true },
    date: { type: String, required: true, index: true }, // YYYY-MM-DD
    mealType: { type: String, enum: MEAL_TYPES, required: true },
    items: [{ type: String, trim: true }],
    startTime: { type: String, default: '08:00' },
    endTime: { type: String, default: '10:00' },
    rsvpCutoffAt: { type: Date, required: true },
    gracePortions: { type: Number, default: 5, min: 0 },
    estimatedCostPerPortionPaise: { type: Number, default: 5500, min: 0 },
    notes: { type: String, default: '' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

foodMenuSchema.index({ property: 1, date: 1, mealType: 1 }, { unique: true });

export default mongoose.model('FoodMenu', foodMenuSchema);
