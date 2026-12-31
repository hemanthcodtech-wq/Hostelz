import { z } from 'zod';
import {
  ALLOWED_NEW_PROPERTY_TYPES,
  COMPLAINT_CATEGORIES,
  EXPENSE_CATEGORIES,
  GENDER_ELIGIBILITY,
  MEAL_TYPES,
  ROLES,
  RSVP_STATUS,
  SHARING_TYPES,
} from '../constants/index.js';

export const registerCustomerSchema = z.object({
  fullName: z.string().min(2).max(100),
  email: z.string().email().optional(),
  phone: z.string().min(8).max(16).optional(),
  password: z.string().min(6).max(100),
  preferredCity: z.string().optional(),
  preferredLanguage: z.enum(['en', 'hi', 'te']).optional(),
  referralCode: z.string().optional(),
});

export const registerOwnerSchema = z.object({
  fullName: z.string().min(2).max(100),
  email: z.string().email(),
  phone: z.string().min(8).max(16),
  password: z.string().min(6).max(100).optional().or(z.literal('')),
  organizationName: z.string().min(2).max(120).optional().or(z.literal('')),
  brandName: z.string().optional(),
  city: z.string().min(2).optional().or(z.literal('')),
  state: z.string().optional().default('Andhra Pradesh'),
  otpCode: z.string().trim().regex(/^\d{6}$/).optional().or(z.literal('')),
});

export const loginSchema = z.object({
  identifier: z.string().min(3),
  password: z.string().min(1),
  mfaCode: z.string().optional(),
  portal: z.enum(['CUSTOMER', 'OWNER', 'ADMIN']).optional(),
});

export const otpRequestSchema = z
  .object({
    identifier: z.string().trim().min(4),
    channel: z.enum(['EMAIL', 'PHONE']).default('EMAIL'),
    purpose: z
      .enum(['LOGIN', 'REGISTER', 'VERIFY_EMAIL', 'VERIFY_PHONE', 'PASSWORD_RESET', 'ADMIN_MFA'])
      .default('LOGIN'),
  })
  .superRefine((data, ctx) => {
    if (data.channel === 'EMAIL' && !z.string().email().safeParse(data.identifier).success) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['identifier'],
        message: 'Please enter a valid email address',
      });
    }
    if (data.channel === 'PHONE') {
      const digits = data.identifier.replace(/\D/g, '');
      if (digits.length < 10 || digits.length > 12) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['identifier'],
          message: 'Please enter a valid 10-digit Indian mobile number',
        });
      }
    }
  });

export const otpVerifySchema = z.object({
  identifier: z.string().trim().min(4),
  purpose: z
    .enum(['LOGIN', 'REGISTER', 'VERIFY_EMAIL', 'VERIFY_PHONE', 'PASSWORD_RESET', 'ADMIN_MFA'])
    .default('LOGIN'),
  code: z.string().trim().regex(/^\d{6}$/, 'OTP must be a 6-digit code'),
  preferredLanguage: z.enum(['en', 'hi', 'te']).optional(),
  portal: z.enum(['CUSTOMER', 'OWNER', 'ADMIN']).optional(),
});

export const createPropertySchema = z.object({
  brandId: z.string().optional(),
  name: z.string().min(2).max(120),
  propertyType: z.enum(ALLOWED_NEW_PROPERTY_TYPES),
  genderEligibility: z.enum(GENDER_ELIGIBILITY).default('UNISEX'),
  tagline: z.string().optional(),
  description: z.string().optional(),
  city: z.string().min(2),
  locality: z.string().min(2),
  addressLine: z.string().min(4),
  pincode: z.string().optional(),
  landmark: z.string().optional(),
  coordinates: z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)]).optional(),
  hasFood: z.boolean().optional(),
  foodDetails: z
    .object({
      includedInRent: z.boolean().optional(),
      mealTypes: z.array(z.string()).optional(),
      vegAndNonVeg: z.boolean().optional(),
      dietType: z.enum(['VEG', 'NON_VEG', 'BOTH']).optional(),
      timings: z
        .object({
          breakfast: z.string().optional(),
          lunch: z.string().optional(),
          snacks: z.string().optional(),
          dinner: z.string().optional(),
        })
        .optional(),
      description: z.string().optional(),
    })
    .optional(),
  hasWifi: z.boolean().optional(),
  hasAc: z.boolean().optional(),
  hasLaundry: z.boolean().optional(),
  hasCctv: z.boolean().optional(),
  hasParking: z.boolean().optional(),
  hasAttachedBath: z.boolean().optional(),
  amenities: z.array(z.string()).optional(),
  amenityCodes: z.array(z.string()).optional(),
  totalBedsCount: z.number().int().min(0).optional(),
  availableBedsCount: z.number().int().min(0).optional(),
  sharingPricing: z
    .array(
      z.object({
        sharingType: z.enum(SHARING_TYPES),
        monthlyRentPaise: z.number().int().min(0),
        depositPaise: z.number().int().min(0).optional(),
        totalBeds: z.number().int().min(0).optional(),
        vacantBeds: z.number().int().min(0).optional(),
      })
    )
    .optional(),
  startingRentPaise: z.number().int().nonnegative(),
  securityDepositPaise: z.number().int().nonnegative().optional(),
  bookingAdvancePaise: z.number().int().nonnegative().optional(),
  bookingPaymentPolicy: z.enum(['ADVANCE_ONLY', 'FIRST_MONTH_AND_DEPOSIT', 'PAY_AT_PROPERTY']).optional(),
  noticePeriodDays: z.number().int().min(0).optional(),
  gateClosingTime: z.string().optional(),
  visitorPolicy: z.string().optional(),
  houseRules: z.array(z.string()).optional(),
  contactPhone: z.string().optional(),
  whatsappPhone: z.string().optional(),
  caretakerName: z.string().optional(),
  caretakerPhone: z.string().optional(),
  verificationDocuments: z
    .array(
      z.object({
        docType: z.string(),
        url: z.string().optional(),
        key: z.string().optional(),
        assetId: z.string().optional(),
      })
    )
    .optional(),
  saveAsDraft: z.boolean().optional(),
  images: z.array(z.object({ url: z.string(), key: z.string().optional(), caption: z.string().optional(), isPrimary: z.boolean().optional() })).optional(),
});

export const createRoomSchema = z.object({
  floorId: z.string().min(12),
  roomNumber: z.string().min(1).max(30),
  sharingType: z.enum(SHARING_TYPES),
  capacity: z.number().int().min(1).max(20),
  baseRentPaise: z.number().int().nonnegative(),
  depositPaise: z.number().int().nonnegative().optional(),
  isAc: z.boolean().optional(),
  hasAttachedBath: z.boolean().optional(),
  hasBalcony: z.boolean().optional(),
  amenities: z.array(z.string()).optional(),
});

export const bulkCreateRoomsSchema = z.object({
  floorId: z.string().min(12).optional(),
  buildingId: z.string().min(12).optional(),
  buildingName: z.string().min(1).max(80).optional(),
  buildingCode: z.string().min(1).max(20).optional(),
  floorNumber: z.number().int().min(-2).max(100).optional(),
  floorLabel: z.string().min(1).max(40).optional(),
  roomPrefix: z.string().max(10).optional().default(''),
  startNumber: z.number().int().min(1).max(9999),
  endNumber: z.number().int().min(1).max(9999),
  sharingType: z.enum(SHARING_TYPES),
  capacity: z.number().int().min(1).max(20),
  baseRentPaise: z.number().int().nonnegative(),
  depositPaise: z.number().int().nonnegative().optional(),
  isAc: z.boolean().optional(),
  hasAttachedBath: z.boolean().optional(),
  hasBalcony: z.boolean().optional(),
  amenities: z.array(z.string()).optional(),
});

export const createBookingSchema = z.object({
  propertyId: z.string().min(12),
  bedId: z.string().min(12),
  moveInDate: z.string().min(4),
  intendedStayMonths: z.number().int().min(1).max(36).default(1),
  couponCode: z.string().optional(),
  termsAccepted: z.boolean(),
  idempotencyKey: z.string().optional(),
  notes: z.string().optional(),
  residentDetails: z.object({
    fullName: z.string().min(2),
    email: z.string().email().optional().or(z.literal('')),
    phone: z.string().min(8),
    gender: z.string().optional(),
    occupation: z.string().optional(),
    emergencyContactName: z.string().optional(),
    emergencyContactPhone: z.string().optional(),
  }),
});

export const mealRsvpSchema = z.object({
  foodMenuId: z.string().min(12),
  response: z.enum(RSVP_STATUS),
});

export const createComplaintSchema = z.object({
  category: z.enum(COMPLAINT_CATEGORIES),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']).default('MEDIUM'),
  title: z.string().min(3).max(150),
  description: z.string().min(5).max(2000),
  attachments: z.array(z.object({ url: z.string(), key: z.string().optional() })).optional(),
});

export const createServiceRequestSchema = z.object({
  serviceType: z.enum(['LAUNDRY', 'HOUSEKEEPING', 'MAINTENANCE', 'OTHER']),
  title: z.string().min(2).max(150),
  notes: z.string().optional(),
  preferredSlot: z.string().optional(),
});

export const createExpenseSchema = z.object({
  propertyId: z.string().min(12),
  category: z.enum(EXPENSE_CATEGORIES),
  title: z.string().min(2),
  description: z.string().optional(),
  amountPaise: z.number().int().positive(),
  expenseDate: z.string().optional(),
  paymentMethod: z.enum(['CASH', 'UPI', 'BANK_TRANSFER', 'CARD']),
  vendorName: z.string().optional(),
  receiptUrl: z.string().optional(),
  receiptKey: z.string().optional(),
});

export const createFoodMenuSchema = z.object({
  propertyId: z.string().min(12),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  mealType: z.enum(MEAL_TYPES),
  items: z.array(z.string().min(1)).min(1),
  startTime: z.string().min(3),
  endTime: z.string().min(3),
  rsvpCutoffAt: z.string().min(4),
  gracePortions: z.number().int().min(0).optional(),
  estimatedCostPerPortionPaise: z.number().int().min(0).optional(),
  notes: z.string().optional(),
});

export const createStaffSchema = z.object({
  fullName: z.string().min(2),
  email: z.string().email().optional(),
  phone: z.string().min(8),
  password: z.string().min(6).optional(),
  role: z.enum([
    ROLES.PROPERTY_MANAGER,
    ROLES.WARDEN,
    ROLES.ACCOUNTANT,
    ROLES.KITCHEN_STAFF,
    ROLES.HOUSEKEEPING_STAFF,
    ROLES.MAINTENANCE_STAFF,
  ]),
  allProperties: z.boolean().optional(),
  assignedProperties: z.array(z.string()).optional(),
  monthlySalaryPaise: z.number().int().min(0).optional(),
  shiftTiming: z.string().optional(),
});
