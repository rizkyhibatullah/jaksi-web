import { API_BASE, get, post, postForm } from './client.js';

export async function listUnitDeposits(params = {}) {
  const payload = await get('/unit/deposits', params);
  return { rows: payload.data, meta: payload.meta };
}

export async function getUnitDeposit(id) {
  const payload = await get(`/unit/deposits/${id}`);
  return payload.data.deposit;
}

export async function voidUnitDeposit(id, reason) {
  const payload = await post(`/unit/deposits/${id}/void`, { reason });
  return payload.data.deposit;
}

export async function createUnitDeposit(body) {
  const payload = await post('/unit/deposits', body);
  return payload.data.deposit;
}

export async function previewUnitDeposits(file) {
  const form = new FormData();
  form.append('file', file);
  const payload = await postForm('/unit/deposits/import/preview', form);
  return payload.data;
}

export async function importUnitDeposits(file) {
  const form = new FormData();
  form.append('file', file);
  const payload = await postForm('/unit/deposits/import', form);
  return payload.data;
}

export async function listNasabahDeposits(params = {}) {
  const payload = await get('/nasabah/deposits', params);
  return { rows: payload.data, meta: payload.meta };
}

export async function getNasabahDeposit(id) {
  const payload = await get(`/nasabah/deposits/${id}`);
  return payload.data.deposit;
}

export async function listUnitWithdrawals(params = {}) {
  const payload = await get('/unit/withdrawals', params);
  return { rows: payload.data, meta: payload.meta };
}

export async function payUnitWithdrawal(id, file) {
  const form = new FormData();
  form.append('proof', file);
  const payload = await postForm(`/unit/withdrawals/${id}/pay`, form);
  return payload.data.withdrawal;
}

export async function rejectUnitWithdrawal(id, reason) {
  const payload = await post(`/unit/withdrawals/${id}/reject`, { reason });
  return payload.data.withdrawal;
}

export async function reverseUnitWithdrawal(id, reason) {
  const payload = await post(`/unit/withdrawals/${id}/reverse`, { reason });
  return payload.data.withdrawal;
}

export async function listNasabahWithdrawals(params = {}) {
  const payload = await get('/nasabah/withdrawals', params);
  return { rows: payload.data, meta: payload.meta };
}

export async function createNasabahWithdrawal(body) {
  const payload = await post('/nasabah/withdrawals', body);
  return payload.data.withdrawal;
}

export async function cancelNasabahWithdrawal(id) {
  const payload = await post(`/nasabah/withdrawals/${id}/cancel`);
  return payload.data.withdrawal;
}

export async function listNasabahLedger(params = {}) {
  const payload = await get('/nasabah/ledger', params);
  return { rows: payload.data, meta: payload.meta };
}

export async function getUnitTransactionSummary() {
  const payload = await get('/unit/transactions/summary');
  return payload.data;
}

export async function getUnitReport(params = {}) {
  const payload = await get('/unit/reports/summary', params);
  return payload.data;
}

export function unitReportExportUrl(type, params = {}) {
  const search = new URLSearchParams({ type });
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') {
      search.append(key, value);
    }
  }
  return `${API_BASE}/unit/reports/export?${search.toString()}`;
}

export function nasabahWithdrawalProofUrl(id) {
  return `${API_BASE}/nasabah/withdrawals/${id}/proof`;
}

export function unitWithdrawalProofUrl(id) {
  return `${API_BASE}/unit/withdrawals/${id}/proof`;
}

