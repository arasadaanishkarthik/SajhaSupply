const API_BASE = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api').replace(/\/$/, '');

export class ApiError extends Error {
  constructor(message, status = 0) { super(message); this.status = status; }
}

export async function apiRequest(path, { method = 'GET', body, auth = true } = {}) {
  const token = localStorage.getItem('sajha_token');
  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method,
      headers: { 'Content-Type': 'application/json', ...(auth && token ? { Authorization: `Bearer ${token}` } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
  } catch {
    throw new ApiError('SajhaSupply server is unavailable. Showing saved demo data where possible.');
  }
  const result = await response.json().catch(() => ({}));
  if (!response.ok || result.success === false) throw new ApiError(result.message || 'Request failed', response.status);
  return result.data;
}

export function isApiUnavailable(error) { return error instanceof ApiError && error.status === 0; }
