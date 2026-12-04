import { param, query } from 'express-validator';

export const idParamRule = param('id')
  .isInt({ min: 1 })
  .withMessage('id harus bilangan bulat positif')
  .toInt();

export const paginationRules = [
  query('limit')
    .optional()
    .isInt({ min: 1, max: 200 })
    .withMessage('limit harus antara 1 dan 200')
    .toInt(),
  query('offset')
    .optional()
    .isInt({ min: 0 })
    .withMessage('offset minimal 0')
    .toInt(),
];
