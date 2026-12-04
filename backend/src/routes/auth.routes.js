import { Router } from 'express';
import { env } from '../config/env.js';
import { rateLimit } from '../middlewares/rateLimit.js';
import { validate } from '../middlewares/validate.js';
import {
  changePasswordRules,
  loginRules,
  registerRules,
  updateProfileRules,
} from '../validators/auth.validator.js';
import { requireAuth } from '../middlewares/auth.js';
import * as controller from '../controllers/auth.controller.js';

const router = Router();

const loginRateLimit = rateLimit({
  windowMs: env.rateLimitWindowMs,
  max: env.loginRateLimitMax,
  keyPrefix: 'auth-login',
});

const registerRateLimit = rateLimit({
  windowMs: env.rateLimitWindowMs,
  max: env.registerRateLimitMax,
  keyPrefix: 'auth-register',
});

router.post('/login', loginRateLimit, loginRules, validate, controller.login);
router.post('/register', registerRateLimit, registerRules, validate, controller.register);
router.post('/logout', controller.logout);
router.get('/me', requireAuth, controller.me);
router.post('/change-password', requireAuth, changePasswordRules, validate, controller.changePassword);
router.patch('/me', requireAuth, updateProfileRules, validate, controller.updateMe);

export default router;
