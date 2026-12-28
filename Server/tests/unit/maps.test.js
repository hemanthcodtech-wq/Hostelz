import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import env from '../../src/config/env.js';
import {
  geocodeForward,
  geocodeReverse,
  getDirections,
  getMapboxPublicToken,
  normalizeMapboxFeature,
} from '../../src/config/maps.js';
import { createPropertySchema } from '../../src/validators/schemas.js';

const MOCK_FORWARD_RESPONSE = {
  type: 'FeatureCollection',
  features: [
    {
      id: 'dXJuOm1ieHBsYzpBZzE',
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [78.3827, 17.4486] },
      properties: {
        mapbox_id: 'dXJuOm1ieHBsYzpBZzE',
        name: 'Madhapur',
        full_address: 'Madhapur, Hyderabad, Telangana 500081, India',
        context: {
          neighborhood: { name: 'Madhapur' },
          place: { name: 'Hyderabad' },
          region: { name: 'Telangana' },
          postcode: { name: '500081' },
          country: { name: 'India' },
        },
      },
    },
  ],
};

const MOCK_DIRECTIONS_RESPONSE = {
  routes: [
    {
      distance: 4320.5,
      duration: 785.2,
      geometry: {
        type: 'LineString',
        coordinates: [
          [78.3619, 17.4622],
          [78.3827, 17.4486],
        ],
      },
    },
  ],
};

describe('Mapbox Utilities & Property Schema', () => {
  const prevMapsKey = env.MAPS_API_KEY;
  const prevPublicToken = env.MAPBOX_PUBLIC_TOKEN;

  beforeEach(() => {
    env.MAPS_API_KEY = 'pk.test_server_token_123';
    env.MAPBOX_PUBLIC_TOKEN = '';
  });

  afterEach(() => {
    env.MAPS_API_KEY = prevMapsKey;
    env.MAPBOX_PUBLIC_TOKEN = prevPublicToken;
    vi.restoreAllMocks();
  });

  it('normalizes Mapbox v6 forward geocode features cleanly', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => MOCK_FORWARD_RESPONSE,
    });

    const results = await geocodeForward({
      query: 'Madhapur',
      proximity: [78.38, 17.45],
      country: 'IN',
      limit: 3,
    });

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(fetchSpy.mock.calls[0][1].headers.Referer).toBe(`${env.FRONTEND_URL.replace(/\/+$/, '')}/`);
    const calledUrl = new URL(fetchSpy.mock.calls[0][0]);
    expect(calledUrl.origin + calledUrl.pathname).toBe('https://api.mapbox.com/search/geocode/v6/forward');
    expect(calledUrl.searchParams.get('q')).toBe('Madhapur');
    expect(calledUrl.searchParams.get('proximity')).toBe('78.38,17.45');
    expect(calledUrl.searchParams.get('limit')).toBe('3');

    expect(results).toHaveLength(1);
    expect(results[0]).toEqual({
      placeId: 'dXJuOm1ieHBsYzpBZzE',
      name: 'Madhapur',
      fullAddress: 'Madhapur, Hyderabad, Telangana 500081, India',
      locality: 'Madhapur',
      city: 'Hyderabad',
      state: 'Telangana',
      pincode: '500081',
      country: 'India',
      coordinates: [78.3827, 17.4486],
      lng: 78.3827,
      lat: 17.4486,
    });
  });

  it('parses reverse geocode responses', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => MOCK_FORWARD_RESPONSE,
    });

    const place = await geocodeReverse({ lng: 78.3827, lat: 17.4486 });
    expect(place?.city).toBe('Hyderabad');
    expect(place?.pincode).toBe('500081');
    expect(place?.coordinates).toEqual([78.3827, 17.4486]);
  });

  it('returns null from normalizeMapboxFeature when coordinates are invalid', () => {
    expect(normalizeMapboxFeature({ properties: {}, geometry: { coordinates: ['bad', null] } })).toBeNull();
  });

  it('enriches fullAddress with locality and state when Mapbox omits them', () => {
    const normalized = normalizeMapboxFeature({
      id: 'dXJuOm1ieGFkcjox',
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [78.522085, 17.355461] },
      properties: {
        name: 'Road Number 13',
        full_address: 'Road Number 13, Hyderabad, 500059, India',
        context: {
          neighborhood: { name: 'Saroor Nagar East' },
          place: { name: 'Hyderabad' },
          region: { name: 'Telangana' },
          postcode: { name: '500059' },
          country: { name: 'India' },
        },
      },
    });

    expect(normalized?.fullAddress).toBe(
      'Road Number 13, Saroor Nagar East, Hyderabad, Telangana 500059, India'
    );
    expect(normalized?.locality).toBe('Saroor Nagar East');
    expect(normalized?.state).toBe('Telangana');
  });

  it('falls back to Nominatim for reverse and forward geocoding when Mapbox token is unset', async () => {
    env.MAPS_API_KEY = '';
    env.MAPBOX_PUBLIC_TOKEN = '';

    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          place_id: 249289853,
          lat: '17.3200264',
          lon: '78.5606335',
          name: 'Hyderabad - Nagarjuna Sagar Road',
          address: {
            road: 'Hyderabad - Nagarjuna Sagar Road',
            neighbourhood: 'Teachers Colony',
            city: 'Hyderabad',
            state: 'Telangana',
            postcode: '500070',
            country: 'India',
          },
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => [
          {
            place_id: 991234,
            lat: '17.310745',
            lon: '78.556463',
            name: 'BN Reddy Nagar',
            address: {
              suburb: 'BN Reddy Nagar',
              city: 'Hyderabad',
              state: 'Telangana',
              postcode: '500070',
              country: 'India',
            },
          },
        ],
      });

    const revPlace = await geocodeReverse({ lng: 78.56063, lat: 17.320026 });
    expect(fetchSpy.mock.calls[0][0]).toContain('nominatim.openstreetmap.org/reverse');
    expect(revPlace).toMatchObject({
      name: 'Hyderabad - Nagarjuna Sagar Road',
      locality: 'Teachers Colony',
      city: 'Hyderabad',
      state: 'Telangana',
      pincode: '500070',
      fullAddress: 'Hyderabad - Nagarjuna Sagar Road, Teachers Colony, Hyderabad, Telangana 500070, India',
    });

    const fwdResults = await geocodeForward({ query: 'BN Reddy Nagar', country: 'IN', limit: 3 });
    expect(fetchSpy.mock.calls[1][0]).toContain('nominatim.openstreetmap.org/search');
    expect(fwdResults).toHaveLength(1);
    expect(fwdResults[0]).toMatchObject({
      name: 'BN Reddy Nagar',
      locality: 'BN Reddy Nagar',
      city: 'Hyderabad',
      state: 'Telangana',
      pincode: '500070',
      fullAddress: 'BN Reddy Nagar, Hyderabad, Telangana 500070, India',
    });
  });

  it('parses Mapbox Directions v5 route distance, duration, and geometry', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => MOCK_DIRECTIONS_RESPONSE,
    });

    const route = await getDirections({
      fromLng: 78.3619,
      fromLat: 17.4622,
      toLng: 78.3827,
      toLat: 17.4486,
      profile: 'walking',
    });

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(fetchSpy.mock.calls[0][0]).toContain('/directions/v5/mapbox/walking/78.3619,17.4622;78.3827,17.4486');
    expect(route).toEqual({
      profile: 'walking',
      distanceMeters: 4321,
      distanceKm: 4.32,
      durationSeconds: 785,
      durationMinutes: 13,
      geometry: MOCK_DIRECTIONS_RESPONSE.routes[0].geometry,
    });
  });

  it('never leaks sk.* secret tokens from getMapboxPublicToken', () => {
    env.MAPS_API_KEY = 'sk.secret_token_never_expose';
    env.MAPBOX_PUBLIC_TOKEN = '';
    expect(getMapboxPublicToken()).toBe('');

    env.MAPBOX_PUBLIC_TOKEN = 'pk.browser_safe_token';
    expect(getMapboxPublicToken()).toBe('pk.browser_safe_token');

    env.MAPBOX_PUBLIC_TOKEN = '';
    env.MAPS_API_KEY = 'pk.fallback_public_token';
    expect(getMapboxPublicToken()).toBe('pk.fallback_public_token');
  });

  it('validates coordinates tuple in createPropertySchema', () => {
    const base = {
      name: 'Test Stay',
      propertyType: 'PG',
      city: 'Hyderabad',
      locality: 'Madhapur',
      addressLine: 'Plot 12, Madhapur Road',
      startingRentPaise: 850000,
    };

    const valid = createPropertySchema.safeParse({
      ...base,
      coordinates: [78.3827, 17.4486],
    });
    expect(valid.success).toBe(true);
    expect(valid.data.coordinates).toEqual([78.3827, 17.4486]);

    const invalidLng = createPropertySchema.safeParse({
      ...base,
      coordinates: [200, 17.4486],
    });
    expect(invalidLng.success).toBe(false);

    const invalidLat = createPropertySchema.safeParse({
      ...base,
      coordinates: [78.3827, -95],
    });
    expect(invalidLat.success).toBe(false);
  });
});
