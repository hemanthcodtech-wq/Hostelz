import { useEffect } from 'react';
import { BrowserRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MotionConfig } from 'framer-motion';
import { Toaster } from 'sonner';
import AppRoutes from './routes/AppRoutes';
import { appEnv } from './config/env';
import { authService } from './services/auth.service';
import { useAuthStore } from './store/useAuthStore';
import { useAppStore } from './store/useAppStore';
import { useRealtimeSync } from './hooks/useRealtimeSync';
import SplashOnboarding from './components/common/SplashOnboarding';
import ScrollToTop from './components/common/ScrollToTop';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

function AppShell() {
  const setAuth = useAuthStore((s) => s.setAuth);
  const clearAuth = useAuthStore((s) => s.clearAuth);
  const { onboardingDone, splashVisible, completeOnboarding } = useAppStore();

  useRealtimeSync();

  useEffect(() => {
    if (appEnv.standaloneDemo) {
      return undefined;
    }

    let active = true;
    if (localStorage.getItem('hz_has_session') !== '1') {
      clearAuth();
      return () => {
        active = false;
      };
    }

    authService
      .getSessionOnce()
      .then((data) => {
        if (!active) return;
        if (data?.authenticated && data?.user) {
          setAuth({
            user: data.user,
            memberships: data.memberships || [],
            accessToken: data.accessToken,
          });
        } else {
          clearAuth();
        }
      })
      .catch(() => {
        if (active) clearAuth();
      });

    return () => {
      active = false;
    };
  }, [setAuth, clearAuth]);

  const showOnboardingOverlay = !onboardingDone && splashVisible;

  return (
    <>
      {showOnboardingOverlay && <SplashOnboarding onComplete={completeOnboarding} />}
      <AppRoutes />
    </>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <MotionConfig reducedMotion="user">
        <BrowserRouter>
          <ScrollToTop />
          <AppShell />
          <Toaster position="top-center" richColors closeButton />
        </BrowserRouter>
      </MotionConfig>
    </QueryClientProvider>
  );
}
