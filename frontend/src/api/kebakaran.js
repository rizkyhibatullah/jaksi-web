import { get, patch, post } from './client.js';

async function fetchData(path, params) {
  const payload = await get(path, params);
  return payload.data;
}

export function getRingkasanKebakaran() {
  return fetchData('/kebakaran/ringkasan-eksekutif');
}

export function getAksesSaya() {
  return fetchData('/kebakaran/akses-saya');
}

export function getBatasWilayah() {
  return fetchData('/kebakaran/batas-wilayah');
}

export function getRisikoKelurahan(params) {
  return fetchData('/kebakaran/risiko-kelurahan', params);
}

export function getHotspotStdbscan(params) {
  return fetchData('/kebakaran/hotspot-stdbscan', params);
}

export function getPosPemadam(params) {
  return fetchData('/kebakaran/pos-pemadam', params);
}

export function getHidran(params) {
  return fetchData('/kebakaran/hidran', params);
}

export function getHidranPresisi(params) {
  return fetchData('/kebakaran/hidran-presisi', params);
}

export function getRekomendasiHidranBaru(params) {
  return fetchData('/kebakaran/rekomendasi-hidran-baru', params);
}

export function getObjekVital(params) {
  return fetchData('/kebakaran/objek-vital', params);
}

export function getStatistikKebakaran() {
  return fetchData('/kebakaran/statistik-grafik');
}

export async function createHidranPresisi(payload) {
  const response = await post('/kebakaran/hidran-presisi', payload);
  return response.data;
}

export async function updateHidranPresisi(idHidran, payload) {
  const response = await patch(
    `/kebakaran/hidran-presisi/${encodeURIComponent(idHidran)}`,
    payload,
  );
  return response.data;
}

export async function createKejadianKebakaran(payload) {
  const response = await post('/kebakaran/kejadian-kebakaran', payload);
  return response.data;
}

export function getStatusPemodelan() {
  return fetchData('/kebakaran/admin/status-pemodelan');
}

export async function jalankanUlangPemodelan() {
  const response = await post('/kebakaran/admin/jalankan-ulang-pemodelan');
  return response.data;
}

export function getAnalisisJarakMitigasi(params) {
  return fetchData('/kebakaran/analisis-jarak-mitigasi', params);
}
