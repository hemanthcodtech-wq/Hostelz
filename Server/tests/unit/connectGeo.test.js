import { describe, expect, it } from 'vitest';
import {
  COARSE_GRID_DEG,
  formatRoughDistanceLabel,
  getPublicAreaPresets,
  haversineDistanceKm,
  snapToRoughGrid,
} from '../../src/utils/connectGeo.js';

describe('connectGeo rough location utilities', () => {
  it('snaps coordinates onto a coarse grid cell without keeping exact GPS precision', () => {
    const rawLat = 17.744321;
    const rawLng = 83.336789;
    const snapped = snapToRoughGrid(rawLat, rawLng);

    expect(snapped.coordinates).toEqual([snapped.lng, snapped.lat]);
    expect(Math.abs(snapped.lat - rawLat)).toBeLessThanOrEqual(COARSE_GRID_DEG / 2 + 0.0001);
    expect(Math.abs(snapped.lng - rawLng)).toBeLessThanOrEqual(COARSE_GRID_DEG / 2 + 0.0001);
    expect(snapped.lat).not.toBe(rawLat);
    expect(snapped.lng).not.toBe(rawLng);
  });

  it('rejects invalid latitude and longitude inputs', () => {
    expect(() => snapToRoughGrid(95, 83.3)).toThrow();
    expect(() => snapToRoughGrid(17.7, -190)).toThrow();
    expect(() => snapToRoughGrid('abc', 83.3)).toThrow();
  });

  it('computes haversine distance accurately and formats rough labels', () => {
    const zero = haversineDistanceKm(17.744, 83.336, 17.744, 83.336);
    expect(zero).toBeCloseTo(0, 5);

    const approx = haversineDistanceKm(17.744, 83.336, 17.758, 83.346);
    expect(approx).toBeGreaterThan(1.5);
    expect(approx).toBeLessThan(2.5);

    expect(formatRoughDistanceLabel(0.4)).toBe('within 1 km');
    expect(formatRoughDistanceLabel(1.8)).toBe('within 2 km');
    expect(formatRoughDistanceLabel(4.2)).toBe('within 5 km');
    expect(formatRoughDistanceLabel(8.9)).toBe('within 10 km');
    expect(formatRoughDistanceLabel(19.0)).toBe('within 25 km');
    expect(formatRoughDistanceLabel(40.0)).toBe('25+ km away');
  });

  it('never exposes coordinates in public area presets and lists Visakhapatnam first', () => {
    const presets = getPublicAreaPresets();
    expect(presets.length).toBeGreaterThan(5);
    expect(presets[0].city).toBe('Visakhapatnam');
    for (const preset of presets) {
      expect(preset.key).toBeTruthy();
      expect(preset.label).toBeTruthy();
      expect(preset.city).toBeTruthy();
      expect(preset.lat).toBeUndefined();
      expect(preset.lng).toBeUndefined();
      expect(preset.coordinates).toBeUndefined();
    }
  });
});
