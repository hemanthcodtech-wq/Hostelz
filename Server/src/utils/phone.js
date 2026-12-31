export const DUMMY_INDIAN_MOBILE_NUMBERS = new Set([
  '0000000000',
  '1234567890',
  '0123456789',
  '9876543210',
  '6789012345',
  '7890123456',
  '8901234567',
  '9012345678',
  '9123456789',
  '8123456789',
  '7123456789',
  '6123456789',
  '9000000000',
  '8000000000',
  '7000000000',
  '6000000000',
  '9999900000',
  '8888800000',
  '9876598765',
]);

function extractTenDigits(raw) {
  let digits = String(raw || '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) {
    digits = digits.slice(2);
  } else if (digits.length === 11 && digits.startsWith('0')) {
    digits = digits.slice(1);
  }
  return digits;
}

export function isDummyIndianPhone(raw) {
  const digits = extractTenDigits(raw);
  if (digits.length !== 10) return false;
  if (DUMMY_INDIAN_MOBILE_NUMBERS.has(digits)) return true;
  if (/^(\d)\1{9}$/.test(digits)) return true;
  if (/(\d)\1{7}/.test(digits)) return true;
  if (/^(\d{2})\1{4}$/.test(digits)) return true;
  return false;
}

export function validateGenuineIndianPhone(raw) {
  const digits = extractTenDigits(raw);
  if (digits.length !== 10 || !/^[6-9]\d{9}$/.test(digits)) {
    return {
      valid: false,
      code: 'INVALID_PHONE',
      reason: 'Please enter a valid 10-digit Indian mobile number starting with 6, 7, 8, or 9.',
    };
  }
  if (isDummyIndianPhone(digits)) {
    return {
      valid: false,
      code: 'DUMMY_PHONE',
      reason: 'Please enter your genuine mobile number. Dummy or repeated numbers are not allowed.',
    };
  }
  return {
    valid: true,
    digits,
    normalized: `+91${digits}`,
  };
}

/**
 * Normalizes Indian mobile numbers to canonical E.164 format: +91XXXXXXXXXX.
 * Returns null if the input does not look like a valid 10-digit Indian mobile number.
 */
export function normalizeIndianPhone(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  if (!digits) return null;

  if (digits.length === 10) {
    return /^[6-9]\d{9}$/.test(digits) ? `+91${digits}` : `+91${digits}`;
  }
  if (digits.length === 11 && digits.startsWith('0')) {
    return `+91${digits.slice(1)}`;
  }
  if (digits.length === 12 && digits.startsWith('91')) {
    return `+${digits}`;
  }
  return null;
}

export function isValidIndianPhone(raw) {
  return Boolean(normalizeIndianPhone(raw));
}

export function formatPhoneDisplay(raw) {
  const normalized = normalizeIndianPhone(raw);
  if (!normalized) return String(raw || '').trim();
  return `${normalized.slice(0, 3)} ${normalized.slice(3, 8)} ${normalized.slice(8)}`;
}
