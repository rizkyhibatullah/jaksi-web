import { body } from 'express-validator';
import { idParamRule } from './common.js';

export const bankAccountIdRule = idParamRule;

export const createBankAccountRules = [
  body('bank_name')
    .isString()
    .withMessage('Nama bank wajib diisi.')
    .trim()
    .isLength({ min: 2, max: 64 })
    .withMessage('Nama bank harus 2 sampai 64 karakter.'),
  body('account_number')
    .isString()
    .withMessage('Nomor rekening wajib diisi.')
    .trim()
    .matches(/^\d{5,32}$/)
    .withMessage('Nomor rekening harus 5 sampai 32 digit angka.'),
  body('account_holder')
    .isString()
    .withMessage('Nama pemilik rekening wajib diisi.')
    .trim()
    .isLength({ min: 2, max: 128 })
    .withMessage('Nama pemilik rekening harus 2 sampai 128 karakter.'),
  body('is_primary').optional().isBoolean().withMessage('is_primary harus boolean.').toBoolean(),
];
