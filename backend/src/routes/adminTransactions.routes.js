import { Router } from 'express';
import { validate } from '../middlewares/validate.js';
import { requireAuth, requirePasswordChanged, requireRole } from '../middlewares/auth.js';
import { ROLES } from '../constants/roles.js';
import {
  adminDepositListRules,
  adminExportRules,
  adminSummaryRules,
  adminTransactionIdRule,
  adminWithdrawalListRules,
} from '../validators/adminTransactions.validator.js';
import * as controller from '../controllers/adminTransactions.controller.js';

const router = Router();

router.use(requireAuth, requirePasswordChanged, requireRole(ROLES.SUPER_ADMIN));

router.get('/summary', adminSummaryRules, validate, controller.summary);
router.get('/export', adminExportRules, validate, controller.exportReport);
router.get('/deposits', adminDepositListRules, validate, controller.listDeposits);
router.get('/deposits/:id', adminTransactionIdRule, validate, controller.getDeposit);
router.get('/withdrawals', adminWithdrawalListRules, validate, controller.listWithdrawals);
router.get('/withdrawals/:id', adminTransactionIdRule, validate, controller.getWithdrawal);
router.get(
  '/withdrawals/:id/proof',
  adminTransactionIdRule,
  validate,
  controller.withdrawalProof,
);

export default router;
