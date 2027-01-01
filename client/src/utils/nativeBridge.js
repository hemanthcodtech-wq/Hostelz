import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { Browser } from '@capacitor/browser';
import { Preferences } from '@capacitor/preferences';
import { PushNotifications } from '@capacitor/push-notifications';
import { SplashScreen } from '@capacitor/splash-screen';
import { StatusBar, Style } from '@capacitor/status-bar';
import { appEnv } from '../config/env';

const REFRESH_TOKEN_KEY = 'hz_native_refresh_token';
const PUSH_TOKEN_KEY = 'hz_native_push_token';

export function isNativeApp() {
  return Capacitor.isNativePlatform();
}

export function getNativePlatform() {
  return Capacitor.getPlatform(); // 'android' | 'ios' | 'web'
}

export async function getStoredRefreshToken() {
  if (!isNativeApp()) return '';
  try {
    const { value } = await Preferences.get({ key: REFRESH_TOKEN_KEY });
    return value || '';
  } catch {
    return '';
  }
}

export async function saveStoredRefreshToken(token) {
  if (!isNativeApp() || !token) return;
  try {
    await Preferences.set({ key: REFRESH_TOKEN_KEY, value: String(token) });
  } catch {
    // ignore storage errors
  }
}

export async function clearStoredRefreshToken() {
  if (!isNativeApp()) return;
  try {
    await Preferences.remove({ key: REFRESH_TOKEN_KEY });
  } catch {
    // ignore storage errors
  }
}

export async function openExternalUrl(url) {
  if (!url) return;
  if (isNativeApp()) {
    try {
      await Browser.open({ url });
      return;
    } catch {
      // fall through
    }
  }
  window.open(url, '_blank', 'noopener,noreferrer');
}

export function initNativeShell({ navigate } = {}) {
  if (!isNativeApp()) return () => {};

  const listeners = [];

  // Match native status bar to Hostelzzz Deep Forest header
  StatusBar.setStyle({ style: Style.Dark }).catch(() => {});
  if (getNativePlatform() === 'android') {
    StatusBar.setBackgroundColor({ color: '#06281F' }).catch(() => {});
    StatusBar.setOverlaysWebView({ overlay: false }).catch(() => {});
  }

  // Hide native splash screen once React has mounted
  const splashTimer = window.setTimeout(() => {
    SplashScreen.hide({ fadeOutDuration: 250 }).catch(() => {});
  }, 150);

  // Android hardware back button handling
  CapApp.addListener('backButton', ({ canGoBack }) => {
    const path = window.location.pathname;
    const isRoot = path === '/' || path === '/login' || path === '/owner/dashboard' || path === '/admin/dashboard';
    if (canGoBack && !isRoot) {
      window.history.back();
    } else {
      CapApp.exitApp();
    }
  })
    .then((handle) => listeners.push(handle))
    .catch(() => {});

  // Deep links (e.g. https://hostelzzz.in/properties/...)
  CapApp.addListener('appUrlOpen', ({ url }) => {
    try {
      const parsed = new URL(url);
      if (/hostelzzz\.in$/i.test(parsed.hostname) && navigate) {
        navigate(`${parsed.pathname}${parsed.search}`);
      }
    } catch {
      // ignore malformed URL
    }
  })
    .then((handle) => listeners.push(handle))
    .catch(() => {});

  return () => {
    window.clearTimeout(splashTimer);
    listeners.forEach((h) => h.remove?.().catch?.(() => {}));
  };
}

export async function registerNativePushNotifications(authService, navigate) {
  if (!isNativeApp() || !appEnv.nativePushEnabled) return () => {};

  const listeners = [];
  const platform = getNativePlatform();
  if (platform !== 'android' && platform !== 'ios') return () => {};

  try {
    let perm = await PushNotifications.checkPermissions();
    if (perm.receive === 'prompt') {
      perm = await PushNotifications.requestPermissions();
    }
    if (perm.receive !== 'granted') return () => {};

    const regHandle = await PushNotifications.addListener('registration', async (tokenObj) => {
      const token = tokenObj?.value;
      if (!token) return;
      try {
        await Preferences.set({ key: PUSH_TOKEN_KEY, value: token });
        await authService.registerDevicePushToken({
          token,
          platform,
          deviceName: `Hostelzzz ${platform.toUpperCase()} App`,
        });
      } catch {
        // non-blocking
      }
    });
    listeners.push(regHandle);

    const errHandle = await PushNotifications.addListener('registrationError', () => {
      // Gracefully ignore until google-services.json / APNs keys are configured
    });
    listeners.push(errHandle);

    const actionHandle = await PushNotifications.addListener('pushNotificationActionPerformed', (event) => {
      const targetUrl = event?.notification?.data?.url;
      if (typeof targetUrl === 'string' && targetUrl.startsWith('/') && !targetUrl.startsWith('//') && navigate) {
        navigate(targetUrl);
      }
    });
    listeners.push(actionHandle);

    await PushNotifications.register();
  } catch {
    // Gracefully skip if native push isn't configured in this build yet
  }

  return () => {
    listeners.forEach((h) => h.remove?.().catch?.(() => {}));
  };
}

export async function unregisterNativePushNotifications(authService) {
  if (!isNativeApp()) return;
  try {
    const { value: token } = await Preferences.get({ key: PUSH_TOKEN_KEY });
    if (token) {
      await authService.removeDevicePushToken(token).catch(() => {});
      await Preferences.remove({ key: PUSH_TOKEN_KEY });
    }
  } catch {
    // ignore
  }
}
