import env from './env.js';
import { serviceUnavailable } from '../utils/ApiError.js';

export const DEFAULT_MAP_CENTER = [78.4867, 17.385]; // [lng, lat] Hyderabad

const VALID_PROFILES = new Set(['driving', 'walking', 'cycling']);

export function getMapboxServerToken() {
  return env.MAPS_API_KEY || env.MAPBOX_PUBLIC_TOKEN || '';
}

export function getMapboxPublicToken() {
  if (env.MAPBOX_PUBLIC_TOKEN && env.MAPBOX_PUBLIC_TOKEN.startsWith('pk.')) {
    return env.MAPBOX_PUBLIC_TOKEN;
  }
  if (env.MAPS_API_KEY && env.MAPS_API_KEY.startsWith('pk.')) {
    return env.MAPS_API_KEY;
  }
  return '';
}

export function isMapsConfigured() {
  return Boolean(getMapboxServerToken());
}

export function normalizeMapboxFeature(feature) {
  if (!feature || typeof feature !== 'object') return null;
  const props = feature.properties || {};
  const ctx = props.context || {};
  const rawCoords = feature.geometry?.coordinates;
  const lng = Number(rawCoords?.[0] ?? props.coordinates?.longitude);
  const lat = Number(rawCoords?.[1] ?? props.coordinates?.latitude);

  if (!Number.isFinite(lng) || !Number.isFinite(lat)) return null;

  const locality =
    ctx.neighborhood?.name ||
    ctx.locality?.name ||
    ctx.district?.name ||
    props.name ||
    '';
  const city =
    ctx.place?.name ||
    ctx.district?.name ||
    ctx.locality?.name ||
    '';
  const state = ctx.region?.name || '';
  const pincode = ctx.postcode?.name || '';
  const country = ctx.country?.name || '';
  const name = props.name || props.name_preferred || locality || city || '';
  const fullAddress =
    props.full_address ||
    props.place_formatted ||
    [name, locality, city, state, pincode].filter(Boolean).join(', ');

  return {
    placeId: feature.id || props.mapbox_id || '',
    name,
    fullAddress,
    locality,
    city,
    state,
    pincode,
    country,
    coordinates: [lng, lat],
    lng,
    lat,
  };
}

async function fetchMapboxJson(url) {
  const headers = { Accept: 'application/json' };
  if (env.FRONTEND_URL) {
    headers.Referer = `${env.FRONTEND_URL.replace(/\/+$/, '')}/`;
  }
  const response = await fetch(url, {
    signal: AbortSignal.timeout(8000),
    headers,
  });

  if (!response.ok) {
    let message = `Mapbox API error (${response.status})`;
    try {
      const errBody = await response.json();
      if (errBody?.message) message = errBody.message;
    } catch {
      // Ignore non-JSON error body
    }
    const err = new Error(message);
    err.status = response.status;
    throw err;
  }

  return response.json();
}

export async function geocodeForward({
  query,
  proximity,
  country = 'IN',
  limit = 5,
  types,
} = {}) {
  const token = getMapboxServerToken();
  if (!token) {
    throw serviceUnavailable('Mapbox is not configured', 'MAPS_NOT_CONFIGURED');
  }

  const trimmed = String(query || '').trim();
  if (!trimmed) return [];

  const clampedLimit = Math.min(Math.max(Number(limit) || 5, 1), 10);
  const url = new URL('https://api.mapbox.com/search/geocode/v6/forward');
  url.searchParams.set('q', trimmed);
  url.searchParams.set('limit', String(clampedLimit));
  url.searchParams.set('access_token', token);
  if (country) url.searchParams.set('country', country);
  if (types) url.searchParams.set('types', types);
  if (proximity && Array.isArray(proximity) && proximity.length === 2) {
    const [pLng, pLat] = proximity.map(Number);
    if (Number.isFinite(pLng) && Number.isFinite(pLat)) {
      url.searchParams.set('proximity', `${pLng},${pLat}`);
    }
  }

  const data = await fetchMapboxJson(url.toString());
  const features = Array.isArray(data?.features) ? data.features : [];
  return features.map(normalizeMapboxFeature).filter(Boolean);
}

export async function geocodeReverse({ lng, lat, limit = 1 } = {}) {
  const token = getMapboxServerToken();
  if (!token) {
    throw serviceUnavailable('Mapbox is not configured', 'MAPS_NOT_CONFIGURED');
  }

  const numLng = Number(lng);
  const numLat = Number(lat);
  if (!Number.isFinite(numLng) || !Number.isFinite(numLat)) return null;

  const clampedLimit = Math.min(Math.max(Number(limit) || 1, 1), 5);
  const url = new URL('https://api.mapbox.com/search/geocode/v6/reverse');
  url.searchParams.set('longitude', String(numLng));
  url.searchParams.set('latitude', String(numLat));
  url.searchParams.set('limit', String(clampedLimit));
  url.searchParams.set('access_token', token);

  const data = await fetchMapboxJson(url.toString());
  const features = Array.isArray(data?.features) ? data.features : [];
  return normalizeMapboxFeature(features[0]) || null;
}

export async function getDirections({
  fromLng,
  fromLat,
  toLng,
  toLat,
  profile = 'driving',
} = {}) {
  const token = getMapboxServerToken();
  if (!token) {
    throw serviceUnavailable('Mapbox is not configured', 'MAPS_NOT_CONFIGURED');
  }

  const safeProfile = VALID_PROFILES.has(profile) ? profile : 'driving';
  const fLng = Number(fromLng);
  const fLat = Number(fromLat);
  const tLng = Number(toLng);
  const tLat = Number(toLat);

  if (
    !Number.isFinite(fLng) ||
    !Number.isFinite(fLat) ||
    !Number.isFinite(tLng) ||
    !Number.isFinite(tLat)
  ) {
    return null;
  }

  const coords = `${fLng},${fLat};${tLng},${tLat}`;
  const url = new URL(`https://api.mapbox.com/directions/v5/mapbox/${safeProfile}/${coords}`);
  url.searchParams.set('geometries', 'geojson');
  url.searchParams.set('overview', 'simplified');
  url.searchParams.set('access_token', token);

  const data = await fetchMapboxJson(url.toString());
  const route = Array.isArray(data?.routes) ? data.routes[0] : null;
  if (!route) return null;

  return {
    profile: safeProfile,
    distanceMeters: Math.round(route.distance || 0),
    distanceKm: Number(((route.distance || 0) / 1000).toFixed(2)),
    durationSeconds: Math.round(route.duration || 0),
    durationMinutes: Math.max(1, Math.round((route.duration || 0) / 60)),
    geometry: route.geometry || null,
  };
}

export async function checkMapboxAccess() {
  if (!isMapsConfigured()) {
    return {
      ok: false,
      configured: false,
      reason: 'MAPS_API_KEY is not set',
    };
  }

  const results = await geocodeForward({
    query: 'Hyderabad',
    country: 'IN',
    limit: 1,
  });
  const first = results[0];
  if (!first || !Number.isFinite(first.lng) || !Number.isFinite(first.lat)) {
    throw new Error('Geocoding probe returned no valid coordinates');
  }

  return {
    ok: true,
    configured: true,
    provider: 'mapbox',
    samplePlace: first.fullAddress || first.name,
  };
}
