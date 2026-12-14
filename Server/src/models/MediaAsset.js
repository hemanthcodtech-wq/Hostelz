import mongoose from 'mongoose';

const mediaAssetSchema = new mongoose.Schema(
  {
    organization: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', default: null, index: true },
    property: { type: mongoose.Schema.Types.ObjectId, ref: 'Property', default: null },
    uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    folder: {
      type: String,
      enum: ['properties', 'rooms', 'profiles', 'banners', 'complaints', 'expenses', 'verification', 'residents'],
      required: true,
    },
    objectKey: { type: String, required: true, unique: true },
    originalName: { type: String, required: true },
    mimeType: { type: String, required: true },
    sizeBytes: { type: Number, required: true, min: 1 },
    storageDriver: { type: String, enum: ['S3', 'LOCAL_DEV'], required: true },
    isPublic: { type: Boolean, default: false },
    publicUrl: { type: String, default: '' },
  },
  { timestamps: true }
);

export default mongoose.model('MediaAsset', mediaAssetSchema);
