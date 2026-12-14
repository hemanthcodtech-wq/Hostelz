import mongoose from 'mongoose';

const roleSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    name: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    scope: { type: String, enum: ['PLATFORM', 'ORGANIZATION', 'CUSTOMER'], required: true },
    permissions: [{ type: String }],
    isSystem: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export default mongoose.model('Role', roleSchema);
