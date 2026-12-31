import { Router } from 'express';
import mongoose from 'mongoose';
import authRoutes from './auth.routes.js';
import marketplaceRoutes from './marketplace.routes.js';
import bookingRoutes from './booking.routes.js';
import holdRoutes from './hold.routes.js';
import paymentRoutes from './payment.routes.js';
import residentRoutes from './resident.routes.js';
import ownerRoutes from './owner.routes.js';
import adminRoutes from './admin.routes.js';
import userRoutes from './user.routes.js';
import mapsRoutes from './maps.routes.js';
import connectRoutes from './connect.routes.js';
import { sendResponse } from '../utils/http.js';

const router = Router();

router.get('/health', (req, res) => {
  const dbReady = mongoose.connection.readyState === 1;
  return sendResponse(res, {
    statusCode: dbReady ? 200 : 503,
    message: dbReady ? 'Hostelzzz API is healthy' : 'Database connection unavailable',
    data: {
      status: dbReady ? 'OK' : 'DEGRADED',
      database: dbReady ? 'connected' : 'disconnected',
      uptimeSeconds: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    },
  });
});

router.use('/auth', authRoutes);
router.use('/maps', mapsRoutes);
router.use('/bookings', bookingRoutes);
router.use('/holds', holdRoutes);
router.use('/connect', connectRoutes);
router.use('/', marketplaceRoutes);
router.use('/', paymentRoutes);
router.use('/', residentRoutes);
router.use('/', ownerRoutes);
router.use('/', adminRoutes);
router.use('/', userRoutes);

export default router;
