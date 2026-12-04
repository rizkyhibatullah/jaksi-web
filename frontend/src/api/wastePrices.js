import { get, post } from './client.js';

export async function listAdminWastePrices(params = {}) {
  const payload = await get('/admin/waste-prices', params);
  return payload.data;
}

export async function listWastePriceHistory(params) {
  const payload = await get('/admin/waste-prices/history', params);
  return payload.data.history;
}

export async function createWastePrice(body) {
  const payload = await post('/admin/waste-prices', body);
  return payload.data.price;
}

export async function listUnitWastePrices(params = {}) {
  const payload = await get('/unit/waste-prices', params);
  return payload.data;
}

export async function listWastePriceNews(params = {}) {
  const payload = await get('/waste-prices/news', params);
  return payload.data.news;
}

export async function listAdminSellWastePrices(params = {}) {
  const payload = await get('/admin/waste-sell-prices', params);
  return payload.data;
}

export async function listSellWastePriceHistory(params) {
  const payload = await get('/admin/waste-sell-prices/history', params);
  return payload.data.history;
}

export async function createSellWastePrice(body) {
  const payload = await post('/admin/waste-sell-prices', body);
  return payload.data.price;
}

export async function getAdminWastePriceMargins(params = {}) {
  const payload = await get('/admin/waste-price-margins', params);
  return payload.data;
}

export async function getUnitWastePriceMargins(params = {}) {
  const payload = await get('/unit/waste-price-margins', params);
  return payload.data;
}
