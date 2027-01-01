const rawApiBaseUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api/v1';
const rawSocketUrl = import.meta.env.VITE_SOCKET_URL;
let derivedSocketUrl = rawSocketUrl;

if (!derivedSocketUrl) {
  if (/^https?:\/\//i.test(rawApiBaseUrl)) {
    try {
      derivedSocketUrl = new URL(rawApiBaseUrl).origin;
    } catch {
      derivedSocketUrl = '';
    }
  } else if (typeof window !== 'undefined') {
    derivedSocketUrl = window.location.origin;
  }
}

export const appEnv = {
  appName: import.meta.env.VITE_APP_NAME || 'Hostelzzz',
  appEnv: import.meta.env.VITE_APP_ENV || 'development',
  standaloneDemo: import.meta.env.VITE_STANDALONE_DEMO === 'true',
  apiBaseUrl: rawApiBaseUrl,
  socketUrl: derivedSocketUrl,
  razorpayKeyId: import.meta.env.VITE_RAZORPAY_KEY_ID || '',
  googleClientId: import.meta.env.VITE_GOOGLE_CLIENT_ID || '',
  mapsApiKey: import.meta.env.VITE_MAPS_API_KEY || '',
  defaultCity: import.meta.env.VITE_DEFAULT_CITY || 'Visakhapatnam',
  defaultCurrency: import.meta.env.VITE_DEFAULT_CURRENCY || 'INR',
  defaultLanguage: import.meta.env.VITE_DEFAULT_LANGUAGE || 'en',
  nativePushEnabled: import.meta.env.VITE_NATIVE_PUSH_ENABLED === 'true',
};
