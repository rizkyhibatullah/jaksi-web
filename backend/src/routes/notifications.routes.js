import { Router } from 'express';
import { validate } from '../middlewares/validate.js';
import { requireAuth, requirePasswordChanged } from '../middlewares/auth.js';
import {
  listNotificationsRules,
  notificationIdRule,
} from '../validators/notifications.validator.js';
import * as controller from '../controllers/notifications.controller.js';

const router = Router();

router.use(requireAuth, requirePasswordChanged);

router.get('/', listNotificationsRules, validate, controller.list);
router.post('/read-all', controller.markAllRead);
router.patch('/:id/read', notificationIdRule, validate, controller.markRead);

export default router;
