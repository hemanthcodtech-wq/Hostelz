import api from './api';

export const residentService = {
  getMyStay: async () => (await api.get('/stays/my-stay')).data.data,
  toggleCommunityOptIn: async (communityOptIn) =>
    (await api.patch('/stays/community-opt-in', { communityOptIn })).data.data,
  extendStay: async (payload) => (await api.post('/stays/extend', payload)).data.data,
  submitCheckoutNotice: async (payload) => (await api.post('/stays/checkout-notice', payload)).data.data,
  getFoodMenus: async (date) => (await api.get('/food/menu', { params: date ? { date } : {} })).data.data,
  submitMealRsvp: async (payload) => (await api.post('/meal-rsvp', payload)).data.data,
  listComplaints: async () => (await api.get('/complaints')).data.data,
  createComplaint: async (payload) => (await api.post('/complaints', payload)).data.data,
  getComplaintDetail: async (id) => (await api.get(`/complaints/${id}`)).data.data,
  addComplaintComment: async (id, message) => (await api.post(`/complaints/${id}/comments`, { message })).data.data,
  listServiceRequests: async () => (await api.get('/service-requests')).data.data,
  createServiceRequest: async (payload) => (await api.post('/service-requests', payload)).data.data,
  getCommunity: async () => (await api.get('/messages/community')).data.data,
  getHostelChannel: async () => (await api.get('/stays/channel')).data.data,
  postHostelChannelMessage: async (body) => (await api.post('/stays/channel/posts', { body })).data.data,
  reportHostelChannelPost: async (messageId, reason) =>
    (await api.post(`/stays/channel/posts/${messageId}/report`, { reason })).data.data,
  startDirectChat: async (peerUserId) => (await api.post('/messages/direct', { peerUserId })).data.data,
  getMessages: async (convId) => (await api.get(`/messages/${convId}`)).data.data,
  sendMessage: async (convId, body) => (await api.post(`/messages/${convId}`, { body })).data.data,
  reportMessage: async (msgId, reason) => (await api.post(`/messages/${msgId}/report`, { reason })).data,
  blockPeer: async (convId, targetUserId) =>
    (await api.post(`/messages/${convId}/block`, { targetUserId })).data.data,
};
