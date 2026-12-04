import { bodyValue, queryValue } from '../middlewares/validate.js';
import { sendData } from '../utils/response.js';
import * as nasabahService from '../services/nasabah.service.js';

export async function dashboard(req, res) {
  return sendData(res, await nasabahService.getDashboard(req.user.id));
}

export async function growth(req, res) {
  return sendData(res, await nasabahService.getDepositGrowth(req.user.id, queryValue(req, 'months')));
}

export async function listBankAccounts(req, res) {
  return sendData(res, await nasabahService.listBankAccounts(req.user.id));
}

export async function addBankAccount(req, res) {
  const account = await nasabahService.addBankAccount(req.user.id, {
    bank_name: bodyValue(req, 'bank_name'),
    account_number: bodyValue(req, 'account_number'),
    account_holder: bodyValue(req, 'account_holder'),
    is_primary: bodyValue(req, 'is_primary', true),
  });
  res.status(201);
  return sendData(res, account);
}

export async function removeBankAccount(req, res) {
  return sendData(res, await nasabahService.removeBankAccount(req.user.id, req.validatedParams.id));
}

export async function setPrimaryBankAccount(req, res) {
  return sendData(
    res,
    await nasabahService.setPrimaryBankAccount(req.user.id, req.validatedParams.id),
  );
}
