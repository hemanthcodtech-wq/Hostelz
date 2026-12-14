import api from './api';

export const paymentService = {
  createOrder: async (payload, idempotencyKey) =>
    (
      await api.post('/payments/orders', payload, {
        headers: idempotencyKey ? { 'X-Idempotency-Key': idempotencyKey } : {},
      })
    ).data.data,
  verifyOrder: async (payload) => (await api.post('/payments/verify', payload)).data.data,
  getMyRentAccount: async () => (await api.get('/rent/my-account')).data.data,
  recordOffline: async (payload) => (await api.post('/payments/offline', payload)).data.data,
  getReceiptPdfUrl: (receiptId) =>
    `${import.meta.env.VITE_API_BASE_URL}/payments/receipts/${receiptId}/pdf`,
};
