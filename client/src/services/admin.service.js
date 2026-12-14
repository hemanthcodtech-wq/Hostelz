import api from './api';
import { appEnv } from '../config/env';
import { buildStandaloneCsvUrl } from '../demo/standaloneApiAdapter';

export const adminService = {
  getOverview: async () => (await api.get('/admin/overview')).data.data,
  listResource: async (resource, params) => (await api.get(`/admin/resources/${resource}`, { params })).data.data,
  decideVerification: async (id, payload) => (await api.post(`/admin/verifications/${id}/decide`, payload)).data.data,
  updateOrganization: async (id, payload) => (await api.patch(`/admin/organizations/${id}`, payload)).data.data,
  updateProperty: async (id, payload) => (await api.patch(`/admin/properties/${id}`, payload)).data.data,
  updateUserStatus: async (id, status) => (await api.patch(`/admin/users/${id}/status`, { status })).data.data,
  createCatalogItem: async (kind, payload) => (await api.post(`/admin/catalog/${kind}`, payload)).data.data,
  updatePlan: async (id, payload) => (await api.patch(`/admin/plans/${id}`, payload)).data.data,
  generateCommissionInvoice: async (payload) =>
    (await api.post('/admin/commissions/invoice', payload)).data.data,
  createSettlement: async (payload) => (await api.post('/settlements', payload)).data.data,
  decideRefund: async (refundId, decision) =>
    (await api.post(`/refunds/${refundId}/decide`, { decision })).data.data,
  moderateReview: async (reviewId, moderationStatus) =>
    (await api.patch(`/admin/reviews/${reviewId}`, { moderationStatus })).data.data,
  updateTicket: async (ticketId, payload) => (await api.patch(`/admin/support/${ticketId}`, payload)).data.data,
  updateLead: async (leadId, payload) => (await api.patch(`/admin/leads/${leadId}`, payload)).data.data,
  listTeam: async () => (await api.get('/admin/team')).data.data,
  createTeamMember: async (payload) => (await api.post('/admin/team', payload)).data.data,
  upsertSetting: async (payload) => (await api.post('/admin/settings', payload)).data.data,
  getExportUrl: (resource, format = 'csv') =>
    appEnv.standaloneDemo
      ? buildStandaloneCsvUrl('admin', resource)
      : `${appEnv.apiBaseUrl}/admin/reports/${resource}?format=${format}`,
};
