import { Router } from 'express';
import {
  clearConnectLocationCtrl,
  confirmConnectAgeCtrl,
  getConnectProfileCtrl,
  listConnectNearbyCtrl,
  updateConnectLocationCtrl,
  updateConnectProfileCtrl,
} from '../controllers/connect.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';

const router = Router();

router.get('/profile', requireAuth, getConnectProfileCtrl);
router.post('/confirm-age', requireAuth, confirmConnectAgeCtrl);
router.patch('/profile', requireAuth, updateConnectProfileCtrl);
router.put('/location', requireAuth, updateConnectLocationCtrl);
router.delete('/location', requireAuth, clearConnectLocationCtrl);
router.get('/nearby', requireAuth, listConnectNearbyCtrl);

export default router;
