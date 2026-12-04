import { body, param } from 'express-validator';

export const detectionIdRule = param('id')
  .isUUID()
  .withMessage('id deteksi harus berupa UUID yang valid');

export const detectionEstimationRules = [
  body('items')
    .isArray({ min: 1, max: 200 })
    .withMessage('items harus berupa array berisi 1 sampai 200 item'),
  body('items.*.item_id')
    .isInt({ min: 1 })
    .withMessage('item_id harus bilangan bulat positif')
    .toInt(),
  body('items.*.actual_weight_kg')
    .isFloat({ gt: 0, lt: 1000000 })
    .withMessage('actual_weight_kg harus berupa angka lebih dari 0 dan kurang dari 1000000')
    .toFloat(),
  body('items.*.facility_id')
    .optional({ values: 'null' })
    .isInt({ min: 1 })
    .withMessage('facility_id harus bilangan bulat positif')
    .toInt(),
  body('items.*.material_name')
    .optional({ values: 'null' })
    .isString()
    .withMessage('material_name harus berupa teks')
    .trim()
    .isLength({ min: 1, max: 128 })
    .withMessage('material_name harus berisi 1 sampai 128 karakter'),
];
