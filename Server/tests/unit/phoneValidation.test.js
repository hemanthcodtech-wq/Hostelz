import { describe, expect, it } from 'vitest';
import { isDummyIndianPhone, validateGenuineIndianPhone } from '../../src/utils/phone.js';

describe('Indian mobile dummy-number validation', () => {
  it('blocks all dummy, repeated, and sequential numbers', () => {
    const dummySamples = [
      '0000000000',
      '1234567890',
      '0123456789',
      '9876543210',
      '9999999999',
      '8888888888',
      '7777777777',
      '6666666666',
      '9898989898',
      '9090909090',
      '9000000001',
      '9888888888',
      '9999900000',
      '+919999999999',
      '+911234567890',
    ];
    for (const num of dummySamples) {
      expect(isDummyIndianPhone(num), `Expected ${num} to be flagged dummy`).toBe(true);
      const check = validateGenuineIndianPhone(num);
      expect(check.valid, `Expected ${num} to be rejected`).toBe(false);
    }
  });

  it('rejects numbers not starting with 6, 7, 8, or 9 or invalid length', () => {
    for (const bad of ['', '12345', '5123456789', '4987654321', '98765abcde', '9876543210123']) {
      const check = validateGenuineIndianPhone(bad);
      expect(check.valid).toBe(false);
      expect(check.code).toBe('INVALID_PHONE');
    }
  });

  it('accepts genuine Indian mobile numbers starting with 6, 7, 8, or 9', () => {
    const validSamples = [
      ['9502155091', '+919502155091'],
      ['+91 81234 56790', '+918123456790'],
      ['07987654321', '+917987654321'],
      ['6301245678', '+916301245678'],
    ];
    for (const [input, expected] of validSamples) {
      const check = validateGenuineIndianPhone(input);
      expect(check.valid, `Expected ${input} to be valid`).toBe(true);
      expect(check.normalized).toBe(expected);
    }
  });
});
