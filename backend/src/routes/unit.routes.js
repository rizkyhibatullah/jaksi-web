import { Router } from 'express';
import { validate } from '../middlewares/validate.js';
import { requireAuth, requirePasswordChanged, requireRole } from '../middlewares/auth.js';
import { ROLES } from '../constants/roles.js';
import {
  createNasabahRules,
  listUnitNasabahRules,
  setNasabahStatusRules,
  userIdRule,
} from '../validators/users.validator.js';
import {
  createDepositRules,
  depositIdRule,
  listDepositsRules,
  listWithdrawalsRules,
  rejectWithdrawalRules,
  reverseWithdrawalRules,
  reportExportRules,
  reportQueryRules,
  voidDepositRules,
  withdrawalIdRule,
} from '../validators/transactions.validator.js';
import {
  marginQueryRules,
  priceDateQueryRules,
} from '../validators/wastePrices.validator.js';
import { uploadDepositCsv, uploadWithdrawalProof } from '../middlewares/upload.js';
import * as usersController from '../controllers/users.controller.js';
import * as unitsController from '../controllers/units.controller.js';
import * as transactionsController from '../controllers/transactions.controller.js';
import * as wastePricesController from '../controllers/wastePrices.controller.js';

const router = Router();

router.use(requireAuth, requirePasswordChanged, requireRole(ROLES.UNIT_MANAGER));

router.get('/me', unitsController.managerMe);
router.get(
  '/waste-prices',
  priceDateQueryRules,
  validate,
  wastePricesController.listUnitPrices,
);
router.get(
  '/waste-price-margins',
  marginQueryRules,
  validate,
  wastePricesController.unitMarginDashboard,
);
router.get('/stats', unitsController.managerStats);
router.get('/nasabah', listUnitNasabahRules, validate, usersController.listUnitNasabah);
router.post('/nasabah', createNasabahRules, validate, usersController.createNasabah);
router.get('/nasabah/:id', userIdRule, validate, usersController.unitNasabahDetail);
router.post('/nasabah/:id/verify', userIdRule, validate, usersController.verify);
router.patch('/nasabah/:id/status', setNasabahStatusRules, validate, usersController.setStatus);

router.get('/deposits', listDepositsRules, validate, transactionsController.listUnitDeposits);
router.post('/deposits', createDepositRules, validate, transactionsController.createUnitDeposit);
router.post(
  '/deposits/import/preview',
  uploadDepositCsv,
  transactionsController.previewUnitDeposits,
);
router.post(
  '/deposits/import',
  uploadDepositCsv,
  transactionsController.importUnitDeposits,
);
router.get('/deposits/:id', depositIdRule, validate, transactionsController.getUnitDeposit);
router.post(
  '/deposits/:id/void',
  voidDepositRules,
  validate,
  transactionsController.voidUnitDeposit,
);

router.get('/withdrawals', listWithdrawalsRules, validate, transactionsController.listUnitWithdrawals);
router.get('/withdrawals/:id', withdrawalIdRule, validate, transactionsController.getUnitWithdrawal);
router.get(
  '/withdrawals/:id/proof',
  withdrawalIdRule,
  validate,
  transactionsController.unitWithdrawalProof,
);
router.post(
  '/withdrawals/:id/pay',
  withdrawalIdRule,
  validate,
  uploadWithdrawalProof,
  transactionsController.payUnitWithdrawal,
);
router.post(
  '/withdrawals/:id/reject',
  rejectWithdrawalRules,
  validate,
  transactionsController.rejectUnitWithdrawal,
);
router.post(
  '/withdrawals/:id/reverse',
  reverseWithdrawalRules,
  validate,
  transactionsController.reverseUnitWithdrawal,
);
router.get('/transactions/summary', transactionsController.unitTransactionSummary);
router.get('/reports/summary', reportQueryRules, validate, transactionsController.unitReport);
router.get(
  '/reports/export',
  reportExportRules,
  validate,
  transactionsController.unitReportExport,
);

export default router;


