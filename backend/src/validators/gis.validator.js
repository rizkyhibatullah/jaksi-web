import { query } from 'express-validator';

export const boundariesRules = [
  query('simplify')
    .optional()
    .isFloat({ min: 0, max: 100 })
    .withMessage('simplify harus antara 0 dan 100 meter')
    .toFloat(),
];

export const gisFacilitiesRules = [
  query('facility_type')
    .optional()
    .isIn(['BSU', 'BSI', 'TPS3R'])
    .withMessage('facility_type harus BSU, BSI, atau TPS3R'),
  query('district')
    .optional()
    .isString()
    .trim()
    .isLength({ min: 1, max: 64 })
    .withMessage('district tidak valid'),
];

export const roadsRules = [
  query('min_lng')
    .isFloat({ min: -180, max: 180 })
    .withMessage('min_lng wajib diisi dan valid')
    .toFloat(),
  query('min_lat')
    .isFloat({ min: -90, max: 90 })
    .withMessage('min_lat wajib diisi dan valid')
    .toFloat(),
  query('max_lng')
    .isFloat({ min: -180, max: 180 })
    .withMessage('max_lng wajib diisi dan valid')
    .toFloat()
    .custom((value, { req }) => {
      if (Number(value) <= Number(req.query.min_lng)) {
        throw new Error('max_lng harus lebih besar dari min_lng');
      }
      return true;
    }),
  query('max_lat')
    .isFloat({ min: -90, max: 90 })
    .withMessage('max_lat wajib diisi dan valid')
    .toFloat()
    .custom((value, { req }) => {
      if (Number(value) <= Number(req.query.min_lat)) {
        throw new Error('max_lat harus lebih besar dari min_lat');
      }
      return true;
    }),
  query('limit')
    .optional()
    .isInt({ min: 1, max: 2000 })
    .withMessage('limit harus antara 1 dan 2000')
    .toInt(),
  query('simplify')
    .optional()
    .isFloat({ min: 0, max: 100 })
    .withMessage('simplify harus antara 0 dan 100 meter')
    .toFloat(),
];
