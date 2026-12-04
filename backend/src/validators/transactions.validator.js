import { body, query } from 'express-validator';
import { idParamRule } from './common.js';
import {
  BALANCE_ENTRY_TYPE,
  DEPOSIT_CONDITION_VALUES,
  WITHDRAWAL_STATUS_VALUES,
} from '../constants/transactions.js';

export const depositIdRule = idParamRule;
export const withdrawalIdRule = idParamRule;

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

export const listDepositsRules = [
  ...paginationQuery,
  query('nasabah_id')
    .optional()
    .isInt({ min: 1 })
    .withMessage('nasabah_id harus bilangan bulat positif.')
    .toInt(),
  dateQuery('date_from'),
  dateQuery('date_to'),
];

export const createDepositRules = [
  body('nasabah_user_id')
    .isInt({ min: 1 })
    .withMessage('nasabah_user_id wajib diisi.')
    .toInt(),
  body('deposited_at')
    .optional({ values: 'null' })
    .isISO8601()
    .withMessage('deposited_at harus tanggal ISO 8601.'),
  body('note')
    .optional({ values: 'null' })
    .isString()
    .withMessage('Catatan harus berupa teks.')
    .trim()
    .isLength({ max: 500 })
    .withMessage('Catatan maksimal 500 karakter.'),
  body('items')
    .isArray({ min: 1, max: 50 })
    .withMessage('Minimal satu item dan maksimal 50 item.'),
  body('items.*.waste_class_id')
    .isInt({ min: 1 })
    .withMessage('Kelas sampah wajib dipilih.')
    .toInt(),
  body('items.*.condition')
    .isIn(DEPOSIT_CONDITION_VALUES)
    .withMessage('Kondisi sampah tidak valid.'),
  body('items.*.weight_kg')
    .isFloat({ gt: 0, max: 1000000 })
    .withMessage('Berat harus lebih dari 0 dan maksimal 1.000.000 kg.')
    .toFloat(),
];

export const listWithdrawalsRules = [
  ...paginationQuery,
  query('nasabah_id')
    .optional()
    .isInt({ min: 1 })
    .withMessage('nasabah_id harus bilangan bulat positif.')
    .toInt(),
  query('status')
    .optional()
    .isIn(WITHDRAWAL_STATUS_VALUES)
    .withMessage('status tidak valid.'),
];

export const createWithdrawalRules = [
  body('amount')
    .isInt({ min: 1, max: 1000000000 })
    .withMessage('Jumlah pencairan minimal Rp1.')
    .toInt(),
  body('bank_account_id')
    .optional({ values: 'null' })
    .isInt({ min: 1 })
    .withMessage('bank_account_id harus bilangan bulat positif.')
    .toInt(),
  body('note')
    .optional({ values: 'null' })
    .isString()
    .withMessage('Catatan harus berupa teks.')
    .trim()
    .isLength({ max: 500 })
    .withMessage('Catatan maksimal 500 karakter.'),
];

export const voidDepositRules = [
  depositIdRule,
  body('reason')
    .isString()
    .withMessage('Alasan pembatalan wajib diisi.')
    .trim()
    .isLength({ min: 3, max: 500 })
    .withMessage('Alasan pembatalan harus 3 sampai 500 karakter.'),
];

export const rejectWithdrawalRules = [
  withdrawalIdRule,
  body('reason')
    .isString()
    .withMessage('Alasan penolakan wajib diisi.')
    .trim()
    .isLength({ min: 3, max: 500 })
    .withMessage('Alasan penolakan harus 3 sampai 500 karakter.'),
];

export const reverseWithdrawalRules = [
  withdrawalIdRule,
  body('reason')
    .isString()
    .withMessage('Alasan koreksi wajib diisi.')
    .trim()
    .isLength({ min: 3, max: 500 })
    .withMessage('Alasan koreksi harus 3 sampai 500 karakter.'),
];

export const listLedgerRules = [
  ...paginationQuery,
  query('entry_type')
    .optional()
    .isIn(Object.values(BALANCE_ENTRY_TYPE))
    .withMessage('entry_type tidak valid.'),
];


export const reportQueryRules = [
  dateQuery('date_from'),
  dateQuery('date_to'),
];

export const reportExportRules = [
  ...reportQueryRules,
  query('type')
    .isIn(['deposits', 'withdrawals', 'nasabah'])
    .withMessage('type harus deposits, withdrawals, atau nasabah.'),
];
