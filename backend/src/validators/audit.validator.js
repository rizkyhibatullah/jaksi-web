import { query } from 'express-validator';

const dateQuery = (field) =>
  query(field)
    .optional()
    .isISO8601()
    .withMessage(`${field} harus tanggal ISO 8601.`)
    .trim();

const filterRules = [
  query('action').optional().isString().trim().isLength({ max: 64 }),
  query('entity_type').optional().isString().trim().isLength({ max: 64 }),
  dateQuery('date_from'),
  dateQuery('date_to').custom((value, { req }) => {
    const dateFrom = req.query.date_from;
    if (dateFrom && new Date(value) < new Date(dateFrom)) {
      throw new Error('Tanggal akhir tidak boleh lebih awal dari tanggal mulai.');
    }
    return true;
  }),
];

export const listAuditRules = [
  query('page').optional().isInt({ min: 1, max: 1000 }).toInt(),
  query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
  ...filterRules,
];

export const exportAuditRules = [...filterRules];
