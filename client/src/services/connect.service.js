import api from './api';

export const connectService = {
  getProfile: async () => (await api.get('/connect/profile')).data.data,
  confirmAge: async () => (await api.post('/connect/confirm-age')).data.data,
  updateProfile: async (payload) => (await api.patch('/connect/profile', payload)).data.data,
  updateLocation: async (payload) => (await api.put('/connect/location', payload)).data.data,
  clearLocation: async () => (await api.delete('/connect/location')).data.data,
  listNearby: async (params = {}) => (await api.get('/connect/nearby', { params })).data.data,
};
