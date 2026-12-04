import { get } from './client.js';

export async function listFacilities(params) {
  const payload = await get('/facilities', params);
  return { rows: payload.data, meta: payload.meta };
}

export async function getFacility(id) {
  const payload = await get(`/facilities/${id}`);
  return payload.data;
}

export async function getFacilityMaterials(id) {
  const payload = await get(`/facilities/${id}/materials`);
  return payload.data;
}

export async function getFacilityPrices(id) {
  const payload = await get(`/facilities/${id}/prices`);
  return payload.data;
}
