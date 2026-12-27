import { appEnv } from '../config/env';

export function paiseToRupees(paise) {
  return Math.round(Number(paise || 0)) / 100;
}

export function formatINR(paise, { compact = false } = {}) {
  const rupees = paiseToRupees(paise);
  if (compact && rupees >= 100000) {
    return `₹${(rupees / 100000).toFixed(1)}L`;
  }
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(rupees);
}

export function formatDateIN(dateValue) {
  if (!dateValue) return '—';
  const d = new Date(dateValue);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function cn(...classes) {
  return classes.filter(Boolean).join(' ');
}

export function resolveMediaUrl(url, fallback = '/images/room-lakeview.jpg') {
  if (!url) return fallback;
  if (/^(https?:|data:|blob:)/i.test(url)) return url;
  if (url.startsWith('/api/') && /^https?:\/\//i.test(appEnv.apiBaseUrl)) {
    try {
      return `${new URL(appEnv.apiBaseUrl).origin}${url}`;
    } catch {
      return url;
    }
  }
  return url;
}

export function getErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  if (!error) return fallback;
  return (
    error.response?.data?.message ||
    error.message ||
    fallback
  );
}
