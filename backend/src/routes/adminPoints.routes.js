import { Router } from 'express';
import { validate } from '../middlewares/validate.js';
import { requireAuth, requirePasswordChanged, requireRole } from '../middlewares/auth.js';
import { ADMIN_ROLES } from '../constants/roles.js';
import {
  adminListConversionsRules,
  processConversionRules,
  updateSettingsRules,
} from '../validators/pointConversions.validator.js';
import * as controller from '../controllers/pointConversions.controller.js';

const router = Router();

router.use(requireAuth, requirePasswordChanged, requireRole(...ADMIN_ROLES));

router.get('/conversion-settings', controller.adminGetSettings);
router.patch(
  '/conversion-settings',
  updateSettingsRules,
  validate,
  controller.adminUpdateSettings,
);

router.get(
  '/conversions',
  adminListConversionsRules,
  validate,
  controller.adminListConversions,
);
router.patch(
  '/conversions/:id',
  processConversionRules,
  validate,
  controller.adminProcessConversion,
);

export default router;
