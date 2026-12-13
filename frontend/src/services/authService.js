import api, { clearCsrfToken, setCsrfToken } from './api';

const authService = {
  async fetchCsrfToken() {
    const response = await api.get('/auth/csrf');
    if (response.data?.csrfToken) {
      setCsrfToken(response.data.csrfToken);
    }
    return response.data?.csrfToken || null;
  },

  async register({ fullName, email, password }) {
    const response = await api.post('/auth/register', {
      fullName,
      email,
      password,
    });
    if (response.data?.csrfToken) {
      setCsrfToken(response.data.csrfToken);
    }
    return response.data.user;
  },

  async login({ email, password }) {
    const response = await api.post('/auth/login', {
      email,
      password,
    });
    if (response.data?.csrfToken) {
      setCsrfToken(response.data.csrfToken);
    }
    return response.data.user;
  },

  async logout() {
    try {
      await api.post('/auth/logout');
    } finally {
      clearCsrfToken();
    }
  },

  async getCurrentUser() {
    const response = await api.get('/auth/me');
    return response.data.user;
  },
};

export default authService;
