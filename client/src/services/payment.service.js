import api from './api';
import { appEnv } from '../config/env';
import { buildStandaloneReceiptUrl } from '../demo/standaloneApiAdapter';
import { downloadAuthenticatedFile } from '../utils/download';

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
    appEnv.standaloneDemo
      ? buildStandaloneReceiptUrl(receiptId)
      : `${appEnv.apiBaseUrl}/payments/receipts/${receiptId}/pdf`,
  downloadReceiptPdf: (receiptId, fallbackName = `hostelzzz-receipt-${receiptId}.pdf`) =>
    downloadAuthenticatedFile(
      appEnv.standaloneDemo
        ? buildStandaloneReceiptUrl(receiptId)
        : `/payments/receipts/${receiptId}/pdf`,
      fallbackName
    ),
};
