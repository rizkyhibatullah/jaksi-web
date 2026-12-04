import { Router } from 'express';
import { validate } from '../middlewares/validate.js';
import {
  requireActiveNasabah,
  requireAuth,
  requirePasswordChanged,
  requireRole,
} from '../middlewares/auth.js';
import { ROLES } from '../constants/roles.js';
import {
  listRedemptionsRules,
  redeemRewardRules,
} from '../validators/rewards.validator.js';
import * as controller from '../controllers/rewards.controller.js';

const router = Router();

router.use(
  requireAuth,
  requirePasswordChanged,
  requireRole(ROLES.NASABAH),
  requireActiveNasabah,
);

router.get('/', controller.listRewards);
router.get('/redemptions', listRedemptionsRules, validate, controller.listRedemptions);
router.post('/:id/redeem', redeemRewardRules, validate, controller.redeem);

export default router;
