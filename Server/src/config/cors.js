import env from './env.js';

function wildcardMatch(pattern, origin) {
  const escaped = pattern.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '[a-zA-Z0-9-]+');
  return new RegExp(`^${escaped}$`, 'i').test(origin);
}

const CAPACITOR_ORIGINS = new Set([
  'capacitor://localhost',
  'ionic://localhost',
  'https://localhost',
  'http://localhost',
]);

export function isOriginAllowed(origin) {
  if (!origin) return true;
  const normalized = origin.trim().replace(/\/+$/, '');
  if (CAPACITOR_ORIGINS.has(normalized.toLowerCase())) return true;

  for (const allowed of env.corsOrigins) {
    if (allowed === normalized) return true;
    if (allowed.includes('*') && wildcardMatch(allowed, normalized)) return true;

    const vercelMatch = allowed.match(/^(https:\/\/)([a-z0-9-]+)\.vercel\.app$/i);
    if (vercelMatch) {
      const previewRegex = new RegExp(`^${vercelMatch[1]}${vercelMatch[2]}-[a-z0-9-]+\\.vercel\\.app$`, 'i');
      if (previewRegex.test(normalized)) return true;
    }
  }

  // On Render deployments without custom CORS_ORIGINS configured, allow the app's Vercel domains
  // rather than throwing a 500 CORS error on preview/production URLs.
  if (
    process.env.RENDER === 'true' &&
    /^https:\/\/hostelz{1,3}(?:-[a-z0-9-]+)*\.vercel\.app$/i.test(normalized)
  ) {
    return true;
  }

  return false;
}

const corsOptions = {
  origin(origin, callback) {
    return callback(null, isOriginAllowed(origin));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: [
    'Content-Type',
    'Authorization',
    'X-Idempotency-Key',
    'X-Organization-Id',
    'X-Property-Id',
    'X-Native-Client',
    'X-Refresh-Token',
  ],
};

export default corsOptions;
