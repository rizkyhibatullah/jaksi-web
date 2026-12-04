import { Router } from 'express';
import { validate } from '../middlewares/validate.js';
import { requireAuth, requirePasswordChanged, requireRole } from '../middlewares/auth.js';
import { ROLES } from '../constants/roles.js';
import {
  emailIdRule,
  emailListRules,
  emailSummaryRules,
} from '../validators/emailReport.validator.js';
import * as controller from '../controllers/emailReport.controller.js';

const router = Router();

router.use(requireAuth, requirePasswordChanged, requireRole(ROLES.SUPER_ADMIN));

router.get('/summary', emailSummaryRules, validate, controller.summary);
router.get('/', emailListRules, validate, controller.list);
router.post('/:id/resend', emailIdRule, validate, controller.resend);

export default router;
