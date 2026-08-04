import { apiRequest, clearAuth, storeAuth } from './api';

/**
 * @typedef {{ id: string, name: string, email: string, role: string }} AuthUser
 * @typedef {{ access_token: string, token_type: string, user: AuthUser }} AuthResponse
 */

/**
 * @param {{ fullName: string, email: string, password: string }} payload
 * @returns {Promise<AuthResponse>}
 */
export async function register({ fullName, email, password }) {
  const data = await apiRequest('/auth/register', {
    method: 'POST',
    body: { fullName, email, password },
    token: null,
  });
  storeAuth(data.access_token, data.user);
  return data;
}

/**
 * @param {{ email: string, password: string }} payload
 * @returns {Promise<AuthResponse>}
 */
export async function login({ email, password }) {
  const data = await apiRequest('/auth/login', {
    method: 'POST',
    body: { email, password },
    token: null,
  });
  storeAuth(data.access_token, data.user);
  return data;
}

/** @returns {Promise<AuthUser>} */
export async function getMe() {
  return apiRequest('/auth/me');
}

/**
 * @param {{ fullName?: string, email?: string }} payload
 * @returns {Promise<AuthUser>}
 */
export async function updateProfile(payload) {
  return apiRequest('/auth/me', {
    method: 'PATCH',
    body: payload,
  });
}

export function logout() {
  clearAuth();
}
