import api from './api';

export const bookingService = {
  create: async (payload, idempotencyKey) =>
    (
      await api.post('/bookings', payload, {
        headers: idempotencyKey ? { 'X-Idempotency-Key': idempotencyKey } : {},
      })
    ).data.data,
  listMine: async (tab = 'ALL') => (await api.get('/bookings', { params: { tab } })).data.data,
  getMine: async (bookingId) => (await api.get(`/bookings/${bookingId}`)).data.data,
  reschedule: async (bookingId, moveInDate) =>
    (await api.patch(`/bookings/${bookingId}/reschedule`, { moveInDate })).data.data,
  cancel: async (bookingId, reason) =>
    (await api.post(`/bookings/${bookingId}/cancel`, { reason })).data.data,
};
