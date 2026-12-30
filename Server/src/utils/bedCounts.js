export const BED_BUCKET_KEYS = Object.freeze([
  'occupied',
  'booked',
  'onHold',
  'vacant',
  'blocked',
]);

export const BED_BUCKET_LABELS = Object.freeze({
  occupied: 'Occupied',
  booked: 'Booked',
  onHold: 'On hold',
  vacant: 'Vacant',
  blocked: 'Blocked',
});

/**
 * Maps any raw Bed.status enum value into exactly one of the 5 unified statuses:
 * occupied | booked | onHold | vacant | blocked
 */
export function classifyBedStatus(status) {
  switch (String(status || '').toUpperCase()) {
    case 'OCCUPIED':
    case 'NOTICE_PERIOD':
      return 'occupied';
    case 'CONFIRMED':
      return 'booked';
    case 'HELD':
    case 'HOLD':
    case 'PENDING_APPROVAL':
      return 'onHold';
    case 'AVAILABLE':
      return 'vacant';
    case 'BLOCKED':
    case 'MAINTENANCE':
    default:
      return 'blocked';
  }
}

/**
 * Computes the single authoritative 5-status bed summary.
 * Invariant: occupied + booked + onHold + vacant + blocked === total.
 *
 * When a property has zero Bed documents (e.g. Start plan using manual counts),
 * falls back to property.totalBedsCount / property.availableBedsCount if provided.
 */
export function summarizeBedCounts(beds = [], fallbackProperty = null) {
  const counts = {
    total: 0,
    occupied: 0,
    booked: 0,
    onHold: 0,
    vacant: 0,
    blocked: 0,
    noticePeriod: 0,
    occupancyPercent: 0,
  };

  if (Array.isArray(beds) && beds.length > 0) {
    for (const bed of beds) {
      const bucket = classifyBedStatus(bed?.status);
      counts[bucket] += 1;
      if (String(bed?.status || '').toUpperCase() === 'NOTICE_PERIOD') {
        counts.noticePeriod += 1;
      }
    }
    counts.total =
      counts.occupied + counts.booked + counts.onHold + counts.vacant + counts.blocked;
  } else if (fallbackProperty && Number(fallbackProperty.totalBedsCount || 0) > 0) {
    const total = Math.max(0, Math.round(Number(fallbackProperty.totalBedsCount)));
    const rawAvail = Number(fallbackProperty.availableBedsCount ?? 0);
    const vacant = Math.min(total, Math.max(0, Math.round(rawAvail)));
    counts.total = total;
    counts.vacant = vacant;
    counts.occupied = total - vacant;
  }

  counts.occupancyPercent =
    counts.total > 0 ? Math.round((counts.occupied / counts.total) * 1000) / 10 : 0;

  return counts;
}

/**
 * Groups Bed documents by property ID and computes unified 5-status counts per property,
 * preserving Start-plan manual fallback counts for properties with zero Bed documents.
 */
export function groupBedCountsByProperty(beds = [], properties = []) {
  const bedsByProp = new Map();
  for (const bed of beds) {
    const pid = String(bed?.property?._id || bed?.property || '');
    if (!pid) continue;
    let list = bedsByProp.get(pid);
    if (!list) {
      list = [];
      bedsByProp.set(pid, list);
    }
    list.push(bed);
  }

  const propById = new Map();
  for (const prop of properties) {
    propById.set(String(prop._id), prop);
  }

  const result = new Map();
  for (const [pid, prop] of propById.entries()) {
    result.set(pid, summarizeBedCounts(bedsByProp.get(pid) || [], prop));
  }
  for (const [pid, propBeds] of bedsByProp.entries()) {
    if (!result.has(pid)) {
      result.set(pid, summarizeBedCounts(propBeds, null));
    }
  }
  return result;
}

/**
 * Sums multiple property BedCounts objects into a single aggregate summary.
 */
export function mergeBedCounts(countsList = []) {
  const merged = {
    total: 0,
    occupied: 0,
    booked: 0,
    onHold: 0,
    vacant: 0,
    blocked: 0,
    noticePeriod: 0,
    occupancyPercent: 0,
  };
  for (const c of countsList) {
    if (!c) continue;
    merged.occupied += Number(c.occupied || 0);
    merged.booked += Number(c.booked || 0);
    merged.onHold += Number(c.onHold || 0);
    merged.vacant += Number(c.vacant || 0);
    merged.blocked += Number(c.blocked || 0);
    merged.noticePeriod += Number(c.noticePeriod || 0);
  }
  merged.total =
    merged.occupied + merged.booked + merged.onHold + merged.vacant + merged.blocked;
  merged.occupancyPercent =
    merged.total > 0 ? Math.round((merged.occupied / merged.total) * 1000) / 10 : 0;
  return merged;
}
