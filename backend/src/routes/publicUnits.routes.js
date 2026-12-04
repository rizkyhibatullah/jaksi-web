import { Router } from 'express';
import * as controller from '../controllers/units.controller.js';

const router = Router();

router.get('/', controller.publicList);

export default router;
