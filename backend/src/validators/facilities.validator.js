import { query } from 'express-validator';
import { idParamRule, paginationRules } from './common.js';

export const listFacilitiesRules = [
  ...paginationRules,
  query('district')
    .optional()
    .isString()
    .trim()
    .isLength({ min: 1, max: 64 })
    .withMessage('district tidak valid'),
  query('subdistrict')
    .optional()
    .isString()
    .trim()
    .isLength({ min: 1, max: 64 })
    .withMessage('subdistrict tidak valid'),
  query('facility_type')
    .optional()
    .isIn(['BSU', 'BSI', 'TPS3R'])
    .withMessage('facility_type harus BSU, BSI, atau TPS3R'),
  query('material')
    .optional()
    .isString()
    .trim()
    .isLength({ min: 1, max: 128 })
    .withMessage('material tidak valid'),
  query('waste_class_id')
    .optional()
    .isInt({ min: 1 })
    .withMessage('waste_class_id harus bilangan bulat positif')
    .toInt(),
  query('search')
    .optional()
    .isString()
    .trim()
    .isLength({ min: 1, max: 100 })
    .withMessage('search tidak valid'),
];

export const facilityIdRule = idParamRule;
