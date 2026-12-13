import { body, query } from 'express-validator';
import { DEPOSIT_CONDITION_VALUES } from '../constants/transactions.js';
import { isValidIsoDate } from '../utils/date.js';

const dateRule = (field) =>
  query(field)
    .optional()
    .isString()
    .withMessage(`${field} harus berupa tanggal YYYY-MM-DD.`)
    .matches(/^\d{4}-\d{2}-\d{2}$/)
    .withMessage(`${field} harus berformat YYYY-MM-DD.`)
    .custom(isValidIsoDate)
    .withMessage(`${field} bukan tanggal yang valid.`);

export const priceDateQueryRules = [dateRule('date')];

export const newsQueryRules = [
  query('limit')
    .optional()
    .isInt({ min: 1 })
    .withMessage('limit harus bilangan bulat positif.')
    .toInt(),
];

export const marginQueryRules = [dateRule('date'), dateRule('date_from'), dateRule('date_to')];

export const priceHistoryRules = [
  query('waste_class_id')
    .isInt({ min: 1 })
    .withMessage('waste_class_id wajib diisi.')
    .toInt(),
  query('condition')
    .isIn(DEPOSIT_CONDITION_VALUES)
    .withMessage('condition tidak valid.'),
];

export const createWastePriceRules = [
  body('waste_class_id')
    .isInt({ min: 1 })
    .withMessage('waste_class_id wajib diisi.')
    .toInt(),
  body('condition')
    .isIn(DEPOSIT_CONDITION_VALUES)
    .withMessage('condition tidak valid.'),
  body('price')
    .isInt({ min: 1, max: 1000000000 })
    .withMessage('price harus bilangan bulat antara 1 dan 1.000.000.000.')
    .toInt(),
  body('effective_from')
    .isString()
    .withMessage('effective_from wajib diisi.')
    .matches(/^\d{4}-\d{2}-\d{2}$/)
    .withMessage('effective_from harus berformat YYYY-MM-DD.')
    .custom(isValidIsoDate)
    .withMessage('effective_from bukan tanggal yang valid.'),
  body('notes')
    .optional({ values: 'null' })
    .isString()
    .withMessage('notes harus berupa teks.')
    .trim()
    .isLength({ max: 500 })
    .withMessage('notes maksimal 500 karakter.'),
];
