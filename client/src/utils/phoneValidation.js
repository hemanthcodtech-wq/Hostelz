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

export function extractIndianMobileDigits(raw) {
  let digits = String(raw || '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) {
    digits = digits.slice(2);
  } else if (digits.length === 11 && digits.startsWith('0')) {
    digits = digits.slice(1);
  }
  return digits.slice(0, 10);
}

export function isDummyIndianMobile(raw) {
  const digits = extractIndianMobileDigits(raw);
  if (digits.length !== 10) return false;
  if (DUMMY_INDIAN_MOBILE_NUMBERS.has(digits)) return true;
  if (/^(\d)\1{9}$/.test(digits)) return true;
  if (/(\d)\1{7}/.test(digits)) return true;
  if (/^(\d{2})\1{4}$/.test(digits)) return true;
  return false;
}

export function validateCustomerIndianMobile(raw) {
  const digits = extractIndianMobileDigits(raw);
  if (digits.length !== 10 || !/^[6-9]\d{9}$/.test(digits)) {
    return {
      valid: false,
      digits,
      normalized: '',
      error: 'Please enter a valid 10-digit Indian mobile number starting with 6, 7, 8, or 9.',
    };
  }
  if (isDummyIndianMobile(digits)) {
    return {
      valid: false,
      digits,
      normalized: '',
      error: 'Please enter your genuine mobile number. Dummy or repeated numbers are not allowed.',
    };
  }
  return {
    valid: true,
    digits,
    normalized: `+91${digits}`,
    error: '',
  };
}

export function formatIndianMobileDisplay(raw) {
  const digits = extractIndianMobileDigits(raw);
  if (digits.length !== 10) return raw ? String(raw) : '';
  return `+91 ${digits.slice(0, 5)} ${digits.slice(5)}`;
}
