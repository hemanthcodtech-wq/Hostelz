import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { z } from 'zod';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

if (process.env.NODE_ENV !== 'test') {
  dotenv.config({ path: path.resolve(__dirname, '../../.env') });
}

const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(5000),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  APP_NAME: z.string().min(1).default('Hostelzzz'),
  API_VERSION: z.string().min(1).default('v1'),
  LOG_LEVEL: z.enum(['error', 'warn', 'info', 'http', 'debug']).default('info'),
  TRUST_PROXY: z.coerce.number().int().min(0).default(0),

  MONGO_URI: z.string().optional().default('mongodb://127.0.0.1:27017/hostelzzz?replicaSet=rs0'),
  USE_IN_MEMORY_DB: z
    .string()
    .optional()
    .transform((v) => v === 'true'),

  FRONTEND_URL: z.string().url().default('http://localhost:5173'),
  CORS_ORIGINS: z.string().default('http://localhost:5173'),

  JWT_ACCESS_SECRET: z.string().min(32, 'JWT_ACCESS_SECRET must be at least 32 characters'),
  JWT_REFRESH_SECRET: z.string().min(32, 'JWT_REFRESH_SECRET must be at least 32 characters'),
  JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
  JWT_REFRESH_EXPIRES_IN: z.string().default('7d'),
  COOKIE_SECURE: z
    .string()
    .optional()
    .transform((v) => v === 'true'),
  COOKIE_SAME_SITE: z.enum(['lax', 'strict', 'none']).default('lax'),

  GOOGLE_CLIENT_ID: z.string().optional().default('').transform((v) => v.trim()),
  GOOGLE_CLIENT_SECRET: z.string().optional().default('').transform((v) => v.trim()),
  GOOGLE_CALLBACK_URL: z.string().optional().default('').transform((v) => v.trim()),

  RAZORPAY_KEY_ID: z.string().optional().default('').transform((v) => v.trim()),
  RAZORPAY_KEY_SECRET: z.string().optional().default('').transform((v) => v.trim()),
  RAZORPAY_WEBHOOK_SECRET: z.string().optional().default('').transform((v) => v.trim()),

  AWS_REGION: z.string().default('ap-south-1'),
  AWS_S3_BUCKET: z.string().optional().default(''),
  AWS_ACCESS_KEY_ID: z.string().optional().default(''),
  AWS_SECRET_ACCESS_KEY: z.string().optional().default(''),
  AWS_S3_PUBLIC_BASE_URL: z.string().optional().default(''),

  SMTP_HOST: z.string().optional().default('').transform((v) => v.trim()),
  SMTP_PORT: z.coerce.number().int().optional().default(587),
  SMTP_SECURE: z
    .string()
    .optional()
    .transform((v) => v === 'true'),
  SMTP_USER: z.string().optional().default('').transform((v) => v.trim()),
  SMTP_PASS: z.string().optional().default('').transform((v) => v.trim()),
  MAIL_FROM: z.string().optional().default('').transform((v) => v.trim()),

  OTP_PROVIDER: z.string().optional().default('').transform((v) => v.trim()),
  OTP_API_KEY: z.string().optional().default('').transform((v) => v.trim()),
  OTP_EXPIRY_MINUTES: z.coerce.number().int().positive().default(10),
  SMS_SENDER_ID: z.string().optional().default('').transform((v) => v.trim()),
  MSG91_TEMPLATE_ID: z.string().optional().default('').transform((v) => v.trim()),
  FAST2SMS_MESSAGE_ID: z.string().optional().default('').transform((v) => v.trim()),
  TWILIO_ACCOUNT_SID: z.string().optional().default('').transform((v) => v.trim()),
  TWILIO_FROM_NUMBER: z.string().optional().default('').transform((v) => v.trim()),

  MAPS_API_KEY: z.string().optional().default('').transform((v) => v.trim()),
  MAPBOX_PUBLIC_TOKEN: z.string().optional().default('').transform((v) => v.trim()),
  VAPID_PUBLIC_KEY: z.string().optional().default('').transform((v) => v.trim()),
  VAPID_PRIVATE_KEY: z.string().optional().default('').transform((v) => v.trim()),
  VAPID_SUBJECT: z.string().optional().default('mailto:no-reply@hostelzzz.in').transform((v) => v.trim()),
  FIREBASE_SERVICE_ACCOUNT_PATH: z.string().optional().default('').transform((v) => v.trim()),
  FIREBASE_SERVICE_ACCOUNT_JSON: z.string().optional().default('').transform((v) => v.trim()),
  BOOKING_HOLD_MINUTES: z.coerce.number().int().positive().default(180),
  DEFAULT_CURRENCY: z.string().default('INR'),
  DEFAULT_TIMEZONE: z.string().default('Asia/Kolkata'),
  MAX_UPLOAD_SIZE_MB: z.coerce.number().int().positive().default(10),
  REDIS_URL: z.string().optional().default(''),

  SUPER_ADMIN_EMAIL: z.string().optional().default(''),
  SUPER_ADMIN_PASSWORD: z.string().optional().default(''),

  // Optional Play Store / App Store reviewer demo login (disabled unless both are set)
  APP_STORE_REVIEW_EMAIL: z.string().optional().default('').transform((v) => v.trim().toLowerCase()),
  APP_STORE_REVIEW_OTP: z.string().optional().default('').transform((v) => v.trim()),
});

export function validateEnv(overrides = {}) {
  const raw = { ...process.env, ...overrides };
  // Provide safe ephemeral test secrets only when NODE_ENV === 'test'
  if (raw.NODE_ENV === 'test') {
    raw.JWT_ACCESS_SECRET ||= 'test_hostelzzz_access_secret_key_for_vitest_suite_2026';
    raw.JWT_REFRESH_SECRET ||= 'test_hostelzzz_refresh_secret_key_for_vitest_suite_2026';
  }

  const parsed = envSchema.safeParse(raw);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((i) => `${i.path.join('.')}: ${i.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration: ${details}`);
  }

  const cfg = parsed.data;
  if (cfg.NODE_ENV === 'production') {
    if (cfg.USE_IN_MEMORY_DB) {
      throw new Error('USE_IN_MEMORY_DB cannot be enabled in production');
    }
    if (!cfg.MONGO_URI) {
      throw new Error('MONGO_URI is required in production');
    }
  } else if (!cfg.USE_IN_MEMORY_DB && !cfg.MONGO_URI) {
    throw new Error('MONGO_URI is required unless USE_IN_MEMORY_DB=true');
  }

  const corsOrigins = cfg.CORS_ORIGINS.split(',')
    .map((s) => s.trim().replace(/\/+$/, ''))
    .filter(Boolean);

  try {
    const frontendOrigin = new URL(cfg.FRONTEND_URL).origin;
    if (frontendOrigin && !corsOrigins.includes(frontendOrigin)) {
      corsOrigins.push(frontendOrigin);
    }
  } catch {
    // Invalid FRONTEND_URL already blocked by Zod schema
  }

  const resolvedMailFrom = cfg.MAIL_FROM || cfg.SMTP_USER || 'noreply@hostelzzz.in';

  return {
    ...cfg,
    MAIL_FROM: resolvedMailFrom,
    corsOrigins,
    integrations: {
      googleOAuth: Boolean(cfg.GOOGLE_CLIENT_ID && cfg.GOOGLE_CLIENT_SECRET),
      razorpay: Boolean(cfg.RAZORPAY_KEY_ID && cfg.RAZORPAY_KEY_SECRET),
      razorpayWebhook: Boolean(cfg.RAZORPAY_WEBHOOK_SECRET),
      s3: Boolean(cfg.AWS_S3_BUCKET),
      smtp: Boolean(cfg.SMTP_HOST && cfg.SMTP_USER && cfg.SMTP_PASS),
      otp: Boolean(cfg.OTP_PROVIDER && !['console', 'test'].includes(cfg.OTP_PROVIDER.toLowerCase())),
      maps: Boolean(cfg.MAPS_API_KEY || cfg.MAPBOX_PUBLIC_TOKEN),
      webPush: Boolean(cfg.VAPID_PUBLIC_KEY && cfg.VAPID_PRIVATE_KEY),
      fcmPush: Boolean(cfg.FIREBASE_SERVICE_ACCOUNT_PATH || cfg.FIREBASE_SERVICE_ACCOUNT_JSON),
    },
  };
}

const env = validateEnv();
export default env;
