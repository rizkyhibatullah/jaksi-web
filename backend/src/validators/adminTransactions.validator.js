import { query } from 'express-validator';
import { idParamRule } from './common.js';
import { WITHDRAWAL_STATUS_VALUES } from '../constants/transactions.js';

export const adminTransactionIdRule = idParamRule;

const paginationQuery = [
  query('page')
    .optional()
    .isInt({ min: 1, max: 1000 })
    .withMessage('page harus bilangan bulat positif.')
    .toInt(),
  query('limit')
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage('limit harus antara 1 dan 100.')
    .toInt(),
];

const dateQuery = (field) =>
  query(field)
    .optional()
    .isISO8601()
    .withMessage(`${field} harus tanggal ISO 8601.`)
    .trim();

const filterQuery = [
  ...paginationQuery,
  query('unit_id')
    .optional()
    .isInt({ min: 1 })
    .withMessage('unit_id harus bilangan bulat positif.')
    .toInt(),
  query('nasabah_id')
    .optional()
    .isInt({ min: 1 })
    .withMessage('nasabah_id harus bilangan bulat positif.')
    .toInt(),
  dateQuery('date_from'),
  dateQuery('date_to'),
];

export const adminDepositListRules = [...filterQuery];

export const adminWithdrawalListRules = [
  ...filterQuery,
  query('status')
    .optional()
    .isIn(WITHDRAWAL_STATUS_VALUES)
    .withMessage('status tidak valid.'),
];

export const adminSummaryRules = [
  query('unit_id')
    .optional()
    .isInt({ min: 1 })
    .withMessage('unit_id harus bilangan bulat positif.')
    .toInt(),
  dateQuery('date_from'),
  dateQuery('date_to'),
];

export const adminExportRules = [
  query('type')
    .isIn(['deposits', 'withdrawals', 'summary'])
    .withMessage('type harus deposits, withdrawals, atau summary.'),
  query('unit_id')
    .optional()
    .isInt({ min: 1 })
    .withMessage('unit_id harus bilangan bulat positif.')
    .toInt(),
  dateQuery('date_from'),
  dateQuery('date_to'),
];
