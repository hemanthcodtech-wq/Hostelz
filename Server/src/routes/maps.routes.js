import { Router } from 'express';
import {
  getDirectionsCtrl,
  getMapsConfigCtrl,
  reverseGeocodeCtrl,
  searchPlacesCtrl,
} from '../controllers/maps.controller.js';
import { mapsLimiter } from '../middleware/rateLimit.middleware.js';

const router = Router();

router.get('/config', getMapsConfigCtrl);
router.get('/search', mapsLimiter, searchPlacesCtrl);
router.get('/reverse', mapsLimiter, reverseGeocodeCtrl);
router.get('/directions', mapsLimiter, getDirectionsCtrl);

export default router;
