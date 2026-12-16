import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Interceptor to inject JWT token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('evernest_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor to automatically handle 401 Unauthorized errors (e.g. deleted user account)
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const isAuthError =
      error.response &&
      (error.response.status === 401 ||
        (error.response.status === 403 &&
          typeof error.response.data?.message === 'string' &&
          error.response.data.message.toLowerCase().includes('token')));

    if (isAuthError) {
      const isLoginRoute = error.config && error.config.url && error.config.url.includes('/auth/login');
      if (!isLoginRoute) {
        localStorage.removeItem('evernest_token');
        localStorage.removeItem('evernest_user');
        localStorage.removeItem('evernest_active_role');
        if (window.location.pathname !== '/login') {
          window.location.href = '/login';
        }
      }
    }
    return Promise.reject(error);
  }
);

export default api;
