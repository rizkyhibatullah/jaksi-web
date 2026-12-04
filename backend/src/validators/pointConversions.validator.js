import { body, query } from 'express-validator';
import { idParamRule } from './common.js';

const CONVERSION_STATUSES = ['pending', 'fulfilled', 'rejected'];
const CONVERSION_DECISIONS = ['fulfilled', 'rejected'];
const MAX_POINTS = 1000000000;
const MAX_RUPIAH_PER_POINT = 1000000;

export const conversionIdRule = idParamRule;

const noteRule = (field, label) =>
  body(field)
    .optional({ values: 'null' })
    .isString()
    .withMessage(`${label} harus berupa teks.`)
    .trim()
    .isLength({ max: 500 })
    .withMessage(`${label} maksimal 500 karakter.`);

export const createConversionRules = [
  body('points')
    .isInt({ min: 1, max: MAX_POINTS })
    .withMessage(`Poin harus bilangan bulat antara 1 dan ${MAX_POINTS}.`)
    .toInt(),
  noteRule('note', 'Catatan'),
];

export const listConversionsRules = [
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

export const adminListConversionsRules = [
  ...listConversionsRules,
  query('status')
    .optional()
    .isIn(CONVERSION_STATUSES)
    .withMessage('status tidak valid.'),
  query('search')
    .optional()
    .isString()
    .withMessage('search harus berupa teks.')
    .trim()
    .isLength({ max: 120 })
    .withMessage('search maksimal 120 karakter.'),
];

export const processConversionRules = [
  conversionIdRule,
  body('status')
    .isIn(CONVERSION_DECISIONS)
    .withMessage('status harus fulfilled atau rejected.'),
  noteRule('admin_note', 'Catatan admin'),
];

export const updateSettingsRules = [
  body('is_enabled')
    .optional()
    .isBoolean()
    .withMessage('is_enabled harus boolean.')
    .toBoolean(),
  body('rupiah_per_point')
    .optional({ values: 'null' })
    .isInt({ min: 1, max: MAX_RUPIAH_PER_POINT })
    .withMessage(
      `Nilai rupiah per poin harus bilangan bulat antara 1 dan ${MAX_RUPIAH_PER_POINT}.`,
    )
    .toInt(),
  body('min_points')
    .optional()
    .isInt({ min: 1, max: MAX_POINTS })
    .withMessage(`Minimum poin harus bilangan bulat antara 1 dan ${MAX_POINTS}.`)
    .toInt(),
  body('max_points_per_request')
    .optional()
    .isInt({ min: 1, max: MAX_POINTS })
    .withMessage(`Maksimum poin harus bilangan bulat antara 1 dan ${MAX_POINTS}.`)
    .toInt(),
];
