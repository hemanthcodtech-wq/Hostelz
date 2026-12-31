import path from 'path';
import { fileURLToPath } from 'url';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import PlatformSetting from '../models/PlatformSetting.js';
import Location from '../models/Location.js';
import SubscriptionPlan from '../models/SubscriptionPlan.js';

export const V2_REQUIRED_SETTINGS = [
  {
    key: 'booking_hold_minutes',
    value: 180,
    category: 'BOOKING',
    description: 'Instant bed hold duration in minutes (8 AM–9 PM IST clock)',
  },
  {
    key: 'allow_owner_contact_before_booking',
    value: true,
    category: 'PRIVACY',
    description: 'Allow logged-in customers to view hostel phone and directions',
  },
  {
    key: 'plan_free_period_months',
    value: 3,
    category: 'GENERAL',
    description: 'Free period in calendar months for new paid owner plans',
  },
  {
    key: 'hold_rehold_cooldown_hours',
    value: 24,
    category: 'BOOKING',
    description: 'Cooldown hours before same customer can re-hold the same bed',
  },
  {
    key: 'plan_autopay_required',
    value: true,
    category: 'GENERAL',
    description: 'Require AutoPay setup for paid owner plans',
  },
];

export const VISAKHAPATNAM_LOCATION = {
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
};

/**
 * Safely inspect or apply required V2 platform settings and the Visakhapatnam launch city.
 * Never deletes records or modifies users, properties, bookings, or payments.
 */
export async function syncLiveV2Settings({ apply = false } = {}) {
  const keys = V2_REQUIRED_SETTINGS.map((s) => s.key);
  const [existingSettings, existingVizag, activePlanDocs] = await Promise.all([
    PlatformSetting.find({ key: { $in: keys } }).lean(),
    Location.findOne({ slug: 'visakhapatnam' }).lean(),
    SubscriptionPlan.find({ isActive: true }).select('code name').lean(),
  ]);

  const settingMap = new Map(existingSettings.map((doc) => [doc.key, doc]));
  const changes = [];

  for (const desired of V2_REQUIRED_SETTINGS) {
    const current = settingMap.get(desired.key);
    let action = 'OK';
    if (!current) {
      action = 'INSERT';
    } else if (current.value !== desired.value) {
      action = 'UPDATE';
    }

    changes.push({
      key: desired.key,
      from: current ? current.value : null,
      to: desired.value,
      action,
    });

    if (apply && action !== 'OK') {
      await PlatformSetting.updateOne(
        { key: desired.key },
        {
          $set: { value: desired.value },
          $setOnInsert: {
            category: desired.category,
            description: desired.description,
          },
        },
        { upsert: true }
      );
    }
  }

  const locationAction = existingVizag ? 'OK' : 'INSERT';
  if (apply && locationAction === 'INSERT') {
    await Location.updateOne(
      { slug: VISAKHAPATNAM_LOCATION.slug },
      { $setOnInsert: VISAKHAPATNAM_LOCATION },
      { upsert: true }
    );
  }

  const activePlans = activePlanDocs.map((p) => String(p.code || '').toUpperCase()).filter(Boolean).sort();

  return {
    mode: apply ? 'apply' : 'dry-run',
    changes,
    locationAction,
    activePlans,
  };
}

async function main() {
  const args = new Set(process.argv.slice(2));
  const apply = args.has('--apply');

  await connectDatabase();
  try {
    const result = await syncLiveV2Settings({ apply });
    console.log(`\nHostelzzz Live V2 Settings Sync (mode=${result.mode})`);
    console.log('------------------------------------------------------------');
    for (const item of result.changes) {
      console.log(`[${item.action}] ${item.key}: ${String(item.from)} -> ${String(item.to)}`);
    }
    console.log(`[${result.locationAction}] location:visakhapatnam`);
    console.log(`[INFO] Active subscription plans: ${result.activePlans.length > 0 ? result.activePlans.join(', ') : '(none)'}`);

    if (!apply) {
      console.log('\nDry run complete. No database records were modified.');
      console.log('Run with --apply to upsert these V2 settings and ensure Visakhapatnam exists.');
    } else {
      console.log('\nApplied V2 settings sync safely. No records were deleted.');
    }
  } finally {
    await disconnectDatabase();
  }
}

const isDirectRun =
  Boolean(process.argv[1]) && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
  main().catch((err) => {
    console.error('V2 settings sync failed:', err.message);
    process.exit(1);
  });
}
