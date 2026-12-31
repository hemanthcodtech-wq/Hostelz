import { describe, expect, it } from 'vitest';
import en from '../../../client/src/locales/en.js';
import hi from '../../../client/src/locales/hi.js';
import te from '../../../client/src/locales/te.js';
import {
  getErrorMessage,
  getInitials,
  isRealPropertyPhoto,
} from '../../../client/src/utils/format.js';

function flattenKeys(obj, prefix = '') {
  const out = {};
  for (const [key, val] of Object.entries(obj)) {
    const next = prefix ? `${prefix}.${key}` : key;
    if (val && typeof val === 'object' && !Array.isArray(val)) {
      Object.assign(out, flattenKeys(val, next));
    } else {
      out[next] = val;
    }
  }
  return out;
}

describe('Client Utilities & i18n Dictionary Parity', () => {
  it('maintains 100% key parity across en, hi, and te with no empty translations', () => {
    const enFlat = flattenKeys(en);
    const hiFlat = flattenKeys(hi);
    const teFlat = flattenKeys(te);
    const enKeys = Object.keys(enFlat).sort();

    expect(Object.keys(hiFlat).sort()).toEqual(enKeys);
    expect(Object.keys(teFlat).sort()).toEqual(enKeys);

    for (const k of enKeys) {
      expect(String(enFlat[k] || '').trim().length, `en.${k}`).toBeGreaterThan(0);
      expect(String(hiFlat[k] || '').trim().length, `hi.${k}`).toBeGreaterThan(0);
      expect(String(teFlat[k] || '').trim().length, `te.${k}`).toBeGreaterThan(0);
    }
  });

  it('computes proper first+last initials for full names', () => {
    expect(getInitials('Aarav Mehta')).toBe('AM');
    expect(getInitials('Vikram Reddy')).toBe('VR');
    expect(getInitials('Arjun Deshmukh')).toBe('AD');
    expect(getInitials('Madhuri')).toBe('MA');
    expect(getInitials('', 'HZ')).toBe('HZ');
  });

  it('validates real property photo URLs cleanly without dropping seeded room photos', () => {
    expect(isRealPropertyPhoto('/images/room-staybuddy.jpg')).toBe(true);
    expect(isRealPropertyPhoto('/images/room-lakeview.jpg')).toBe(true);
    expect(isRealPropertyPhoto('https://example.com/hostel.jpg')).toBe(true);
    expect(isRealPropertyPhoto('/images/demo-placeholder.png')).toBe(false);
    expect(isRealPropertyPhoto('')).toBe(false);
    expect(isRealPropertyPhoto(null)).toBe(false);
  });

  it('returns user-friendly network and offline messages with no developer wording', () => {
    const netMsg = getErrorMessage({ code: 'ERR_NETWORK', message: 'Network Error' });
    expect(netMsg).not.toMatch(/backend is running/i);
    expect(netMsg).not.toMatch(/localhost/i);
    expect(netMsg).toMatch(/internet connection/i);

    const timeoutMsg = getErrorMessage({ code: 'ECONNABORTED', message: 'timeout of 30000ms exceeded' });
    expect(timeoutMsg).toMatch(/timed out/i);

    const apiMsg = getErrorMessage({ response: { data: { message: 'Invalid OTP' } } });
    expect(apiMsg).toBe('Invalid OTP');
  });
});
