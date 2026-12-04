import { body } from 'express-validator';

export const createEstimationRules = [
  body('waste_class_id')
    .isInt({ min: 1 })
    .withMessage('waste_class_id harus bilangan bulat positif')
    .toInt(),
  body('actual_weight_kg')
    .isFloat({ gt: 0 })
    .withMessage('actual_weight_kg harus berupa angka lebih dari 0')
    .toFloat(),
  body('facility_id')
    .optional({ values: 'null' })
    .isInt({ min: 1 })
    .withMessage('facility_id harus bilangan bulat positif')
    .toInt(),
  body('material_name')
    .optional({ values: 'null' })
    .isString()
    .withMessage('material_name harus berupa teks')
    .trim()
    .isLength({ min: 1, max: 128 })
    .withMessage('material_name harus berisi 1 sampai 128 karakter'),
];
