import mongoose from 'mongoose';

const otpVerificationSchema = new mongoose.Schema(
  {
    identifier: { type: String, required: true, trim: true, index: true },
    channel: { type: String, enum: ['EMAIL', 'PHONE'], required: true },
    purpose: {
      type: String,
      enum: ['LOGIN', 'REGISTER', 'VERIFY_EMAIL', 'VERIFY_PHONE', 'PASSWORD_RESET', 'ADMIN_MFA'],
      required: true,
    },
    otpHash: { type: String, required: true, select: false },
    attempts: { type: Number, default: 0 },
    maxAttempts: { type: Number, default: 5 },
    verifiedAt: { type: Date, default: null },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true }
);

otpVerificationSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
otpVerificationSchema.index({ identifier: 1, purpose: 1, createdAt: -1 });

export default mongoose.model('OtpVerification', otpVerificationSchema);
