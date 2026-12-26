import {
  DEFAULT_MAP_CENTER,
  geocodeForward,
  geocodeReverse,
  getDirections,
  getMapboxPublicToken,
  isMapsConfigured,
} from '../config/maps.js';
import { badRequest } from '../utils/ApiError.js';
import { asyncHandler, sendResponse } from '../utils/http.js';

const ALLOWED_PROFILES = new Set(['driving', 'walking', 'cycling']);

function parseFiniteCoord(value, min, max, label) {
  if (value === undefined || value === null || String(value).trim() === '') {
    throw badRequest(`${label} is required`, 'INVALID_COORDINATES');
  }
  const num = Number(value);
  if (!Number.isFinite(num) || num < min || num > max) {
    throw badRequest(`${label} must be a valid number between ${min} and ${max}`, 'INVALID_COORDINATES');
  }
  return num;
}

export const getMapsConfigCtrl = asyncHandler(async (_req, res) => {
  return sendResponse(res, {
    data: {
      configured: isMapsConfigured(),
      provider: 'mapbox',
      publicToken: getMapboxPublicToken(),
      defaultCenter: DEFAULT_MAP_CENTER,
      defaultZoom: 12,
    },
  });
});

export const searchPlacesCtrl = asyncHandler(async (req, res) => {
  const q = String(req.query.q || '').trim();
  if (q.length < 2 || q.length > 120) {
    throw badRequest('Search query "q" must be between 2 and 120 characters', 'INVALID_MAP_QUERY');
  }

  let proximity;
  if (
    req.query.lng !== undefined &&
    req.query.lat !== undefined &&
    String(req.query.lng).trim() !== '' &&
    String(req.query.lat).trim() !== ''
  ) {
    const pLng = Number(req.query.lng);
    const pLat = Number(req.query.lat);
    if (
      Number.isFinite(pLng) &&
      Number.isFinite(pLat) &&
      pLng >= -180 &&
      pLng <= 180 &&
      pLat >= -90 &&
      pLat <= 90
    ) {
      proximity = [pLng, pLat];
    }
  }

  const rawLimit = Number(req.query.limit || 5);
  const limit = Number.isFinite(rawLimit) ? Math.min(Math.max(Math.round(rawLimit), 1), 8) : 5;
  const country = req.query.country ? String(req.query.country).trim().toUpperCase() : 'IN';
  const types = req.query.types ? String(req.query.types).trim() : undefined;

  const results = await geocodeForward({ query: q, proximity, country, limit, types });
  return sendResponse(res, { data: { results } });
});

export const reverseGeocodeCtrl = asyncHandler(async (req, res) => {
  const lat = parseFiniteCoord(req.query.lat, -90, 90, 'lat');
  const lng = parseFiniteCoord(req.query.lng, -180, 180, 'lng');
  const place = await geocodeReverse({ lng, lat, limit: 1 });
  return sendResponse(res, { data: { place } });
});

export const getDirectionsCtrl = asyncHandler(async (req, res) => {
  const fromLat = parseFiniteCoord(req.query.fromLat, -90, 90, 'fromLat');
  const fromLng = parseFiniteCoord(req.query.fromLng, -180, 180, 'fromLng');
  const toLat = parseFiniteCoord(req.query.toLat, -90, 90, 'toLat');
  const toLng = parseFiniteCoord(req.query.toLng, -180, 180, 'toLng');
  const requestedProfile = String(req.query.profile || 'driving').toLowerCase();
  const profile = ALLOWED_PROFILES.has(requestedProfile) ? requestedProfile : 'driving';

  const route = await getDirections({ fromLng, fromLat, toLng, toLat, profile });
  return sendResponse(res, { data: { route } });
});
