import { API_BASE, get } from './client.js';

export async function getAdminTransactionSummary(params = {}) {
  const payload = await get('/admin/transactions/summary', params);
  return payload.data;
}

export async function listAdminDeposits(params = {}) {
  const payload = await get('/admin/transactions/deposits', params);
  return { rows: payload.data, meta: payload.meta };
}

export async function listAdminWithdrawals(params = {}) {
  const payload = await get('/admin/transactions/withdrawals', params);
  return { rows: payload.data, meta: payload.meta };
}

export async function getAdminDeposit(id) {
  const payload = await get(`/admin/transactions/deposits/${id}`);
  return payload.data.deposit;
}

export async function getAdminWithdrawal(id) {
  const payload = await get(`/admin/transactions/withdrawals/${id}`);
  return payload.data.withdrawal;
}

export function adminWithdrawalProofUrl(id) {
  return `${API_BASE}/admin/transactions/withdrawals/${id}/proof`;
}

export function adminTransactionExportUrl(type, params = {}) {
  const search = new URLSearchParams({ type });
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') {
      search.append(key, value);
    }
  }
  return `${API_BASE}/admin/transactions/export?${search.toString()}`;
}
