import mongoose from 'mongoose';

const propertyLeadSchema = new mongoose.Schema(
  {
    organization: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    property: { type: mongoose.Schema.Types.ObjectId, ref: 'Property', required: true, index: true },
    customer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    customerName: { type: String, required: true, trim: true },
    customerPhone: { type: String, default: '', trim: true },
    customerEmail: { type: String, default: '', trim: true },
    actions: [
      {
        type: String,
        enum: ['CALL', 'WHATSAPP', 'DIRECTIONS', 'PHONE_REVEAL'],
      },
    ],
    lastAction: {
      type: String,
      enum: ['CALL', 'WHATSAPP', 'DIRECTIONS', 'PHONE_REVEAL'],
      required: true,
    },
    interactionCount: { type: Number, default: 1, min: 1 },
    status: {
      type: String,
      enum: ['NEW', 'CALLED', 'VISITED', 'JOINED', 'NOT_INTERESTED'],
      default: 'NEW',
      index: true,
    },
    notes: { type: String, default: '' },
    lastCheckedAt: { type: Date, default: Date.now, index: true },
  },
  { timestamps: true }
);

propertyLeadSchema.index({ property: 1, customer: 1, lastCheckedAt: -1 });
propertyLeadSchema.index({ organization: 1, status: 1, lastCheckedAt: -1 });

export default mongoose.model('PropertyLead', propertyLeadSchema);
