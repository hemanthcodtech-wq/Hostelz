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

export function formatISTDateTime(dateValue) {
  if (!dateValue) return '—';
  const d = new Date(dateValue);
  if (Number.isNaN(d.getTime())) return '—';
  return `${d.toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  })} IST`;
}

export function formatHoldCountdown(expiresAt, nowMs = Date.now()) {
  if (!expiresAt) return '—';
  const diff = new Date(expiresAt).getTime() - nowMs;
  if (diff <= 0) return 'Expired';
  const totalSec = Math.floor(diff / 1000);
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const pad = (n) => String(n).padStart(2, '0');
  return hrs > 0 ? `${hrs}h ${pad(mins)}m ${pad(secs)}s` : `${pad(mins)}m ${pad(secs)}s`;
}

export function cn(...classes) {
  return classes.filter(Boolean).join(' ');
}

export function resolveMediaUrl(url, fallback = '') {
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

export function isRealPropertyPhoto(url) {
  const clean = String(url || '').trim();
  if (!clean) return false;
  if (clean.includes('/images/demo')) return false;
  return true;
}

export function getErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  if (!error) return fallback;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return 'You appear to be offline. Please check your internet connection and try again.';
  }
  if (error.response?.data?.message) {
    return error.response.data.message;
  }
  if (error.code === 'ECONNABORTED' || /timeout/i.test(String(error.message || ''))) {
    return 'Request timed out — the server took too long to respond. Please check your connection and try again.';
  }
  if (error.code === 'ERR_NETWORK') {
    return 'Unable to reach Hostelzzz right now. Please check your internet connection and try again.';
  }
  return error.message || fallback;
}

export function getInitials(name, fallback = 'HZ') {
  const cleaned = String(name || '').trim();
  if (!cleaned) return fallback;
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }
  return cleaned.slice(0, 2).toUpperCase();
}

export function maskPhone(phone) {
  const raw = String(phone || '').trim();
  if (!raw) return 'Not provided';
  const digits = raw.replace(/\D/g, '');
  if (digits.length < 6) return '••••••';
  const prefix = digits.length > 10 ? `+${digits.slice(0, digits.length - 10)} ${digits.slice(-10, -8)}` : digits.slice(0, 2);
  const tail = digits.slice(-3);
  return `${prefix}•••••${tail}`;
}

export function maskEmail(email) {
  const raw = String(email || '').trim();
  if (!raw || !raw.includes('@')) return 'Not provided';
  const [local, domain] = raw.split('@');
  const head = local.slice(0, Math.min(3, local.length));
  return `${head}•••@${domain}`;
}
