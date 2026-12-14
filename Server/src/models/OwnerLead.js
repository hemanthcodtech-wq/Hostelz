import mongoose from 'mongoose';

const ownerLeadSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true, lowercase: true },
    phone: { type: String, required: true, trim: true },
    city: { type: String, required: true, trim: true },
    propertyName: { type: String, default: '' },
    propertyCount: { type: Number, default: 1, min: 1 },
    totalBedsEstimate: { type: Number, default: 20, min: 1 },
    status: { type: String, enum: ['NEW', 'CONTACTED', 'DEMO_SCHEDULED', 'ONBOARDED', 'LOST'], default: 'NEW', index: true },
    assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    notes: { type: String, default: '' },
  },
  { timestamps: true }
);

export default mongoose.model('OwnerLead', ownerLeadSchema);
