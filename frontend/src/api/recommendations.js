import { get } from './client.js';

export async function getFacilityRecommendations(params) {
  const payload = await get('/recommendations/facilities', params);
  return { facilities: payload.data, meta: payload.meta };
}
