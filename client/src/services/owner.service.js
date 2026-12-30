import api from './api';
import { appEnv } from '../config/env';
import { buildStandaloneCsvUrl } from '../demo/standaloneApiAdapter';
import { downloadAuthenticatedFile } from '../utils/download';

export const ownerService = {
  getDashboard: async (params) => (await api.get('/owner/dashboard', { params })).data.data,
  listBrands: async () => (await api.get('/brands')).data.data,
  createBrand: async (payload) => (await api.post('/brands', payload)).data.data,
  updateBrand: async (id, payload) => (await api.patch(`/brands/${id}`, payload)).data.data,
  listProperties: async () => (await api.get('/owner/properties')).data.data,
  createProperty: async (payload) => (await api.post('/owner/properties', payload)).data.data,
  updateProperty: async (id, payload) => (await api.patch(`/owner/properties/${id}`, payload)).data.data,
  deleteProperty: async (id) => (await api.delete(`/owner/properties/${id}`)).data.data,
  requestPropertyMobileOtp: async (id, phone) =>
    (await api.post(`/owner/properties/${id}/verify-mobile/request`, { phone })).data.data,
  confirmPropertyMobileOtp: async (id, payload) =>
    (await api.post(`/owner/properties/${id}/verify-mobile/confirm`, payload)).data.data,
  updatePropertyServices: async (id, payload) =>
    (await api.patch(`/owner/properties/${id}/services`, payload)).data.data,
  submitVerification: async (id, payload) => (await api.post(`/owner/properties/${id}/verify`, payload)).data.data,
  getInventory: async (propertyId) => (await api.get(`/owner/properties/${propertyId}/inventory`)).data.data,
  createBuilding: async (propertyId, payload) => (await api.post(`/buildings/${propertyId}`, payload)).data.data,
  createFloor: async (propertyId, payload) => (await api.post(`/floors/${propertyId}`, payload)).data.data,
  createRoom: async (propertyId, payload) => (await api.post(`/rooms/${propertyId}`, payload)).data.data,
  bulkCreateRooms: async (propertyId, payload) => (await api.post(`/rooms/${propertyId}/bulk`, payload)).data.data,
  updateRoom: async (roomId, payload) => (await api.patch(`/rooms/${roomId}`, payload)).data.data,
  updateBed: async (bedId, payload) => (await api.patch(`/beds/${bedId}`, payload)).data.data,
  listBookings: async (params) => (await api.get('/owner/bookings', { params })).data.data,
  decideBooking: async (bookingId, payload) => (await api.post(`/owner/bookings/${bookingId}/decide`, payload)).data.data,
  checkInBooking: async (bookingId, payload = {}) =>
    (await api.post(`/owner/bookings/${bookingId}/check-in`, payload)).data.data,
  listResidents: async (params) => (await api.get('/residents', { params })).data.data,
  createWalkIn: async (payload) => (await api.post('/residents/walk-in', payload)).data.data,
  transferResident: async (stayId, payload) => (await api.post(`/residents/stays/${stayId}/transfer`, payload)).data.data,
  decideExtension: async (extId, decision) =>
    (await api.post(`/residents/extensions/${extId}/decide`, { decision })).data.data,
  completeCheckout: async (noticeId, payload) =>
    (await api.post(`/residents/checkouts/${noticeId}/complete`, payload)).data.data,
  listRentAndCollections: async (params) => (await api.get('/owner/rent', { params })).data.data,
  generateRentInvoices: async (payload) => (await api.post('/owner/rent/generate', payload)).data.data,
  adjustRentInvoice: async (invoiceId, payload) =>
    (await api.patch(`/owner/rent/${invoiceId}`, payload)).data.data,
  remindRentInvoice: async (invoiceId) =>
    (await api.post(`/owner/rent/${invoiceId}/remind`)).data.data,
  listDeposits: async () => (await api.get('/owner/deposits')).data.data,
  settleDepositRefund: async (depositId, payload) =>
    (await api.post(`/owner/deposits/${depositId}/refund`, payload)).data.data,
  getVacancyOverview: async () => (await api.get('/owner/vacancy')).data.data,
  getFinanceOverview: async (params) => (await api.get('/owner/finance', { params })).data.data,
  getCommunityOverview: async () => (await api.get('/owner/community')).data.data,
  postCommunityAnnouncement: async (payload) =>
    (await api.post('/owner/community/message', payload)).data.data,
  togglePinCommunityMessage: async (messageId, isPinned) =>
    (await api.patch(`/owner/community/messages/${messageId}/pin`, { isPinned })).data.data,
  removeCommunityMessage: async (messageId) =>
    (await api.delete(`/owner/community/messages/${messageId}`)).data.data,
  decideCommunityReport: async (reportId, payload) =>
    (await api.patch(`/owner/community/reports/${reportId}`, payload)).data.data,
  getFoodDashboard: async (date) => (await api.get('/owner/food', { params: date ? { date } : {} })).data.data,
  upsertFoodMenu: async (payload) => (await api.post('/owner/food/menu', payload)).data.data,
  recordMealProduction: async (menuId, payload) =>
    (await api.post(`/owner/food/production/${menuId}`, payload)).data.data,
  listComplaints: async () => (await api.get('/owner/complaints')).data.data,
  updateComplaint: async (id, payload) => (await api.patch(`/owner/complaints/${id}`, payload)).data.data,
  addComplaintComment: async (id, payload) =>
    (await api.post(`/owner/complaints/${id}/comments`, payload)).data.data,
  updateServiceRequest: async (id, payload) =>
    (await api.patch(`/owner/service-requests/${id}`, payload)).data.data,
  listStaff: async () => (await api.get('/staff')).data.data,
  createStaff: async (payload) => (await api.post('/staff', payload)).data.data,
  updateStaffMember: async (id, payload) => (await api.patch(`/staff/${id}`, payload)).data.data,
  markAttendance: async (payload) => (await api.post('/staff/attendance', payload)).data.data,
  recordSalary: async (payload) => (await api.post('/staff/salaries', payload)).data.data,
  listStaffRoles: async () => (await api.get('/owner/roles')).data.data,
  upsertStaffRole: async (payload) => (await api.post('/owner/roles', payload)).data.data,
  listExpenses: async () => (await api.get('/expenses')).data.data,
  createExpense: async (payload) => (await api.post('/expenses', payload)).data.data,
  listOffers: async () => (await api.get('/owner/offers')).data.data,
  createOffer: async (payload) => (await api.post('/owner/offers', payload)).data.data,
  updateOffer: async (id, payload) => (await api.patch(`/owner/offers/${id}`, payload)).data.data,
  listAnnouncements: async () => (await api.get('/owner/announcements')).data.data,
  createAnnouncement: async (payload) => (await api.post('/owner/announcements', payload)).data.data,
  updateAnnouncement: async (id, payload) =>
    (await api.patch(`/owner/announcements/${id}`, payload)).data.data,
  deleteAnnouncement: async (id) =>
    (await api.delete(`/owner/announcements/${id}`)).data.data,
  getSettings: async (propertyId) =>
    (await api.get('/owner/settings', { params: propertyId ? { propertyId } : {} })).data.data,
  updateSettings: async (payload) => (await api.patch('/owner/settings', payload)).data.data,
  getSubscriptionAndCommissions: async (propertyId) =>
    (await api.get('/subscriptions', { params: propertyId ? { propertyId } : {} })).data.data,
  changeSubscriptionPlan: async (payload) => (await api.post('/subscriptions/change', payload)).data.data,
  verifySubscriptionAutoPay: async (subscriptionId, payload) =>
    (await api.post(`/subscriptions/${subscriptionId}/verify-autopay`, payload)).data.data,
  cancelSubscriptionAutoPay: async (subscriptionId) =>
    (await api.post(`/subscriptions/${subscriptionId}/cancel-autopay`)).data.data,
  listLeads: async (params) => (await api.get('/owner/leads', { params })).data.data,
  updateLead: async (leadId, payload) => (await api.patch(`/owner/leads/${leadId}`, payload)).data.data,
  listNotifications: async (params) => (await api.get('/owner/notifications', { params })).data.data,
  markNotificationRead: async (id) => (await api.patch(`/owner/notifications/${id}/read`)).data.data,
  listHolds: async (params) => (await api.get('/owner/holds', { params })).data.data,
  cancelHold: async (holdId, payload) => (await api.post(`/owner/holds/${holdId}/cancel`, payload)).data.data,
  extendHold: async (holdId, payload) => (await api.post(`/owner/holds/${holdId}/extend`, payload)).data.data,
  markHoldJoined: async (holdId) => (await api.post(`/owner/holds/${holdId}/mark-joined`)).data.data,
  getExportUrl: (reportType, format = 'csv', extraQuery = '') =>
    appEnv.standaloneDemo
      ? buildStandaloneCsvUrl('owner', reportType)
      : `${appEnv.apiBaseUrl}/reports/owner/${reportType}?format=${format}${extraQuery}`,
  downloadExport: (reportType, format = 'csv', extraQuery = '') =>
    downloadAuthenticatedFile(
      appEnv.standaloneDemo
        ? buildStandaloneCsvUrl('owner', reportType)
        : `/reports/owner/${reportType}?format=${format}${extraQuery}`,
      `hostelzzz-${reportType}.${format}`
    ),
};
