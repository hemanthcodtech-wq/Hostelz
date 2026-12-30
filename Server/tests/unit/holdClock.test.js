import { describe, expect, it } from 'vitest';
import { calculateExtendedHoldExpiry, calculateHoldExpiryIST } from '../../src/utils/holdClock.js';
import { addCalendarMonths } from '../../src/constants/planFeatures.js';

function toISTParts(date) {
  const ist = new Date(date.getTime() + 330 * 60 * 1000);
  return {
    day: ist.getUTCDate(),
    hour: ist.getUTCHours(),
    minute: ist.getUTCMinutes(),
  };
}

describe('holdClock IST 8 AM–9 PM timer', () => {
  it('10:00 AM IST + 3h expires at 1:00 PM IST same day', () => {
    const start = new Date('2026-12-30T04:30:00.000Z'); // 10:00 IST
    const exp = calculateHoldExpiryIST(start, 180);
    expect(toISTParts(exp)).toEqual({ day: 30, hour: 13, minute: 0 });
  });

  it('8:00 PM IST + 3h pauses at 9 PM and expires at 10:00 AM IST next day', () => {
    const start = new Date('2026-12-30T14:30:00.000Z'); // 20:00 IST
    const exp = calculateHoldExpiryIST(start, 180);
    expect(toISTParts(exp)).toEqual({ day: 31, hour: 10, minute: 0 });
  });

  it('11:00 PM IST + 3h starts counting at 8 AM next day and expires at 11:00 AM IST', () => {
    const start = new Date('2026-12-30T17:30:00.000Z'); // 23:00 IST
    const exp = calculateHoldExpiryIST(start, 180);
    expect(toISTParts(exp)).toEqual({ day: 31, hour: 11, minute: 0 });
  });

  it('6:30 AM IST + 3h starts counting at 8 AM same day and expires at 11:00 AM IST', () => {
    const start = new Date('2026-12-30T01:00:00.000Z'); // 06:30 IST
    const exp = calculateHoldExpiryIST(start, 180);
    expect(toISTParts(exp)).toEqual({ day: 30, hour: 11, minute: 0 });
  });

  it('9:00 PM IST + 3h expires at 11:00 AM IST next day', () => {
    const start = new Date('2026-12-30T15:30:00.000Z'); // 21:00 IST
    const exp = calculateHoldExpiryIST(start, 180);
    expect(toISTParts(exp)).toEqual({ day: 31, hour: 11, minute: 0 });
  });

  it('enforces strict 24h extension cap from startedAt', () => {
    const now = Date.now();
    const startedAt = new Date(now - 10 * 60 * 1000);
    const currentExpiry = new Date(now + 3 * 60 * 60 * 1000);
    const ext2h = calculateExtendedHoldExpiry(startedAt, currentExpiry, 2);
    expect(ext2h.getTime()).toBe(currentExpiry.getTime() + 2 * 60 * 60 * 1000);

    expect(() => calculateExtendedHoldExpiry(startedAt, currentExpiry, 22)).toThrow(/24 hours/i);
    expect(() => calculateExtendedHoldExpiry(startedAt, currentExpiry, 0)).toThrow();
  });

  it('adds calendar months accurately including leap-day clamping', () => {
    expect(addCalendarMonths(new Date('2026-01-31T00:00:00.000Z'), 1).toISOString()).toBe(
      '2026-02-28T00:00:00.000Z'
    );
    expect(addCalendarMonths(new Date('2026-01-15T00:00:00.000Z'), 3).toISOString()).toBe(
      '2026-04-15T00:00:00.000Z'
    );
  });
});
