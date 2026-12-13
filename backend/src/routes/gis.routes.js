import { Router } from 'express';
import * as controller from '../controllers/gis.controller.js';
import { boundariesRules, gisFacilitiesRules, roadsRules } from '../validators/gis.validator.js';
import { validate } from '../middlewares/validate.js';

const router = Router();

router.get('/regions', controller.regions);
router.get('/boundaries', boundariesRules, validate, controller.boundaries);
router.get('/facilities', gisFacilitiesRules, validate, controller.facilities);
router.get('/roads', roadsRules, validate, controller.roads);

export default router;
