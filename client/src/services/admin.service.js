import api from './api';
import { appEnv } from '../config/env';
import { buildStandaloneCsvUrl } from '../demo/standaloneApiAdapter';
import { downloadAuthenticatedFile } from '../utils/download';

export const adminService = {
  getOverview: async (params) => (await api.get('/admin/overview', { params })).data.data,
  listResource: async (resource, params) => (await api.get(`/admin/resources/${resource}`, { params })).data.data,
  getCustomerDetails: async (userId) => (await api.get(`/admin/customers/${userId}/details`)).data.data,
  getOwnerDetails: async (orgId) => (await api.get(`/admin/organizations/${orgId}/details`)).data.data,
  decideVerification: async (id, payload) => (await api.post(`/admin/verifications/${id}/decide`, payload)).data.data,
  updateOrganization: async (id, payload) => (await api.patch(`/admin/organizations/${id}`, payload)).data.data,
  updateBrand: async (id, payload) => (await api.patch(`/admin/brands/${id}`, payload)).data.data,
  updateProperty: async (id, payload) => (await api.patch(`/admin/properties/${id}`, payload)).data.data,
  getLiveComplianceAudit: async () => (await api.get('/admin/properties/compliance-audit')).data.data,
  getInventoryOverview: async (params) => (await api.get('/admin/inventory', { params })).data.data,
  updateUserStatus: async (id, status) => (await api.patch(`/admin/users/${id}/status`, { status })).data.data,
  updateResidentAccess: async (id, payload) => (await api.patch(`/admin/residents/${id}/access`, payload)).data.data,
  updateBookingStatus: async (id, payload) => (await api.patch(`/admin/bookings/${id}`, payload)).data.data,
  createCatalogItem: async (kind, payload) => (await api.post(`/admin/catalog/${kind}`, payload)).data.data,
  updateCatalogItem: async (kind, id, payload) => (await api.patch(`/admin/catalog/${kind}/${id}`, payload)).data.data,
  updatePlan: async (id, payload) => (await api.patch(`/admin/plans/${id}`, payload)).data.data,
  updateSubscription: async (id, payload) => (await api.patch(`/admin/subscriptions/${id}`, payload)).data.data,
  generateCommissionInvoice: async (payload) =>
    (await api.post('/admin/commissions/invoice', payload)).data.data,
  updateCommission: async (id, payload) => (await api.patch(`/admin/commissions/${id}`, payload)).data.data,
  createSettlement: async (payload) => (await api.post('/settlements', payload)).data.data,
  updateSettlement: async (id, payload) => (await api.patch(`/settlements/${id}`, payload)).data.data,
  getFinanceOverview: async (params) => (await api.get('/admin/finance', { params })).data.data,
  listPlatformExpenses: async (params) => (await api.get('/admin/platform-expenses', { params })).data.data,
  createPlatformExpense: async (payload) => (await api.post('/admin/platform-expenses', payload)).data.data,
  updatePlatformExpense: async (id, payload) => (await api.patch(`/admin/platform-expenses/${id}`, payload)).data.data,
  deletePlatformExpense: async (id) => (await api.delete(`/admin/platform-expenses/${id}`)).data.data,
  updateTransaction: async (id, payload) => (await api.patch(`/admin/transactions/${id}`, payload)).data.data,
  decideRefund: async (refundId, decision) =>
    (await api.post(`/refunds/${refundId}/decide`, { decision })).data.data,
  moderateReview: async (reviewId, moderationStatus) =>
    (await api.patch(`/admin/reviews/${reviewId}`, { moderationStatus })).data.data,
  updateTicket: async (ticketId, payload) => (await api.patch(`/admin/support/${ticketId}`, payload)).data.data,
  listModerationReports: async () => (await api.get('/admin/community-moderation')).data.data,
  decideModerationReport: async (id, payload) =>
    (await api.patch(`/admin/community-moderation/${id}`, payload)).data.data,
  listLeads: async () => (await api.get('/admin/leads')).data.data,
  createLead: async (payload) => (await api.post('/admin/leads', payload)).data.data,
  updateLead: async (leadId, payload) => (await api.patch(`/admin/leads/${leadId}`, payload)).data.data,
  listTeam: async () => (await api.get('/admin/team')).data.data,
  createTeamMember: async (payload) => (await api.post('/admin/team', payload)).data.data,
  updateTeamMember: async (id, payload) => (await api.patch(`/admin/team/${id}`, payload)).data.data,
  listNotificationsHub: async () => (await api.get('/admin/notifications')).data.data,
  sendBroadcastNotification: async (payload) => (await api.post('/admin/notifications', payload)).data.data,
  listContentPages: async () => (await api.get('/admin/content')).data.data,
  updateContentPage: async (id, payload) => (await api.patch(`/admin/content/${id}`, payload)).data.data,
  listRoles: async () => (await api.get('/admin/roles')).data.data,
  upsertRole: async (payload) => (await api.post('/admin/roles', payload)).data.data,
  upsertSetting: async (payload) => (await api.post('/admin/settings', payload)).data.data,
  resetUserSessions: async (userId) => (await api.post(`/admin/users/${userId}/reset-sessions`)).data.data,
  sendDirectNotice: async (payload) => (await api.post('/admin/notify', payload)).data.data,
  logAuditAction: async (payload) => (await api.post('/admin/audit-action', payload)).data.data,
  getExportUrl: (resource, format = 'csv', extraQuery = {}) => {
    if (appEnv.standaloneDemo) return buildStandaloneCsvUrl('admin', resource);
    const qs = new URLSearchParams({ format, ...extraQuery });
    return `${appEnv.apiBaseUrl}/admin/reports/${resource}?${qs.toString()}`;
  },
  downloadExport: (resource, format = 'csv', extraQuery = {}) => {
    const qs = new URLSearchParams({ format, ...extraQuery });
    return downloadAuthenticatedFile(
      appEnv.standaloneDemo
        ? buildStandaloneCsvUrl('admin', resource)
        : `/admin/reports/${resource}?${qs.toString()}`,
      `admin-${resource}.${format}`
    );
  },
};
