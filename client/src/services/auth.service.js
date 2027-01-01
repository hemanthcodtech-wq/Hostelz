import api from './api';
import { unregisterNativePushNotifications } from '../utils/nativeBridge';

let sessionBootstrapPromise = null;

export const authService = {
  getCapabilities: async () => (await api.get('/auth/capabilities')).data.data,
  registerCustomer: async (payload) => (await api.post('/auth/register', payload)).data.data,
  registerOwner: async (payload) => (await api.post('/auth/owner/register', payload)).data.data,
  login: async (payload) => (await api.post('/auth/login', payload)).data.data,
  refresh: async () => (await api.post('/auth/refresh')).data.data,
  getSessionOnce: () => {
    if (!sessionBootstrapPromise) {
      sessionBootstrapPromise = api
        .get('/auth/session')
        .then((res) => res.data.data)
        .finally(() => {
          setTimeout(() => {
            sessionBootstrapPromise = null;
          }, 500);
        });
    }
    return sessionBootstrapPromise;
  },
  logout: async (allDevices = false) => {
    await unregisterNativePushNotifications(authService).catch(() => {});
    return (await api.post(allDevices ? '/auth/logout-all' : '/auth/logout')).data;
  },
  listSessions: async () => (await api.get('/auth/sessions')).data.data,
  revokeSession: async (sessionId) => (await api.delete(`/auth/sessions/${sessionId}`)).data.data,
  logoutOtherSessions: async () => (await api.post('/auth/logout-others')).data.data,
  requestPhoneOtp: async (phone) => (await api.post('/auth/phone/request-otp', { phone })).data.data,
  verifyPhoneOtp: async (payload) => (await api.post('/auth/phone/verify-otp', payload)).data.data,
  confirmSimulatedPhone: async (phone) =>
    (await api.post('/auth/phone/confirm-simulated', { phone })).data.data,
  requestEmailOtp: async (email) => (await api.post('/auth/email/request-otp', { email })).data.data,
  verifyEmailOtp: async (payload) => (await api.post('/auth/email/verify-otp', payload)).data.data,
  deleteMyAccount: async () => (await api.delete('/users/me')).data,
  me: async () => (await api.get('/auth/me')).data.data,
  requestOtp: async (payload) => (await api.post('/auth/otp/request', payload)).data.data,
  verifyOtp: async (payload) => (await api.post('/auth/otp/verify', payload)).data.data,
  forgotPassword: async (identifier) => (await api.post('/auth/forgot-password', { identifier })).data,
  resetPassword: async (payload) => (await api.post('/auth/reset-password', payload)).data,
  setupMfa: async () => (await api.post('/auth/mfa/setup')).data.data,
  confirmMfa: async (code) => (await api.post('/auth/mfa/confirm', { code })).data.data,
  updateProfile: async (payload) => (await api.patch('/users/profile', payload)).data.data,
  addAddress: async (payload) => (await api.post('/users/addresses', payload)).data.data,
  deleteAddress: async (addressId) => (await api.delete(`/users/addresses/${addressId}`)).data.data,
  listNotifications: async () => (await api.get('/notifications')).data.data,
  markNotificationRead: async (id = 'all') => (await api.patch(`/notifications/${id}/read`)).data,
  getPushConfig: async () => (await api.get('/push/config')).data.data,
  subscribePush: async (subscription) => (await api.post('/push/subscribe', subscription)).data.data,
  unsubscribePush: async (endpoint = '') => (await api.post('/push/unsubscribe', { endpoint })).data.data,
  sendTestPush: async () => (await api.post('/push/test')).data.data,
  registerDevicePushToken: async (payload) => (await api.post('/push/device-token', payload)).data.data,
  removeDevicePushToken: async (token = '') =>
    (await api.delete('/push/device-token', { data: { token } })).data.data,
  listSupportTickets: async () => (await api.get('/support/tickets')).data.data,
  createSupportTicket: async (payload) => (await api.post('/support/tickets', payload)).data.data,
  replySupportTicket: async (id, message) => (await api.post(`/support/tickets/${id}/reply`, { message })).data.data,
  submitPartnerLead: async (payload) => (await api.post('/leads/partner', payload)).data,
};
