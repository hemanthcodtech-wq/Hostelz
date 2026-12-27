import path from 'path';
import { fileURLToPath } from 'url';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import swaggerUi from 'swagger-ui-express';
import env from './config/env.js';
import corsOptions from './config/cors.js';
import swaggerSpec from './docs/swagger.js';
import apiRoutes from './routes/index.js';
import { apiLimiter } from './middleware/rateLimit.middleware.js';
import { notFoundMiddleware } from './middleware/notFound.middleware.js';
import { errorMiddleware } from './middleware/error.middleware.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DANGEROUS_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function sanitizeObjectKeys(obj) {
  if (!obj || typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) {
    return obj.map(sanitizeObjectKeys);
  }
  const clean = {};
  for (const [key, value] of Object.entries(obj)) {
    if (key.startsWith('$') || key.includes('.') || DANGEROUS_KEYS.has(key)) continue;
    clean[key] = sanitizeObjectKeys(value);
  }
  return clean;
}

export function createApp() {
  const app = express();

  const proxyHops =
    env.TRUST_PROXY > 0
      ? env.TRUST_PROXY
      : env.NODE_ENV === 'production' || process.env.RENDER === 'true'
        ? 1
        : 0;
  if (proxyHops > 0) {
    app.set('trust proxy', proxyHops);
  }

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );
  app.use(cors(corsOptions));
  app.use(cookieParser());
  app.use(
    express.json({
      limit: '2mb',
      verify: (req, _res, buf) => {
        if (req.originalUrl.includes('/webhook/razorpay')) {
          req.rawBody = buf.toString('utf8');
        }
      },
    })
  );
  app.use(express.urlencoded({ extended: true, limit: '2mb' }));

  // NoSQL operator injection protection
  app.use((req, _res, next) => {
    if (req.body && typeof req.body === 'object') {
      req.body = sanitizeObjectKeys(req.body);
    }
    if (req.query && typeof req.query === 'object') {
      req.query = sanitizeObjectKeys(req.query);
    }
    next();
  });

  // Serve only public local upload folders in dev mode (non-S3)
  if (!env.integrations.s3 && env.NODE_ENV !== 'production') {
    for (const folder of ['properties', 'rooms', 'banners']) {
      app.use(
        `/uploads/hostelzzz/${folder}`,
        express.static(path.resolve(__dirname, `../uploads/hostelzzz/${folder}`))
      );
    }
  }

  if (env.NODE_ENV !== 'production') {
    app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));
  }
  app.use(`/api/${env.API_VERSION}`, apiLimiter, apiRoutes);

  app.use(notFoundMiddleware);
  app.use(errorMiddleware);

  return app;
}

export default createApp();
