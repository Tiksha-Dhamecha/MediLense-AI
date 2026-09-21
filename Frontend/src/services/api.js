const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';

const TOKEN_KEY = 'medilens_access_token';
const USER_KEY = 'medilens_user';

const PUBLIC_AUTH_PATHS = ['/auth/login', '/auth/register'];

export function getApiBaseUrl() {
  return API_BASE_URL.replace(/\/$/, '');
}

export function isTokenExpired(token) {
  if (!token || typeof token !== 'string') return true;
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return true;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const json = decodeURIComponent(
      atob(base64)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
    const payload = JSON.parse(json);
    if (payload.exp && payload.exp * 1000 < Date.now()) {
      return true;
    }
    return false;
  } catch {
    return true;
  }
}

export function getStoredToken() {
  const token = localStorage.getItem(TOKEN_KEY);
  if (!token) return null;
  if (isTokenExpired(token)) {
    clearAuth();
    return null;
  }
  return token;
}

export function getStoredUser() {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function storeAuth(token, user) {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearAuth() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

/**
 * @typedef {Object} ApiError
 * @property {number} status
 * @property {string} message
 * @property {string|null} code
 * @property {any} [details]
 */

export class ApiRequestError extends Error {
  /**
   * @param {string} message
   * @param {{ status?: number, code?: string|null, details?: any }} [options]
   */
  constructor(message, options = {}) {
    super(message);
    this.name = 'ApiRequestError';
    this.status = options.status ?? 500;
    this.code = options.code ?? null;
    this.details = options.details;
  }
}

function parseDetail(detail) {
  if (!detail) return { message: 'Request failed', code: null, details: null };
  if (typeof detail === 'string') return { message: detail, code: null, details: null };
  if (Array.isArray(detail)) {
    const first = detail[0];
    return {
      message: first?.msg || first?.message || 'Request validation failed',
      code: 'VALIDATION_ERROR',
      details: detail,
    };
  }
  if (typeof detail === 'object') {
    return {
      message: detail.message || detail.msg || 'Request failed',
      code: detail.code || null,
      details: detail.errors || detail,
    };
  }
  return { message: 'Request failed', code: null, details: detail };
}

function isPublicAuthPath(path) {
  const bare = path.split('?')[0];
  return PUBLIC_AUTH_PATHS.some((p) => bare === p || bare.endsWith(p));
}

/**
 * Low-level fetch wrapper with JWT + JSON/multipart support.
 * @param {string} path
 * @param {{ method?: string, body?: any, token?: string|null, formData?: FormData, signal?: AbortSignal }} [options]
 */
export async function apiRequest(path, options = {}) {
  const {
    method = 'GET',
    body,
    token = getStoredToken(),
    formData,
    signal,
  } = options;

  /** @type {Record<string, string>} */
  const headers = {};
  // Only attach Authorization for protected routes (login/register pass token: null)
  if (token) headers.Authorization = `Bearer ${token}`;

  let payload;
  if (formData) {
    payload = formData;
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }

  let response;
  try {
    response = await fetch(`${getApiBaseUrl()}${path}`, {
      method,
      headers,
      body: payload,
      signal,
    });
  } catch (err) {
    throw new ApiRequestError(
      'Unable to reach MediLens API. Is the backend running on port 8000?',
      { status: 0, code: 'NETWORK_ERROR', details: err }
    );
  }

  const contentType = response.headers.get('content-type') || '';
  const isJson = contentType.includes('application/json');
  const data = isJson ? await response.json().catch(() => null) : await response.text();

  if (!response.ok) {
    // Clear stale tokens only for protected-route 401s — never for login/register failures
    if (response.status === 401 && !isPublicAuthPath(path) && getStoredToken()) {
      clearAuth();
    }

    const parsed = parseDetail(data?.detail ?? data);
    throw new ApiRequestError(parsed.message, {
      status: response.status,
      code: parsed.code,
      details: parsed.details,
    });
  }

  return data;
}

export { TOKEN_KEY, USER_KEY };
