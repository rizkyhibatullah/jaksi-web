import { get, patch, post } from './client.js';

export async function listUsers(params = {}) {
  const payload = await get('/admin/users', params);
  return { rows: payload.data, meta: payload.meta };
}

export async function getUserStats() {
  const payload = await get('/admin/users/stats');
  return payload.data;
}

export async function getUser(id) {
  const payload = await get(`/admin/users/${id}`);
  return payload.data;
}

export async function createManager(body) {
  const payload = await post('/admin/users/managers', body);
  return payload.data;
}

export async function createAdmin(body) {
  const payload = await post('/admin/users/admins', body);
  return payload.data;
}

export async function createNasabah(body) {
  const payload = await post('/admin/users/nasabah', body);
  return payload.data;
}

export async function updateUser(id, body) {
  const payload = await patch(`/admin/users/${id}`, body);
  return payload.data;
}

export async function resetUserPassword(id) {
  const payload = await post(`/admin/users/${id}/reset-password`);
  return payload.data;
}

export async function verifyNasabah(id) {
  const payload = await post(`/admin/users/${id}/verify`);
  return payload.data;
}

export async function setNasabahStatus(id, status) {
  const payload = await patch(`/admin/users/${id}/status`, { status });
  return payload.data;
}

export async function listUnitNasabah(params = {}) {
  const payload = await get('/unit/nasabah', params);
  return { rows: payload.data, meta: payload.meta };
}

export async function getUnitNasabah(id) {
  const payload = await get(`/unit/nasabah/${id}`);
  return payload.data;
}

export async function verifyUnitNasabah(id) {
  const payload = await post(`/unit/nasabah/${id}/verify`);
  return payload.data;
}

export async function createUnitNasabah(body) {
  const payload = await post('/unit/nasabah', body);
  return payload.data;
}

export async function setUnitNasabahStatus(id, status) {
  const payload = await patch(`/unit/nasabah/${id}/status`, { status });
  return payload.data;
}

export async function getManagerUnit() {
  const payload = await get('/unit/me');
  return payload.data;
}

export async function getManagerStats() {
  const payload = await get('/unit/stats');
  return payload.data;
}
