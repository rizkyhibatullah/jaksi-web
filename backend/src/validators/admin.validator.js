import { body, param } from 'express-validator';

export const facilityIdRule = [param('id').isInt({ min: 1 }).withMessage('ID fasilitas tidak valid.')];

const optionalText = (field, { max, label }) =>
  body(field)
    .optional({ values: 'null' })
    .isString()
    .withMessage(`${label} harus berupa teks.`)
    .trim()
    .isLength({ max })
    .withMessage(`${label} maksimal ${max} karakter.`);

const optionalCoordinate = (field, { min, max, label }) =>
  body(field)
    .optional({ values: 'null' })
    .isFloat({ min, max })
    .withMessage(`${label} harus berupa angka antara ${min} dan ${max}.`);

export const facilityCreateRules = [
  body('facility_code')
    .isString()
    .withMessage('facility_code wajib diisi.')
    .trim()
    .isLength({ min: 1, max: 32 })
    .withMessage('facility_code harus 1 sampai 32 karakter.'),
  body('name')
    .isString()
    .withMessage('name wajib diisi.')
    .trim()
    .isLength({ min: 1, max: 255 })
    .withMessage('name harus 1 sampai 255 karakter.'),
  body('facility_type')
    .isIn(['BSU', 'BSI', 'TPS3R'])
    .withMessage('facility_type harus BSU, BSI, atau TPS3R.'),
  optionalText('address', { max: 2000, label: 'address' }),
  optionalText('district', { max: 64, label: 'district' }),
  optionalText('subdistrict', { max: 64, label: 'subdistrict' }),
  optionalCoordinate('latitude', { min: -90, max: 90, label: 'latitude' }),
  optionalCoordinate('longitude', { min: -180, max: 180, label: 'longitude' }),
  body('operational_status')
    .optional()
    .isIn(['active', 'inactive'])
    .withMessage('operational_status harus active atau inactive.'),
  body('price_data_status')
    .optional()
    .isIn(['available', 'unavailable'])
    .withMessage('price_data_status harus available atau unavailable.'),
];

export const facilityPatchRules = [
  ...facilityIdRule,
  optionalText('name', { max: 255, label: 'name' }),
  body('facility_type')
    .optional()
    .isIn(['BSU', 'BSI', 'TPS3R'])
    .withMessage('facility_type harus BSU, BSI, atau TPS3R.'),
  optionalText('address', { max: 2000, label: 'address' }),
  optionalText('district', { max: 64, label: 'district' }),
  optionalText('subdistrict', { max: 64, label: 'subdistrict' }),
  optionalCoordinate('latitude', { min: -90, max: 90, label: 'latitude' }),
  optionalCoordinate('longitude', { min: -180, max: 180, label: 'longitude' }),
  body('operational_status')
    .optional()
    .isIn(['active', 'inactive'])
    .withMessage('operational_status harus active atau inactive.'),
  body('price_data_status')
    .optional()
    .isIn(['available', 'unavailable'])
    .withMessage('price_data_status harus available atau unavailable.'),
];

export const materialPatchRules = [
  ...facilityIdRule,
  param('materialId').isInt({ min: 1 }).withMessage('ID material tidak valid.'),
  body('acceptance_status')
    .optional()
    .isIn(['accepted', 'rejected', 'unknown'])
    .withMessage('acceptance_status harus accepted, rejected, atau unknown.'),
  body('verification_status')
    .optional()
    .isIn(['verified', 'unverified'])
    .withMessage('verification_status harus verified atau unverified.'),
];

export const pricePatchRules = [
  param('id').isInt({ min: 1 }).withMessage('ID harga tidak valid.'),
  body('unit')
    .optional()
    .isString()
    .withMessage('Satuan harus berupa teks.')
    .trim()
    .isLength({ min: 1, max: 32 })
    .withMessage('Satuan harus 1 sampai 32 karakter.'),
  body('verification_status')
    .optional()
    .isIn(['verified', 'unverified_unit', 'unverified_conflict'])
    .withMessage('verification_status tidak valid.'),
];

export const materialMappingPatchRules = [
  param('id').isInt({ min: 1 }).withMessage('ID pemetaan material tidak valid.'),
  body('waste_class_id')
    .optional({ values: 'null' })
    .isInt({ min: 1 })
    .withMessage('waste_class_id harus bilangan bulat positif')
    .toInt(),
  body('mapping_status')
    .optional()
    .isIn(['verified', 'conditional', 'unmapped'])
    .withMessage('mapping_status harus verified, conditional, atau unmapped.'),
  body('verification_notes')
    .optional({ values: 'null' })
    .isString()
    .withMessage('verification_notes harus berupa teks.')
    .isLength({ max: 2000 })
    .withMessage('verification_notes maksimal 2000 karakter.'),
];

export const wasteClassPatchRules = [
  param('id').isInt({ min: 1 }).withMessage('ID kelas sampah tidak valid.'),
  body('sorting_instruction')
    .optional({ values: 'null' })
    .isString()
    .withMessage('sorting_instruction harus berupa teks.')
    .isLength({ max: 4000 })
    .withMessage('sorting_instruction maksimal 4000 karakter.'),
  body('handling_instruction')
    .optional({ values: 'null' })
    .isString()
    .withMessage('handling_instruction harus berupa teks.')
    .isLength({ max: 4000 })
    .withMessage('handling_instruction maksimal 4000 karakter.'),
];