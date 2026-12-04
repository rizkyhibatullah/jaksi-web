import { query } from 'express-validator';
import { idParamRule } from './common.js';

export const notificationIdRule = idParamRule;

export const listNotificationsRules = [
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
  query('unread_only')
    .optional()
    .isIn(['true', 'false'])
    .withMessage('unread_only harus true atau false.'),
];
