import { body, query } from 'express-validator';
import { idParamRule } from './common.js';

export const unitIdRule = idParamRule;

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

export const listUnitsRules = [
  ...paginationQuery,
  query('search').optional().isString().trim().isLength({ max: 100 }),
  query('district').optional().isString().trim().isLength({ max: 64 }),
  query('subdistrict').optional().isString().trim().isLength({ max: 64 }),
  query('is_active').optional().isIn(['true', 'false']).withMessage('is_active tidak valid.'),
];

const optionalText = (field, { max, label }) =>
  body(field)
    .optional({ values: 'null' })
    .isString()
    .withMessage(`${label} harus berupa teks.`)
    .trim()
    .isLength({ max })
    .withMessage(`${label} maksimal ${max} karakter.`);

export const createUnitRules = [
  body('code')
    .optional({ values: 'falsy' })
    .isString()
    .withMessage('Kode unit harus berupa teks.')
    .trim()
    .matches(/^[A-Za-z0-9._-]{2,32}$/)
    .withMessage('Kode unit harus 2 sampai 32 karakter alfanumerik.'),
  body('name')
    .isString()
    .withMessage('Nama unit wajib diisi.')
    .trim()
    .isLength({ min: 2, max: 255 })
    .withMessage('Nama unit harus 2 sampai 255 karakter.'),
  body('district')
    .isString()
    .withMessage('Kecamatan wajib diisi.')
    .trim()
    .isLength({ min: 2, max: 64 }),
  body('subdistrict')
    .isString()
    .withMessage('Kelurahan wajib diisi.')
    .trim()
    .isLength({ min: 2, max: 64 }),
  body('rw').optional({ values: 'null' }).isString().trim().isLength({ max: 8 }),
  body('rt').optional({ values: 'null' }).isString().trim().isLength({ max: 8 }),
  body('manager_user_id')
    .optional({ values: 'null' })
    .isInt({ min: 1 })
    .withMessage('manager_user_id harus bilangan bulat positif.')
    .toInt(),
  body('facility_id')
    .optional({ values: 'null' })
    .isInt({ min: 1 })
    .withMessage('facility_id harus bilangan bulat positif.')
    .toInt(),
  optionalText('phone', { max: 32, label: 'phone' }),
  optionalText('service_schedule', { max: 500, label: 'service_schedule' }),
  body('is_active').optional().isBoolean().withMessage('is_active harus boolean.').toBoolean(),
];

export const updateUnitRules = [
  unitIdRule,
  body('name').optional().isString().trim().isLength({ min: 2, max: 255 }),
  body('district').optional().isString().trim().isLength({ min: 2, max: 64 }),
  body('subdistrict').optional().isString().trim().isLength({ min: 2, max: 64 }),
  body('rw').optional({ values: 'null' }).isString().trim().isLength({ max: 8 }),
  body('rt').optional({ values: 'null' }).isString().trim().isLength({ max: 8 }),
  body('manager_user_id')
    .optional({ values: 'null' })
    .isInt({ min: 1 })
    .withMessage('manager_user_id harus bilangan bulat positif.')
    .toInt(),
  body('facility_id')
    .optional({ values: 'null' })
    .isInt({ min: 1 })
    .withMessage('facility_id harus bilangan bulat positif.')
    .toInt(),
  optionalText('phone', { max: 32, label: 'phone' }),
  optionalText('service_schedule', { max: 500, label: 'service_schedule' }),
  body('is_active').optional().isBoolean().withMessage('is_active harus boolean.').toBoolean(),
];
