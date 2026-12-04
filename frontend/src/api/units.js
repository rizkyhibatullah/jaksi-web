import { get, patch, post } from './client.js';

export async function listPublicUnits() {
  const payload = await get('/units');
  return payload.data;
}

export async function listUnits(params = {}) {
  const payload = await get('/admin/units', params);
  return { rows: payload.data, meta: payload.meta };
}

export async function listUnitOptions() {
  const payload = await get('/admin/units/options');
  return payload.data;
}

export async function getUnit(id) {
  const payload = await get(`/admin/units/${id}`);
  return payload.data;
}

export async function createUnit(body) {
  const payload = await post('/admin/units', body);
  return payload.data;
}

export async function updateUnit(id, body) {
  const payload = await patch(`/admin/units/${id}`, body);
  return payload.data;
}

export async function deactivateUnit(id) {
  const payload = await post(`/admin/units/${id}/deactivate`);
  return payload.data;
}
