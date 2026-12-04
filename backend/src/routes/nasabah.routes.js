import { Router } from 'express';
import { validate } from '../middlewares/validate.js';
import {
  requireActiveNasabah,
  requireAuth,
  requirePasswordChanged,
  requireRole,
} from '../middlewares/auth.js';
import { ROLES } from '../constants/roles.js';
import { bankAccountIdRule, createBankAccountRules } from '../validators/nasabah.validator.js';
import {
  createWithdrawalRules,
  depositIdRule,
  listDepositsRules,
  listLedgerRules,
  listWithdrawalsRules,
  withdrawalIdRule,
} from '../validators/transactions.validator.js';
import * as controller from '../controllers/nasabah.controller.js';
import * as transactionsController from '../controllers/transactions.controller.js';

const router = Router();

router.use(requireAuth, requirePasswordChanged, requireRole(ROLES.NASABAH));

router.get('/me', controller.dashboard);
router.get('/growth', controller.growth);

router.use(requireActiveNasabah);

router.get('/bank-accounts', controller.listBankAccounts);
router.post('/bank-accounts', createBankAccountRules, validate, controller.addBankAccount);
router.delete('/bank-accounts/:id', bankAccountIdRule, validate, controller.removeBankAccount);
router.patch(
  '/bank-accounts/:id/primary',
  bankAccountIdRule,
  validate,
  controller.setPrimaryBankAccount,
);

router.get('/deposits', listDepositsRules, validate, transactionsController.listNasabahDeposits);
router.get('/deposits/:id', depositIdRule, validate, transactionsController.getNasabahDeposit);

router.get('/ledger', listLedgerRules, validate, transactionsController.listNasabahLedger);

router.get(
  '/withdrawals',
  listWithdrawalsRules,
  validate,
  transactionsController.listNasabahWithdrawals,
);
router.post(
  '/withdrawals',
  createWithdrawalRules,
  validate,
  transactionsController.createNasabahWithdrawal,
);
router.get(
  '/withdrawals/:id',
  withdrawalIdRule,
  validate,
  transactionsController.getNasabahWithdrawal,
);
router.get(
  '/withdrawals/:id/proof',
  withdrawalIdRule,
  validate,
  transactionsController.nasabahWithdrawalProof,
);
router.post(
  '/withdrawals/:id/cancel',
  withdrawalIdRule,
  validate,
  transactionsController.cancelNasabahWithdrawal,
);

export default router;
