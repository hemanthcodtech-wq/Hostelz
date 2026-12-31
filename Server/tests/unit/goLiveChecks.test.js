import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import mongoose from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';

process.env.NODE_ENV = 'test';
process.env.USE_IN_MEMORY_DB = 'false';

import { checkSmsConfig } from '../../src/config/sms.js';
import { syncLiveV2Settings } from '../../src/scripts/syncLiveV2Settings.js';
import PlatformSetting from '../../src/models/PlatformSetting.js';
import Location from '../../src/models/Location.js';
import SubscriptionPlan from '../../src/models/SubscriptionPlan.js';
import { DEFAULT_PLAN_DEFINITIONS } from '../../src/constants/planFeatures.js';

describe('Go-live SMS OTP preflight helper', () => {
  it('returns console warning when OTP_PROVIDER is empty or console', () => {
    expect(checkSmsConfig({})).toMatchObject({ ok: false, mode: 'console' });
    expect(checkSmsConfig({ OTP_PROVIDER: 'console' })).toMatchObject({ ok: false, mode: 'console' });
  });

  it('returns test warning when OTP_PROVIDER is test', () => {
    expect(checkSmsConfig({ OTP_PROVIDER: 'test' })).toMatchObject({ ok: false, mode: 'test' });
  });

  it('validates Fast2SMS OTP and DLT routes', () => {
    expect(checkSmsConfig({ OTP_PROVIDER: 'fast2sms' })).toMatchObject({
      ok: false,
      mode: 'fast2sms',
      missingConfig: true,
    });
    expect(checkSmsConfig({ OTP_PROVIDER: 'fast2sms', OTP_API_KEY: 'key123' })).toMatchObject({
      ok: true,
      mode: 'fast2sms',
      detail: 'Fast2SMS configured (route=otp)',
    });
    expect(
      checkSmsConfig({
        OTP_PROVIDER: 'fast2sms',
        OTP_API_KEY: 'key123',
        SMS_SENDER_ID: 'HSTZZZ',
        FAST2SMS_MESSAGE_ID: '123456',
      })
    ).toMatchObject({
      ok: true,
      mode: 'fast2sms',
      detail: 'Fast2SMS configured (route=dlt)',
    });
  });

  it('validates MSG91 configuration', () => {
    expect(checkSmsConfig({ OTP_PROVIDER: 'msg91', OTP_API_KEY: 'key123' })).toMatchObject({
      ok: false,
      mode: 'msg91',
      missingConfig: true,
    });
    expect(
      checkSmsConfig({
        OTP_PROVIDER: 'msg91',
        OTP_API_KEY: 'key123',
        MSG91_TEMPLATE_ID: 'tmpl_abc',
      })
    ).toMatchObject({
      ok: true,
      mode: 'msg91',
      detail: 'MSG91 configured (template=tmpl_abc)',
    });
  });

  it('validates Twilio configuration and rejects unsupported providers', () => {
    expect(checkSmsConfig({ OTP_PROVIDER: 'twilio', OTP_API_KEY: 'token' })).toMatchObject({
      ok: false,
      mode: 'twilio',
      missingConfig: true,
    });
    expect(
      checkSmsConfig({
        OTP_PROVIDER: 'twilio',
        TWILIO_ACCOUNT_SID: 'AC123',
        OTP_API_KEY: 'token',
        TWILIO_FROM_NUMBER: '+15551234567',
      })
    ).toMatchObject({
      ok: true,
      mode: 'twilio',
      detail: 'Twilio configured (from=+15551234567)',
    });
    expect(checkSmsConfig({ OTP_PROVIDER: 'unknown' })).toMatchObject({
      ok: false,
      mode: 'unknown',
      missingConfig: true,
    });
  });
});

describe('syncLiveV2Settings', () => {
  let replSet;

  beforeAll(async () => {
    replSet = await MongoMemoryReplSet.create({
      replSet: { count: 1, name: 'rs0', storageEngine: 'wiredTiger' },
    });
    await mongoose.connect(replSet.getUri('hostelzzz_golive_sync_test'));
    await PlatformSetting.create([
      { key: 'booking_hold_minutes', value: 15, category: 'BOOKING' },
      { key: 'allow_owner_contact_before_booking', value: false, category: 'PRIVACY' },
    ]);
    await SubscriptionPlan.create(
      DEFAULT_PLAN_DEFINITIONS.filter((p) => ['START', 'PLUS'].includes(p.code))
    );
  });

  afterAll(async () => {
    await mongoose.disconnect();
    if (replSet) await replSet.stop();
  });

  it('reports pending updates in dry-run without modifying DB, applies cleanly, and is idempotent', async () => {
    const dryRun = await syncLiveV2Settings({ apply: false });
    expect(dryRun.mode).toBe('dry-run');
    expect(dryRun.locationAction).toBe('INSERT');
    expect(dryRun.activePlans).toEqual(['PLUS', 'START']);
    expect(dryRun.changes.find((c) => c.key === 'booking_hold_minutes')).toEqual({
      key: 'booking_hold_minutes',
      from: 15,
      to: 180,
      action: 'UPDATE',
    });
    expect(dryRun.changes.find((c) => c.key === 'allow_owner_contact_before_booking')).toEqual({
      key: 'allow_owner_contact_before_booking',
      from: false,
      to: true,
      action: 'UPDATE',
    });

    // Ensure dry-run did not mutate DB
    const beforeHold = await PlatformSetting.findOne({ key: 'booking_hold_minutes' }).lean();
    expect(beforeHold.value).toBe(15);
    expect(await Location.findOne({ slug: 'visakhapatnam' }).lean()).toBeNull();

    // Apply updates
    const applied = await syncLiveV2Settings({ apply: true });
    expect(applied.mode).toBe('apply');
    expect((await PlatformSetting.findOne({ key: 'booking_hold_minutes' }).lean()).value).toBe(180);
    expect((await PlatformSetting.findOne({ key: 'allow_owner_contact_before_booking' }).lean()).value).toBe(true);
    expect((await PlatformSetting.findOne({ key: 'plan_free_period_months' }).lean()).value).toBe(3);
    expect((await PlatformSetting.findOne({ key: 'hold_rehold_cooldown_hours' }).lean()).value).toBe(24);
    expect((await PlatformSetting.findOne({ key: 'plan_autopay_required' }).lean()).value).toBe(true);
    const vizag = await Location.findOne({ slug: 'visakhapatnam' }).lean();
    expect(vizag).toBeTruthy();
    expect(vizag.localities).toHaveLength(6);

    // Second apply is a clean idempotent no-op
    const secondRun = await syncLiveV2Settings({ apply: true });
    expect(secondRun.locationAction).toBe('OK');
    expect(secondRun.changes.every((c) => c.action === 'OK')).toBe(true);
  });
});
