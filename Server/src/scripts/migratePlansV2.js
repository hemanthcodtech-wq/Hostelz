import { connectDatabase, disconnectDatabase } from '../config/database.js';
import SubscriptionPlan from '../models/SubscriptionPlan.js';
import Subscription from '../models/Subscription.js';
import Organization from '../models/Organization.js';
import Property from '../models/Property.js';
import PlatformSetting from '../models/PlatformSetting.js';
import { DEFAULT_PLAN_DEFINITIONS } from '../constants/planFeatures.js';

const LEGACY_CODES = ['STARTER', 'GROWTH', 'ENTERPRISE'];
const V2_CODES = DEFAULT_PLAN_DEFINITIONS.map((p) => p.code);

function recommendV2Plan(legacyCode) {
  const code = String(legacyCode || '').toUpperCase();
  if (code === 'ENTERPRISE') return 'ELITE';
  if (code === 'GROWTH') return 'PRO';
  if (code === 'STARTER') return 'PLUS';
  return 'START';
}

async function main() {
  const args = new Set(process.argv.slice(2));
  const mode = args.has('--rollback') ? 'rollback' : args.has('--apply') ? 'apply' : 'dry-run';

  await connectDatabase();
  try {
    console.log(`\nHostelzzz V2 Plan Migration (mode=${mode})`);
    console.log('------------------------------------------------------------');

    if (mode === 'dry-run') {
      const [orgs, props, subs] = await Promise.all([
        Organization.find({}).select('name contactEmail status').lean(),
        Property.find({}).select('organization name city verificationStatus isPublished').lean(),
        Subscription.find({ status: { $in: ['TRIAL', 'ACTIVE', 'GRACE_PERIOD'] } })
          .populate('plan', 'code name')
          .lean(),
      ]);

      console.log(`Found ${orgs.length} organization(s), ${props.length} property(ies), ${subs.length} active/trial subscription(s).`);
      for (const org of orgs) {
        const orgSubs = subs.filter((s) => String(s.organization) === String(org._id));
        const orgProps = props.filter((p) => String(p.organization) === String(org._id));
        const currentCode = orgSubs[0]?.plan?.code || 'NONE';
        console.log(
          `- ${org.name} (${org.contactEmail}) | Properties: ${orgProps.length} | Current Plan: ${currentCode} -> Suggested V2: ${recommendV2Plan(currentCode)}`
        );
      }
      console.log('\nDry run complete. No database records were modified.');
      console.log('Run with --apply to upsert V2 plans and deactivate legacy plans (preserving old records).');
      console.log('Run with --rollback to reactivate legacy plans and deactivate V2 plans.');
      return;
    }

    if (mode === 'apply') {
      for (const def of DEFAULT_PLAN_DEFINITIONS) {
        await SubscriptionPlan.updateOne({ code: def.code }, { $set: def }, { upsert: true });
      }
      await SubscriptionPlan.updateMany({ code: { $in: LEGACY_CODES } }, { $set: { isActive: false } });
      await PlatformSetting.updateOne(
        { key: 'plan_free_period_months' },
        {
          $setOnInsert: {
            category: 'GENERAL',
            description: 'Free period in calendar months for new paid owner plans',
          },
          $set: { value: 3 },
        },
        { upsert: true }
      );
      console.log('Applied V2 plans (START, PLUS, PRO, ELITE) and marked legacy plans inactive. Existing owner subscriptions were NOT deleted or auto-moved.');
      return;
    }

    if (mode === 'rollback') {
      await SubscriptionPlan.updateMany({ code: { $in: LEGACY_CODES } }, { $set: { isActive: true } });
      await SubscriptionPlan.updateMany({ code: { $in: V2_CODES } }, { $set: { isActive: false } });
      console.log('Rolled back: reactivated legacy plans (STARTER, GROWTH, ENTERPRISE) and deactivated V2 plans.');
    }
  } finally {
    await disconnectDatabase();
  }
}

main().catch((err) => {
  console.error('Migration failed:', err.message);
  process.exit(1);
});
