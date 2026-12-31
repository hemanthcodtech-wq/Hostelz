import mongoose from 'mongoose';
import env from '../config/env.js';
import { auditLivePropertiesCompliance } from '../services/admin.service.js';

async function run() {
  if (!env.MONGO_URI) {
    console.error('MONGO_URI is required to run compliance audit.');
    process.exit(1);
  }
  await mongoose.connect(env.MONGO_URI);
  try {
    const result = await auditLivePropertiesCompliance();
    console.log(`Live Properties Compliance Audit (read-only)`);
    console.log(`Total live: ${result.totalLive} | Compliant: ${result.compliantCount} | Failing: ${result.failingCount}`);
    for (const p of result.failingProperties) {
      console.log(`- ${p.name} (${p.locality}, ${p.city}) [${p.organizationName}]: ${p.blockers.join('; ')}`);
    }
  } finally {
    await mongoose.disconnect();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
