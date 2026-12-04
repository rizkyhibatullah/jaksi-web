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
  createConversionRules,
  listConversionsRules,
} from '../validators/pointConversions.validator.js';
import * as controller from '../controllers/pointConversions.controller.js';

const router = Router();

router.use(
  requireAuth,
  requirePasswordChanged,
  requireRole(ROLES.NASABAH),
  requireActiveNasabah,
);

router.get('/', controller.getPoints);
router.get('/conversions', listConversionsRules, validate, controller.listConversions);
router.post('/conversions', createConversionRules, validate, controller.createConversion);

export default router;
