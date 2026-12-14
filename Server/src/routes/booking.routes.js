import { Router } from 'express';
import {
  cancelMyBookingCtrl,
  createBookingCtrl,
  getMyBookingCtrl,
  listMyBookingsCtrl,
  rescheduleMyBookingCtrl,
} from '../controllers/booking.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validation.middleware.js';
import { createBookingSchema } from '../validators/schemas.js';

const router = Router();

router.use(requireAuth);
router.get('/', listMyBookingsCtrl);
router.post('/', validate({ body: createBookingSchema }), createBookingCtrl);
router.get('/:bookingId', getMyBookingCtrl);
router.patch('/:bookingId/reschedule', rescheduleMyBookingCtrl);
router.post('/:bookingId/cancel', cancelMyBookingCtrl);

export default router;
