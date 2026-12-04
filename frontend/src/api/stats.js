import { get } from './client.js';

export async function getOverview() {
  const payload = await get('/stats/overview');
  return payload.data;
}

export async function getDashboardStats() {
  const payload = await get('/stats/dashboard');
  return payload.data;
}
