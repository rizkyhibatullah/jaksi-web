import { Router } from 'express';
import { validate } from '../middlewares/validate.js';
import { requireAuth, requirePasswordChanged, requireRole } from '../middlewares/auth.js';
import { ADMIN_ROLES } from '../constants/roles.js';
import {
  adminListRedemptionsRules,
  createRewardRules,
  processRedemptionRules,
  updateRewardRules,
} from '../validators/rewards.validator.js';
import * as controller from '../controllers/rewards.controller.js';

const router = Router();

router.use(requireAuth, requirePasswordChanged, requireRole(...ADMIN_ROLES));

router.get(
  '/redemptions',
  adminListRedemptionsRules,
  validate,
  controller.adminListRedemptions,
);
router.patch(
  '/redemptions/:id',
  processRedemptionRules,
  validate,
  controller.adminProcessRedemption,
);

router.get('/', controller.adminListRewards);
router.post('/', createRewardRules, validate, controller.adminCreateReward);
router.patch('/:id', updateRewardRules, validate, controller.adminUpdateReward);

export default router;
