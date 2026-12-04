import { body, query } from 'express-validator';
import { idParamRule } from './common.js';

const REWARD_STATUSES = ['pending', 'fulfilled', 'rejected'];
const REDEMPTION_DECISIONS = ['fulfilled', 'rejected'];

const nameRule = body('name')
  .isString()
  .withMessage('Nama reward wajib diisi.')
  .trim()
  .isLength({ min: 2, max: 120 })
  .withMessage('Nama reward harus 2 sampai 120 karakter.');

const descriptionRule = body('description')
  .optional({ values: 'null' })
  .isString()
  .withMessage('Deskripsi harus berupa teks.')
  .trim()
  .isLength({ max: 2000 })
  .withMessage('Deskripsi maksimal 2.000 karakter.');

const pointsCostRule = body('points_cost')
  .isInt({ min: 1, max: 1000000000 })
  .withMessage('Biaya poin harus bilangan bulat antara 1 dan 1.000.000.000.')
  .toInt();

const stockRule = body('stock')
  .optional({ values: 'null' })
  .isInt({ min: 0, max: 1000000000 })
  .withMessage('Stok harus bilangan bulat antara 0 dan 1.000.000.000.')
  .toInt();

const isActiveRule = body('is_active')
  .optional()
  .isBoolean()
  .withMessage('is_active harus boolean.')
  .toBoolean();

export const rewardIdRule = idParamRule;
export const redemptionIdRule = idParamRule;

export const createRewardRules = [
  nameRule,
  descriptionRule,
  pointsCostRule,
  stockRule,
  isActiveRule,
];

export const updateRewardRules = [
  rewardIdRule,
  body('name')
    .optional()
    .isString()
    .withMessage('Nama reward harus berupa teks.')
    .trim()
    .isLength({ min: 2, max: 120 })
    .withMessage('Nama reward harus 2 sampai 120 karakter.'),
  descriptionRule,
  body('points_cost')
    .optional()
    .isInt({ min: 1, max: 1000000000 })
    .withMessage('Biaya poin harus bilangan bulat antara 1 dan 1.000.000.000.')
    .toInt(),
  stockRule,
  isActiveRule,
];

export const redeemRewardRules = [
  rewardIdRule,
  body('note')
    .optional({ values: 'null' })
    .isString()
    .withMessage('Catatan harus berupa teks.')
    .trim()
    .isLength({ max: 500 })
    .withMessage('Catatan maksimal 500 karakter.'),
];

export const listRedemptionsRules = [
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

export const adminListRedemptionsRules = [
  ...listRedemptionsRules,
  query('status')
    .optional()
    .isIn(REWARD_STATUSES)
    .withMessage('status tidak valid.'),
  query('search')
    .optional()
    .isString()
    .withMessage('search harus berupa teks.')
    .trim()
    .isLength({ max: 120 })
    .withMessage('search maksimal 120 karakter.'),
];

export const processRedemptionRules = [
  redemptionIdRule,
  body('status')
    .isIn(REDEMPTION_DECISIONS)
    .withMessage('status harus fulfilled atau rejected.'),
  body('admin_note')
    .optional({ values: 'null' })
    .isString()
    .withMessage('Catatan admin harus berupa teks.')
    .trim()
    .isLength({ max: 500 })
    .withMessage('Catatan admin maksimal 500 karakter.'),
];
