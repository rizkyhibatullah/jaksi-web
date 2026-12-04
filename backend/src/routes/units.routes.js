import { Router } from 'express';
import { validate } from '../middlewares/validate.js';
import { requireAuth, requirePasswordChanged, requireRole } from '../middlewares/auth.js';
import { ADMIN_ROLES } from '../constants/roles.js';
import {
  createUnitRules,
  listUnitsRules,
  unitIdRule,
  updateUnitRules,
} from '../validators/units.validator.js';
import * as controller from '../controllers/units.controller.js';

const router = Router();

router.use(requireAuth, requirePasswordChanged, requireRole(...ADMIN_ROLES));

router.get('/', listUnitsRules, validate, controller.list);
router.get('/options', controller.options);
router.post('/', createUnitRules, validate, controller.create);
router.get('/:id', unitIdRule, validate, controller.detail);
router.patch('/:id', updateUnitRules, validate, controller.update);
router.post('/:id/deactivate', unitIdRule, validate, controller.deactivate);

export default router;
