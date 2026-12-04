import { query } from 'express-validator';
import { validationError } from '../utils/httpError.js';

export const recommendationRules = [
  query('latitude')
    .isFloat({ min: -90, max: 90 })
    .withMessage('latitude wajib diisi dan valid')
    .toFloat(),
  query('longitude')
    .isFloat({ min: -180, max: 180 })
    .withMessage('longitude wajib diisi dan valid')
    .toFloat(),
  query('radius')
    .optional()
    .isFloat({ min: 1, max: 50000 })
    .withMessage('radius harus antara 1 dan 50000 meter')
    .toFloat(),
  query('waste_class_id')
    .optional()
    .isInt({ min: 1 })
    .withMessage('waste_class_id harus bilangan bulat positif')
    .toInt(),
  query('material')
    .optional()
    .isString()
    .trim()
    .isLength({ min: 1, max: 128 })
    .withMessage('material tidak valid'),
  query('verified_only')
    .optional()
    .isBoolean()
    .withMessage('verified_only harus bernilai true atau false')
    .toBoolean(),
  query('sort_by')
    .optional()
    .isIn(['distance', 'name'])
    .withMessage('sort_by harus distance atau name'),
  query('limit')
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage('limit harus antara 1 dan 100')
    .toInt(),
];

export function requireMaterialFilter(req, res, next) {
  if (req.query.waste_class_id === undefined && req.query.material === undefined) {
    return next(
      validationError([{ field: 'material', message: 'waste_class_id atau material wajib diisi.' }]),
    );
  }
  return next();
}
