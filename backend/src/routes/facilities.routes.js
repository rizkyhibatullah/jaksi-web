import { Router } from 'express';
import * as controller from '../controllers/facilities.controller.js';
import { listFacilitiesRules, facilityIdRule } from '../validators/facilities.validator.js';
import { validate } from '../middlewares/validate.js';

const router = Router();

router.get('/', listFacilitiesRules, validate, controller.list);
router.get('/:id', facilityIdRule, validate, controller.detail);
router.get('/:id/materials', facilityIdRule, validate, controller.materials);
router.get('/:id/prices', facilityIdRule, validate, controller.prices);

export default router;
