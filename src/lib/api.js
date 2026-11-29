import { supabase } from './supabase';

const API_BASE = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api').replace(/\/$/, '');

export const LOCAL_DEMO_USER_KEY = 'sajha_local_demo_user';
const AUTH_EXPIRED_EVENT = 'sajha:auth-expired';

export class ApiError extends Error {
  constructor(message, status = 0, code = null, data = null) {
    super(message);
    this.status = status;
    this.code = code;
    this.data = data;
  }
}

export function getApiBase() {
  return API_BASE;
}

export function isLocalDemoActive() {
  return Boolean(localStorage.getItem(LOCAL_DEMO_USER_KEY));
}

export async function getAuthToken() {
  if (isLocalDemoActive()) return null;
  const { data } = await supabase.auth.getSession();
  return data?.session?.access_token || null;
}

export function onAuthExpired(handler) {
  window.addEventListener(AUTH_EXPIRED_EVENT, handler);
  return () => window.removeEventListener(AUTH_EXPIRED_EVENT, handler);
}

export async function apiRequest(path, { method = 'GET', body, auth = true, formData = null, tokenOverride = null } = {}) {
  const token = tokenOverride || (auth ? await getAuthToken() : null);
  const headers = {};
  if (!formData) headers['Content-Type'] = 'application/json';
  if (auth && token) headers.Authorization = `Bearer ${token}`;

  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method,
      headers,
      ...(formData ? { body: formData } : body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
  } catch {
    throw new ApiError('SajhaSupply server is unavailable. Please check your connection.');
  }

  const result = await response.json().catch(() => ({}));
  if (!response.ok || result.success === false) {
    if (response.status === 401 && auth && token) {
      window.dispatchEvent(new CustomEvent(AUTH_EXPIRED_EVENT, { detail: result.message || 'Session expired' }));
    }
    throw new ApiError(result.message || 'Request failed', response.status, result.code || null, result.data || null);
  }
  return result.data;
}

export function isApiUnavailable(error) {
  return error instanceof ApiError && error.status === 0;
}

export function resolveMediaUrl(url) {
  if (!url) return '';
  if (/^https?:\/\//i.test(url) || url.startsWith('data:')) return url;
  if (url.startsWith('/images/') || url.includes('/images/')) return url;
  const origin = API_BASE.replace(/\/api$/i, '');
  return `${origin}${url.startsWith('/') ? '' : '/'}${url}`;
}
