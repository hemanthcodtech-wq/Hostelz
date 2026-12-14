import mongoose from 'mongoose';
import { MEAL_TYPES } from '../constants/index.js';

const mealProductionSchema = new mongoose.Schema(
  {
    organization: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    property: { type: mongoose.Schema.Types.ObjectId, ref: 'Property', required: true, index: true },
    foodMenu: { type: mongoose.Schema.Types.ObjectId, ref: 'FoodMenu', required: true, unique: true },
    date: { type: String, required: true },
    mealType: { type: String, enum: MEAL_TYPES, required: true },
    yesCount: { type: Number, default: 0, min: 0 },
    maybeCount: { type: Number, default: 0, min: 0 },
    noCount: { type: Number, default: 0, min: 0 },
    nonRespondingCount: { type: Number, default: 0, min: 0 },
    gracePortions: { type: Number, default: 0, min: 0 },
    plannedServings: { type: Number, default: 0, min: 0 },
    preparedPortions: { type: Number, default: 0, min: 0 },
    servedPortions: { type: Number, default: 0, min: 0 },
    wastedPortions: { type: Number, default: 0, min: 0 },
    wasteWeightKg: { type: Number, default: 0, min: 0 },
    estimatedSavingsPaise: { type: Number, default: 0, min: 0 },
    measuredSavingsPaise: { type: Number, default: null },
    assumptionNote: {
      type: String,
      default: 'Estimated savings calculated from confirmed NO RSVPs x configured portion cost.',
    },
    recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

export default mongoose.model('MealProduction', mealProductionSchema);
