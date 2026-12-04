import { query } from 'express-validator';
import { idParamRule } from './common.js';
import { EMAIL_OUTBOX_STATUS_VALUES } from '../constants/notifications.js';

export const emailIdRule = idParamRule;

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

const searchQuery = query('search')
  .optional()
  .isString()
  .withMessage('search harus berupa teks.')
  .trim()
  .isLength({ max: 100 })
  .withMessage('search maksimal 100 karakter.');

const dateQuery = (field) =>
  query(field)
    .optional()
    .isISO8601()
    .withMessage(`${field} harus tanggal ISO 8601.`)
    .trim();

export const emailSummaryRules = [searchQuery, dateQuery('date_from'), dateQuery('date_to')];

export const emailListRules = [
  ...paginationQuery,
  searchQuery,
  dateQuery('date_from'),
  dateQuery('date_to'),
  query('status')
    .optional()
    .isIn(EMAIL_OUTBOX_STATUS_VALUES)
    .withMessage('status tidak valid.'),
];
