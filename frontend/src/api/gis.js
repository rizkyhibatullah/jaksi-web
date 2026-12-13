import { get } from './client.js';

export async function getRegions() {
  const payload = await get('/gis/regions');
  return payload.data;
}

export async function getBoundaries(params) {
  const payload = await get('/gis/boundaries', params);
  return payload.data;
}

export async function getFacilitiesGeoJson(params) {
  const payload = await get('/gis/facilities', params);
  return payload.data;
}