import { API_BASE, get } from './client.js';

export async function listAuditLogs(params = {}) {
  const payload = await get('/admin/audit', params);
  return { rows: payload.data, meta: payload.meta };
}

export function auditExportUrl(params = {}) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') {
      search.append(key, value);
    }
  }
  const query = search.toString();
  return `${API_BASE}/admin/audit/export${query ? `?${query}` : ''}`;
}
