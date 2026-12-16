import { Router } from 'express';
import { validate } from '../middlewares/validate.js';
import { requireAuth, requirePasswordChanged, requireRole } from '../middlewares/auth.js';
import { ADMIN_ROLES, ROLES } from '../constants/roles.js';
import {
  createAdminRules,
  createManagerRules,
  createNasabahRules,
  listUsersRules,
  setNasabahStatusRules,
  updateUserRules,
  userIdRule,
} from '../validators/users.validator.js';
import * as controller from '../controllers/users.controller.js';

const router = Router();

router.use(requireAuth, requirePasswordChanged, requireRole(...ADMIN_ROLES));

router.get('/', listUsersRules, validate, controller.list);
router.get('/stats', controller.stats);
router.post('/managers', createManagerRules, validate, controller.createManager);
router.post(
  '/admins',
  requireRole(ROLES.SUPER_ADMIN),
  createAdminRules,
  validate,
  controller.createAdmin,
);
router.post('/nasabah', createNasabahRules, validate, controller.createNasabah);
router.get('/:id', userIdRule, validate, controller.detail);
router.patch('/:id', updateUserRules, validate, controller.update);
router.post('/:id/reset-password', userIdRule, validate, controller.resetPassword);
router.post('/:id/verify', userIdRule, validate, controller.verify);
router.patch('/:id/status', setNasabahStatusRules, validate, controller.setStatus);

export default router;
