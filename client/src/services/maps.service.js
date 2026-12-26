import api from './api';
import { appEnv } from '../config/env';

const DEFAULT_CENTER = [78.4867, 17.385];

export const mapsService = {
  getConfig: async () => {
    if (appEnv.standaloneDemo) {
      return {
        configured: Boolean(appEnv.mapsApiKey),
        provider: 'mapbox',
        publicToken: appEnv.mapsApiKey && appEnv.mapsApiKey.startsWith('pk.') ? appEnv.mapsApiKey : '',
        defaultCenter: DEFAULT_CENTER,
        defaultZoom: 12,
      };
    }
    return (await api.get('/maps/config')).data.data;
  },
  searchPlaces: async (q, params = {}) => {
    if (appEnv.standaloneDemo) return [];
    const res = await api.get('/maps/search', { params: { q, ...params } });
    return res.data?.data?.results || [];
  },
  reverseGeocode: async (lat, lng) => {
    if (appEnv.standaloneDemo) return null;
    const res = await api.get('/maps/reverse', { params: { lat, lng } });
    return res.data?.data?.place || null;
  },
  getDirections: async ({ fromLat, fromLng, toLat, toLng, profile = 'driving' }) => {
    if (appEnv.standaloneDemo) return null;
    const res = await api.get('/maps/directions', {
      params: { fromLat, fromLng, toLat, toLng, profile },
    });
    return res.data?.data?.route || null;
  },
};
