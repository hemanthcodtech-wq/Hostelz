export const PLAN_FEATURE_KEYS = Object.freeze([
  'leads',
  'floorBedVacancy',
  'requestHold',
  'residents',
  'rent',
  'expenses',
  'reports',
  'myStay',
  'food',
  'wifi',
  'announcements',
  'complaints',
  'communityChannel',
]);

export const PLAN_FEATURE_LABELS = Object.freeze({
  leads: 'Leads & alerts',
  floorBedVacancy: 'Floor & bed vacancy',
  requestHold: 'Request for Hold',
  residents: 'Residents management',
  rent: 'Rent tracking & dues',
  expenses: 'Expenses tracking',
  reports: 'Reports & exports',
  myStay: 'Resident My Stay app',
  food: 'Food menu & RSVP',
  wifi: 'Wi-Fi details & info',
  announcements: 'Announcements',
  complaints: 'Complaints & maintenance',
  communityChannel: 'Community channel',
});

export const PLAN_TIER_ORDER = Object.freeze(['START', 'PLUS', 'PRO', 'ELITE']);

export const DEFAULT_PLAN_DEFINITIONS = Object.freeze([
  {
    code: 'START',
    name: 'Start',
    tagline: 'Free listing to get discovered online.',
    description: 'Listing, amenities, phone, directions, vacant bed count, and hostel offers. Free forever.',
    listMonthlyPaise: 0,
    showListPrice: false,
    extraBedPaisePerDay: 0,
    billingCycles: { monthlyPaise: 0, quarterlyPaise: 0, annualPaise: 0 },
    limits: { maxProperties: 1, maxBeds: 100, maxStaff: 1 },
    entitlements: {
      leads: false,
      floorBedVacancy: false,
      requestHold: false,
      residents: false,
      rent: false,
      expenses: false,
      reports: false,
      myStay: false,
      food: false,
      wifi: false,
      announcements: false,
      complaints: false,
      communityChannel: false,
      customOffers: true,
      foodManagement: false,
      staffManagement: false,
      reportsExport: false,
      communityChat: false,
      automatedRent: false,
    },
    gracePeriodDays: 0,
    isFeatured: false,
    isActive: true,
    displayOrder: 1,
  },
  {
    code: 'PLUS',
    name: 'Plus',
    tagline: 'Start + leads with alerts and bed vacancy map.',
    description: 'See customer leads with instant alerts plus floor-by-floor and bed-level vacancy tracking.',
    listMonthlyPaise: 29900,
    showListPrice: true,
    extraBedPaisePerDay: 0,
    billingCycles: { monthlyPaise: 9900, quarterlyPaise: 0, annualPaise: 94800 },
    limits: { maxProperties: 1, maxBeds: 100, maxStaff: 3 },
    entitlements: {
      leads: true,
      floorBedVacancy: true,
      requestHold: false,
      residents: false,
      rent: false,
      expenses: false,
      reports: false,
      myStay: false,
      food: false,
      wifi: false,
      announcements: false,
      complaints: false,
      communityChannel: false,
      customOffers: true,
      foodManagement: false,
      staffManagement: false,
      reportsExport: false,
      communityChat: false,
      automatedRent: false,
    },
    gracePeriodDays: 7,
    isFeatured: false,
    isActive: true,
    displayOrder: 2,
  },
  {
    code: 'PRO',
    name: 'Pro',
    tagline: 'Plus + instant 3-hr holds & full operations.',
    description: 'Up to 100 beds included (+20 paise/extra bed/day). Adds Request for Hold, residents, rent, expenses & reports.',
    listMonthlyPaise: 49900,
    showListPrice: true,
    extraBedPaisePerDay: 20,
    billingCycles: { monthlyPaise: 19900, quarterlyPaise: 0, annualPaise: 178800 },
    limits: { maxProperties: 1, maxBeds: 100, maxStaff: 10 },
    entitlements: {
      leads: true,
      floorBedVacancy: true,
      requestHold: true,
      residents: true,
      rent: true,
      expenses: true,
      reports: true,
      myStay: false,
      food: false,
      wifi: false,
      announcements: false,
      complaints: false,
      communityChannel: false,
      customOffers: true,
      foodManagement: false,
      staffManagement: true,
      reportsExport: true,
      communityChat: false,
      automatedRent: true,
    },
    gracePeriodDays: 7,
    isFeatured: true,
    isActive: true,
    displayOrder: 3,
  },
  {
    code: 'ELITE',
    name: 'Elite',
    tagline: 'Everything in Pro + full resident experience.',
    description: 'Up to 100 beds included (+10 paise/extra bed/day). Adds My Stay, food RSVP, Wi-Fi info, announcements, complaints & community.',
    listMonthlyPaise: 99900,
    showListPrice: true,
    extraBedPaisePerDay: 10,
    billingCycles: { monthlyPaise: 29900, quarterlyPaise: 0, annualPaise: 298800 },
    limits: { maxProperties: 1, maxBeds: 100, maxStaff: 50 },
    entitlements: {
      leads: true,
      floorBedVacancy: true,
      requestHold: true,
      residents: true,
      rent: true,
      expenses: true,
      reports: true,
      myStay: true,
      food: true,
      wifi: true,
      announcements: true,
      complaints: true,
      communityChannel: true,
      customOffers: true,
      foodManagement: true,
      staffManagement: true,
      reportsExport: true,
      communityChat: true,
      automatedRent: true,
    },
    gracePeriodDays: 7,
    isFeatured: false,
    isActive: true,
    displayOrder: 4,
  },
]);

export function normalizePlanEntitlements(raw = {}) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const food = Boolean(src.food ?? src.foodManagement);
  const reports = Boolean(src.reports ?? src.reportsExport);
  const communityChannel = Boolean(src.communityChannel ?? src.communityChat);
  const rent = Boolean(src.rent ?? src.automatedRent);
  const residents = Boolean(src.residents ?? src.staffManagement);

  return {
    leads: Boolean(src.leads),
    floorBedVacancy: Boolean(src.floorBedVacancy),
    requestHold: Boolean(src.requestHold),
    residents,
    rent,
    expenses: Boolean(src.expenses),
    reports,
    myStay: Boolean(src.myStay),
    food,
    wifi: Boolean(src.wifi),
    announcements: Boolean(src.announcements),
    complaints: Boolean(src.complaints),
    communityChannel,
    customOffers: src.customOffers !== false,
    // Legacy aliases kept in sync for backward compatibility
    foodManagement: food,
    staffManagement: Boolean(src.staffManagement ?? residents),
    reportsExport: reports,
    communityChat: communityChannel,
    automatedRent: rent,
  };
}

export function addCalendarMonths(baseDate, monthsToAdd) {
  const date = new Date(baseDate);
  const months = Number(monthsToAdd) || 0;
  if (months === 0) return date;

  const year = date.getUTCFullYear();
  const month = date.getUTCMonth();
  const day = date.getUTCDate();

  const targetMonthIndex = month + months;
  const targetYear = year + Math.floor(targetMonthIndex / 12);
  const targetMonth = ((targetMonthIndex % 12) + 12) % 12;
  const daysInTargetMonth = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate();
  const clampedDay = Math.min(day, daysInTargetMonth);

  return new Date(
    Date.UTC(
      targetYear,
      targetMonth,
      clampedDay,
      date.getUTCHours(),
      date.getUTCMinutes(),
      date.getUTCSeconds(),
      date.getUTCMilliseconds()
    )
  );
}

export function getNextPlanCode(currentCode) {
  const code = String(currentCode || 'START').toUpperCase();
  const idx = PLAN_TIER_ORDER.indexOf(code);
  if (idx === -1) return 'PLUS';
  return PLAN_TIER_ORDER[idx + 1] || null;
}
