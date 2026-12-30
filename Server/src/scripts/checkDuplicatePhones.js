import path from 'path';
import { fileURLToPath } from 'url';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import User from '../models/User.js';
import { normalizeIndianPhone } from '../utils/phone.js';
import logger from '../utils/logger.js';

/**
 * Read-only audit: finds existing user accounts sharing the same normalized mobile number.
 * Never merges, modifies, or deletes any account.
 */
export async function findDuplicatePhones() {
  const users = await User.find({ phone: { $exists: true, $nin: [null, ''] } })
    .select('_id fullName email phone roles status isPhoneVerified createdAt')
    .sort({ createdAt: 1 })
    .lean();

  const grouped = new Map();
  for (const u of users) {
    const normalized = normalizeIndianPhone(u.phone) || String(u.phone).trim();
    if (!grouped.has(normalized)) grouped.set(normalized, []);
    grouped.get(normalized).push({
      _id: String(u._id),
      fullName: u.fullName,
      email: u.email,
      rawPhone: u.phone,
      roles: u.roles,
      status: u.status,
      isPhoneVerified: Boolean(u.isPhoneVerified),
      createdAt: u.createdAt,
    });
  }

  const duplicates = [];
  for (const [phone, accounts] of grouped.entries()) {
    if (accounts.length > 1) {
      duplicates.push({ phone, count: accounts.length, accounts });
    }
  }
  return { totalChecked: users.length, duplicateGroups: duplicates };
}

const isDirectRun =
  Boolean(process.argv[1]) && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
  (async () => {
    try {
      await connectDatabase();
      const report = await findDuplicatePhones();
      if (report.duplicateGroups.length === 0) {
        logger.info(`Duplicate phone audit complete: 0 duplicates across ${report.totalChecked} users.`);
      } else {
        logger.warn(`Found ${report.duplicateGroups.length} duplicate phone group(s):`, report.duplicateGroups);
        console.log(JSON.stringify(report, null, 2));
      }
      process.exitCode = 0;
    } catch (err) {
      logger.error('Duplicate phone audit failed', { error: err.message });
      process.exitCode = 1;
    } finally {
      await disconnectDatabase();
    }
  })();
}
