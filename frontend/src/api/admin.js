import { get, patch, post } from './client.js';

export async function login(email, password) {
  const payload = await post('/admin/auth/login', { email, password });
  return payload.data;
}

export async function logout() {
  await post('/admin/auth/logout');
}

export async function getCurrentAdmin() {
  const payload = await get('/admin/auth/me');
  return payload.data;
}

export async function createFacility(payload) {
  const response = await post('/admin/facilities', payload);
  return response.data;
}

export async function getAdminFacility(id) {
  const response = await get(`/admin/facilities/${id}`);
  return response.data;
}

export async function updateFacility(id, payload) {
  const response = await patch(`/admin/facilities/${id}`, payload);
  return response.data;
}

export async function deactivateFacility(id) {
  const response = await post(`/admin/facilities/${id}/deactivate`);
  return response.data;
}

export async function updateFacilityMaterial(facilityId, materialId, payload) {
  const response = await patch(`/admin/facilities/${facilityId}/materials/${materialId}`, payload);
  return response.data;
}

export async function updatePrice(id, payload) {
  const response = await patch(`/admin/prices/${id}`, payload);
  return response.data;
}

export async function listMaterialMappings() {
  const response = await get('/admin/material-mappings');
  return response.data;
}

export async function updateMaterialMapping(id, payload) {
  const response = await patch(`/admin/material-mappings/${id}`, payload);
  return response.data;
}

export async function updateWasteClass(id, payload) {
  const response = await patch(`/admin/waste-classes/${id}`, payload);
  return response.data;
}

export async function listRewards() {
  const response = await get('/admin/rewards');
  return response.data;
}

export async function createReward(payload) {
  const response = await post('/admin/rewards', payload);
  return response.data.reward;
}

export async function updateReward(id, payload) {
  const response = await patch(`/admin/rewards/${id}`, payload);
  return response.data.reward;
}

export async function listRewardRedemptions(params = {}) {
  const response = await get('/admin/rewards/redemptions', params);
  return { rows: response.data, meta: response.meta };
}

export async function processRewardRedemption(id, payload) {
  const response = await patch(`/admin/rewards/redemptions/${id}`, payload);
  return response.data.redemption;
}

export async function getPointConversionSettings() {
  const response = await get('/admin/points/conversion-settings');
  return response.data.settings;
}

export async function updatePointConversionSettings(payload) {
  const response = await patch('/admin/points/conversion-settings', payload);
  return response.data.settings;
}

export async function listPointConversions(params = {}) {
  const response = await get('/admin/points/conversions', params);
  return { rows: response.data, meta: response.meta };
}

export async function processPointConversion(id, payload) {
  const response = await patch(`/admin/points/conversions/${id}`, payload);
  return response.data.conversion;
}
