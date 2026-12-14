import { create } from 'zustand';

export const useAuthStore = create((set) => ({
  user: null,
  memberships: [],
  accessToken: null,
  isBootstrapping: true,
  activeOrganizationId: localStorage.getItem('hz_active_org_id') || null,
  activePropertyId: localStorage.getItem('hz_active_prop_id') || null,

  setAuth: ({ user, memberships = [], accessToken }) =>
    set((state) => {
      const firstOrgId = memberships[0]?.organization?._id || memberships[0]?.organization || null;
      const resolvedOrgId =
        state.activeOrganizationId &&
        memberships.some((m) => (m.organization?._id || m.organization) === state.activeOrganizationId)
          ? state.activeOrganizationId
          : firstOrgId;
      if (resolvedOrgId) localStorage.setItem('hz_active_org_id', resolvedOrgId);
      localStorage.setItem('hz_has_session', '1');

      return {
        user,
        memberships,
        accessToken: accessToken ?? state.accessToken,
        isBootstrapping: false,
        activeOrganizationId: resolvedOrgId,
      };
    }),

  setAccessToken: (accessToken) => set({ accessToken }),
  setBootstrapping: (isBootstrapping) => set({ isBootstrapping }),

  setActiveOrganizationId: (orgId) => {
    if (orgId) localStorage.setItem('hz_active_org_id', orgId);
    else localStorage.removeItem('hz_active_org_id');
    localStorage.removeItem('hz_active_prop_id');
    set({ activeOrganizationId: orgId, activePropertyId: null });
  },

  setActivePropertyId: (propId) => {
    if (propId) localStorage.setItem('hz_active_prop_id', propId);
    else localStorage.removeItem('hz_active_prop_id');
    set({ activePropertyId: propId });
  },

  clearAuth: () => {
    localStorage.removeItem('hz_active_org_id');
    localStorage.removeItem('hz_active_prop_id');
    localStorage.removeItem('hz_has_session');
    set({
      user: null,
      memberships: [],
      accessToken: null,
      isBootstrapping: false,
      activeOrganizationId: null,
      activePropertyId: null,
    });
  },
}));
