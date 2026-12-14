import mongoose from 'mongoose';
import { MEAL_TYPES, RSVP_STATUS } from '../constants/index.js';

const mealRsvpSchema = new mongoose.Schema(
  {
    organization: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    property: { type: mongoose.Schema.Types.ObjectId, ref: 'Property', required: true, index: true },
    foodMenu: { type: mongoose.Schema.Types.ObjectId, ref: 'FoodMenu', required: true },
    stay: { type: mongoose.Schema.Types.ObjectId, ref: 'Stay', required: true },
    resident: { type: mongoose.Schema.Types.ObjectId, ref: 'Resident', required: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    date: { type: String, required: true },
    mealType: { type: String, enum: MEAL_TYPES, required: true },
    response: { type: String, enum: RSVP_STATUS, required: true },
    respondedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

mealRsvpSchema.index({ property: 1, stay: 1, date: 1, mealType: 1 }, { unique: true });

export default mongoose.model('MealRSVP', mealRsvpSchema);
