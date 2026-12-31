import { badRequest } from './ApiError.js';

export const COARSE_GRID_DEG = 0.015; // ~1.65 km cell

export function snapToRoughGrid(lat, lng) {
  const numLat = Number(lat);
  const numLng = Number(lng);
  if (!Number.isFinite(numLat) || numLat < -90 || numLat > 90) {
    throw badRequest('Invalid latitude value', 'INVALID_COORDINATES');
  }
  if (!Number.isFinite(numLng) || numLng < -180 || numLng > 180) {
    throw badRequest('Invalid longitude value', 'INVALID_COORDINATES');
  }
  const snappedLat = Number((Math.round(numLat / COARSE_GRID_DEG) * COARSE_GRID_DEG).toFixed(4));
  const snappedLng = Number((Math.round(numLng / COARSE_GRID_DEG) * COARSE_GRID_DEG).toFixed(4));
  return {
    lat: snappedLat,
    lng: snappedLng,
    coordinates: [snappedLng, snappedLat],
  };
}

export function haversineDistanceKm(lat1, lng1, lat2, lng2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export function formatRoughDistanceLabel(distanceKm) {
  const d = Number(distanceKm);
  if (!Number.isFinite(d) || d <= 1) return 'within 1 km';
  if (d <= 2) return 'within 2 km';
  if (d <= 5) return 'within 5 km';
  if (d <= 10) return 'within 10 km';
  if (d <= 25) return 'within 25 km';
  return '25+ km away';
}

const RAW_AREA_PRESETS = [
  { key: 'vizag-mvp', label: 'MVP Colony', city: 'Visakhapatnam', lat: 17.744, lng: 83.336 },
  { key: 'vizag-rushikonda', label: 'Rushikonda', city: 'Visakhapatnam', lat: 17.782, lng: 83.385 },
  { key: 'vizag-madhurawada', label: 'Madhurawada', city: 'Visakhapatnam', lat: 17.807, lng: 83.356 },
  { key: 'vizag-dwaraka', label: 'Dwaraka Nagar', city: 'Visakhapatnam', lat: 17.728, lng: 83.307 },
  { key: 'vizag-gajuwaka', label: 'Gajuwaka', city: 'Visakhapatnam', lat: 17.688, lng: 83.208 },
  { key: 'hyd-madhapur', label: 'Madhapur', city: 'Hyderabad', lat: 17.448, lng: 78.391 },
  { key: 'hyd-gachibowli', label: 'Gachibowli', city: 'Hyderabad', lat: 17.44, lng: 78.348 },
  { key: 'hyd-kondapur', label: 'Kondapur', city: 'Hyderabad', lat: 17.469, lng: 78.358 },
  { key: 'hyd-ameerpet', label: 'Ameerpet', city: 'Hyderabad', lat: 17.437, lng: 78.448 },
  { key: 'blr-koramangala', label: 'Koramangala', city: 'Bengaluru', lat: 12.935, lng: 77.624 },
  { key: 'blr-hsr', label: 'HSR Layout', city: 'Bengaluru', lat: 12.912, lng: 77.644 },
  { key: 'blr-whitefield', label: 'Whitefield', city: 'Bengaluru', lat: 12.97, lng: 77.75 },
  { key: 'pune-hinjewadi', label: 'Hinjewadi', city: 'Pune', lat: 18.591, lng: 73.738 },
  { key: 'pune-viman-nagar', label: 'Viman Nagar', city: 'Pune', lat: 18.567, lng: 73.914 },
  { key: 'chn-omr', label: 'OMR / Thoraipakkam', city: 'Chennai', lat: 12.941, lng: 80.236 },
  { key: 'chn-velachery', label: 'Velachery', city: 'Chennai', lat: 12.981, lng: 80.218 },
];

export const ROUGH_AREA_PRESETS = Object.freeze(
  RAW_AREA_PRESETS.map((preset) => {
    const snapped = snapToRoughGrid(preset.lat, preset.lng);
    return Object.freeze({
      key: preset.key,
      label: preset.label,
      city: preset.city,
      lat: snapped.lat,
      lng: snapped.lng,
    });
  })
);

export function getPublicAreaPresets() {
  return ROUGH_AREA_PRESETS.map(({ key, label, city }) => ({ key, label, city }));
}
