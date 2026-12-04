import { Router } from 'express';
import * as controller from '../controllers/health.controller.js';

const router = Router();

router.get('/', controller.check);
router.get('/live', controller.live);
router.get('/ready', controller.ready);

export default router;
