import { apiRequest } from './api.ts';

export type AuthUser = {
  id: string;
  email: string;
  role: 'admin' | 'instructor';
};

const TOKEN_KEY = 'kuru_auth_token';
const USER_KEY = 'kuru_auth_user';

export function getAuthToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function getStoredUser(): AuthUser | null {
  const raw = localStorage.getItem(USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as AuthUser;
  } catch {
    return null;
  }
}

function persistAuth(token: string, user: AuthUser) {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export async function login(username: string, password: string) {
  const result = await apiRequest<{ token: string; user: AuthUser }>('/auth/login', {
    method: 'POST',
    token: null,
    body: { username, password }
  });
  persistAuth(result.token, result.user);
  return result.user;
}

export async function signup(input: { name?: string; username: string; password: string }) {
  const result = await apiRequest<{ token: string; user: AuthUser }>('/auth/signup', {
    method: 'POST',
    token: null,
    body: input
  });
  persistAuth(result.token, result.user);
  return result.user;
}

export async function getCurrentUser() {
  const token = getAuthToken();
  if (!token) return null;

  try {
    const result = await apiRequest<{ user: AuthUser }>('/auth/me', { token });
    persistAuth(token, result.user);
    return result.user;
  } catch {
    logout();
    return null;
  }
}

export function logout() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}
