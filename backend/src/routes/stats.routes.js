import { Router } from 'express';
import * as controller from '../controllers/stats.controller.js';

const router = Router();

router.get('/dashboard', controller.dashboard);
router.get('/overview', controller.overview);

export default router;
