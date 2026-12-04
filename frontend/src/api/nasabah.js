import { del, get, patch, post } from './client.js';

export async function getDashboard() {
  const payload = await get('/nasabah/me');
  return payload.data;
}

export async function getGrowth(params = {}) {
  const payload = await get('/nasabah/growth', params);
  return payload.data;
}

export async function listBankAccounts() {
  const payload = await get('/nasabah/bank-accounts');
  return payload.data;
}

export async function addBankAccount(body) {
  const payload = await post('/nasabah/bank-accounts', body);
  return payload.data;
}

export async function deleteBankAccount(id) {
  const payload = await del(`/nasabah/bank-accounts/${id}`);
  return payload.data;
}

export async function setPrimaryBankAccount(id) {
  const payload = await patch(`/nasabah/bank-accounts/${id}/primary`);
  return payload.data;
}

export async function listRewards() {
  const payload = await get('/nasabah/rewards');
  return payload.data;
}

export async function listRewardRedemptions(params = {}) {
  const payload = await get('/nasabah/rewards/redemptions', params);
  return { rows: payload.data, meta: payload.meta };
}

export async function redeemReward(id, body = {}) {
  const payload = await post(`/nasabah/rewards/${id}/redeem`, body);
  return payload.data;
}

export async function getPoints() {
  const payload = await get('/nasabah/points');
  return payload.data;
}

export async function listPointConversions(params = {}) {
  const payload = await get('/nasabah/points/conversions', params);
  return { rows: payload.data, meta: payload.meta };
}

export async function createPointConversion(body) {
  const payload = await post('/nasabah/points/conversions', body);
  return payload.data;
}
