import { Component, useEffect, useState } from 'react';
import { BrowserRouter, useLocation, useNavigate } from 'react-router-dom';
import { QueryClientProvider, useIsFetching } from '@tanstack/react-query';
import { MotionConfig } from 'framer-motion';
import { Toaster, toast } from 'sonner';
import { WifiOff } from 'lucide-react';
import i18n from './locales/i18n';
import { queryClient } from './config/queryClient';
import AppRoutes from './routes/AppRoutes';
import { appEnv } from './config/env';
import { authService } from './services/auth.service';
import { useAuthStore } from './store/useAuthStore';
import { useAppStore } from './store/useAppStore';
import { useRealtimeSync } from './hooks/useRealtimeSync';
import SplashOnboarding from './components/common/SplashOnboarding';
import ScrollToTop from './components/common/ScrollToTop';
import InstallAppBanner from './components/pwa/InstallAppBanner';
import {
  getStoredRefreshToken,
  initNativeShell,
  isNativeApp,
  registerNativePushNotifications,
} from './utils/nativeBridge';

function isChunkOrNetworkError(error) {
  const msg = String(error?.message || '');
  return (
    /Failed to fetch dynamically imported module|Importing a module script failed|ChunkLoadError|Loading chunk/i.test(
      msg
    ) ||
    (typeof navigator !== 'undefined' && navigator.onLine === false)
  );
}

function OfflineBanner() {
  const [isOffline, setIsOffline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine === false : false
  );

  useEffect(() => {
    const onOffline = () => setIsOffline(true);
    const onOnline = () => setIsOffline(false);
    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);
    return () => {
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
    };
  }, []);

  if (!isOffline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed top-0 inset-x-0 z-[70] bg-[#79510E] text-white px-4 py-2 text-xs font-medium flex items-center justify-center gap-2 shadow-sm"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>{i18n.t('common.offlineBanner')}</span>
    </div>
  );
}

function TopLoadingBar() {
  const location = useLocation();
  const isFetching = useIsFetching();
  const [routePulse, setRoutePulse] = useState(false);

  useEffect(() => {
    const start = setTimeout(() => setRoutePulse(true), 0);
    const stop = setTimeout(() => setRoutePulse(false), 450);
    return () => {
      clearTimeout(start);
      clearTimeout(stop);
    };
  }, [location.pathname, location.search]);

  const active = isFetching > 0 || routePulse;
  if (!active) return null;

  return (
    <div
      aria-hidden="true"
      className="fixed top-0 inset-x-0 h-[3px] z-[65] pointer-events-none bg-[#06281F]/15 overflow-hidden"
    >
      <div className="h-full w-2/5 bg-[#02D8B4] animate-pulse rounded-r-full" />
    </div>
  );
}

class AppErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMessage: '', errorPath: '', isNetworkError: false };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      errorMessage: error?.message || '',
      errorPath: typeof window !== 'undefined' ? window.location.pathname : '',
      isNetworkError: isChunkOrNetworkError(error),
    };
  }

  componentDidCatch(error, info) {
    const path = typeof window !== 'undefined' ? window.location.pathname : '';
    console.error('Unhandled UI error:', {
      path,
      message: error?.message,
      stack: info?.componentStack,
    });
    if (!appEnv.standaloneDemo && !isChunkOrNetworkError(error) && typeof fetch === 'function') {
      fetch(`${appEnv.apiBaseUrl}/client-errors`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        keepalive: true,
        body: JSON.stringify({
          path,
          message: String(error?.message || 'Unknown UI error').slice(0, 500),
          stack: String(info?.componentStack || error?.stack || '').slice(0, 1500),
        }),
      }).catch(() => {});
    }
  }

  render() {
    if (this.state.hasError) {
      const offline = this.state.isNetworkError;
      return (
        <div className="min-h-dvh bg-[#F3FFF9] flex items-center justify-center p-6">
          <div className="bg-white border border-[#D2E7DF] rounded-2xl p-6 max-w-md w-full text-center space-y-4">
            {offline && (
              <div className="mx-auto w-12 h-12 rounded-2xl bg-[#FFF4DB] text-[#79510E] flex items-center justify-center">
                <WifiOff className="w-6 h-6" />
              </div>
            )}
            <h1 className="font-heading text-xl font-semibold text-[#06281F]">
              {offline ? i18n.t('common.connectionInterrupted') : i18n.t('common.somethingWentWrong')}
            </h1>
            <p className="text-sm text-[#52655F]">
              {offline
                ? i18n.t('common.connectionInterruptedDesc')
                : i18n.t('common.somethingWentWrongDesc')}
            </p>
            {import.meta.env.DEV && !offline && this.state.errorMessage && (
              <p className="text-[11px] font-mono text-[#B42318] bg-[#FCEDEA] rounded-lg px-3 py-2 break-words">
                {this.state.errorPath ? `${this.state.errorPath}: ` : ''}
                {this.state.errorMessage}
              </p>
            )}
            <div className="flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="px-5 py-2.5 rounded-full bg-[#06281F] text-white text-sm font-medium cursor-pointer"
              >
                {i18n.t('common.reload')}
              </button>
              <a
                href="/"
                onClick={() =>
                  this.setState({
                    hasError: false,
                    errorMessage: '',
                    errorPath: '',
                    isNetworkError: false,
                  })
                }
                className="px-5 py-2.5 rounded-full border border-[#D2E7DF] text-[#06281F] text-sm font-medium"
              >
                {i18n.t('common.goHome')}
              </a>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const BYPASS_ONBOARDING_PATHS = [
  '/login',
  '/owner/login',
  '/admin/login',
  '/register',
  '/owner/register',
  '/verify-otp',
  '/forgot-password',
  '/reset-password',
  '/auth/google/callback',
  '/splash',
  '/terms',
  '/privacy',
];

function AppShell() {
  const location = useLocation();
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const isBootstrapping = useAuthStore((s) => s.isBootstrapping);
  const setAuth = useAuthStore((s) => s.setAuth);
  const clearAuth = useAuthStore((s) => s.clearAuth);
  const { splashVisible, completeOnboarding } = useAppStore();

  useRealtimeSync();

  useEffect(() => {
    if (!isNativeApp()) return undefined;
    return initNativeShell({ navigate });
  }, [navigate]);

  useEffect(() => {
    if (!isNativeApp() || !user) return undefined;
    let cleanup = null;
    registerNativePushNotifications(authService, navigate).then((fn) => {
      cleanup = fn;
    });
    return () => {
      if (typeof cleanup === 'function') cleanup();
    };
  }, [user, navigate]);

  useEffect(() => {
    if (appEnv.standaloneDemo) {
      return undefined;
    }

    let active = true;
    const hasSessionFlag = localStorage.getItem('hz_has_session') === '1';

    const bootstrapSession = async () => {
      if (!hasSessionFlag && isNativeApp()) {
        const nativeToken = await getStoredRefreshToken();
        if (!nativeToken) {
          if (active) clearAuth();
          return;
        }
      } else if (!hasSessionFlag) {
        clearAuth();
        return;
      }

      try {
        const data = await authService.getSessionOnce();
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
      } catch {
        if (active) clearAuth();
      }
    };

    bootstrapSession();

    return () => {
      active = false;
    };
  }, [setAuth, clearAuth]);

  useEffect(() => {
    if (
      isNativeApp() ||
      !import.meta.env.PROD ||
      typeof navigator === 'undefined' ||
      !('serviceWorker' in navigator)
    ) {
      return undefined;
    }

    let hadController = Boolean(navigator.serviceWorker.controller);
    const onControllerChange = () => {
      if (hadController) {
        toast.info('A new version of Hostelzzz is ready.', {
          duration: 8000,
          action: {
            label: 'Refresh',
            onClick: () => window.location.reload(),
          },
        });
      }
      hadController = true;
    };

    navigator.serviceWorker.addEventListener('controllerchange', onControllerChange);
    navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {});

    return () => {
      navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange);
    };
  }, []);

  const isBypassPath = BYPASS_ONBOARDING_PATHS.some(
    (p) => location.pathname === p || location.pathname.startsWith(`${p}/`)
  );
  const showOnboardingOverlay = !isBootstrapping && !user && splashVisible && !isBypassPath;

  return (
    <>
      <OfflineBanner />
      <TopLoadingBar />
      {showOnboardingOverlay && <SplashOnboarding onComplete={completeOnboarding} />}
      <AppErrorBoundary>
        <AppRoutes />
      </AppErrorBoundary>
      {!showOnboardingOverlay && !isNativeApp() && <InstallAppBanner />}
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
