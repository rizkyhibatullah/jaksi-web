import { Router } from 'express';
import * as controller from '../controllers/recommendations.controller.js';
import { recommendationRules, requireMaterialFilter } from '../validators/recommendations.validator.js';
import { validate } from '../middlewares/validate.js';

const router = Router();

router.get('/facilities', recommendationRules, validate, requireMaterialFilter, controller.facilities);

export default router;
