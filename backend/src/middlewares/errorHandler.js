const DATABASE_UNAVAILABLE_CODES = new Set([
  'ECONNREFUSED',
  'ECONNRESET',
  'ENOTFOUND',
  'ETIMEDOUT',
  '57P01',
  '57P02',
  '57P03',
  '08000',
  '08001',
  '08003',
  '08006',
]);

function isDatabaseUnavailable(error) {
  return typeof error.code === 'string' && DATABASE_UNAVAILABLE_CODES.has(error.code);
}

export function errorHandler(error, req, res, next) {
  if (res.headersSent) {
    return next(error);
  }

  if (error.type === 'entity.parse.failed') {
    return res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Body JSON tidak valid.',
      },
    });
  }

  if (error.type === 'entity.too.large') {
    return res.status(413).json({
      error: {
        code: 'PAYLOAD_TOO_LARGE',
        message: 'Ukuran body melebihi batas 100 KB.',
      },
    });
  }

  if (error.name === 'MulterError') {
    if (error.code === 'LIMIT_FILE_SIZE') {
      return res.status(413).json({
        error: {
          code: 'PAYLOAD_TOO_LARGE',
          message: 'Ukuran berkas melebihi batas unggah.',
        },
      });
    }
    return res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message:
          error.code === 'LIMIT_UNEXPECTED_FILE'
            ? 'Field unggahan berkas tidak sesuai.'
            : 'Unggahan berkas tidak valid.',
      },
    });
  }

  if (isDatabaseUnavailable(error)) {
    console.error('Database tidak tersedia:', error.message);
    return res.status(503).json({
      error: {
        code: 'DATABASE_UNAVAILABLE',
        message: 'Database sedang tidak dapat diakses. Coba lagi nanti.',
      },
    });
  }

  const status = Number.isInteger(error.status) ? error.status : 500;
  if (status >= 500) {
    console.error('Kesalahan server:', error);
  }

  const body = {
    error: {
      code: error.code ?? 'INTERNAL_ERROR',
      message: status >= 500 ? 'Terjadi kesalahan pada server.' : error.message,
    },
  };
  if (error.details !== undefined) {
    body.error.details = error.details;
  }
  return res.status(status).json(body);
}
