export const ROLES = Object.freeze({
  SUPER_ADMIN: 'SUPER_ADMIN',
  PLATFORM_MANAGER: 'PLATFORM_MANAGER',
  PLATFORM_SALES: 'PLATFORM_SALES',
  PLATFORM_ONBOARDING: 'PLATFORM_ONBOARDING',
  PLATFORM_OPERATIONS: 'PLATFORM_OPERATIONS',
  PLATFORM_SUPPORT: 'PLATFORM_SUPPORT',
  PLATFORM_FINANCE: 'PLATFORM_FINANCE',

  OWNER: 'OWNER',
  PROPERTY_MANAGER: 'PROPERTY_MANAGER',
  WARDEN: 'WARDEN',
  ACCOUNTANT: 'ACCOUNTANT',
  KITCHEN_STAFF: 'KITCHEN_STAFF',
  HOUSEKEEPING_STAFF: 'HOUSEKEEPING_STAFF',
  MAINTENANCE_STAFF: 'MAINTENANCE_STAFF',

  CUSTOMER: 'CUSTOMER',
  RESIDENT: 'RESIDENT',
});

export const PLATFORM_ROLES = [
  ROLES.SUPER_ADMIN,
  ROLES.PLATFORM_MANAGER,
  ROLES.PLATFORM_SALES,
  ROLES.PLATFORM_ONBOARDING,
  ROLES.PLATFORM_OPERATIONS,
  ROLES.PLATFORM_SUPPORT,
  ROLES.PLATFORM_FINANCE,
];

export const OWNER_PORTAL_ROLES = [
  ROLES.OWNER,
  ROLES.PROPERTY_MANAGER,
  ROLES.WARDEN,
  ROLES.ACCOUNTANT,
  ROLES.KITCHEN_STAFF,
  ROLES.HOUSEKEEPING_STAFF,
  ROLES.MAINTENANCE_STAFF,
];

export const ROLE_PERMISSIONS = {
  [ROLES.SUPER_ADMIN]: ['*'],
  [ROLES.PLATFORM_MANAGER]: [
    'admin:overview',
    'admin:owners',
    'admin:properties',
    'admin:verifications',
    'admin:bookings',
    'admin:plans',
    'admin:subscriptions',
    'admin:expenses',
    'admin:catalog',
    'admin:content',
    'admin:support',
    'admin:moderation',
    'admin:reports',
    'admin:audit',
    'admin:leads',
  ],
  [ROLES.PLATFORM_SALES]: ['admin:overview', 'admin:owners', 'admin:leads', 'admin:plans'],
  [ROLES.PLATFORM_ONBOARDING]: [
    'admin:overview',
    'admin:owners',
    'admin:properties',
    'admin:verifications',
    'admin:leads',
  ],
  [ROLES.PLATFORM_OPERATIONS]: [
    'admin:overview',
    'admin:properties',
    'admin:verifications',
    'admin:bookings',
    'admin:reviews',
    'admin:support',
    'admin:moderation',
  ],
  [ROLES.PLATFORM_SUPPORT]: [
    'admin:overview',
    'admin:bookings',
    'admin:support',
    'admin:reviews',
    'admin:customers',
    'admin:moderation',
  ],
  [ROLES.PLATFORM_FINANCE]: [
    'admin:overview',
    'admin:plans',
    'admin:subscriptions',
    'admin:expenses',
    'admin:transactions',
    'admin:reports',
  ],

  [ROLES.OWNER]: ['owner:*'],
  [ROLES.PROPERTY_MANAGER]: [
    'owner:dashboard',
    'owner:properties',
    'owner:inventory',
    'owner:bookings',
    'owner:residents',
    'owner:rent',
    'owner:food',
    'owner:complaints',
    'owner:staff',
    'owner:expenses',
    'owner:offers',
    'owner:announcements',
    'owner:community',
    'owner:reports',
  ],
  [ROLES.WARDEN]: ['owner:dashboard', 'owner:inventory', 'owner:bookings', 'owner:residents', 'owner:complaints', 'owner:announcements', 'owner:food'],
  [ROLES.ACCOUNTANT]: ['owner:dashboard', 'owner:rent', 'owner:expenses', 'owner:reports', 'owner:commissions', 'owner:subscription'],
  [ROLES.KITCHEN_STAFF]: ['owner:dashboard', 'owner:food', 'owner:meal_rsvp'],
  [ROLES.HOUSEKEEPING_STAFF]: ['owner:dashboard', 'owner:complaints', 'owner:service_requests'],
  [ROLES.MAINTENANCE_STAFF]: ['owner:dashboard', 'owner:complaints', 'owner:service_requests', 'owner:inventory'],

  [ROLES.CUSTOMER]: ['customer:browse', 'customer:book', 'customer:profile'],
  [ROLES.RESIDENT]: ['customer:browse', 'customer:book', 'customer:profile', 'resident:stay'],
};

export const BED_STATUS = Object.freeze({
  AVAILABLE: 'AVAILABLE',
  HELD: 'HELD',
  PENDING_APPROVAL: 'PENDING_APPROVAL',
  CONFIRMED: 'CONFIRMED',
  OCCUPIED: 'OCCUPIED',
  NOTICE_PERIOD: 'NOTICE_PERIOD',
  MAINTENANCE: 'MAINTENANCE',
  BLOCKED: 'BLOCKED',
});

export const BOOKING_STATUS = Object.freeze({
  HOLD: 'HOLD',
  PENDING_APPROVAL: 'PENDING_APPROVAL',
  APPROVED: 'APPROVED',
  CONFIRMED: 'CONFIRMED',
  CHECKED_IN: 'CHECKED_IN',
  COMPLETED: 'COMPLETED',
  REJECTED: 'REJECTED',
  CANCELLED: 'CANCELLED',
  EXPIRED: 'EXPIRED',
});

export const PAYMENT_STATUS = Object.freeze({
  UNPAID: 'UNPAID',
  PARTIALLY_PAID: 'PARTIALLY_PAID',
  PENDING: 'PENDING',
  PAID: 'PAID',
  FAILED: 'FAILED',
  REFUND_PENDING: 'REFUND_PENDING',
  REFUNDED: 'REFUNDED',
});

export const COMPLAINT_STATUS = Object.freeze({
  OPEN: 'OPEN',
  ACKNOWLEDGED: 'ACKNOWLEDGED',
  ASSIGNED: 'ASSIGNED',
  IN_PROGRESS: 'IN_PROGRESS',
  RESOLVED: 'RESOLVED',
  CLOSED: 'CLOSED',
});

export const COMPLAINT_CATEGORIES = [
  'Electrical',
  'Plumbing',
  'Wi-Fi',
  'Cleaning',
  'Food',
  'Laundry',
  'Furniture',
  'Security',
  'Other',
];

export const EXPENSE_CATEGORIES = [
  'Food',
  'Electricity',
  'Water',
  'Property Rent',
  'Internet',
  'Staff Salaries',
  'Maintenance',
  'Cleaning',
  'Other',
];

export const PROPERTY_TYPES = ['HOSTEL', 'PG', 'CO_LIVING', 'LONG_STAY'];
export const ALLOWED_NEW_PROPERTY_TYPES = ['HOSTEL', 'PG', 'CO_LIVING'];
export const GENDER_ELIGIBILITY = ['BOYS', 'GIRLS', 'UNISEX'];
export const SHARING_TYPES = ['SINGLE', 'DOUBLE', 'TRIPLE', 'QUAD', 'FIVE', 'SIX', 'EIGHT_PLUS', 'MULTI'];
export const MEAL_TYPES = ['BREAKFAST', 'LUNCH', 'SNACKS', 'DINNER'];
export const RSVP_STATUS = ['YES', 'NO', 'MAYBE'];
export const REQUIRED_VERIFICATION_CHECKLIST = Object.freeze([
  'Property photos match listing',
  'Ownership or lease proof verified',
  'Owner ID proof verified',
  'Address and map pin verified',
  'Hostel mobile OTP verified',
  'Bed counts and sharing rents verified',
  'Site visit completed',
]);
