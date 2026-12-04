import { API_BASE } from '../api/client.js';

export function resolveMediaUrl(url) {
  if (!url) {
    return '';
  }
  if (/^https?:\/\//i.test(url)) {
    return url;
  }
  if (url.startsWith('/api/v1') && API_BASE !== '/api/v1') {
    return `${API_BASE}${url.slice('/api/v1'.length)}`;
  }
  return url;
}
