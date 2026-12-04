import { Router } from 'express';
import * as controller from '../controllers/estimations.controller.js';
import { createEstimationRules } from '../validators/estimations.validator.js';
import { validate } from '../middlewares/validate.js';
import { rateLimit } from '../middlewares/rateLimit.js';

const router = Router();

router.post('/', rateLimit({ windowMs: 60000, max: 30, keyPrefix: 'estimations' }), createEstimationRules, validate, controller.create);

export default router;
