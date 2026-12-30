import { Component, useEffect } from 'react';
import { BrowserRouter, useLocation } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { MotionConfig } from 'framer-motion';
import { Toaster } from 'sonner';
import { queryClient } from './config/queryClient';
import AppRoutes from './routes/AppRoutes';
import { appEnv } from './config/env';
import { authService } from './services/auth.service';
import { useAuthStore } from './store/useAuthStore';
import { useAppStore } from './store/useAppStore';
import { useRealtimeSync } from './hooks/useRealtimeSync';
import SplashOnboarding from './components/common/SplashOnboarding';
import ScrollToTop from './components/common/ScrollToTop';

class AppErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMessage: '', errorPath: '' };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      errorMessage: error?.message || '',
      errorPath: typeof window !== 'undefined' ? window.location.pathname : '',
    };
  }

  componentDidCatch(error, info) {
    const path = typeof window !== 'undefined' ? window.location.pathname : '';
    console.error('Unhandled UI error:', {
      path,
      message: error?.message,
      stack: info?.componentStack,
    });
    if (!appEnv.standaloneDemo && typeof fetch === 'function') {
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
      return (
        <div className="min-h-dvh bg-[#F3FFF9] flex items-center justify-center p-6">
          <div className="bg-white border border-[#D2E7DF] rounded-2xl p-6 max-w-md w-full text-center space-y-4">
            <h1 className="font-heading text-xl font-semibold text-[#06281F]">
              Something went wrong loading this view
            </h1>
            <p className="text-sm text-[#52655F]">
              Please reload the page or return to the Hostelzzz home page.
            </p>
            {this.state.errorMessage && (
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
                Reload
              </button>
              <a
                href="/"
                onClick={() => this.setState({ hasError: false, errorMessage: '', errorPath: '' })}
                className="px-5 py-2.5 rounded-full border border-[#D2E7DF] text-[#06281F] text-sm font-medium"
              >
                Go Home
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
  const user = useAuthStore((s) => s.user);
  const isBootstrapping = useAuthStore((s) => s.isBootstrapping);
  const setAuth = useAuthStore((s) => s.setAuth);
  const clearAuth = useAuthStore((s) => s.clearAuth);
  const { splashVisible, completeOnboarding } = useAppStore();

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

  const isBypassPath = BYPASS_ONBOARDING_PATHS.some(
    (p) => location.pathname === p || location.pathname.startsWith(`${p}/`)
  );
  const showOnboardingOverlay = !isBootstrapping && !user && splashVisible && !isBypassPath;

  return (
    <>
      {showOnboardingOverlay && <SplashOnboarding onComplete={completeOnboarding} />}
      <AppErrorBoundary>
        <AppRoutes />
      </AppErrorBoundary>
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
