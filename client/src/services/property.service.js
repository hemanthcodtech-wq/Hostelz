import api from './api';

export const propertyService = {
  getHome: async (city) => (await api.get('/properties/home', { params: { city } })).data.data,
  search: async (params) => (await api.get('/properties', { params })).data,
  getDetails: async (slugOrId) => (await api.get(`/properties/${slugOrId}`)).data.data,
  toggleSave: async (propertyId) => (await api.post(`/properties/${propertyId}/save`)).data.data,
  listSaved: async () => (await api.get('/properties/saved')).data.data,
  revealContact: async (propertyId, action) =>
    (await api.post(`/properties/${propertyId}/contact-reveal`, { action })).data.data,
  listOffers: async () => (await api.get('/offers')).data.data,
  listPlans: async () => (await api.get('/plans')).data.data,
  listAmenities: async () => (await api.get('/amenities')).data.data,
  listContentPages: async () => (await api.get('/content')).data.data,
  getContentPage: async (slug) => (await api.get(`/content/${slug}`)).data.data,
  createReview: async (payload) => (await api.post('/reviews', payload)).data.data,
};
