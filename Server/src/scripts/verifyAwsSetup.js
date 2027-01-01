import mongoose from 'mongoose';
import env from '../config/env.js';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { checkS3BucketAccess } from '../config/s3.js';
import { verifyMailConnection } from '../config/mail.js';
import { checkMapboxAccess } from '../config/maps.js';
import { checkRazorpayAccess } from '../config/razorpay.js';
import { checkSmsConfig } from '../config/sms.js';
import { checkFcmConfig } from '../config/fcmPush.js';

const results = [];

function record(status, label, detail) {
  results.push({ status, label, detail });
  console.log(`[${status}] ${label}: ${detail}`);
}

const DEV_SECRET_HINTS = ['saive_development', 'change_me', 'changeme', 'secret_key_for_vitest'];

async function runPreflight() {
  const isProd = env.NODE_ENV === 'production';

  console.log(`Hostelzzz AWS Preflight Check (NODE_ENV=${env.NODE_ENV})`);
  console.log('------------------------------------------------------------');

  // 1. Environment & Security
  if (env.USE_IN_MEMORY_DB) {
    record(
      isProd ? 'FAIL' : 'WARN',
      'Database Mode',
      isProd
        ? 'USE_IN_MEMORY_DB=true is forbidden in production'
        : 'Using in-memory MongoDB replica set (local development only)'
    );
  } else {
    record('PASS', 'Database Mode', 'Configured to connect via external MONGO_URI');
  }

  const accessLooksDev = DEV_SECRET_HINTS.some((h) => env.JWT_ACCESS_SECRET.toLowerCase().includes(h));
  const refreshLooksDev = DEV_SECRET_HINTS.some((h) => env.JWT_REFRESH_SECRET.toLowerCase().includes(h));
  if (isProd && (accessLooksDev || refreshLooksDev)) {
    record('WARN', 'JWT Secrets', 'Secrets appear to contain development placeholder text — rotate with openssl rand -hex 32');
  } else {
    record('PASS', 'JWT Secrets', `Length OK (access=${env.JWT_ACCESS_SECRET.length}, refresh=${env.JWT_REFRESH_SECRET.length})`);
  }

  if (isProd && env.TRUST_PROXY < 1) {
    record('WARN', 'Proxy Trust', 'TRUST_PROXY is 0; set TRUST_PROXY=1 behind Nginx');
  } else {
    record('PASS', 'Proxy Trust', `TRUST_PROXY=${env.TRUST_PROXY}`);
  }

  if (isProd && !env.COOKIE_SECURE) {
    record('WARN', 'Cookies', 'COOKIE_SECURE=false in production; set true when serving over HTTPS');
  } else {
    record('PASS', 'Cookies', `COOKIE_SECURE=${env.COOKIE_SECURE}, COOKIE_SAME_SITE=${env.COOKIE_SAME_SITE}`);
  }

  record('PASS', 'CORS Origins', `${env.corsOrigins.join(', ')} (FRONTEND_URL=${env.FRONTEND_URL})`);

  // 2. MongoDB Replica Set (Atlas)
  try {
    await connectDatabase();
    const hello = await mongoose.connection.db.admin().command({ hello: 1 });
    if (hello?.setName) {
      record('PASS', 'MongoDB Replica Set', `Connected (setName=${hello.setName}, db=${mongoose.connection.name})`);
    } else {
      record('FAIL', 'MongoDB Replica Set', 'Connected, but NOT a replica set (ACID bed-locking transactions require a replica set)');
    }
  } catch (err) {
    record('FAIL', 'MongoDB Replica Set', `Connection failed: ${err.message}`);
  }

  // 3. AWS S3 Storage
  try {
    const s3Result = await checkS3BucketAccess();
    if (s3Result.ok) {
      record('PASS', 'AWS S3', `Bucket "${s3Result.bucket}" reachable in ${s3Result.region} (${s3Result.authMode})`);
    } else {
      record(
        isProd ? 'FAIL' : 'WARN',
        'AWS S3',
        `${s3Result.reason}${isProd ? ' (required in production)' : ' (local dev upload fallback active)'}`
      );
    }
  } catch (err) {
    record('FAIL', 'AWS S3', `HeadBucket failed for "${env.AWS_S3_BUCKET}": ${err.message}`);
  }

  // 4. AWS SES / SMTP Mail
  try {
    const mailResult = await verifyMailConnection();
    if (mailResult.ok) {
      record('PASS', 'SMTP / AWS SES', `Verified ${mailResult.host}:${mailResult.port} (secure=${mailResult.secure}, from=${mailResult.from})`);
    } else {
      record(
        isProd ? 'FAIL' : 'WARN',
        'SMTP / AWS SES',
        `${mailResult.reason}${isProd ? ' (required in production for Email OTP)' : ' (dev console OTP fallback active)'}`
      );
    }
  } catch (err) {
    record('FAIL', 'SMTP / AWS SES', `SMTP verify failed for ${env.SMTP_HOST}:${env.SMTP_PORT}: ${err.message}`);
  }

  // 5. Mapbox Maps API
  try {
    const mapResult = await checkMapboxAccess();
    if (mapResult.ok) {
      record('PASS', 'Mapbox Maps', `Connected (verified geocoding: ${mapResult.samplePlace})`);
    } else {
      record('WARN', 'Mapbox Maps', `${mapResult.reason} (optional; interactive maps disabled)`);
    }
  } catch (err) {
    record('FAIL', 'Mapbox Maps', `Mapbox verification failed: ${err.message}`);
  }

  // 6. Razorpay Payments
  try {
    const rzpResult = await checkRazorpayAccess();
    if (rzpResult.ok) {
      record(
        'PASS',
        'Razorpay Payments',
        `Connected (mode=${rzpResult.mode}, webhook=${rzpResult.webhookConfigured ? 'configured' : 'missing'})`
      );
    } else {
      record('WARN', 'Razorpay Payments', `${rzpResult.reason} (optional; online checkout disabled)`);
    }
  } catch (err) {
    record(
      'FAIL',
      'Razorpay Payments',
      `Razorpay API verification failed: ${err?.message || err?.error?.description || 'Invalid credentials'}`
    );
  }

  // 7. Google OAuth
  if (env.integrations.googleOAuth) {
    record(
      'PASS',
      'Google OAuth',
      `Configured (callback=${env.GOOGLE_CALLBACK_URL || 'auto-detected from request host'})`
    );
  } else {
    record(
      'WARN',
      'Google OAuth',
      'GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET not set (optional; Continue with Google disabled)'
    );
  }

  // 8. SMS OTP Provider
  const smsResult = checkSmsConfig();
  if (smsResult.ok) {
    record('PASS', 'SMS OTP', smsResult.detail);
  } else if (smsResult.missingConfig) {
    record('FAIL', 'SMS OTP', smsResult.reason);
  } else {
    record('WARN', 'SMS OTP', smsResult.reason);
  }

  // 9. Web Push (PWA VAPID)
  if (env.integrations.webPush) {
    record('PASS', 'Web Push (PWA)', `Configured (subject=${env.VAPID_SUBJECT})`);
  } else {
    record(
      'WARN',
      'Web Push (PWA)',
      'VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY not set (optional; run npm run generate:vapid to enable live Web Push)'
    );
  }

  // 10. Firebase FCM (Android/iOS Background Push)
  const fcmResult = checkFcmConfig();
  if (fcmResult.ok) {
    record('PASS', 'Firebase FCM Push', fcmResult.detail);
  } else if (fcmResult.invalidConfig) {
    record('FAIL', 'Firebase FCM Push', fcmResult.reason);
  } else {
    record('WARN', 'Firebase FCM Push', fcmResult.reason);
  }

  console.log('------------------------------------------------------------');
  const failCount = results.filter((r) => r.status === 'FAIL').length;
  const warnCount = results.filter((r) => r.status === 'WARN').length;
  console.log(`Summary: ${results.length - failCount - warnCount} PASS, ${warnCount} WARN, ${failCount} FAIL`);

  return failCount === 0 ? 0 : 1;
}

runPreflight()
  .then((code) => {
    process.exitCode = code;
  })
  .catch((err) => {
    console.error(`[FAIL] Preflight crashed: ${err.message}`);
    process.exitCode = 1;
  })
  .finally(async () => {
    await disconnectDatabase().catch(() => {});
  });
