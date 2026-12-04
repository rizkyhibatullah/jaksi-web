import { Router } from 'express';
import { validate } from '../middlewares/validate.js';
import { requireAuth, requirePasswordChanged, requireRole } from '../middlewares/auth.js';
import { ADMIN_ROLES } from '../constants/roles.js';
import {
  facilityCreateRules,
  facilityIdRule,
  facilityPatchRules,
  materialMappingPatchRules,
  materialPatchRules,
  pricePatchRules,
  wasteClassPatchRules,
} from '../validators/admin.validator.js';
import * as controller from '../controllers/adminVerification.controller.js';
import * as wastePricesController from '../controllers/wastePrices.controller.js';
import {
  createWastePriceRules,
  marginQueryRules,
  priceDateQueryRules,
  priceHistoryRules,
} from '../validators/wastePrices.validator.js';

const router = Router();

router.use(requireAuth, requirePasswordChanged, requireRole(...ADMIN_ROLES));

router.get(
  '/waste-prices/history',
  priceHistoryRules,
  validate,
  wastePricesController.listPriceHistory,
);
router.get(
  '/waste-prices',
  priceDateQueryRules,
  validate,
  wastePricesController.listAdminPrices,
);
router.post(
  '/waste-prices',
  createWastePriceRules,
  validate,
  wastePricesController.createWastePrice,
);
router.get(
  '/waste-sell-prices/history',
  priceHistoryRules,
  validate,
  wastePricesController.listSellPriceHistory,
);
router.get(
  '/waste-sell-prices',
  priceDateQueryRules,
  validate,
  wastePricesController.listAdminSellPrices,
);
router.post(
  '/waste-sell-prices',
  createWastePriceRules,
  validate,
  wastePricesController.createWasteSellPrice,
);
router.get(
  '/waste-price-margins',
  marginQueryRules,
  validate,
  wastePricesController.adminMarginDashboard,
);
router.post('/facilities', facilityCreateRules, validate, controller.createFacility);
router.get('/facilities/:id', facilityIdRule, validate, controller.getFacility);
router.patch('/facilities/:id', facilityPatchRules, validate, controller.updateFacility);
router.post('/facilities/:id/deactivate', facilityIdRule, validate, controller.deactivateFacility);
router.patch(
  '/facilities/:id/materials/:materialId',
  materialPatchRules,
  validate,
  controller.updateFacilityMaterial,
);
router.patch('/prices/:id', pricePatchRules, validate, controller.updatePrice);
router.get('/material-mappings', controller.listMaterialMappings);
router.patch(
  '/material-mappings/:id',
  materialMappingPatchRules,
  validate,
  controller.updateMaterialMapping,
);
router.patch('/waste-classes/:id', wasteClassPatchRules, validate, controller.updateWasteClass);

export default router;