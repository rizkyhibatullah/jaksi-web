import { queryValue } from '../middlewares/validate.js';
import { sendData } from '../utils/response.js';
import * as adminTransactionsService from '../services/adminTransactions.service.js';

function filters(req) {
  return {
    page: queryValue(req, 'page', 1),
    limit: queryValue(req, 'limit', 20),
    unit_id: queryValue(req, 'unit_id'),
    nasabah_id: queryValue(req, 'nasabah_id'),
    status: queryValue(req, 'status'),
    date_from: queryValue(req, 'date_from'),
    date_to: queryValue(req, 'date_to'),
  };
}

export async function listDeposits(req, res) {
  const { rows, meta } = await adminTransactionsService.listAdminDeposits(filters(req));
  return sendData(res, rows, meta);
}

export async function getDeposit(req, res) {
  return sendData(res, {
    deposit: await adminTransactionsService.getAdminDeposit(req.validatedParams.id),
  });
}

export async function listWithdrawals(req, res) {
  const { rows, meta } = await adminTransactionsService.listAdminWithdrawals(filters(req));
  return sendData(res, rows, meta);
}

export async function getWithdrawal(req, res) {
  return sendData(res, {
    withdrawal: await adminTransactionsService.getAdminWithdrawal(req.validatedParams.id),
  });
}

export async function withdrawalProof(req, res) {
  const filePath = await adminTransactionsService.getAdminWithdrawalProofPath(
    req.validatedParams.id,
  );
  res.set('Cache-Control', 'private, max-age=3600');
  return res.sendFile(filePath);
}

export async function summary(req, res) {
  return sendData(
    res,
    await adminTransactionsService.getAdminTransactionSummary({
      unitId: queryValue(req, 'unit_id'),
      dateFrom: queryValue(req, 'date_from'),
      dateTo: queryValue(req, 'date_to'),
    }),
  );
}

export async function exportReport(req, res) {
  const { filename, csv } = await adminTransactionsService.exportAdminTransactionReport({
    type: queryValue(req, 'type'),
    unitId: queryValue(req, 'unit_id'),
    dateFrom: queryValue(req, 'date_from'),
    dateTo: queryValue(req, 'date_to'),
  });
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  return res.send(csv);
}
