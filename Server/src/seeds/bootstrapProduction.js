import crypto from 'crypto';
import path from 'path';
import { fileURLToPath } from 'url';
import env from '../config/env.js';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import User from '../models/User.js';
import PlatformSetting from '../models/PlatformSetting.js';
import Category from '../models/Category.js';
import Amenity from '../models/Amenity.js';
import Location from '../models/Location.js';
import SubscriptionPlan from '../models/SubscriptionPlan.js';
import { ROLES } from '../constants/index.js';
import logger from '../utils/logger.js';

const BASELINE_SETTINGS = [
  { key: 'commission_rate_percent', value: 15, category: 'COMMISSION', description: 'First-month rent marketplace commission %' },
  { key: 'commission_trigger', value: 'RESIDENT_CHECKED_IN', category: 'COMMISSION', description: 'Event triggering commission accrual' },
  { key: 'commission_recurring_exempt', value: true, category: 'COMMISSION', description: 'Exempt recurring monthly rent from marketplace commission' },
  { key: 'booking_hold_minutes', value: 15, category: 'BOOKING', description: 'Temporary inventory hold duration in minutes' },
  { key: 'allow_owner_contact_before_booking', value: false, category: 'PRIVACY', description: 'Mask owner phone until booking confirmation' },
  { key: 'new_user_offer_paise', value: 100000, category: 'GENERAL', description: 'First-booking promo cap in paise' },
];

const BASELINE_CATEGORIES = [
  { code: 'HOSTEL', name: 'Hostels', slug: 'hostels', description: 'Shared student & backpacker hostels', icon: 'BedDouble', accentColor: '#3B82F6', displayOrder: 1 },
  { code: 'PG', name: 'PGs', slug: 'pgs', description: 'Paying guest stays with home-style meals', icon: 'Building2', accentColor: '#19B84B', displayOrder: 2 },
  { code: 'CO_LIVING', name: 'Co-Living', slug: 'co-living', description: 'Modern managed co-living spaces', icon: 'Users', accentColor: '#007F80', displayOrder: 3 },
  { code: 'LONG_STAY', name: 'Long Stay', slug: 'long-stay', description: 'Monthly & semester flexible stays', icon: 'CalendarClock', accentColor: '#059669', displayOrder: 4 },
];

const BASELINE_AMENITIES = [
  { code: 'WIFI', name: 'High-Speed Wi-Fi', icon: 'Wifi', category: 'ESSENTIAL', displayOrder: 1 },
  { code: 'FOOD', name: 'Nutritious Food', icon: 'Utensils', category: 'FOOD', displayOrder: 2 },
  { code: 'CCTV', name: '24/7 CCTV', icon: 'Cctv', category: 'SAFETY', displayOrder: 3 },
  { code: 'LAUNDRY', name: 'Laundry Service', icon: 'WashingMachine', category: 'LIFESTYLE', displayOrder: 4 },
  { code: 'AC', name: 'Air Conditioning', icon: 'Wind', category: 'ESSENTIAL', displayOrder: 5 },
  { code: 'PARKING', name: 'Two-Wheeler Parking', icon: 'Car', category: 'LIFESTYLE', displayOrder: 6 },
  { code: 'HOUSEKEEPING', name: 'Daily Housekeeping', icon: 'Sparkles', category: 'ESSENTIAL', displayOrder: 7 },
  { code: 'BIOMETRIC', name: 'Biometric Access', icon: 'ShieldCheck', category: 'SAFETY', displayOrder: 8 },
];

const BASELINE_LOCATIONS = [
  {
    city: 'Visakhapatnam',
    state: 'Andhra Pradesh',
    slug: 'visakhapatnam',
    isPopular: true,
    displayOrder: 1,
    coordinates: { type: 'Point', coordinates: [83.3013, 17.7386] },
    localities: [
      { name: 'MVP Colony', pincode: '530017', isPopular: true },
      { name: 'Madhurawada', pincode: '530048', isPopular: true },
      { name: 'Rushikonda', pincode: '530045', isPopular: true },
      { name: 'Dwaraka Nagar', pincode: '530016', isPopular: true },
      { name: 'Gajuwaka', pincode: '530026', isPopular: false },
      { name: 'Seethammadhara', pincode: '530013', isPopular: false },
    ],
  },
  {
    city: 'Hyderabad',
    state: 'Telangana',
    slug: 'hyderabad',
    isPopular: true,
    displayOrder: 2,
    coordinates: { type: 'Point', coordinates: [78.3827, 17.4486] },
    localities: [
      { name: 'Kondapur', pincode: '500084', isPopular: true },
      { name: 'Hitech City', pincode: '500081', isPopular: true },
      { name: 'Madhapur', pincode: '500081', isPopular: true },
      { name: 'Gachibowli', pincode: '500032', isPopular: true },
      { name: 'Banjara Hills', pincode: '500034', isPopular: false },
    ],
  },
  {
    city: 'Bengaluru',
    state: 'Karnataka',
    slug: 'bengaluru',
    isPopular: true,
    displayOrder: 3,
    coordinates: { type: 'Point', coordinates: [77.6245, 12.9352] },
    localities: [
      { name: 'Koramangala', pincode: '560034', isPopular: true },
      { name: 'HSR Layout', pincode: '560102', isPopular: true },
    ],
  },
  {
    city: 'Pune',
    state: 'Maharashtra',
    slug: 'pune',
    isPopular: true,
    displayOrder: 4,
    coordinates: { type: 'Point', coordinates: [73.9143, 18.5679] },
    localities: [{ name: 'Hinjewadi', pincode: '411057', isPopular: true }],
  },
];

const BASELINE_PLANS = [
  {
    code: 'STARTER',
    name: 'Starter Host',
    description: 'Ideal for single hostels & boutique PGs starting digital management.',
    billingCycles: { monthlyPaise: 99900, quarterlyPaise: 269900, annualPaise: 999900 },
    limits: { maxProperties: 2, maxBeds: 80, maxStaff: 5 },
    entitlements: { foodManagement: true, staffManagement: true, reportsExport: true, communityChat: true, customOffers: false, automatedRent: true },
    gracePeriodDays: 7,
    displayOrder: 1,
  },
  {
    code: 'GROWTH',
    name: 'Growth Plan',
    description: 'Complete multi-property hostel, PG & co-living operations suite.',
    billingCycles: { monthlyPaise: 249900, quarterlyPaise: 679900, annualPaise: 2499900 },
    limits: { maxProperties: 10, maxBeds: 600, maxStaff: 30 },
    entitlements: { foodManagement: true, staffManagement: true, reportsExport: true, communityChat: true, customOffers: true, automatedRent: true },
    gracePeriodDays: 10,
    isFeatured: true,
    displayOrder: 2,
  },
  {
    code: 'ENTERPRISE',
    name: 'Enterprise Chain',
    description: 'Unlimited scale for multi-brand co-living chains and institutional campuses.',
    billingCycles: { monthlyPaise: 599900, quarterlyPaise: 1599900, annualPaise: 5999900 },
    limits: { maxProperties: 100, maxBeds: 10000, maxStaff: 250 },
    entitlements: { foodManagement: true, staffManagement: true, reportsExport: true, communityChat: true, customOffers: true, automatedRent: true },
    gracePeriodDays: 14,
    displayOrder: 3,
  },
];

async function upsertBatch(Model, items, keyField) {
  await Promise.all(
    items.map((item) =>
      Model.updateOne(
        { [keyField]: item[keyField] },
        { $setOnInsert: item },
        { upsert: true }
      )
    )
  );
}

/**
 * Idempotent production bootstrap.
 * Inserts baseline platform settings, catalog records, subscription plans,
 * and creates the initial SUPER_ADMIN account if one does not exist.
 * Never creates demo properties, owners, customers, or bookings.
 */
export async function bootstrapProductionData({
  superAdminEmail = env.SUPER_ADMIN_EMAIL,
  superAdminPassword = env.SUPER_ADMIN_PASSWORD,
  superAdminName = 'Hostelzzz Super Admin',
} = {}) {
  await Promise.all([
    upsertBatch(PlatformSetting, BASELINE_SETTINGS, 'key'),
    upsertBatch(Category, BASELINE_CATEGORIES, 'code'),
    upsertBatch(Amenity, BASELINE_AMENITIES, 'code'),
    upsertBatch(Location, BASELINE_LOCATIONS, 'slug'),
    upsertBatch(SubscriptionPlan, BASELINE_PLANS, 'code'),
  ]);

  const existingAdmin = await User.findOne({ roles: ROLES.SUPER_ADMIN })
    .select('_id email')
    .lean();
  if (existingAdmin) {
    return {
      createdAdmin: false,
      adminEmail: existingAdmin.email,
      settingsCount: BASELINE_SETTINGS.length,
      categoriesCount: BASELINE_CATEGORIES.length,
      amenitiesCount: BASELINE_AMENITIES.length,
      locationsCount: BASELINE_LOCATIONS.length,
      plansCount: BASELINE_PLANS.length,
    };
  }

  const cleanEmail = String(superAdminEmail || '').trim().toLowerCase();
  const cleanPassword = String(superAdminPassword || '');
  if (!cleanEmail || !cleanEmail.includes('@')) {
    throw new Error(
      'SUPER_ADMIN_EMAIL must be set to a valid email address in Server/.env before running production bootstrap.'
    );
  }
  if (cleanPassword.length < 10) {
    throw new Error(
      'SUPER_ADMIN_PASSWORD must be set (minimum 10 characters) in Server/.env before running production bootstrap.'
    );
  }

  const passwordHash = await User.hashPassword(cleanPassword);
  await User.create({
    fullName: String(superAdminName || 'Hostelzzz Super Admin').trim(),
    email: cleanEmail,
    passwordHash,
    roles: [ROLES.SUPER_ADMIN],
    status: 'ACTIVE',
    isEmailVerified: true,
    preferredCity: 'Visakhapatnam',
    preferredLanguage: 'en',
    referralCode: `HZA${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
  });

  return {
    createdAdmin: true,
    adminEmail: cleanEmail,
    settingsCount: BASELINE_SETTINGS.length,
    categoriesCount: BASELINE_CATEGORIES.length,
    amenitiesCount: BASELINE_AMENITIES.length,
    locationsCount: BASELINE_LOCATIONS.length,
    plansCount: BASELINE_PLANS.length,
  };
}

const isDirectRun =
  Boolean(process.argv[1]) && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
  (async () => {
    try {
      await connectDatabase();
      const summary = await bootstrapProductionData();
      logger.info('Production bootstrap completed successfully', summary);
      process.exitCode = 0;
    } catch (err) {
      logger.error('Production bootstrap failed', { error: err.message });
      process.exitCode = 1;
    } finally {
      await disconnectDatabase();
    }
  })();
}
