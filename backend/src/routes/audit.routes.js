import { Router } from 'express';
import { validate } from '../middlewares/validate.js';
import { requireAuth, requirePasswordChanged, requireRole } from '../middlewares/auth.js';
import { ROLES } from '../constants/roles.js';
import { exportAuditRules, listAuditRules } from '../validators/audit.validator.js';
import * as controller from '../controllers/audit.controller.js';

const router = Router();

router.use(requireAuth, requirePasswordChanged, requireRole(ROLES.SUPER_ADMIN));

router.get('/export', exportAuditRules, validate, controller.exportCsv);
router.get('/', listAuditRules, validate, controller.list);

export default router;
