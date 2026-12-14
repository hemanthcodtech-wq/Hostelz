import mongoose from 'mongoose';

const commissionSchema = new mongoose.Schema(
  {
    commissionNumber: { type: String, required: true, unique: true, uppercase: true },
    organization: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    property: { type: mongoose.Schema.Types.ObjectId, ref: 'Property', required: true },
    booking: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', required: true, unique: true },
    stay: { type: mongoose.Schema.Types.ObjectId, ref: 'Stay', default: null },
    attributionSource: { type: String, enum: ['MARKETPLACE'], default: 'MARKETPLACE' },
    commissionTrigger: { type: String, enum: ['BOOKING_CONFIRMED', 'RESIDENT_CHECKED_IN'], default: 'RESIDENT_CHECKED_IN' },
    baseAmountPaise: { type: Number, required: true, min: 0 }, // First month rent only
    commissionRatePercent: { type: Number, required: true, min: 0, max: 100 },
    commissionAmountPaise: { type: Number, required: true, min: 0 },
    adjustmentPaise: { type: Number, default: 0 }, // e.g. negative on cancellation reversal
    netCommissionPaise: { type: Number, required: true, min: 0 },
    isRecurringRentExempt: { type: Boolean, default: true },
    status: {
      type: String,
      enum: ['PENDING', 'INVOICED', 'SETTLED', 'REVERSED', 'WAIVED'],
      default: 'PENDING',
      index: true,
    },
    commissionInvoice: { type: mongoose.Schema.Types.ObjectId, ref: 'CommissionInvoice', default: null },
    settlement: { type: mongoose.Schema.Types.ObjectId, ref: 'Settlement', default: null },
    notes: { type: String, default: '' },
  },
  { timestamps: true }
);

export default mongoose.model('Commission', commissionSchema);
