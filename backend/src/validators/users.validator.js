import { body, query } from 'express-validator';
import { idParamRule } from './common.js';
import { ROLES, ALL_ROLES } from '../constants/roles.js';

const PHONE_PATTERN = /^(\+62|62|0)8\d{7,12}$/;

export const userIdRule = idParamRule;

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

export const listUsersRules = [
  ...paginationQuery,
  query('search').optional().isString().trim().isLength({ max: 100 }),
  query('role').optional().isIn(ALL_ROLES).withMessage('role tidak valid.'),
  query('status')
    .optional()
    .isIn(['pending', 'active', 'suspended'])
    .withMessage('status tidak valid.'),
  query('unit_id')
    .optional()
    .isInt({ min: 1 })
    .withMessage('unit_id harus bilangan bulat positif.')
    .toInt(),
  query('is_active').optional().isIn(['true', 'false']).withMessage('is_active tidak valid.'),
];

const phoneRule = (optional = false) => {
  const rule = optional ? body('phone').optional({ values: 'null' }) : body('phone');
  return rule
    .isString()
    .withMessage('Nomor HP wajib diisi.')
    .trim()
    .customSanitizer((value) => String(value).replace(/[\s-]/g, ''))
    .matches(PHONE_PATTERN)
    .withMessage('Nomor HP harus nomor Indonesia yang valid.');
};

const displayNameRule = (optional = false) => {
  const rule = optional ? body('display_name').optional() : body('display_name');
  return rule
    .isString()
    .withMessage('Nama lengkap wajib diisi.')
    .trim()
    .isLength({ min: 2, max: 120 })
    .withMessage('Nama lengkap harus 2 sampai 120 karakter.');
};

export const listUnitNasabahRules = [
  ...paginationQuery,
  query('search').optional().isString().trim().isLength({ max: 100 }),
  query('status')
    .optional()
    .isIn(['pending', 'active', 'suspended'])
    .withMessage('status tidak valid.'),
];

export const createManagerRules = [
  displayNameRule(),
  body('email')
    .optional({ values: 'null' })
    .isEmail()
    .withMessage('Email tidak valid.')
    .normalizeEmail(),
  phoneRule(),
  body('unit_id')
    .isInt({ min: 1 })
    .withMessage('unit_id wajib diisi.')
    .toInt(),
  body('temporary_password')
    .optional({ values: 'null' })
    .isString()
    .isLength({ min: 8, max: 200 })
    .withMessage('Password sementara minimal 8 karakter.'),
];

export const createAdminRules = [
  displayNameRule(),
  body('email')
    .isString()
    .withMessage('Email wajib diisi untuk akun admin.')
    .trim()
    .isEmail()
    .withMessage('Email tidak valid.')
    .normalizeEmail(),
  phoneRule(true),
  body('role')
    .optional({ values: 'null' })
    .isIn([ROLES.MODULE_ADMIN, ROLES.SUPER_ADMIN])
    .withMessage('Role admin harus module_admin atau super_admin.'),
  body('temporary_password')
    .optional({ values: 'null' })
    .isString()
    .isLength({ min: 8, max: 200 })
    .withMessage('Password sementara minimal 8 karakter.'),
];

export const createNasabahRules = [
  displayNameRule(),
  body('nik')
    .isString()
    .withMessage('NIK wajib diisi.')
    .trim()
    .matches(/^\d{16}$/)
    .withMessage('NIK harus terdiri dari 16 digit angka.'),
  phoneRule(),
  body('email')
    .optional({ values: 'null' })
    .isEmail()
    .withMessage('Email tidak valid.')
    .normalizeEmail(),
  body('unit_id')
    .optional({ values: 'null' })
    .isInt({ min: 1 })
    .withMessage('unit_id harus bilangan bulat positif.')
    .toInt(),
  body('address')
    .optional({ values: 'null' })
    .isString()
    .trim()
    .isLength({ max: 500 })
    .withMessage('Alamat maksimal 500 karakter.'),
  body('district').optional({ values: 'null' }).isString().trim().isLength({ max: 64 }),
  body('subdistrict').optional({ values: 'null' }).isString().trim().isLength({ max: 64 }),
  body('rw').optional({ values: 'null' }).isString().trim().isLength({ max: 8 }),
  body('rt').optional({ values: 'null' }).isString().trim().isLength({ max: 8 }),
  body('temporary_password')
    .optional({ values: 'null' })
    .isString()
    .isLength({ min: 8, max: 200 })
    .withMessage('Password sementara minimal 8 karakter.'),
];

export const updateUserRules = [
  userIdRule,
  displayNameRule(true),
  body('email')
    .optional({ values: 'null' })
    .isEmail()
    .withMessage('Email tidak valid.')
    .normalizeEmail(),
  phoneRule(true),
  body('role').optional().isIn(ALL_ROLES).withMessage('role tidak valid.'),
  body('is_active').optional().isBoolean().withMessage('is_active harus boolean.').toBoolean(),
  body('unit_id')
    .optional({ values: 'null' })
    .isInt({ min: 1 })
    .withMessage('unit_id harus bilangan bulat positif.')
    .toInt(),
];

export const setNasabahStatusRules = [
  userIdRule,
  body('status')
    .isIn(['active', 'suspended'])
    .withMessage('status harus active atau suspended.'),
];
