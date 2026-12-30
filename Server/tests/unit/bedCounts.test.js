import { describe, expect, it } from 'vitest';
import {
  classifyBedStatus,
  groupBedCountsByProperty,
  mergeBedCounts,
  summarizeBedCounts,
} from '../../src/utils/bedCounts.js';

describe('bedCounts unified 5-status helper', () => {
  it('classifies every raw Bed.status into exactly one of the 5 unified buckets', () => {
    expect(classifyBedStatus('OCCUPIED')).toBe('occupied');
    expect(classifyBedStatus('NOTICE_PERIOD')).toBe('occupied');
    expect(classifyBedStatus('CONFIRMED')).toBe('booked');
    expect(classifyBedStatus('HELD')).toBe('onHold');
    expect(classifyBedStatus('HOLD')).toBe('onHold');
    expect(classifyBedStatus('PENDING_APPROVAL')).toBe('onHold');
    expect(classifyBedStatus('AVAILABLE')).toBe('vacant');
    expect(classifyBedStatus('BLOCKED')).toBe('blocked');
    expect(classifyBedStatus('MAINTENANCE')).toBe('blocked');
  });

  it('maintains occupied + booked + onHold + vacant + blocked === total and tracks noticePeriod', () => {
    const beds = [
      { status: 'OCCUPIED' },
      { status: 'NOTICE_PERIOD' },
      { status: 'CONFIRMED' },
      { status: 'HELD' },
      { status: 'PENDING_APPROVAL' },
      { status: 'AVAILABLE' },
      { status: 'AVAILABLE' },
      { status: 'BLOCKED' },
      { status: 'MAINTENANCE' },
    ];
    const counts = summarizeBedCounts(beds);
    expect(counts.occupied).toBe(2);
    expect(counts.noticePeriod).toBe(1);
    expect(counts.booked).toBe(1);
    expect(counts.onHold).toBe(2);
    expect(counts.vacant).toBe(2);
    expect(counts.blocked).toBe(2);
    expect(
      counts.occupied + counts.booked + counts.onHold + counts.vacant + counts.blocked
    ).toBe(counts.total);
    expect(counts.total).toBe(9);
    expect(counts.occupancyPercent).toBe(22.2);
  });

  it('falls back to Start-plan manual property counts when beds array is empty', () => {
    const counts = summarizeBedCounts([], {
      totalBedsCount: 20,
      availableBedsCount: 7,
    });
    expect(counts.total).toBe(20);
    expect(counts.vacant).toBe(7);
    expect(counts.occupied).toBe(13);
    expect(counts.booked).toBe(0);
    expect(counts.onHold).toBe(0);
    expect(counts.blocked).toBe(0);
    expect(counts.occupancyPercent).toBe(65);
  });

  it('groups per-property counts and merges totals accurately', () => {
    const p1 = { _id: 'p1', totalBedsCount: 0, availableBedsCount: 0 };
    const p2 = { _id: 'p2', totalBedsCount: 10, availableBedsCount: 4 };
    const beds = [
      { property: 'p1', status: 'OCCUPIED' },
      { property: 'p1', status: 'CONFIRMED' },
      { property: 'p1', status: 'AVAILABLE' },
      { property: 'p1', status: 'BLOCKED' },
    ];
    const grouped = groupBedCountsByProperty(beds, [p1, p2]);
    expect(grouped.get('p1')).toMatchObject({
      total: 4,
      occupied: 1,
      booked: 1,
      onHold: 0,
      vacant: 1,
      blocked: 1,
    });
    expect(grouped.get('p2')).toMatchObject({
      total: 10,
      occupied: 6,
      vacant: 4,
    });

    const merged = mergeBedCounts(Array.from(grouped.values()));
    expect(merged.total).toBe(14);
    expect(merged.occupied).toBe(7);
    expect(merged.booked).toBe(1);
    expect(merged.vacant).toBe(5);
    expect(merged.blocked).toBe(1);
  });
});
