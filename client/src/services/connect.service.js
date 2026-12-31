import api from './api';

export const connectService = {
  getProfile: async () => (await api.get('/connect/profile')).data.data,
  confirmAge: async () => (await api.post('/connect/confirm-age')).data.data,
  updateProfile: async (payload) => (await api.patch('/connect/profile', payload)).data.data,
  updateLocation: async (payload) => (await api.put('/connect/location', payload)).data.data,
  clearLocation: async () => (await api.delete('/connect/location')).data.data,
  listNearby: async (params = {}) => (await api.get('/connect/nearby', { params })).data.data,

  registerPublicKey: async (publicKey) => (await api.put('/connect/keys', { publicKey })).data.data,
  listRequests: async () => (await api.get('/connect/requests')).data.data,
  sendRequest: async (payload) => (await api.post('/connect/requests', payload)).data.data,
  acceptRequest: async (requestId) =>
    (await api.post(`/connect/requests/${requestId}/accept`)).data.data,
  declineRequest: async (requestId) =>
    (await api.post(`/connect/requests/${requestId}/decline`)).data.data,
  cancelRequest: async (requestId) =>
    (await api.post(`/connect/requests/${requestId}/cancel`)).data.data,

  listChats: async () => (await api.get('/connect/chats')).data.data,
  openDirectChat: async (peerUserId) =>
    (await api.post('/connect/chats/direct', { peerUserId })).data.data,
  getMessages: async (conversationId) =>
    (await api.get(`/connect/chats/${conversationId}/messages`)).data.data,
  sendMessage: async (conversationId, payload) =>
    (await api.post(`/connect/chats/${conversationId}/messages`, payload)).data.data,

  listBlocked: async () => (await api.get('/connect/blocks')).data.data,
  blockUser: async (payload) => (await api.post('/connect/blocks', payload)).data.data,
  unblockUser: async (targetUserId) =>
    (await api.delete(`/connect/blocks/${targetUserId}`)).data.data,
  reportEntity: async (payload) => (await api.post('/connect/reports', payload)).data.data,

  listGroups: async () => (await api.get('/connect/groups')).data.data,
  createGroup: async (payload) => (await api.post('/connect/groups', payload)).data.data,
  addGroupMember: async (groupId, payload) =>
    (await api.post(`/connect/groups/${groupId}/members`, payload)).data.data,
  removeGroupMember: async (groupId, targetUserId, payload = {}) =>
    (await api.delete(`/connect/groups/${groupId}/members/${targetUserId}`, { data: payload })).data.data,
  leaveGroup: async (groupId) =>
    (await api.post(`/connect/groups/${groupId}/leave`)).data.data,
  rotateGroupKeys: async (groupId, payload) =>
    (await api.post(`/connect/groups/${groupId}/rotate-keys`, payload)).data.data,
  reportGroup: async (groupId, payload) =>
    (await api.post(`/connect/groups/${groupId}/report`, payload)).data.data,
};
