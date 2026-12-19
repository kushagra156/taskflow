import axios from 'axios';

export const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:4000').replace(/\/+$/, '');

export const session = {
  get access() { return localStorage.getItem('accessToken'); },
  get refresh() { return localStorage.getItem('refreshToken'); },
  save({ accessToken, refreshToken, user }) {
    localStorage.setItem('accessToken', accessToken);
    localStorage.setItem('refreshToken', refreshToken);
    if (user) localStorage.setItem('user', JSON.stringify(user));
  },
  clear() {
    ['accessToken', 'refreshToken', 'user'].forEach((k) => localStorage.removeItem(k));
  },
  get user() {
    try { return JSON.parse(localStorage.getItem('user')); } catch { return null; }
  },
};

export const api = axios.create({ baseURL: `${API_URL}/api` });

api.interceptors.request.use((config) => {
  if (session.access) config.headers.Authorization = `Bearer ${session.access}`;
  return config;
});

// On 401, rotate the refresh token once and retry the original request.
let refreshing = null;

export async function refreshAccessToken() {
  if (!session.refresh) return null;
  refreshing ??= axios
    .post(`${API_URL}/api/auth/refresh`, { refreshToken: session.refresh })
    .finally(() => { refreshing = null; });
  const { data } = await refreshing;
  session.save(data);
  return data.accessToken;
}

api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error.config;
    const isAuthCall = original?.url?.startsWith('/auth/');
    if (error.response?.status === 401 && !original._retried && !isAuthCall && session.refresh) {
      original._retried = true;
      try {
        const accessToken = await refreshAccessToken();
        original.headers.Authorization = `Bearer ${accessToken}`;
        return api(original);
      } catch {
        session.clear();
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  },
);

export const errorMessage = (e) => e.response?.data?.error || 'Something went wrong. Try again.';
