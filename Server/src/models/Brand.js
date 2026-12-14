import mongoose from 'mongoose';

const brandSchema = new mongoose.Schema(
  {
    organization: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, trim: true, lowercase: true },
    tagline: { type: String, trim: true, default: '' },
    description: { type: String, default: '' },
    logoUrl: { type: String, default: '' },
    status: { type: String, enum: ['ACTIVE', 'INACTIVE'], default: 'ACTIVE' },
  },
  { timestamps: true }
);

brandSchema.index({ organization: 1, slug: 1 }, { unique: true });

export default mongoose.model('Brand', brandSchema);
