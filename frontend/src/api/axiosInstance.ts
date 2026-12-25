import axios, { type AxiosInstance } from 'axios';
import { clearTokens, getStoredRefreshToken, getStoredAccessToken, storeTokens } from '../context/AuthContext';

const API_URL = import.meta.env.VITE_API_URL || '/api';

const axiosInstance: AxiosInstance = axios.create({
  baseURL: API_URL,
  timeout: 10000,
  headers: { 'Content-Type': 'application/json' },
});

axiosInstance.interceptors.request.use((config) => {
  const token = getStoredAccessToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

let isRefreshing = false;
let failedQueue: Array<{ resolve: (token: string) => void; reject: (err: unknown) => void }> = [];

function processQueue(error: unknown, token: string | null) {
  failedQueue.forEach((p) => (error ? p.reject(error) : p.resolve(token!)));
  failedQueue = [];
}

function goToLogin() {
  clearTokens();
  if (window.location.pathname !== '/login') window.location.href = '/login';
}

// On a 401 the access token has expired: swap the refresh token for a new pair
// once, replay every request that failed meanwhile, or send the user to /login.
axiosInstance.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    if (error.response?.status === 401 && !originalRequest._retry && !originalRequest._skipAuthRedirect) {
      const refreshToken = getStoredRefreshToken();
      if (!refreshToken) {
        goToLogin();
        return Promise.reject(error);
      }

      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({
            resolve: (token) => {
              originalRequest.headers.Authorization = `Bearer ${token}`;
              resolve(axiosInstance(originalRequest));
            },
            reject,
          });
        });
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        const { data } = await axios.post(`${API_URL}/auth/refresh`, { refreshToken });
        storeTokens(data.accessToken, data.refreshToken);
        processQueue(null, data.accessToken);
        originalRequest.headers.Authorization = `Bearer ${data.accessToken}`;
        return axiosInstance(originalRequest);
      } catch (refreshError) {
        processQueue(refreshError, null);
        goToLogin();
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  },
);

/** Readable message from an API error (NestJS validation returns an array). */
export function apiErrorMessage(err: unknown, fallback = 'Something went wrong.'): string {
  const msg = (err as any)?.response?.data?.message;
  if (Array.isArray(msg)) return msg[0] ?? fallback;
  return typeof msg === 'string' ? msg : fallback;
}

export default axiosInstance;
