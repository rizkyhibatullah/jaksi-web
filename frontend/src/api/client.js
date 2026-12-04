const configuredApiBase = import.meta.env.VITE_API_BASE_URL?.trim();

export const API_BASE = configuredApiBase || '/api/v1';

export const AUTH_UNAUTHORIZED_EVENT = 'auth:unauthorized';

function notifyUnauthorized() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(AUTH_UNAUTHORIZED_EVENT));
  }
}

export class ApiError extends Error {
  constructor(message, { code = null, details = null, status = 0 } = {}) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.details = details;
    this.status = status;
  }
}

async function parsePayload(response) {
  const contentType = response.headers.get('content-type') ?? '';
  if (!contentType.includes('application/json')) {
    return null;
  }
  try {
    return await response.json();
  } catch {
    return null;
  }
}

async function request(path, { method = 'GET', body, formData, signal } = {}) {
  const init = { method, signal, headers: {} };

  if (formData) {
    init.body = formData;
  } else if (body !== undefined) {
    init.headers['Content-Type'] = 'application/json';
    init.body = JSON.stringify(body);
  }

  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, init);
  } catch (error) {
    if (error.name === 'AbortError') {
      throw error;
    }
    throw new ApiError('Tidak dapat terhubung ke server. Pastikan API sedang berjalan.');
  }

  const payload = await parsePayload(response);

  if (!response.ok) {
    if (response.status === 401 && !path.startsWith('/auth/login')) {
      notifyUnauthorized();
    }
    const detail = payload?.error;
    throw new ApiError(detail?.message ?? `Permintaan gagal (HTTP ${response.status}).`, {
      code: detail?.code ?? null,
      details: detail?.details ?? null,
      status: response.status,
    });
  }

  return payload;
}

export function get(path, params = {}) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') {
      continue;
    }
    search.append(key, value);
  }
  const query = search.toString();
  return request(`${path}${query ? `?${query}` : ''}`);
}

export function post(path, body) {
  return request(path, { method: 'POST', body });
}

export function patch(path, body) {
  return request(path, { method: 'PATCH', body });
}

export function del(path) {
  return request(path, { method: 'DELETE' });
}

export function postForm(path, formData) {
  return request(path, { method: 'POST', formData });
}
