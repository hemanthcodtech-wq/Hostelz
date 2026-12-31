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
