import { create } from 'zustand';
import { appEnv } from '../config/env';
import { queryClient } from '../config/queryClient';
import { getInitialStandaloneSession } from '../demo/standaloneApiAdapter';
import { clearStoredRefreshToken } from '../utils/nativeBridge';

const initialDemo = appEnv.standaloneDemo ? getInitialStandaloneSession() : null;
const savedDemoUserRaw =
  appEnv.standaloneDemo && initialDemo ? localStorage.getItem('hz_demo_custom_user') : null;
let savedDemoUser = null;
try {
  savedDemoUser = savedDemoUserRaw ? JSON.parse(savedDemoUserRaw) : null;
} catch {
  savedDemoUser = null;
}
const initialOrgId =
  localStorage.getItem('hz_active_org_id') ||
  initialDemo?.memberships?.[0]?.organization?._id ||
  initialDemo?.memberships?.[0]?.organization ||
  null;

export const useAuthStore = create((set) => ({
  user: savedDemoUser || initialDemo?.user || null,
  memberships: initialDemo?.memberships || [],
  accessToken: initialDemo?.accessToken || null,
  isBootstrapping: appEnv.standaloneDemo ? false : localStorage.getItem('hz_has_session') === '1',
  activeOrganizationId: initialOrgId,
  activePropertyId: localStorage.getItem('hz_active_prop_id') || null,

  setAuth: ({ user, memberships = [], accessToken }) =>
    set((state) => {
      const prevUserId = state.user?._id || state.user?.id || null;
      const nextUserId = user?._id || user?.id || null;
      if (prevUserId && nextUserId && String(prevUserId) !== String(nextUserId)) {
        queryClient.clear();
      }
      const firstOrgId = memberships[0]?.organization?._id || memberships[0]?.organization || null;
      const resolvedOrgId =
        state.activeOrganizationId &&
        memberships.some((m) => (m.organization?._id || m.organization) === state.activeOrganizationId)
          ? state.activeOrganizationId
          : firstOrgId;
      if (resolvedOrgId) localStorage.setItem('hz_active_org_id', resolvedOrgId);
      if (appEnv.standaloneDemo && user) {
        localStorage.setItem('hz_demo_custom_user', JSON.stringify(user));
      }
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
    localStorage.removeItem('hz_demo_custom_user');
    localStorage.removeItem('hz_demo_session_user_id');
    localStorage.removeItem('hz_demo_explicit_login');
    clearStoredRefreshToken();
    queryClient.clear();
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
