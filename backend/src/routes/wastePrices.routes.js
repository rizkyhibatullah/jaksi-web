import { Router } from 'express';
import * as wastePricesController from '../controllers/wastePrices.controller.js';

const router = Router();

router.get('/news', wastePricesController.listPriceNews);

export default router;
