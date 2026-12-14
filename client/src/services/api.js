import axios from 'axios';
import { appEnv } from '../config/env';
import { standaloneDemoAdapter } from '../demo/standaloneApiAdapter';
import { useAuthStore } from '../store/useAuthStore';

const api = axios.create({
  baseURL: appEnv.apiBaseUrl,
  withCredentials: true,
  timeout: 20000,
  ...(appEnv.standaloneDemo ? { adapter: standaloneDemoAdapter } : {}),
  headers: {
    'Content-Type': 'application/json',
  },
});

let refreshPromise = null;

api.interceptors.request.use((config) => {
  const { accessToken, activeOrganizationId, activePropertyId } = useAuthStore.getState();
  if (accessToken) {
    config.headers.Authorization = `Bearer ${accessToken}`;
  }
  if (activeOrganizationId) {
    config.headers['X-Organization-Id'] = activeOrganizationId;
  }
  if (activePropertyId) {
    config.headers['X-Property-Id'] = activePropertyId;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    const status = error.response?.status;
    const isAuthRefreshCall = originalRequest?.url?.includes('/auth/refresh');
    const isAuthLoginCall = originalRequest?.url?.includes('/auth/login');

    if (status === 401 && !originalRequest?._retry && !isAuthRefreshCall && !isAuthLoginCall) {
      if (appEnv.standaloneDemo) {
        return Promise.reject(error);
      }
      originalRequest._retry = true;
      try {
        if (!refreshPromise) {
          refreshPromise = axios
            .post(
              `${import.meta.env.VITE_API_BASE_URL}/auth/refresh`,
              {},
              { withCredentials: true, timeout: 15000 }
            )
            .then((res) => {
              const payload = res.data?.data;
              if (payload?.accessToken) {
                useAuthStore.getState().setAuth({
                  user: payload.user,
                  memberships: payload.memberships || [],
                  accessToken: payload.accessToken,
                });
              }
              return payload?.accessToken;
            })
            .catch((refreshErr) => {
              useAuthStore.getState().clearAuth();
              throw refreshErr;
            })
            .finally(() => {
              refreshPromise = null;
            });
        }

        const nextToken = await refreshPromise;
        if (nextToken) {
          originalRequest.headers.Authorization = `Bearer ${nextToken}`;
          return api(originalRequest);
        }
      } catch (refreshErr) {
        return Promise.reject(refreshErr);
      }
    }

    return Promise.reject(error);
  }
);

export default api;
