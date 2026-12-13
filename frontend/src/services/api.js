import axios from 'axios';

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000/api';

/**
 * Shared Axios instance configured for HttpOnly cookie authentication.
 * Tokens are NEVER stored in localStorage; the browser sends HttpOnly cookies automatically.
 */
const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// In-memory CSRF token + single-flight refresh synchronization state
let csrfTokenMemory = null;
let csrfPromise = null;
let isRefreshing = false;
let failedQueue = [];
let sessionExpiredHandler = null;

const MUTATING_METHODS = new Set(['post', 'put', 'patch', 'delete']);
const AUTH_BYPASS_PATHS = ['/auth/login', '/auth/register', '/auth/refresh', '/auth/logout'];

export function setCsrfToken(token) {
  csrfTokenMemory = token || null;
}

export function clearCsrfToken() {
  csrfTokenMemory = null;
}

export function setSessionExpiredHandler(handler) {
  sessionExpiredHandler = handler;
}

function readCsrfCookie() {
  if (typeof document === 'undefined') return null;
  const match = document.cookie.match(/(?:^|;\s*)csrf_token=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : null;
}

async function ensureCsrfToken() {
  if (csrfTokenMemory) {
    return csrfTokenMemory;
  }

  const cookieValue = readCsrfCookie();
  if (cookieValue) {
    csrfTokenMemory = cookieValue;
    return csrfTokenMemory;
  }

  if (!csrfPromise) {
    csrfPromise = axios
      .get(`${API_BASE_URL}/auth/csrf`, { withCredentials: true })
      .then((res) => {
        const token = res.data?.csrfToken || null;
        csrfTokenMemory = token;
        return token;
      })
      .finally(() => {
        csrfPromise = null;
      });
  }

  return csrfPromise;
}

function processQueue(error) {
  failedQueue.forEach(({ resolve, reject }) => {
    if (error) {
      reject(error);
    } else {
      resolve();
    }
  });
  failedQueue = [];
}

function shouldSkipRefresh(url = '') {
  return AUTH_BYPASS_PATHS.some((path) => url.includes(path));
}

// Attach X-CSRF-Token header on state-changing requests
api.interceptors.request.use(
  async (config) => {
    const method = (config.method || 'get').toLowerCase();
    if (MUTATING_METHODS.has(method)) {
      const token = await ensureCsrfToken();
      if (token) {
        config.headers['X-CSRF-Token'] = token;
      }
    }
    return config;
  },
  (error) => Promise.reject(error),
);

// Automatically rotate expired access tokens via single-flight refresh queue
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    const status = error.response?.status;

    if (
      status !== 401 ||
      !originalRequest ||
      originalRequest._retry ||
      shouldSkipRefresh(originalRequest.url)
    ) {
      return Promise.reject(error);
    }

    if (isRefreshing) {
      return new Promise((resolve, reject) => {
        failedQueue.push({ resolve, reject });
      }).then(() => api(originalRequest));
    }

    originalRequest._retry = true;
    isRefreshing = true;

    try {
      const csrfToken = await ensureCsrfToken();
      const refreshRes = await axios.post(
        `${API_BASE_URL}/auth/refresh`,
        {},
        {
          withCredentials: true,
          headers: csrfToken ? { 'X-CSRF-Token': csrfToken } : {},
        },
      );

      if (refreshRes.data?.csrfToken) {
        setCsrfToken(refreshRes.data.csrfToken);
      }

      processQueue(null);
      return api(originalRequest);
    } catch (refreshError) {
      clearCsrfToken();
      processQueue(refreshError);
      if (sessionExpiredHandler) {
        sessionExpiredHandler();
      }
      return Promise.reject(refreshError);
    } finally {
      isRefreshing = false;
    }
  },
);

export default api;
