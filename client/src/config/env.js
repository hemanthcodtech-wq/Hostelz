export const appEnv = {
  appName: import.meta.env.VITE_APP_NAME || 'Hostelzzz',
  appEnv: import.meta.env.VITE_APP_ENV || 'development',
  apiBaseUrl: import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api/v1',
  socketUrl: import.meta.env.VITE_SOCKET_URL || 'http://localhost:5000',
  razorpayKeyId: import.meta.env.VITE_RAZORPAY_KEY_ID || '',
  googleClientId: import.meta.env.VITE_GOOGLE_CLIENT_ID || '',
  mapsApiKey: import.meta.env.VITE_MAPS_API_KEY || '',
  defaultCity: import.meta.env.VITE_DEFAULT_CITY || 'Hyderabad',
  defaultCurrency: import.meta.env.VITE_DEFAULT_CURRENCY || 'INR',
  defaultLanguage: import.meta.env.VITE_DEFAULT_LANGUAGE || 'en',
};
