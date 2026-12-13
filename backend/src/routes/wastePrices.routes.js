import { Router } from 'express';
import * as wastePricesController from '../controllers/wastePrices.controller.js';
import { validate } from '../middlewares/validate.js';
import { newsQueryRules } from '../validators/wastePrices.validator.js';

const router = Router();

router.get('/news', newsQueryRules, validate, wastePricesController.listPriceNews);

export default router;
