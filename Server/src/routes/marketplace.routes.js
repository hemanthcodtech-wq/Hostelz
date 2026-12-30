import { Router } from 'express';
import {
  createReviewCtrl,
  getPublicContentPageCtrl,
  homeCtrl,
  listPublicAmenitiesCtrl,
  listPublicContentPagesCtrl,
  listPublicOffersAndCouponsCtrl,
  listPublicPlansCtrl,
  listSavedPropertiesCtrl,
  propertyDetailsCtrl,
  reportClientErrorCtrl,
  revealPropertyContactCtrl,
  searchPropertiesCtrl,
  toggleSavedPropertyCtrl,
} from '../controllers/marketplace.controller.js';
import { optionalAuth, requireAuth } from '../middleware/auth.middleware.js';

const router = Router();

router.get('/properties/home', optionalAuth, homeCtrl);
router.get('/properties/saved', requireAuth, listSavedPropertiesCtrl);
router.post('/properties/:propertyId/save', requireAuth, toggleSavedPropertyCtrl);
router.post('/properties/:propertyId/contact-reveal', requireAuth, revealPropertyContactCtrl);
router.get('/properties', optionalAuth, searchPropertiesCtrl);
router.get('/properties/:slugOrId', optionalAuth, propertyDetailsCtrl);
router.get('/offers', listPublicOffersAndCouponsCtrl);
router.get('/coupons', listPublicOffersAndCouponsCtrl);
router.get('/plans', listPublicPlansCtrl);
router.get('/amenities', listPublicAmenitiesCtrl);
router.get('/content', listPublicContentPagesCtrl);
router.get('/content/:slug', getPublicContentPageCtrl);
router.post('/client-errors', optionalAuth, reportClientErrorCtrl);
router.post('/reviews', requireAuth, createReviewCtrl);

export default router;
