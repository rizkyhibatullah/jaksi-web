import { Router } from 'express';
import * as controller from '../controllers/wasteClasses.controller.js';
import { idParamRule } from '../validators/common.js';
import { validate } from '../middlewares/validate.js';

const router = Router();

router.get('/', controller.list);
router.get('/:id', idParamRule, validate, controller.detail);

export default router;
