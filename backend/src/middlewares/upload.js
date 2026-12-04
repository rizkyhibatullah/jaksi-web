import multer from 'multer';
import { env } from '../config/env.js';
import { HttpError } from '../utils/httpError.js';

const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png']);
const ALLOWED_CSV_MIME_TYPES = new Set([
  'text/csv',
  'application/csv',
  'application/vnd.ms-excel',
  'text/plain',
  'application/octet-stream',
]);

function imageFileFilter(req, file, callback) {
  if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
    return callback(
      new HttpError(415, 'UNSUPPORTED_IMAGE_TYPE', 'Format gambar harus JPG, JPEG, atau PNG.'),
    );
  }
  return callback(null, true);
}

export const uploadDetectionImage = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: env.detectionMaxUploadMb * 1024 * 1024,
    files: 1,
  },
  fileFilter: imageFileFilter,
}).single('image');

function csvFileFilter(req, file, callback) {
  if (!ALLOWED_CSV_MIME_TYPES.has(file.mimetype)) {
    return callback(
      new HttpError(415, 'UNSUPPORTED_FILE_TYPE', 'Berkas impor harus berformat CSV.'),
    );
  }
  return callback(null, true);
}

export const uploadWithdrawalProof = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: env.withdrawalMaxUploadMb * 1024 * 1024,
    files: 1,
  },
  fileFilter: imageFileFilter,
}).single('proof');

export const uploadDepositCsv = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: env.depositImportMaxUploadMb * 1024 * 1024,
    files: 1,
  },
  fileFilter: csvFileFilter,
}).single('file');
