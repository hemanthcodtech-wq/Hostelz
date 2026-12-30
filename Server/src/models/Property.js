import mongoose from 'mongoose';
import { GENDER_ELIGIBILITY, PROPERTY_TYPES, SHARING_TYPES } from '../constants/index.js';

const propertySchema = new mongoose.Schema(
  {
    organization: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    brand: { type: mongoose.Schema.Types.ObjectId, ref: 'Brand', default: null, index: true },
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    propertyType: { type: String, enum: PROPERTY_TYPES, required: true, index: true },
    genderEligibility: { type: String, enum: GENDER_ELIGIBILITY, default: 'UNISEX', index: true },
    sharingTypes: [{ type: String, enum: SHARING_TYPES }],
    tagline: { type: String, default: '' },
    description: { type: String, default: '' },
    city: { type: String, required: true, trim: true, index: true },
    locality: { type: String, required: true, trim: true, index: true },
    addressLine: { type: String, required: true, trim: true },
    pincode: { type: String, trim: true, default: '' },
    landmark: { type: String, trim: true, default: '' },
    nearbyLandmarks: [{ name: String, distanceKm: Number, category: String }],
    location: {
      type: { type: String, enum: ['Point'], default: 'Point' },
      coordinates: { type: [Number], default: [78.4867, 17.385] }, // [lng, lat]
    },
    images: [
      {
        url: { type: String, required: true },
        key: { type: String, default: '' },
        caption: { type: String, default: '' },
        isPrimary: { type: Boolean, default: false },
      },
    ],
    amenities: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Amenity' }],
    amenityCodes: [{ type: String, index: true }],
    hasFood: { type: Boolean, default: false, index: true },
    foodDetails: {
      includedInRent: { type: Boolean, default: false },
      mealTypes: [{ type: String }],
      vegAndNonVeg: { type: Boolean, default: true },
      dietType: { type: String, enum: ['VEG', 'NON_VEG', 'BOTH'], default: 'BOTH' },
      timings: {
        breakfast: { type: String, default: '' },
        lunch: { type: String, default: '' },
        snacks: { type: String, default: '' },
        dinner: { type: String, default: '' },
      },
      description: { type: String, default: '' },
    },
    sharingPricing: [
      {
        sharingType: { type: String, enum: SHARING_TYPES, required: true },
        monthlyRentPaise: { type: Number, default: 0, min: 0 },
        depositPaise: { type: Number, default: 0, min: 0 },
        totalBeds: { type: Number, default: 0, min: 0 },
        vacantBeds: { type: Number, default: 0, min: 0 },
      },
    ],
    gateClosingTime: { type: String, default: '' },
    visitorPolicy: { type: String, default: '' },
    caretakerName: { type: String, default: '' },
    caretakerPhone: { type: String, default: '', select: false },
    mobileVerified: { type: Boolean, default: false },
    mobileVerifiedAt: { type: Date, default: null },
    hasWifi: { type: Boolean, default: true },
    wifiDetails: {
      networkName: { type: String, default: '' },
      password: { type: String, default: '', select: false },
      speedMbps: { type: Number, default: 100 },
    },
    hasAc: { type: Boolean, default: true, index: true },
    hasLaundry: { type: Boolean, default: true },
    hasCctv: { type: Boolean, default: true },
    hasParking: { type: Boolean, default: false },
    hasAttachedBath: { type: Boolean, default: true },
    startingRentPaise: { type: Number, required: true, min: 0, index: true },
    securityDepositPaise: { type: Number, default: 0, min: 0 },
    maintenanceChargePaise: { type: Number, default: 0, min: 0 },
    bookingAdvancePaise: { type: Number, default: 0, min: 0 },
    bookingPaymentPolicy: {
      type: String,
      enum: ['ADVANCE_ONLY', 'FIRST_MONTH_AND_DEPOSIT', 'PAY_AT_PROPERTY'],
      default: 'ADVANCE_ONLY',
    },
    noticePeriodDays: { type: Number, default: 30, min: 0 },
    houseRules: [{ type: String }],
    securityFeatures: [{ type: String }],
    emergencyContacts: [
      {
        label: String,
        name: String,
        phone: String,
      },
    ],
    importantTimings: [
      {
        label: String,
        value: String,
      },
    ],
    communityEnabled: { type: Boolean, default: true },
    totalBedsCount: { type: Number, default: 0, min: 0 },
    availableBedsCount: { type: Number, default: 0, min: 0 },
    bedCounts: {
      occupied: { type: Number, default: 0, min: 0 },
      booked: { type: Number, default: 0, min: 0 },
      onHold: { type: Number, default: 0, min: 0 },
      vacant: { type: Number, default: 0, min: 0 },
      blocked: { type: Number, default: 0, min: 0 },
    },
    isVerified: { type: Boolean, default: false, index: true },
    verificationStatus: {
      type: String,
      enum: ['DRAFT', 'PENDING', 'APPROVED', 'REJECTED', 'SUSPENDED'],
      default: 'DRAFT',
      index: true,
    },
    isPublished: { type: Boolean, default: false, index: true },
    isFeatured: { type: Boolean, default: false, index: true },
    isDemoListing: { type: Boolean, default: false },
    reviewsEnabled: { type: Boolean, default: true },
    ratingAvg: { type: Number, default: 0, min: 0, max: 5 },
    reviewsCount: { type: Number, default: 0, min: 0 },
    viewsCount: { type: Number, default: 0, min: 0 },
    contactPhoneMasked: { type: String, default: '' },
    contactPhonePrivate: { type: String, default: '', select: false },
    whatsappPhone: { type: String, default: '', select: false },
    status: { type: String, enum: ['ACTIVE', 'INACTIVE', 'SUSPENDED', 'DELETED'], default: 'ACTIVE' },
    deletedAt: { type: Date, default: null },
    deletedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

propertySchema.index({ location: '2dsphere' });
propertySchema.index({ city: 1, isPublished: 1, status: 1, startingRentPaise: 1 });
propertySchema.index({ organization: 1, status: 1 });
propertySchema.index({ name: 'text', locality: 'text', city: 'text', landmark: 'text', description: 'text' });

export default mongoose.model('Property', propertySchema);
