import { body } from 'express-validator';

const PHONE_PATTERN = /^(\+62|62|0)8\d{7,12}$/;

const phoneRule = (field, { optional = false } = {}) => {
  const rule = optional ? body(field).optional({ values: 'null' }) : body(field);
  return rule
    .isString()
    .withMessage(`${field} wajib diisi.`)
    .trim()
    .customSanitizer((value) => String(value).replace(/[\s-]/g, ''))
    .matches(PHONE_PATTERN)
    .withMessage(`${field} harus nomor HP Indonesia yang valid.`);
};

export const loginRules = [
  body('identifier')
    .optional({ values: 'null' })
    .isString()
    .withMessage('Email atau nomor HP wajib diisi.')
    .trim()
    .isLength({ min: 3, max: 120 })
    .withMessage('Email atau nomor HP tidak valid.'),
  body('email')
    .optional({ values: 'null' })
    .isEmail()
    .withMessage('Email tidak valid.')
    .normalizeEmail(),
  body('password')
    .isString()
    .withMessage('Password wajib diisi.')
    .isLength({ min: 1, max: 200 })
    .withMessage('Password tidak valid.'),
  body().custom((value, { req }) => {
    if (!req.body.identifier && !req.body.email) {
      throw new Error('Email atau nomor HP wajib diisi.');
    }
    return true;
  }),
];

export const registerRules = [
  body('display_name')
    .isString()
    .withMessage('Nama lengkap wajib diisi.')
    .trim()
    .isLength({ min: 2, max: 120 })
    .withMessage('Nama lengkap harus 2 sampai 120 karakter.'),
  body('nik')
    .isString()
    .withMessage('NIK wajib diisi.')
    .trim()
    .matches(/^\d{16}$/)
    .withMessage('NIK harus terdiri dari 16 digit angka.'),
  phoneRule('phone'),
  body('email')
    .optional({ values: 'null' })
    .isEmail()
    .withMessage('Email tidak valid.')
    .normalizeEmail(),
  body('password')
    .isString()
    .withMessage('Password wajib diisi.')
    .isLength({ min: 8, max: 200 })
    .withMessage('Password harus 8 sampai 200 karakter.'),
  body('address')
    .optional({ values: 'null' })
    .isString()
    .withMessage('Alamat harus berupa teks.')
    .trim()
    .isLength({ max: 500 })
    .withMessage('Alamat maksimal 500 karakter.'),
  body('district')
    .optional({ values: 'null' })
    .isString()
    .trim()
    .isLength({ min: 2, max: 64 })
    .withMessage('Kecamatan tidak valid.'),
  body('subdistrict')
    .optional({ values: 'null' })
    .isString()
    .trim()
    .isLength({ min: 2, max: 64 })
    .withMessage('Kelurahan tidak valid.'),
  body('rw')
    .optional({ values: 'null' })
    .isString()
    .trim()
    .isLength({ min: 1, max: 8 })
    .withMessage('RW tidak valid.'),
  body('rt')
    .optional({ values: 'null' })
    .isString()
    .trim()
    .isLength({ min: 1, max: 8 })
    .withMessage('RT tidak valid.'),
  body('unit_id')
    .optional({ values: 'null' })
    .isInt({ min: 1 })
    .withMessage('unit_id harus bilangan bulat positif.')
    .toInt(),
];

export const changePasswordRules = [
  body('current_password')
    .isString()
    .withMessage('Password saat ini wajib diisi.')
    .isLength({ min: 1, max: 200 }),
  body('new_password')
    .isString()
    .withMessage('Password baru wajib diisi.')
    .isLength({ min: 8, max: 200 })
    .withMessage('Password baru harus 8 sampai 200 karakter.')
    .custom((value, { req }) => {
      if (value === req.body.current_password) {
        throw new Error('Password baru harus berbeda dari password saat ini.');
      }
      return true;
    }),
];

export const updateProfileRules = [
  body('display_name')
    .optional()
    .isString()
    .trim()
    .isLength({ min: 2, max: 120 })
    .withMessage('Nama lengkap harus 2 sampai 120 karakter.'),
  body('email')
    .optional({ values: 'null' })
    .isEmail()
    .withMessage('Email tidak valid.')
    .normalizeEmail(),
  phoneRule('phone', { optional: true }),
  body('address')
    .optional({ values: 'null' })
    .isString()
    .trim()
    .isLength({ max: 500 })
    .withMessage('Alamat maksimal 500 karakter.'),
  body('district')
    .optional({ values: 'null' })
    .isString()
    .trim()
    .isLength({ min: 2, max: 64 })
    .withMessage('Kecamatan tidak valid.'),
  body('subdistrict')
    .optional({ values: 'null' })
    .isString()
    .trim()
    .isLength({ min: 2, max: 64 })
    .withMessage('Kelurahan tidak valid.'),
  body('rw')
    .optional({ values: 'null' })
    .isString()
    .trim()
    .isLength({ min: 1, max: 8 })
    .withMessage('RW tidak valid.'),
  body('rt')
    .optional({ values: 'null' })
    .isString()
    .trim()
    .isLength({ min: 1, max: 8 })
    .withMessage('RT tidak valid.'),
  body('email_notifications_enabled')
    .optional()
    .isBoolean()
    .withMessage('email_notifications_enabled harus boolean.')
    .toBoolean(),
];
