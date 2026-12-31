import { Router } from 'express';
import {
  cancelMyHoldCtrl,
  createHoldCtrl,
  getMyHoldCtrl,
  listMyHoldsCtrl,
} from '../controllers/hold.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';

const router = Router();

router.use(requireAuth);
router.post('/', createHoldCtrl);
router.get('/', listMyHoldsCtrl);
router.get('/:holdId', getMyHoldCtrl);
router.post('/:holdId/cancel', cancelMyHoldCtrl);

export default router;
