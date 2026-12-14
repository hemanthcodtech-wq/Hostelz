import env from '../config/env.js';
import User from '../models/User.js';
import Organization from '../models/Organization.js';
import OrganizationMembership from '../models/OrganizationMembership.js';
import Brand from '../models/Brand.js';
import Property from '../models/Property.js';
import PropertyPolicy from '../models/PropertyPolicy.js';
import PropertyVerification from '../models/PropertyVerification.js';
import Building from '../models/Building.js';
import Floor from '../models/Floor.js';
import Room from '../models/Room.js';
import Bed from '../models/Bed.js';
import BedAllocation from '../models/BedAllocation.js';
import Booking from '../models/Booking.js';
import Resident from '../models/Resident.js';
import Stay from '../models/Stay.js';
import Deposit from '../models/Deposit.js';
import RentInvoice from '../models/RentInvoice.js';
import Payment from '../models/Payment.js';
import Receipt from '../models/Receipt.js';
import Expense from '../models/Expense.js';
import FoodMenu from '../models/FoodMenu.js';
import MealRSVP from '../models/MealRSVP.js';
import MealProduction from '../models/MealProduction.js';
import Complaint from '../models/Complaint.js';
import ServiceRequest from '../models/ServiceRequest.js';
import Announcement from '../models/Announcement.js';
import Staff from '../models/Staff.js';
import SubscriptionPlan from '../models/SubscriptionPlan.js';
import Subscription from '../models/Subscription.js';
import SubscriptionInvoice from '../models/SubscriptionInvoice.js';
import Commission from '../models/Commission.js';
import Offer from '../models/Offer.js';
import Coupon from '../models/Coupon.js';
import Amenity from '../models/Amenity.js';
import Category from '../models/Category.js';
import Location from '../models/Location.js';
import Banner from '../models/Banner.js';
import PlatformSetting from '../models/PlatformSetting.js';
import Review from '../models/Review.js';
import Notification from '../models/Notification.js';
import Conversation from '../models/Conversation.js';
import Message from '../models/Message.js';
import SavedProperty from '../models/SavedProperty.js';
import { BED_STATUS, BOOKING_STATUS, PAYMENT_STATUS, ROLES } from '../constants/index.js';
import { generateReference } from '../utils/security.js';
import { syncPropertyBedCounts } from '../repositories/property.repository.js';
import logger from '../utils/logger.js';

export async function runDevelopmentSeed({ reset = false } = {}) {
  if (env.NODE_ENV === 'production') {
    throw new Error('Development seed script cannot be executed in production!');
  }

  if (reset) {
    await Promise.all([
      User.deleteMany({}),
      Organization.deleteMany({}),
      OrganizationMembership.deleteMany({}),
      Brand.deleteMany({}),
      Property.deleteMany({}),
      PropertyPolicy.deleteMany({}),
      PropertyVerification.deleteMany({}),
      Building.deleteMany({}),
      Floor.deleteMany({}),
      Room.deleteMany({}),
      Bed.deleteMany({}),
      BedAllocation.deleteMany({}),
      Booking.deleteMany({}),
      Resident.deleteMany({}),
      Stay.deleteMany({}),
      Deposit.deleteMany({}),
      RentInvoice.deleteMany({}),
      Payment.deleteMany({}),
      Receipt.deleteMany({}),
      Expense.deleteMany({}),
      FoodMenu.deleteMany({}),
      MealRSVP.deleteMany({}),
      MealProduction.deleteMany({}),
      Complaint.deleteMany({}),
      ServiceRequest.deleteMany({}),
      Announcement.deleteMany({}),
      Staff.deleteMany({}),
      SubscriptionPlan.deleteMany({}),
      Subscription.deleteMany({}),
      SubscriptionInvoice.deleteMany({}),
      Commission.deleteMany({}),
      Offer.deleteMany({}),
      Coupon.deleteMany({}),
      Amenity.deleteMany({}),
      Category.deleteMany({}),
      Location.deleteMany({}),
      Banner.deleteMany({}),
      PlatformSetting.deleteMany({}),
      Review.deleteMany({}),
      Notification.deleteMany({}),
      Conversation.deleteMany({}),
      Message.deleteMany({}),
      SavedProperty.deleteMany({}),
    ]);
  }

  const existingAdmin = await User.findOne({ roles: ROLES.SUPER_ADMIN });
  if (existingAdmin && !reset) {
    await ensureDemoCustomerBookings();
    logger.info('Seed skipped: data already present (ensured demo customer bookings)');
    return { skipped: true };
  }

  const now = new Date();

  // 1. Platform Settings
  await PlatformSetting.insertMany([
    { key: 'commission_rate_percent', value: 15, category: 'COMMISSION', description: 'First-month rent marketplace commission %' },
    { key: 'commission_trigger', value: 'RESIDENT_CHECKED_IN', category: 'COMMISSION', description: 'Event triggering commission accrual' },
    { key: 'commission_recurring_exempt', value: true, category: 'COMMISSION', description: 'Exempt recurring monthly rent from marketplace commission' },
    { key: 'booking_hold_minutes', value: 15, category: 'BOOKING', description: 'Temporary inventory hold duration in minutes' },
    { key: 'allow_owner_contact_before_booking', value: false, category: 'PRIVACY', description: 'Mask owner phone until booking confirmation' },
    { key: 'new_user_offer_paise', value: 100000, category: 'GENERAL', description: 'First-booking promo cap in paise' },
  ]);

  // 2. Categories, Amenities, Locations
  await Category.insertMany([
    { code: 'HOSTEL', name: 'Hostels', slug: 'hostels', description: 'Shared student & backpacker hostels', icon: 'BedDouble', accentColor: '#3B82F6', displayOrder: 1 },
    { code: 'PG', name: 'PGs', slug: 'pgs', description: 'Paying guest stays with home-style meals', icon: 'Building2', accentColor: '#19B84B', displayOrder: 2 },
    { code: 'CO_LIVING', name: 'Co-Living', slug: 'co-living', description: 'Modern managed co-living spaces', icon: 'Users', accentColor: '#007F80', displayOrder: 3 },
    { code: 'LONG_STAY', name: 'Long Stay', slug: 'long-stay', description: 'Monthly & semester flexible stays', icon: 'CalendarClock', accentColor: '#059669', displayOrder: 4 },
  ]);

  const amenities = await Amenity.insertMany([
    { code: 'WIFI', name: 'High-Speed Wi-Fi', icon: 'Wifi', category: 'ESSENTIAL', displayOrder: 1 },
    { code: 'FOOD', name: 'Nutritious Food', icon: 'Utensils', category: 'FOOD', displayOrder: 2 },
    { code: 'CCTV', name: '24/7 CCTV', icon: 'Cctv', category: 'SAFETY', displayOrder: 3 },
    { code: 'LAUNDRY', name: 'Laundry Service', icon: 'WashingMachine', category: 'LIFESTYLE', displayOrder: 4 },
    { code: 'AC', name: 'Air Conditioning', icon: 'Wind', category: 'ESSENTIAL', displayOrder: 5 },
    { code: 'PARKING', name: 'Two-Wheeler Parking', icon: 'Car', category: 'LIFESTYLE', displayOrder: 6 },
    { code: 'HOUSEKEEPING', name: 'Daily Housekeeping', icon: 'Sparkles', category: 'ESSENTIAL', displayOrder: 7 },
    { code: 'BIOMETRIC', name: 'Biometric Access', icon: 'ShieldCheck', category: 'SAFETY', displayOrder: 8 },
  ]);

  await Location.insertMany([
    {
      city: 'Hyderabad',
      state: 'Telangana',
      slug: 'hyderabad',
      isPopular: true,
      displayOrder: 1,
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
      displayOrder: 2,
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
      displayOrder: 3,
      coordinates: { type: 'Point', coordinates: [73.9143, 18.5679] },
      localities: [{ name: 'Hinjewadi', pincode: '411057', isPopular: true }],
    },
  ]);

  // 3. Subscription Plans
  const plans = await SubscriptionPlan.insertMany([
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
      name: 'Growth SaaS',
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
  ]);

  // 4. Users (Super Admin, Owners, Staff, Customers, Residents)
  const adminEmail = env.SUPER_ADMIN_EMAIL || 'superadmin@hostelzzz.in';
  const adminPassword = env.SUPER_ADMIN_PASSWORD || 'Hostelzzz@Admin2026';

  const [adminHash, ownerHash, customerHash, staffHash, demoCustHash] = await Promise.all([
    User.hashPassword(adminPassword),
    User.hashPassword('Owner@2026'),
    User.hashPassword('Resident@2026'),
    User.hashPassword('Staff@2026'),
    User.hashPassword('Customer@2026'),
  ]);

  const superAdmin = await User.create({
    fullName: 'Arjun Deshmukh',
    email: adminEmail,
    phone: '+91 90000 00001',
    passwordHash: adminHash,
    roles: [ROLES.SUPER_ADMIN],
    isEmailVerified: true,
    isPhoneVerified: true,
    isIdentityVerified: true,
    referralCode: 'HZADMIN01',
  });

  const ownerUser = await User.create({
    fullName: 'Vikram Reddy',
    email: 'owner@deccanstays.in',
    phone: '+91 98490 11223',
    passwordHash: ownerHash,
    roles: [ROLES.OWNER, ROLES.CUSTOMER],
    isEmailVerified: true,
    isPhoneVerified: true,
    isIdentityVerified: true,
    referralCode: 'HZOWN001',
  });

  const wardenUser = await User.create({
    fullName: 'Suresh Nair',
    email: 'warden@deccanstays.in',
    phone: '+91 98490 44556',
    passwordHash: staffHash,
    roles: [ROLES.WARDEN],
    isEmailVerified: true,
    referralCode: 'HZSTF001',
  });

  const raviUser = await User.create({
    fullName: 'Ravi Kumar',
    email: 'ravi.kumar@gmail.com',
    phone: '+91 98765 43210',
    passwordHash: customerHash,
    roles: [ROLES.CUSTOMER, ROLES.RESIDENT],
    isEmailVerified: true,
    isPhoneVerified: true,
    isIdentityVerified: true,
    gender: 'MALE',
    preferredCity: 'Hyderabad',
    avatarUrl: '/images/avatar-ravi.jpg',
    savedAddresses: [
      { label: 'Hometown', line1: '14-2-88 Jubilee Colony', city: 'Warangal', state: 'Telangana', pincode: '506002', isDefault: true },
    ],
    referralCode: 'RAVI2026',
  });

  const priyaUser = await User.create({
    fullName: 'Priya Sharma',
    email: 'priya.sharma@gmail.com',
    phone: '+91 98765 98765',
    passwordHash: customerHash,
    roles: [ROLES.CUSTOMER, ROLES.RESIDENT],
    isEmailVerified: true,
    isPhoneVerified: true,
    gender: 'FEMALE',
    preferredCity: 'Hyderabad',
    referralCode: 'PRIYA2026',
  });

  // Dedicated Customer-only account for marketplace browsing & booking testing
  await User.create({
    fullName: 'Aarav Mehta',
    email: 'customer@hostelzzz.in',
    phone: '+91 98765 00112',
    passwordHash: demoCustHash,
    roles: [ROLES.CUSTOMER],
    isEmailVerified: true,
    isPhoneVerified: true,
    gender: 'MALE',
    preferredCity: 'Hyderabad',
    referralCode: 'AARAV2026',
  });

  // 5. Organization, Membership, Subscription, Brands
  const org = await Organization.create({
    name: 'Deccan Hospitality Group',
    slug: 'deccan-hospitality-group',
    legalName: 'Deccan Hospitality Spaces Pvt Ltd',
    ownerUser: ownerUser._id,
    contactEmail: ownerUser.email,
    contactPhone: ownerUser.phone,
    gstNumber: '36AABCD1234E1Z5',
    address: { line1: 'Plot 42, Cyber Towers Road', city: 'Hyderabad', state: 'Telangana', pincode: '500081' },
    verificationStatus: 'VERIFIED',
  });

  await OrganizationMembership.create([
    { organization: org._id, user: ownerUser._id, role: ROLES.OWNER, allProperties: true, status: 'ACTIVE' },
    { organization: org._id, user: wardenUser._id, role: ROLES.WARDEN, allProperties: true, status: 'ACTIVE' },
  ]);

  const growthPlan = plans[1];
  const sub = await Subscription.create({
    organization: org._id,
    plan: growthPlan._id,
    billingCycle: 'ANNUAL',
    pricePaise: growthPlan.billingCycles.annualPaise,
    status: 'ACTIVE',
    currentPeriodStart: new Date(now.getFullYear(), now.getMonth() - 1, 1),
    currentPeriodEnd: new Date(now.getFullYear() + 1, now.getMonth() - 1, 1),
    graceEndsAt: new Date(now.getFullYear() + 1, now.getMonth() - 1, 11),
  });

  await SubscriptionInvoice.create({
    invoiceNumber: 'SUB-2026-0001',
    organization: org._id,
    subscription: sub._id,
    plan: growthPlan._id,
    billingCycle: 'ANNUAL',
    amountPaise: growthPlan.billingCycles.annualPaise,
    taxPaise: Math.round(growthPlan.billingCycles.annualPaise * 0.18),
    totalAmountPaise: Math.round(growthPlan.billingCycles.annualPaise * 1.18),
    status: 'PAID',
    dueDate: new Date(now.getFullYear(), now.getMonth() - 1, 5),
    paidAt: new Date(now.getFullYear(), now.getMonth() - 1, 2),
  });

  const brandLakeview = await Brand.create({
    organization: org._id,
    name: 'Lakeview Stays',
    slug: 'lakeview-stays',
    tagline: 'Bright student & tech-professional hostels',
  });

  const brandCoLive = await Brand.create({
    organization: org._id,
    name: 'StayBuddy & CoLive',
    slug: 'staybuddy-colive',
    tagline: 'Comfort PGs & Managed Co-Living Residences',
  });

  // 6. Properties (Matching the reference screenshots cleanly!)
  const propSpecs = [
    {
      brand: brandLakeview._id,
      name: 'Lakeview Hostel',
      slug: 'lakeview-hostel-kondapur',
      propertyType: 'HOSTEL',
      genderEligibility: 'UNISEX',
      sharingTypes: ['DOUBLE', 'TRIPLE'],
      tagline: 'Sunlit modern rooms minutes from Kondapur Tech Corridor',
      description: 'Lakeview Hostel is a verified demonstration residence offering spacious twin & triple-sharing rooms, high-speed fiber Wi-Fi, freshly prepared daily meals, laundry, and 24/7 biometric security.',
      city: 'Hyderabad',
      locality: 'Kondapur',
      addressLine: 'Plot 18, Botanical Garden Road, Kondapur, Hyderabad',
      pincode: '500084',
      landmark: 'Near AMB Cinemas & Kondapur X Roads',
      coordinates: [78.3619, 17.4622],
      images: [
        { url: '/images/room-lakeview.jpg', caption: 'Bright Twin Room at Lakeview Hostel', isPrimary: true },
        { url: '/images/building-hero.jpg', caption: 'Lakeview Hostel Exterior', isPrimary: false },
      ],
      hasFood: true,
      hasWifi: true,
      hasAc: true,
      hasLaundry: true,
      hasCctv: true,
      hasParking: true,
      hasAttachedBath: true,
      startingRentPaise: 750000,
      securityDepositPaise: 750000,
      bookingAdvancePaise: 250000,
      ratingAvg: 4.7,
      reviewsCount: 480,
      isVerified: true,
      verificationStatus: 'APPROVED',
      isPublished: true,
      isFeatured: true,
      roomPrefix: 'R-1',
      bedPrefix: 'B-2',
    },
    {
      brand: brandCoLive._id,
      name: 'StayBuddy PG',
      slug: 'staybuddy-pg-hitech-city',
      propertyType: 'PG',
      genderEligibility: 'UNISEX',
      sharingTypes: ['SINGLE', 'DOUBLE'],
      tagline: 'Warm home-style PG near Cyber Towers & Mindspace',
      description: 'StayBuddy PG features hygienic rooms, nutritious South & North Indian meals, regular housekeeping, and zero-brokerage digital move-in.',
      city: 'Hyderabad',
      locality: 'Hitech City',
      addressLine: 'Lane 4, Shilpa Layout, Hitech City, Hyderabad',
      pincode: '500081',
      landmark: '400m from Hitech City Metro',
      coordinates: [78.3802, 17.4435],
      images: [
        { url: '/images/room-staybuddy.jpg', caption: 'StayBuddy PG Twin Room', isPrimary: true },
        { url: '/images/room-mystay.jpg', caption: 'Private Study Corner', isPrimary: false },
      ],
      hasFood: true,
      hasWifi: true,
      hasAc: true,
      hasLaundry: true,
      hasCctv: true,
      hasParking: true,
      hasAttachedBath: true,
      startingRentPaise: 900000,
      securityDepositPaise: 900000,
      bookingAdvancePaise: 300000,
      ratingAvg: 4.5,
      reviewsCount: 260,
      isVerified: true,
      verificationStatus: 'APPROVED',
      isPublished: true,
      isFeatured: true,
      roomPrefix: 'R-1',
      bedPrefix: 'A-1',
    },
    {
      brand: brandCoLive._id,
      name: 'CoLive Heights',
      slug: 'colive-heights-madhapur',
      propertyType: 'CO_LIVING',
      genderEligibility: 'UNISEX',
      sharingTypes: ['SINGLE', 'DOUBLE'],
      tagline: 'Designer community lounges & private studio suites',
      description: 'CoLive Heights brings flexible managed co-living with coworking desks, community events, laundry, and furnished lounges in Madhapur.',
      city: 'Hyderabad',
      locality: 'Madhapur',
      addressLine: 'Road No. 36, Ayyappa Society, Madhapur, Hyderabad',
      pincode: '500081',
      landmark: 'Near Durgam Cheruvu Metro',
      coordinates: [78.3915, 17.4483],
      images: [
        { url: '/images/room-colive.jpg', caption: 'CoLive Heights Lounge & Studio', isPrimary: true },
        { url: '/images/building-hero.jpg', caption: 'Building Facade', isPrimary: false },
      ],
      hasFood: true,
      hasWifi: true,
      hasAc: true,
      hasLaundry: true,
      hasCctv: true,
      hasParking: true,
      hasAttachedBath: true,
      startingRentPaise: 1200000,
      securityDepositPaise: 1200000,
      bookingAdvancePaise: 400000,
      ratingAvg: 4.6,
      reviewsCount: 198,
      isVerified: true,
      verificationStatus: 'APPROVED',
      isPublished: true,
      isFeatured: true,
      roomPrefix: 'R-3',
      bedPrefix: 'C-3',
    },
    {
      brand: brandLakeview._id,
      name: 'Urban Nest PG',
      slug: 'urban-nest-pg-gachibowli',
      propertyType: 'LONG_STAY',
      genderEligibility: 'BOYS',
      sharingTypes: ['DOUBLE', 'TRIPLE'],
      tagline: 'Quiet long-stay residence next to DLF Cyber City',
      description: 'Urban Nest PG specializes in quiet 3+ month long stays for IT professionals and postgrads around Gachibowli Financial District.',
      city: 'Hyderabad',
      locality: 'Gachibowli',
      addressLine: 'Indira Nagar, Gachibowli, Hyderabad',
      pincode: '500032',
      landmark: 'Opposite DLF Gate 2',
      coordinates: [78.3489, 17.4401],
      images: [
        { url: '/images/room-mystay.jpg', caption: 'Urban Nest Long Stay Room', isPrimary: true },
      ],
      hasFood: true,
      hasWifi: true,
      hasAc: false,
      hasLaundry: true,
      hasCctv: true,
      hasParking: false,
      hasAttachedBath: true,
      startingRentPaise: 850000,
      securityDepositPaise: 850000,
      bookingAdvancePaise: 250000,
      ratingAvg: 4.4,
      reviewsCount: 112,
      isVerified: true,
      verificationStatus: 'APPROVED',
      isPublished: true,
      isFeatured: false,
      roomPrefix: 'R-2',
      bedPrefix: 'D-2',
    },
  ];

  const createdProperties = [];
  const propertyInventoryMap = new Map();

  for (const spec of propSpecs) {
    const prop = await Property.create({
      organization: org._id,
      brand: spec.brand,
      name: spec.name,
      slug: spec.slug,
      propertyType: spec.propertyType,
      genderEligibility: spec.genderEligibility,
      sharingTypes: spec.sharingTypes,
      tagline: spec.tagline,
      description: spec.description,
      city: spec.city,
      locality: spec.locality,
      addressLine: spec.addressLine,
      pincode: spec.pincode,
      landmark: spec.landmark,
      location: { type: 'Point', coordinates: spec.coordinates },
      images: spec.images,
      amenities: amenities.map((a) => a._id),
      amenityCodes: amenities.map((a) => a.code),
      hasFood: spec.hasFood,
      foodDetails: {
        includedInRent: true,
        mealTypes: ['BREAKFAST', 'LUNCH', 'SNACKS', 'DINNER'],
        vegAndNonVeg: true,
        description: 'Freshly cooked hygienic meals served daily in the dining lounge.',
      },
      hasWifi: spec.hasWifi,
      wifiDetails: { networkName: `${spec.name.replace(/\s+/g, '')}_5G`, password: 'Hostelzzz@Wifi2026', speedMbps: 200 },
      hasAc: spec.hasAc,
      hasLaundry: spec.hasLaundry,
      hasCctv: spec.hasCctv,
      hasParking: spec.hasParking,
      hasAttachedBath: spec.hasAttachedBath,
      startingRentPaise: spec.startingRentPaise,
      securityDepositPaise: spec.securityDepositPaise,
      bookingAdvancePaise: spec.bookingAdvancePaise,
      bookingPaymentPolicy: 'ADVANCE_ONLY',
      noticePeriodDays: 30,
      houseRules: [
        'Biometric entry 24/7; quiet hours 10:30 PM – 6:00 AM',
        'Visitors permitted in common lounge between 9:00 AM and 8:00 PM',
        'No smoking or alcohol inside premises',
      ],
      securityFeatures: ['24/7 CCTV', 'Biometric Access', 'On-site Warden'],
      emergencyContacts: [
        { label: 'Property Warden', name: 'Suresh Nair', phone: '+91 98490 44556' },
        { label: '24/7 Helpdesk', name: 'Hostelzzz Care', phone: '+91 40 4800 9900' },
      ],
      isVerified: spec.isVerified,
      verificationStatus: spec.verificationStatus,
      isPublished: spec.isPublished,
      isFeatured: spec.isFeatured,
      isDemoListing: true,
      reviewsEnabled: true,
      ratingAvg: spec.ratingAvg,
      reviewsCount: spec.reviewsCount,
      contactPhoneMasked: '+91 98490 XXXXX',
      contactPhonePrivate: '+91 98490 11223',
    });

    await PropertyPolicy.create({
      organization: org._id,
      property: prop._id,
    });

    const building = await Building.create({
      organization: org._id,
      property: prop._id,
      name: 'Main Block',
      code: 'BLK-A',
      totalFloors: 3,
    });

    const [floor1, floor2] = await Floor.create([
      { organization: org._id, property: prop._id, building: building._id, floorNumber: 1, label: '1st Floor' },
      { organization: org._id, property: prop._id, building: building._id, floorNumber: 2, label: '2nd Floor' },
    ]);

    const room1 = await Room.create({
      organization: org._id,
      property: prop._id,
      building: building._id,
      floor: floor2._id,
      roomNumber: `${spec.roomPrefix}02`,
      sharingType: 'DOUBLE',
      capacity: 2,
      baseRentPaise: spec.startingRentPaise,
      depositPaise: spec.securityDepositPaise,
      isAc: spec.hasAc,
      hasAttachedBath: true,
    });

    const room2 = await Room.create({
      organization: org._id,
      property: prop._id,
      building: building._id,
      floor: floor1._id,
      roomNumber: `${spec.roomPrefix}01`,
      sharingType: 'SINGLE',
      capacity: 2,
      baseRentPaise: spec.startingRentPaise + 250000,
      depositPaise: spec.securityDepositPaise,
      isAc: true,
      hasAttachedBath: true,
    });

    const beds = await Bed.insertMany([
      {
        organization: org._id,
        property: prop._id,
        building: building._id,
        floor: floor2._id,
        room: room1._id,
        bedNumber: `${spec.bedPrefix}04`,
        bedLabel: 'Window Bed',
        monthlyRentPaise: spec.startingRentPaise,
        depositPaise: spec.securityDepositPaise,
        status: BED_STATUS.AVAILABLE,
        position: { row: 0, col: 0, isWindowSide: true, bunkPosition: 'SINGLE' },
      },
      {
        organization: org._id,
        property: prop._id,
        building: building._id,
        floor: floor2._id,
        room: room1._id,
        bedNumber: `${spec.bedPrefix}05`,
        bedLabel: 'Aisle Bed',
        monthlyRentPaise: spec.startingRentPaise,
        depositPaise: spec.securityDepositPaise,
        status: BED_STATUS.AVAILABLE,
        position: { row: 0, col: 1, isWindowSide: false, bunkPosition: 'SINGLE' },
      },
      {
        organization: org._id,
        property: prop._id,
        building: building._id,
        floor: floor1._id,
        room: room2._id,
        bedNumber: `${spec.bedPrefix}01`,
        bedLabel: 'Studio Bed 1',
        monthlyRentPaise: spec.startingRentPaise + 250000,
        depositPaise: spec.securityDepositPaise,
        status: BED_STATUS.AVAILABLE,
        position: { row: 0, col: 0, isWindowSide: true, bunkPosition: 'SINGLE' },
      },
      {
        organization: org._id,
        property: prop._id,
        building: building._id,
        floor: floor1._id,
        room: room2._id,
        bedNumber: `${spec.bedPrefix}02`,
        bedLabel: 'Studio Bed 2',
        monthlyRentPaise: spec.startingRentPaise + 250000,
        depositPaise: spec.securityDepositPaise,
        status: BED_STATUS.AVAILABLE,
        position: { row: 0, col: 1, isWindowSide: false, bunkPosition: 'SINGLE' },
      },
    ]);

    await syncPropertyBedCounts(prop._id);
    createdProperties.push(prop);
    propertyInventoryMap.set(prop.name, { prop, building, floors: [floor1, floor2], rooms: [room1, room2], beds });
  }

  // 7. Create Active Stay, Bookings, Invoices & History for Ravi Kumar (matching Reference Images 4 & 6!)
  const lakeview = propertyInventoryMap.get('Lakeview Hostel');
  const stayBuddy = propertyInventoryMap.get('StayBuddy PG');
  const coLive = propertyInventoryMap.get('CoLive Heights');
  const urbanNest = propertyInventoryMap.get('Urban Nest PG');

  const raviResident = await Resident.create({
    organization: org._id,
    property: lakeview.prop._id,
    user: raviUser._id,
    residentCode: 'RES-RAVI-01',
    fullName: raviUser.fullName,
    email: raviUser.email,
    phone: raviUser.phone,
    gender: 'MALE',
    occupation: 'Software Engineer',
    organizationOrCollege: 'Cyber Towers Tech Park',
    emergencyContact: { name: 'Ramesh Kumar', relation: 'Father', phone: '+91 98480 11220' },
    kycStatus: 'VERIFIED',
    inviteStatus: 'ACTIVATED',
    status: 'ACTIVE',
  });

  // Ongoing Stay at Lakeview Hostel (Bed B-204, Room R-102, 10 Dec 2026 - 10 Jan 2027)
  const ongoingBooking = await Booking.create({
    bookingNumber: 'BKG-2026-1001',
    organization: org._id,
    property: lakeview.prop._id,
    building: lakeview.building._id,
    floor: lakeview.floors[1]._id,
    room: lakeview.rooms[0]._id,
    bed: lakeview.beds[0]._id, // B-204
    customer: raviUser._id,
    source: 'MARKETPLACE',
    idempotencyKey: 'SEED-BKG-1001',
    moveInDate: new Date('2026-12-10T00:00:00.000Z'),
    intendedStayMonths: 1,
    residentDetails: { fullName: raviUser.fullName, email: raviUser.email, phone: raviUser.phone },
    pricing: {
      monthlyRentPaise: 750000,
      securityDepositPaise: 750000,
      bookingAdvancePaise: 250000,
      payableNowPaise: 250000,
      paidPaise: 250000,
    },
    status: BOOKING_STATUS.CHECKED_IN,
    paymentStatus: PAYMENT_STATUS.PAID,
    checkedInAt: new Date('2026-12-10T06:00:00.000Z'),
    termsAcceptedAt: new Date('2026-12-08T10:00:00.000Z'),
  });

  const activeStay = await Stay.create({
    stayNumber: 'STY-2026-1001',
    organization: org._id,
    property: lakeview.prop._id,
    building: lakeview.building._id,
    floor: lakeview.floors[1]._id,
    room: lakeview.rooms[0]._id,
    bed: lakeview.beds[0]._id,
    resident: raviResident._id,
    user: raviUser._id,
    booking: ongoingBooking._id,
    checkInDate: new Date('2026-12-10T00:00:00.000Z'),
    expectedCheckoutDate: new Date('2027-01-10T00:00:00.000Z'),
    monthlyRentPaise: 750000,
    securityDepositPaise: 750000,
    outstandingDuesPaise: 750000,
    status: 'ACTIVE',
    activatedBy: ownerUser._id,
  });

  await Bed.findByIdAndUpdate(lakeview.beds[0]._id, {
    $set: { status: BED_STATUS.OCCUPIED, currentResident: raviResident._id, currentBooking: ongoingBooking._id },
  });

  await BedAllocation.create({
    organization: org._id,
    property: lakeview.prop._id,
    room: lakeview.rooms[0]._id,
    bed: lakeview.beds[0]._id,
    resident: raviResident._id,
    stay: activeStay._id,
    booking: ongoingBooking._id,
    startDate: new Date('2026-12-10T00:00:00.000Z'),
    status: 'ACTIVE',
    allocatedBy: ownerUser._id,
  });

  await Deposit.create({
    organization: org._id,
    property: lakeview.prop._id,
    stay: activeStay._id,
    resident: raviResident._id,
    user: raviUser._id,
    amountHeldPaise: 750000,
    status: 'HELD',
  });

  // Upcoming booking 1: StayBuddy PG (Confirmed)
  const upcomingBkg1 = await Booking.create({
    bookingNumber: 'BKG-2026-1002',
    organization: org._id,
    property: stayBuddy.prop._id,
    building: stayBuddy.building._id,
    floor: stayBuddy.floors[0]._id,
    room: stayBuddy.rooms[1]._id,
    bed: stayBuddy.beds[2]._id, // A-101
    customer: raviUser._id,
    source: 'MARKETPLACE',
    idempotencyKey: 'SEED-BKG-1002',
    moveInDate: new Date('2026-12-20T00:00:00.000Z'),
    intendedStayMonths: 2,
    residentDetails: { fullName: raviUser.fullName, email: raviUser.email, phone: raviUser.phone },
    pricing: {
      monthlyRentPaise: 900000,
      securityDepositPaise: 900000,
      bookingAdvancePaise: 300000,
      payableNowPaise: 300000,
      paidPaise: 300000,
    },
    status: BOOKING_STATUS.CONFIRMED,
    paymentStatus: PAYMENT_STATUS.PAID,
    termsAcceptedAt: new Date(),
  });
  await Bed.findByIdAndUpdate(stayBuddy.beds[2]._id, {
    $set: { status: BED_STATUS.CONFIRMED, currentBooking: upcomingBkg1._id },
  });

  // Upcoming booking 2: CoLive Heights (Approved)
  const upcomingBkg2 = await Booking.create({
    bookingNumber: 'BKG-2026-1003',
    organization: org._id,
    property: coLive.prop._id,
    building: coLive.building._id,
    floor: coLive.floors[0]._id,
    room: coLive.rooms[1]._id,
    bed: coLive.beds[2]._id, // C-301
    customer: raviUser._id,
    source: 'MARKETPLACE',
    idempotencyKey: 'SEED-BKG-1003',
    moveInDate: new Date('2026-12-28T00:00:00.000Z'),
    intendedStayMonths: 3,
    residentDetails: { fullName: raviUser.fullName, email: raviUser.email, phone: raviUser.phone },
    pricing: {
      monthlyRentPaise: 1200000,
      securityDepositPaise: 1200000,
      bookingAdvancePaise: 400000,
      payableNowPaise: 400000,
      paidPaise: 0,
    },
    status: BOOKING_STATUS.APPROVED,
    paymentStatus: PAYMENT_STATUS.UNPAID,
    termsAcceptedAt: new Date(),
  });
  await Bed.findByIdAndUpdate(coLive.beds[2]._id, {
    $set: { status: BED_STATUS.HELD, currentBooking: upcomingBkg2._id, holdExpiresAt: new Date(Date.now() + 24 * 3600 * 1000) },
  });

  // Completed booking & stay: Urban Nest PG / StayBuddy PG (01 Aug - 30 Nov 2026)
  const completedBooking = await Booking.create({
    bookingNumber: 'BKG-2026-0801',
    organization: org._id,
    property: urbanNest.prop._id,
    building: urbanNest.building._id,
    floor: urbanNest.floors[1]._id,
    room: urbanNest.rooms[0]._id,
    bed: urbanNest.beds[0]._id,
    customer: raviUser._id,
    source: 'MARKETPLACE',
    idempotencyKey: 'SEED-BKG-0801',
    moveInDate: new Date('2026-08-01T00:00:00.000Z'),
    intendedStayMonths: 4,
    residentDetails: { fullName: raviUser.fullName, email: raviUser.email, phone: raviUser.phone },
    pricing: {
      monthlyRentPaise: 850000,
      securityDepositPaise: 850000,
      bookingAdvancePaise: 250000,
      payableNowPaise: 250000,
      paidPaise: 250000,
    },
    status: BOOKING_STATUS.COMPLETED,
    paymentStatus: PAYMENT_STATUS.PAID,
    checkedInAt: new Date('2026-08-01T00:00:00.000Z'),
    completedAt: new Date('2026-11-30T00:00:00.000Z'),
    termsAcceptedAt: new Date('2026-07-28T00:00:00.000Z'),
  });

  await Stay.create({
    stayNumber: 'STY-2026-0801',
    organization: org._id,
    property: stayBuddy.prop._id,
    building: stayBuddy.building._id,
    floor: stayBuddy.floors[1]._id,
    room: stayBuddy.rooms[0]._id,
    bed: stayBuddy.beds[1]._id,
    resident: raviResident._id,
    user: raviUser._id,
    booking: completedBooking._id,
    checkInDate: new Date('2026-08-01T00:00:00.000Z'),
    expectedCheckoutDate: new Date('2026-11-30T00:00:00.000Z'),
    actualCheckoutDate: new Date('2026-11-30T00:00:00.000Z'),
    monthlyRentPaise: 900000,
    securityDepositPaise: 900000,
    outstandingDuesPaise: 0,
    status: 'COMPLETED',
    activatedBy: ownerUser._id,
  });

  // Also check-in Priya Sharma so Community Messaging has an active peer at Lakeview Hostel!
  const priyaRes = await Resident.create({
    organization: org._id,
    property: lakeview.prop._id,
    user: priyaUser._id,
    residentCode: 'RES-PRIYA-02',
    fullName: priyaUser.fullName,
    email: priyaUser.email,
    phone: priyaUser.phone,
    status: 'ACTIVE',
    inviteStatus: 'ACTIVATED',
  });
  await Stay.create({
    stayNumber: 'STY-2026-1002',
    organization: org._id,
    property: lakeview.prop._id,
    building: lakeview.building._id,
    floor: lakeview.floors[1]._id,
    room: lakeview.rooms[0]._id,
    bed: lakeview.beds[1]._id, // B-205
    resident: priyaRes._id,
    user: priyaUser._id,
    checkInDate: new Date('2026-12-05T00:00:00.000Z'),
    expectedCheckoutDate: new Date('2027-03-05T00:00:00.000Z'),
    monthlyRentPaise: 750000,
    securityDepositPaise: 750000,
    status: 'ACTIVE',
    activatedBy: ownerUser._id,
  });
  await Bed.findByIdAndUpdate(lakeview.beds[1]._id, {
    $set: { status: BED_STATUS.OCCUPIED, currentResident: priyaRes._id },
  });

  // Sync bed counts across all properties
  for (const prop of createdProperties) {
    await syncPropertyBedCounts(prop._id);
  }

  // 8. Rent Invoices, Payments, Receipts, Expenses, Commissions
  const invPaid = await RentInvoice.create({
    invoiceNumber: 'INV-2026-1101',
    organization: org._id,
    property: stayBuddy.prop._id,
    stay: activeStay._id,
    resident: raviResident._id,
    user: raviUser._id,
    billingMonth: '2026-11',
    dueDate: new Date('2026-11-05T00:00:00.000Z'),
    lineItems: [{ label: 'Monthly Rent (Nov 2026)', type: 'RENT', amountPaise: 900000 }],
    rentAmountPaise: 900000,
    totalAmountPaise: 900000,
    paidAmountPaise: 900000,
    balanceAmountPaise: 0,
    status: PAYMENT_STATUS.PAID,
  });

  await RentInvoice.create({
    invoiceNumber: 'INV-2026-1201',
    organization: org._id,
    property: lakeview.prop._id,
    stay: activeStay._id,
    resident: raviResident._id,
    user: raviUser._id,
    billingMonth: '2026-12',
    dueDate: new Date('2026-12-15T00:00:00.000Z'),
    lineItems: [{ label: 'Monthly Rent (Dec 2026)', type: 'RENT', amountPaise: 750000 }],
    rentAmountPaise: 750000,
    totalAmountPaise: 750000,
    paidAmountPaise: 0,
    balanceAmountPaise: 750000,
    status: 'ISSUED',
  });

  const paidPayment = await Payment.create({
    paymentReference: 'PAY-2026-9001',
    organization: org._id,
    property: lakeview.prop._id,
    user: raviUser._id,
    resident: raviResident._id,
    booking: ongoingBooking._id,
    purpose: 'BOOKING_ADVANCE',
    channel: 'OFFLINE',
    method: 'UPI',
    amountPaise: 250000,
    status: PAYMENT_STATUS.PAID,
    offlineReference: 'UPI-634489120045',
    recordedBy: ownerUser._id,
    paidAt: new Date('2026-12-08T10:15:00.000Z'),
  });

  await Receipt.create({
    receiptNumber: 'RCPT-2026-9001',
    organization: org._id,
    property: lakeview.prop._id,
    payment: paidPayment._id,
    user: raviUser._id,
    amountPaise: 250000,
    issuedAt: paidPayment.paidAt,
    breakdown: { purpose: 'BOOKING_ADVANCE', method: 'UPI' },
  });

  await Commission.create({
    commissionNumber: 'COM-2026-1001',
    organization: org._id,
    property: lakeview.prop._id,
    booking: ongoingBooking._id,
    stay: activeStay._id,
    attributionSource: 'MARKETPLACE',
    commissionTrigger: 'RESIDENT_CHECKED_IN',
    baseAmountPaise: 750000,
    commissionRatePercent: 15,
    commissionAmountPaise: 112500,
    netCommissionPaise: 112500,
    isRecurringRentExempt: true,
    status: 'PENDING',
  });

  await Expense.insertMany([
    {
      organization: org._id,
      property: lakeview.prop._id,
      category: 'Food',
      title: 'Weekly Kitchen Groceries & Fresh Produce',
      amountPaise: 420000,
      expenseDate: now,
      paymentMethod: 'UPI',
      vendorName: 'Hyderabad Fresh Mart',
      recordedBy: ownerUser._id,
    },
    {
      organization: org._id,
      property: lakeview.prop._id,
      category: 'Electricity',
      title: 'TSSPDCL Commercial Electricity Bill',
      amountPaise: 185000,
      expenseDate: now,
      paymentMethod: 'BANK_TRANSFER',
      recordedBy: ownerUser._id,
    },
  ]);

  // 9. Food Menus (Today & Tomorrow)
  const todayStr = now.toISOString().slice(0, 10);
  const tomorrowStr = new Date(now.getTime() + 24 * 3600 * 1000).toISOString().slice(0, 10);
  const futureCutoff = new Date(now.getTime() + 18 * 3600 * 1000);

  const menuDefs = [
    { date: todayStr, mealType: 'BREAKFAST', items: ['Idli & Sambar', 'Masala Dosa', 'Coconut Chutney', 'Filter Coffee'], startTime: '07:30', endTime: '09:30' },
    { date: todayStr, mealType: 'LUNCH', items: ['Steamed Rice', 'Dal Tadka', 'Paneer Butter Masala', 'Roti', 'Curd'], startTime: '12:30', endTime: '14:30' },
    { date: todayStr, mealType: 'SNACKS', items: ['Mirchi Bajji', 'Masala Chai'], startTime: '17:00', endTime: '18:00' },
    { date: todayStr, mealType: 'DINNER', items: ['Phulka Roti', 'Veg Pulao', 'Chana Masala', 'Gulab Jamun'], startTime: '20:00', endTime: '22:00' },
    { date: tomorrowStr, mealType: 'BREAKFAST', items: ['Poha', 'Aloo Paratha', 'Curd', 'Tea'], startTime: '07:30', endTime: '09:30' },
    { date: tomorrowStr, mealType: 'LUNCH', items: ['Jeera Rice', 'Rajma Masala', 'Bhindi Fry', 'Buttermilk'], startTime: '12:30', endTime: '14:30' },
  ];

  for (const m of menuDefs) {
    const menu = await FoodMenu.create({
      organization: org._id,
      property: lakeview.prop._id,
      date: m.date,
      mealType: m.mealType,
      items: m.items,
      startTime: m.startTime,
      endTime: m.endTime,
      rsvpCutoffAt: futureCutoff,
      gracePortions: 5,
      estimatedCostPerPortionPaise: 5500,
      createdBy: ownerUser._id,
    });
    await MealRSVP.create({
      organization: org._id,
      property: lakeview.prop._id,
      foodMenu: menu._id,
      stay: activeStay._id,
      resident: raviResident._id,
      user: raviUser._id,
      date: m.date,
      mealType: m.mealType,
      response: 'YES',
    });
    await MealProduction.create({
      organization: org._id,
      property: lakeview.prop._id,
      foodMenu: menu._id,
      date: m.date,
      mealType: m.mealType,
      yesCount: 1,
      nonRespondingCount: 1,
      gracePortions: 5,
      plannedServings: 6,
      preparedPortions: 6,
      servedPortions: 5,
      wastedPortions: 1,
    });
  }

  // 10. Complaints, Service Requests, Announcements, Staff, Offers, Banners, Reviews, Notifications, Community
  await Complaint.create({
    ticketNumber: 'CMP-2026-0412',
    organization: org._id,
    property: lakeview.prop._id,
    stay: activeStay._id,
    resident: raviResident._id,
    user: raviUser._id,
    room: lakeview.rooms[0]._id,
    bed: lakeview.beds[0]._id,
    category: 'Wi-Fi',
    priority: 'MEDIUM',
    title: 'Router signal fluctuation near 2nd floor corner',
    description: 'Download speed drops during evening video calls in R-102.',
    status: 'IN_PROGRESS',
    assignedTo: wardenUser._id,
  });

  await ServiceRequest.create({
    requestNumber: 'SRV-2026-0110',
    organization: org._id,
    property: lakeview.prop._id,
    stay: activeStay._id,
    resident: raviResident._id,
    user: raviUser._id,
    serviceType: 'LAUNDRY',
    title: 'Weekly wash & steam press pickup',
    notes: '1 bag outside B-204',
    preferredSlot: 'Morning 9 AM - 11 AM',
    status: 'SCHEDULED',
  });

  await Announcement.create({
    organization: org._id,
    property: lakeview.prop._id,
    title: 'Sunday Community Biryani Night & Rooftop Mixer',
    body: 'Join fellow residents at 8:00 PM on the 3rd-floor terrace dining hall. Please mark Dinner RSVP by 4 PM.',
    priority: 'IMPORTANT',
    audience: 'RESIDENTS',
    isPinned: true,
    createdBy: ownerUser._id,
  });

  await Staff.create({
    organization: org._id,
    user: wardenUser._id,
    employeeCode: 'EMP-001',
    role: ROLES.WARDEN,
    assignedProperties: createdProperties.map((p) => p._id),
    monthlySalaryPaise: 2400000,
    shiftTiming: '08:00 AM - 08:00 PM',
  });

  const newOffer = await Offer.create({
    scope: 'PLATFORM',
    title: 'New User Offer',
    subtitle: 'Get up to ₹1,000 OFF on your first booking',
    badgeText: 'New',
    discountType: 'FLAT_PAISE',
    discountValue: 100000,
    maxDiscountPaise: 100000,
    newUsersOnly: true,
    validFrom: new Date(now.getFullYear(), 0, 1),
    validUntil: new Date(now.getFullYear() + 2, 11, 31),
    createdBy: superAdmin._id,
  });

  await Coupon.create({
    code: 'WELCOME1000',
    offer: newOffer._id,
    scope: 'PLATFORM',
    discountType: 'FLAT_PAISE',
    discountValue: 100000,
    maxDiscountPaise: 100000,
    minBookingAmountPaise: 200000,
    newUsersOnly: false,
    validFrom: new Date(now.getFullYear(), 0, 1),
    validUntil: new Date(now.getFullYear() + 2, 11, 31),
  });

  await Banner.insertMany([
    {
      placement: 'HOME_HERO',
      title: 'Find Your Next Stay with',
      highlightText: 'Hostelzzz',
      subtitle: 'Hostels • PGs • Co-Livings',
      ctaText: 'Explore Stays',
      ctaUrl: '/explore',
      imageUrl: '/images/room-lakeview.jpg',
      displayOrder: 1,
    },
    {
      placement: 'EXPLORE_HERO',
      title: 'Premium Stays for Students & Professionals',
      highlightText: '',
      subtitle: 'Zero brokerage • Verified beds • Instant online hold',
      ctaText: 'Book Now',
      ctaUrl: '/explore?verifiedOnly=true',
      imageUrl: '/images/room-lakeview.jpg',
      displayOrder: 1,
    },
  ]);

  await Review.create({
    organization: org._id,
    property: lakeview.prop._id,
    user: raviUser._id,
    stay: activeStay._id,
    booking: ongoingBooking._id,
    rating: 5,
    cleanliness: 5,
    food: 5,
    safety: 5,
    title: 'Clean rooms and super helpful warden',
    comment: 'Super fast Wi-Fi for remote work and freshly prepared breakfast every morning.',
  });

  await SavedProperty.create({
    user: raviUser._id,
    property: coLive.prop._id,
  });

  await Notification.insertMany([
    {
      user: raviUser._id,
      organization: org._id,
      property: lakeview.prop._id,
      type: 'RENT',
      title: 'December Rent Invoice Ready',
      message: 'Invoice INV-2026-1201 for ₹7,500 is due by 15 Dec 2026.',
      actionUrl: '/my-stay/payments',
      isRead: false,
    },
    {
      user: raviUser._id,
      organization: org._id,
      property: stayBuddy.prop._id,
      type: 'BOOKING',
      title: 'StayBuddy PG Booking Confirmed',
      message: 'Your upcoming Bed A-101 move-in on 20 Dec 2026 is confirmed.',
      actionUrl: '/bookings',
      isRead: false,
    },
    {
      user: raviUser._id,
      organization: org._id,
      property: coLive.prop._id,
      type: 'BOOKING',
      title: 'CoLive Heights Request Approved',
      message: 'Complete advance payment to lock Bed C-301 for 28 Dec 2026.',
      actionUrl: '/bookings',
      isRead: false,
    },
  ]);

  const groupConv = await Conversation.create({
    organization: org._id,
    property: lakeview.prop._id,
    type: 'PROPERTY_GROUP',
    title: 'Lakeview Hostel Residents Lounge',
    participants: [raviUser._id, priyaUser._id],
    lastMessagePreview: 'Welcome to Lakeview Hostel! Dinner starts at 8 PM.',
  });

  await Message.create({
    conversation: groupConv._id,
    property: lakeview.prop._id,
    sender: priyaUser._id,
    body: 'Welcome to Lakeview Hostel! Dinner starts at 8 PM.',
    readBy: [priyaUser._id],
  });

  // 1 pending verification property so Super Admin queue is realistic & interactive
  const pendingProp = await Property.create({
    organization: org._id,
    brand: brandLakeview._id,
    name: 'Banjara Executive Co-Live',
    slug: 'banjara-executive-colive',
    propertyType: 'CO_LIVING',
    genderEligibility: 'UNISEX',
    sharingTypes: ['SINGLE', 'DOUBLE'],
    city: 'Hyderabad',
    locality: 'Banjara Hills',
    addressLine: 'Road No. 12, Banjara Hills, Hyderabad',
    startingRentPaise: 1450000,
    securityDepositPaise: 1450000,
    isVerified: false,
    verificationStatus: 'PENDING',
    isPublished: false,
    isDemoListing: true,
    images: [{ url: '/images/room-colive.jpg', isPrimary: true }],
  });

  await PropertyVerification.create({
    organization: org._id,
    property: pendingProp._id,
    submittedBy: ownerUser._id,
    documents: [
      { docType: 'Trade License', url: '/images/building-hero.jpg', verified: false },
      { docType: 'Fire Safety NOC', url: '/images/building-hero.jpg', verified: false },
    ],
    notes: 'All municipal compliance certificates attached for Marketplace activation.',
    status: 'PENDING',
  });

  await ensureDemoCustomerBookings();

  logger.info('Hostelzzz development seed completed successfully');
  return { skipped: false };
}

export async function ensureDemoCustomerBookings() {
  if (env.NODE_ENV === 'production') return { skipped: true };

  let aaravUser = await User.findOne({ email: 'customer@hostelzzz.in' });
  if (!aaravUser) {
    const demoCustHash = await User.hashPassword('Customer@2026');
    aaravUser = await User.create({
      fullName: 'Aarav Mehta',
      email: 'customer@hostelzzz.in',
      phone: '+91 98765 00112',
      passwordHash: demoCustHash,
      roles: [ROLES.CUSTOMER],
      isEmailVerified: true,
      isPhoneVerified: true,
      gender: 'MALE',
      preferredCity: 'Hyderabad',
      referralCode: 'AARAV2026',
    });
  }

  const existingBookings = await Booking.countDocuments({ customer: aaravUser._id });
  if (existingBookings > 0) {
    return { skipped: true, reason: 'already_present' };
  }

  const [lakeviewProp, stayBuddyProp, coLiveProp, urbanNestProp, ownerUser] = await Promise.all([
    Property.findOne({ name: 'Lakeview Hostel' }).lean(),
    Property.findOne({ name: 'StayBuddy PG' }).lean(),
    Property.findOne({ name: 'CoLive Heights' }).lean(),
    Property.findOne({ name: 'Urban Nest PG' }).lean(),
    User.findOne({ roles: ROLES.OWNER }).lean(),
  ]);

  if (!lakeviewProp || !stayBuddyProp || !coLiveProp || !urbanNestProp || !ownerUser) {
    return { skipped: true, reason: 'missing_properties' };
  }

  const loadInv = async (prop) => {
    const [building, floors, rooms, beds] = await Promise.all([
      Building.findOne({ property: prop._id }).lean(),
      Floor.find({ property: prop._id }).sort({ floorNumber: 1 }).lean(),
      Room.find({ property: prop._id }).lean(),
      Bed.find({ property: prop._id }).lean(),
    ]);
    return { prop, building, floors, rooms, beds };
  };

  const [lv, sb, cl, un] = await Promise.all([
    loadInv(lakeviewProp),
    loadInv(stayBuddyProp),
    loadInv(coLiveProp),
    loadInv(urbanNestProp),
  ]);

  // Dedicated bed on Lakeview Hostel (R-102) so B-201 & B-202 stay AVAILABLE for tests
  const lvRoom = lv.rooms.find((r) => r.roomNumber === 'R-102') || lv.rooms[0];
  let lvBed = lv.beds.find((b) => b.bedNumber === 'B-206');
  if (!lvBed) {
    lvBed = await Bed.create({
      organization: lv.prop.organization,
      property: lv.prop._id,
      building: lv.building?._id,
      floor: lvRoom.floor || lv.floors[1]?._id || lv.floors[0]?._id,
      room: lvRoom._id,
      bedNumber: 'B-206',
      bedLabel: 'Corner Bed',
      monthlyRentPaise: 750000,
      depositPaise: 750000,
      status: BED_STATUS.AVAILABLE,
      position: { row: 1, col: 0, isWindowSide: true, bunkPosition: 'SINGLE' },
    });
  }

  const sbBed = sb.beds.find((b) => b.bedNumber === 'A-102') || sb.beds.find((b) => b.status === BED_STATUS.AVAILABLE) || sb.beds[0];
  const clBed = cl.beds.find((b) => b.bedNumber === 'C-302') || cl.beds.find((b) => b.status === BED_STATUS.AVAILABLE) || cl.beds[0];
  const unBed = un.beds.find((b) => b.bedNumber === 'D-205') || un.beds[0];

  let aaravResident = await Resident.findOne({ property: lv.prop._id, user: aaravUser._id });
  if (!aaravResident) {
    aaravResident = await Resident.create({
      organization: lv.prop.organization,
      property: lv.prop._id,
      user: aaravUser._id,
      residentCode: 'RES-AARAV-01',
      fullName: aaravUser.fullName,
      email: aaravUser.email,
      phone: aaravUser.phone,
      gender: 'MALE',
      occupation: 'Product Designer',
      organizationOrCollege: 'HITEC Design Studio',
      emergencyContact: { name: 'Vikram Mehta', relation: 'Father', phone: '+91 98480 33445' },
      kycStatus: 'VERIFIED',
      inviteStatus: 'ACTIVATED',
      status: 'ACTIVE',
    });
  }

  // 1. Ongoing Stay: Lakeview Hostel
  const ongoingBkg = await Booking.create({
    bookingNumber: 'BKG-2026-2001',
    organization: lv.prop.organization,
    property: lv.prop._id,
    building: lv.building?._id,
    floor: lvBed.floor,
    room: lvBed.room,
    bed: lvBed._id,
    customer: aaravUser._id,
    source: 'MARKETPLACE',
    idempotencyKey: 'SEED-AARAV-BKG-2001',
    moveInDate: new Date('2026-12-10T00:00:00.000Z'),
    intendedStayMonths: 1,
    residentDetails: { fullName: aaravUser.fullName, email: aaravUser.email, phone: aaravUser.phone },
    pricing: {
      monthlyRentPaise: 750000,
      securityDepositPaise: 750000,
      bookingAdvancePaise: 250000,
      payableNowPaise: 250000,
      paidPaise: 250000,
    },
    status: BOOKING_STATUS.CHECKED_IN,
    paymentStatus: PAYMENT_STATUS.PAID,
    checkedInAt: new Date('2026-12-10T06:00:00.000Z'),
    termsAcceptedAt: new Date('2026-12-08T10:00:00.000Z'),
  });

  const aaravStay = await Stay.create({
    stayNumber: 'STY-2026-2001',
    organization: lv.prop.organization,
    property: lv.prop._id,
    building: lv.building?._id,
    floor: lvBed.floor,
    room: lvBed.room,
    bed: lvBed._id,
    resident: aaravResident._id,
    user: aaravUser._id,
    booking: ongoingBkg._id,
    checkInDate: new Date('2026-12-10T00:00:00.000Z'),
    expectedCheckoutDate: new Date('2027-01-10T00:00:00.000Z'),
    monthlyRentPaise: 750000,
    securityDepositPaise: 750000,
    outstandingDuesPaise: 750000,
    status: 'ACTIVE',
    activatedBy: ownerUser._id,
  });

  await Bed.findByIdAndUpdate(lvBed._id, {
    $set: { status: BED_STATUS.OCCUPIED, currentResident: aaravResident._id, currentBooking: ongoingBkg._id },
  });

  await BedAllocation.create({
    organization: lv.prop.organization,
    property: lv.prop._id,
    room: lvBed.room,
    bed: lvBed._id,
    resident: aaravResident._id,
    stay: aaravStay._id,
    booking: ongoingBkg._id,
    startDate: new Date('2026-12-10T00:00:00.000Z'),
    status: 'ACTIVE',
    allocatedBy: ownerUser._id,
  });

  await Deposit.create({
    organization: lv.prop.organization,
    property: lv.prop._id,
    stay: aaravStay._id,
    resident: aaravResident._id,
    user: aaravUser._id,
    amountHeldPaise: 750000,
    status: 'HELD',
  });

  await RentInvoice.create({
    invoiceNumber: 'INV-2026-2201',
    organization: lv.prop.organization,
    property: lv.prop._id,
    stay: aaravStay._id,
    resident: aaravResident._id,
    user: aaravUser._id,
    billingMonth: '2026-12',
    dueDate: new Date('2026-12-15T00:00:00.000Z'),
    lineItems: [{ label: 'Monthly Rent (Dec 2026)', type: 'RENT', amountPaise: 750000 }],
    rentAmountPaise: 750000,
    totalAmountPaise: 750000,
    paidAmountPaise: 0,
    balanceAmountPaise: 750000,
    status: 'ISSUED',
  });

  const advancePay = await Payment.create({
    paymentReference: 'PAY-2026-9201',
    organization: lv.prop.organization,
    property: lv.prop._id,
    user: aaravUser._id,
    resident: aaravResident._id,
    booking: ongoingBkg._id,
    purpose: 'BOOKING_ADVANCE',
    channel: 'OFFLINE',
    method: 'UPI',
    amountPaise: 250000,
    status: PAYMENT_STATUS.PAID,
    offlineReference: 'UPI-834489120099',
    recordedBy: ownerUser._id,
    paidAt: new Date('2026-12-08T10:15:00.000Z'),
  });

  await Receipt.create({
    receiptNumber: 'RCPT-2026-9201',
    organization: lv.prop.organization,
    property: lv.prop._id,
    payment: advancePay._id,
    user: aaravUser._id,
    amountPaise: 250000,
    issuedAt: advancePay.paidAt,
    breakdown: { purpose: 'BOOKING_ADVANCE', method: 'UPI' },
  });

  // 2. Upcoming booking 1: StayBuddy PG (Confirmed)
  const sbBkg = await Booking.create({
    bookingNumber: 'BKG-2026-2002',
    organization: sb.prop.organization,
    property: sb.prop._id,
    building: sb.building?._id,
    floor: sbBed.floor,
    room: sbBed.room,
    bed: sbBed._id,
    customer: aaravUser._id,
    source: 'MARKETPLACE',
    idempotencyKey: 'SEED-AARAV-BKG-2002',
    moveInDate: new Date('2026-12-20T00:00:00.000Z'),
    intendedStayMonths: 2,
    residentDetails: { fullName: aaravUser.fullName, email: aaravUser.email, phone: aaravUser.phone },
    pricing: {
      monthlyRentPaise: 900000,
      securityDepositPaise: 900000,
      bookingAdvancePaise: 300000,
      payableNowPaise: 300000,
      paidPaise: 300000,
    },
    status: BOOKING_STATUS.CONFIRMED,
    paymentStatus: PAYMENT_STATUS.PAID,
    termsAcceptedAt: new Date('2026-12-10T08:00:00.000Z'),
  });
  await Bed.findByIdAndUpdate(sbBed._id, {
    $set: { status: BED_STATUS.CONFIRMED, currentBooking: sbBkg._id },
  });

  // 3. Upcoming booking 2: CoLive Heights (Approved)
  const clBkg = await Booking.create({
    bookingNumber: 'BKG-2026-2003',
    organization: cl.prop.organization,
    property: cl.prop._id,
    building: cl.building?._id,
    floor: clBed.floor,
    room: clBed.room,
    bed: clBed._id,
    customer: aaravUser._id,
    source: 'MARKETPLACE',
    idempotencyKey: 'SEED-AARAV-BKG-2003',
    moveInDate: new Date('2026-12-28T00:00:00.000Z'),
    intendedStayMonths: 3,
    residentDetails: { fullName: aaravUser.fullName, email: aaravUser.email, phone: aaravUser.phone },
    pricing: {
      monthlyRentPaise: 1200000,
      securityDepositPaise: 1200000,
      bookingAdvancePaise: 400000,
      payableNowPaise: 400000,
      paidPaise: 0,
    },
    status: BOOKING_STATUS.APPROVED,
    paymentStatus: PAYMENT_STATUS.UNPAID,
    termsAcceptedAt: new Date('2026-12-11T08:00:00.000Z'),
  });
  await Bed.findByIdAndUpdate(clBed._id, {
    $set: {
      status: BED_STATUS.HELD,
      currentBooking: clBkg._id,
      holdExpiresAt: new Date(Date.now() + 24 * 3600 * 1000),
    },
  });

  // 4. Completed booking & past stay: Urban Nest PG (01 Aug - 30 Nov 2026)
  const completedBkg = await Booking.create({
    bookingNumber: 'BKG-2026-2004',
    organization: un.prop.organization,
    property: un.prop._id,
    building: un.building?._id,
    floor: unBed.floor,
    room: unBed.room,
    bed: unBed._id,
    customer: aaravUser._id,
    source: 'MARKETPLACE',
    idempotencyKey: 'SEED-AARAV-BKG-2004',
    moveInDate: new Date('2026-08-01T00:00:00.000Z'),
    intendedStayMonths: 4,
    residentDetails: { fullName: aaravUser.fullName, email: aaravUser.email, phone: aaravUser.phone },
    pricing: {
      monthlyRentPaise: 850000,
      securityDepositPaise: 850000,
      bookingAdvancePaise: 250000,
      payableNowPaise: 250000,
      paidPaise: 250000,
    },
    status: BOOKING_STATUS.COMPLETED,
    paymentStatus: PAYMENT_STATUS.PAID,
    checkedInAt: new Date('2026-08-01T00:00:00.000Z'),
    completedAt: new Date('2026-11-30T00:00:00.000Z'),
    termsAcceptedAt: new Date('2026-07-28T00:00:00.000Z'),
  });

  await Stay.create({
    stayNumber: 'STY-2026-2004',
    organization: un.prop.organization,
    property: un.prop._id,
    building: un.building?._id,
    floor: unBed.floor,
    room: unBed.room,
    bed: unBed._id,
    resident: aaravResident._id,
    user: aaravUser._id,
    booking: completedBkg._id,
    checkInDate: new Date('2026-08-01T00:00:00.000Z'),
    expectedCheckoutDate: new Date('2026-11-30T00:00:00.000Z'),
    actualCheckoutDate: new Date('2026-11-30T00:00:00.000Z'),
    monthlyRentPaise: 850000,
    securityDepositPaise: 850000,
    outstandingDuesPaise: 0,
    status: 'COMPLETED',
    activatedBy: ownerUser._id,
  });

  await Conversation.updateOne(
    { property: lv.prop._id, type: 'PROPERTY_GROUP' },
    { $addToSet: { participants: aaravUser._id } }
  );

  await Promise.all([
    syncPropertyBedCounts(lv.prop._id),
    syncPropertyBedCounts(sb.prop._id),
    syncPropertyBedCounts(cl.prop._id),
    syncPropertyBedCounts(un.prop._id),
  ]);

  logger.info('Seeded demo bookings and active stay for customer@hostelzzz.in');
  return { skipped: false };
}
