import cron from 'node-cron';
import env from '../config/env.js';
import Session from '../models/Session.js';
import RentInvoice from '../models/RentInvoice.js';
import Subscription from '../models/Subscription.js';
import Organization from '../models/Organization.js';
import logger from '../utils/logger.js';
import { releaseExpiredBookingHolds } from '../services/booking.service.js';
import { generateMonthlyRentInvoices } from '../services/owner.service.js';
import { notifyUser } from '../services/notification.service.js';

const jobLocks = new Set();
const scheduledTasks = [];

async function runIdempotentJob(jobName, fn) {
  if (jobLocks.has(jobName)) return;
  jobLocks.add(jobName);
  try {
    await fn();
  } catch (err) {
    logger.error(`Scheduled job ${jobName} failed`, { error: err.message });
  } finally {
    jobLocks.delete(jobName);
  }
}

export function stopScheduledJobs() {
  while (scheduledTasks.length > 0) {
    const task = scheduledTasks.pop();
    try {
      task.stop();
    } catch {
      // ignore stop errors on shutdown
    }
  }
}

export function startScheduledJobs() {
  stopScheduledJobs();
  const tzOpts = { timezone: env.DEFAULT_TIMEZONE || 'Asia/Kolkata' };

  // Every 2 minutes: release expired booking holds & inventory locks
  scheduledTasks.push(
    cron.schedule(
      '*/2 * * * *',
      () =>
        runIdempotentJob('expire-booking-holds', async () => {
          const { releasedCount } = await releaseExpiredBookingHolds();
          if (releasedCount > 0) {
            logger.info(`Released ${releasedCount} expired booking hold(s)`);
          }
        }),
      tzOpts
    )
  );

  // Every hour: mark overdue rent invoices & update expired subscriptions
  scheduledTasks.push(
    cron.schedule(
      '0 * * * *',
      () =>
        runIdempotentJob('hourly-reconciliation', async () => {
          const now = new Date();
          await RentInvoice.updateMany(
            { status: { $in: ['ISSUED', 'PARTIALLY_PAID'] }, dueDate: { $lt: now }, balanceAmountPaise: { $gt: 0 } },
            { $set: { status: 'OVERDUE' } }
          );

          // Move past-period subscriptions into GRACE_PERIOD or EXPIRED
          const endedSubs = await Subscription.find({
            status: { $in: ['ACTIVE', 'TRIAL'] },
            currentPeriodEnd: { $lt: now },
          });
          for (const sub of endedSubs) {
            sub.status = sub.graceEndsAt && now <= sub.graceEndsAt ? 'GRACE_PERIOD' : 'EXPIRED';
            await sub.save();
          }

          await Subscription.updateMany(
            { status: 'GRACE_PERIOD', graceEndsAt: { $lt: now } },
            { $set: { status: 'EXPIRED' } }
          );

          // Cleanup old revoked sessions
          await Session.deleteMany({ expiresAt: { $lt: now } });
        }),
      tzOpts
    )
  );

  // Daily at 08:00 AM IST: rent due reminders & monthly rent invoice auto-generation on 1st
  scheduledTasks.push(
    cron.schedule(
      '0 8 * * *',
      () =>
        runIdempotentJob('daily-rent-and-reminders', async () => {
          const now = new Date();
          if (now.getDate() === 1) {
            const billingMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
            const orgs = await Organization.find({ status: 'ACTIVE', 'settings.autoGenerateRentInvoices': true }).lean();
            for (const org of orgs) {
              await generateMonthlyRentInvoices({ organizationId: org._id, billingMonth });
            }
          }

          // Send overdue reminders once per day
          const overdue = await RentInvoice.find({
            status: 'OVERDUE',
            user: { $ne: null },
            $or: [{ reminderSentAt: null }, { reminderSentAt: { $lt: new Date(now.getTime() - 48 * 3600 * 1000) } }],
          }).limit(100);

          for (const inv of overdue) {
            await notifyUser({
              userId: inv.user,
              organizationId: inv.organization,
              propertyId: inv.property,
              type: 'RENT',
              title: 'Rent Due Reminder',
              message: `Invoice ${inv.invoiceNumber} (${inv.billingMonth}) is pending payment.`,
              actionUrl: '/my-stay/payments',
            });
            inv.reminderSentAt = now;
            await inv.save();
          }
        }),
      tzOpts
    )
  );

  logger.info('Hostelzzz scheduled background jobs started');
}
