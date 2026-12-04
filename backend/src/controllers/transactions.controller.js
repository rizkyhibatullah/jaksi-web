import { bodyValue, queryValue } from '../middlewares/validate.js';
import { sendData } from '../utils/response.js';
import { HttpError, validationError } from '../utils/httpError.js';
import * as transactionsService from '../services/transactions.service.js';
import * as depositImportService from '../services/depositImport.service.js';

function depositFilters(req) {
  return {
    page: queryValue(req, 'page', 1),
    limit: queryValue(req, 'limit', 20),
    nasabah_id: queryValue(req, 'nasabah_id'),
    date_from: queryValue(req, 'date_from'),
    date_to: queryValue(req, 'date_to'),
  };
}

function withdrawalFilters(req) {
  return {
    page: queryValue(req, 'page', 1),
    limit: queryValue(req, 'limit', 20),
    nasabah_id: queryValue(req, 'nasabah_id'),
    status: queryValue(req, 'status'),
  };
}

export async function listUnitDeposits(req, res) {
  const { rows, meta } = await transactionsService.listUnitDeposits(req.user, depositFilters(req));
  return sendData(res, rows, meta);
}

export async function createUnitDeposit(req, res) {
  const deposit = await transactionsService.createDeposit(req.user, {
    nasabah_user_id: bodyValue(req, 'nasabah_user_id'),
    deposited_at: bodyValue(req, 'deposited_at'),
    note: bodyValue(req, 'note'),
    items: bodyValue(req, 'items', []),
  });
  res.status(201);
  return sendData(res, { deposit });
}

export async function previewUnitDeposits(req, res) {
  if (!req.file) {
    throw validationError([
      { field: 'file', message: 'Berkas CSV wajib diunggah dengan field file.' },
    ]);
  }
  const result = await depositImportService.previewDeposits(req.user, req.file.buffer);
  return sendData(res, result);
}

export async function importUnitDeposits(req, res) {
  if (!req.file) {
    throw validationError([
      { field: 'file', message: 'Berkas CSV wajib diunggah dengan field file.' },
    ]);
  }
  const result = await depositImportService.importDeposits(req.user, req.file.buffer);
  res.status(201);
  return sendData(res, result);
}

export async function getUnitDeposit(req, res) {
  return sendData(res, {
    deposit: await transactionsService.getUnitDeposit(req.user, req.validatedParams.id),
  });
}

export async function voidUnitDeposit(req, res) {
  const deposit = await transactionsService.voidDeposit(
    req.user,
    req.validatedParams.id,
    bodyValue(req, 'reason'),
  );
  return sendData(res, { deposit });
}

export async function listNasabahDeposits(req, res) {
  const { rows, meta } = await transactionsService.listNasabahDeposits(
    req.user,
    depositFilters(req),
  );
  return sendData(res, rows, meta);
}

export async function getNasabahDeposit(req, res) {
  return sendData(res, {
    deposit: await transactionsService.getNasabahDeposit(req.user, req.validatedParams.id),
  });
}

export async function listUnitWithdrawals(req, res) {
  const { rows, meta } = await transactionsService.listUnitWithdrawals(
    req.user,
    withdrawalFilters(req),
  );
  return sendData(res, rows, meta);
}

export async function getUnitWithdrawal(req, res) {
  return sendData(res, {
    withdrawal: await transactionsService.getUnitWithdrawal(req.user, req.validatedParams.id),
  });
}

export async function rejectUnitWithdrawal(req, res) {
  const withdrawal = await transactionsService.rejectWithdrawal(
    req.user,
    req.validatedParams.id,
    bodyValue(req, 'reason'),
  );
  return sendData(res, { withdrawal });
}

export async function reverseUnitWithdrawal(req, res) {
  const withdrawal = await transactionsService.reverseWithdrawal(
    req.user,
    req.validatedParams.id,
    bodyValue(req, 'reason'),
  );
  return sendData(res, { withdrawal });
}

export async function payUnitWithdrawal(req, res) {
  if (!req.file) {
    throw validationError([
      { field: 'proof', message: 'Bukti transfer wajib diunggah dengan field proof.' },
    ]);
  }
  const withdrawal = await transactionsService.payWithdrawal(
    req.user,
    req.validatedParams.id,
    { buffer: req.file.buffer, mimeType: req.file.mimetype },
  );
  return sendData(res, { withdrawal });
}

export async function unitWithdrawalProof(req, res) {
  const filePath = await transactionsService.getWithdrawalProofPath(
    req.user,
    req.validatedParams.id,
    'manager',
  );
  res.set('Cache-Control', 'private, max-age=3600');
  return res.sendFile(filePath);
}

export async function listNasabahWithdrawals(req, res) {
  const { rows, meta } = await transactionsService.listNasabahWithdrawals(
    req.user,
    withdrawalFilters(req),
  );
  return sendData(res, rows, meta);
}

export async function createNasabahWithdrawal(req, res) {
  const withdrawal = await transactionsService.createWithdrawal(req.user, {
    amount: bodyValue(req, 'amount'),
    bank_account_id: bodyValue(req, 'bank_account_id', null),
    note: bodyValue(req, 'note', null),
  });
  res.status(201);
  return sendData(res, { withdrawal });
}

export async function cancelNasabahWithdrawal(req, res) {
  return sendData(res, {
    withdrawal: await transactionsService.cancelWithdrawal(req.user, req.validatedParams.id),
  });
}

export async function getNasabahWithdrawal(req, res) {
  return sendData(res, {
    withdrawal: await transactionsService.getNasabahWithdrawal(
      req.user,
      req.validatedParams.id,
    ),
  });
}

export async function nasabahWithdrawalProof(req, res) {
  const filePath = await transactionsService.getWithdrawalProofPath(
    req.user,
    req.validatedParams.id,
    'nasabah',
  );
  res.set('Cache-Control', 'private, max-age=3600');
  return res.sendFile(filePath);
}

export async function listNasabahLedger(req, res) {
  const { rows, meta } = await transactionsService.listNasabahLedger(req.user, {
    page: queryValue(req, 'page', 1),
    limit: queryValue(req, 'limit', 20),
    entry_type: queryValue(req, 'entry_type'),
  });
  return sendData(res, rows, meta);
}

export async function unitTransactionSummary(req, res) {
  if (!req.user.unit_id) {
    throw new HttpError(403, 'UNIT_UNASSIGNED', 'Akun pengelola belum terhubung ke unit RT/RW.');
  }
  return sendData(res, await transactionsService.getUnitTransactionSummary(req.user.unit_id));
}

export async function unitReport(req, res) {
  return sendData(
    res,
    await transactionsService.getUnitReport(req.user, {
      dateFrom: queryValue(req, 'date_from'),
      dateTo: queryValue(req, 'date_to'),
    }),
  );
}

export async function unitReportExport(req, res) {
  const { filename, csv } = await transactionsService.exportUnitReport(req.user, {
    type: queryValue(req, 'type'),
    dateFrom: queryValue(req, 'date_from'),
    dateTo: queryValue(req, 'date_to'),
  });
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  return res.send(csv);
}
