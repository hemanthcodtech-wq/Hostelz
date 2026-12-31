import { badRequest } from './ApiError.js';

export const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const MS_PER_MIN = 60 * 1000;
const MS_PER_DAY = 24 * 60 * 60 * 1000;
export const HOLD_WINDOW_START_MIN = 8 * 60; // 08:00 AM IST
export const HOLD_WINDOW_END_MIN = 21 * 60; // 09:00 PM IST

/**
 * Calculates the expiry timestamp for a hold where the clock ONLY runs
 * between 08:00 AM and 09:00 PM IST (Asia/Kolkata, UTC+05:30).
 *
 * Examples (activeMinutes = 180):
 *  - 10:00 AM IST -> 01:00 PM IST same day
 *  - 08:00 PM IST -> 10:00 AM IST next day (1 hr tonight + 2 hrs tomorrow morning)
 *  - 11:00 PM IST -> 11:00 AM IST next day
 */
export function calculateHoldExpiryIST(startDate = new Date(), activeMinutes = 180) {
  let remaining = Math.max(0, Math.round(Number(activeMinutes) || 0));
  let cursor = new Date(startDate).getTime() + IST_OFFSET_MS;

  if (remaining === 0) {
    return new Date(cursor - IST_OFFSET_MS);
  }

  let guard = 0;
  while (remaining > 0 && guard < 365) {
    guard += 1;
    const dayStartMs = Math.floor(cursor / MS_PER_DAY) * MS_PER_DAY;
    const minOfDay = (cursor - dayStartMs) / MS_PER_MIN;

    if (minOfDay < HOLD_WINDOW_START_MIN) {
      cursor = dayStartMs + HOLD_WINDOW_START_MIN * MS_PER_MIN;
      continue;
    }

    if (minOfDay >= HOLD_WINDOW_END_MIN) {
      cursor = dayStartMs + MS_PER_DAY + HOLD_WINDOW_START_MIN * MS_PER_MIN;
      continue;
    }

    const availToday = HOLD_WINDOW_END_MIN - minOfDay;
    const take = Math.min(remaining, availToday);
    cursor += take * MS_PER_MIN;
    remaining -= take;
  }

  return new Date(cursor - IST_OFFSET_MS);
}

/**
 * Extends an active hold by `extendHours`, capped strictly at 24 hours total
 * elapsed from `startedAt`.
 */
export function calculateExtendedHoldExpiry(startedAt, currentExpiresAt, extendHours) {
  const hours = Number(extendHours);
  if (!Number.isFinite(hours) || hours <= 0) {
    throw badRequest('Extension hours must be a positive number', 'INVALID_EXTENSION_HOURS');
  }

  const startedMs = new Date(startedAt).getTime();
  const maxAllowedMs = startedMs + MS_PER_DAY;
  const baseMs = Math.max(Date.now(), new Date(currentExpiresAt).getTime());
  const candidateMs = baseMs + hours * 60 * MS_PER_MIN;

  if (candidateMs > maxAllowedMs) {
    throw badRequest(
      'A hold cannot be extended beyond 24 hours in total from when it started.',
      'HOLD_MAX_EXTENSION_EXCEEDED'
    );
  }

  return new Date(candidateMs);
}
