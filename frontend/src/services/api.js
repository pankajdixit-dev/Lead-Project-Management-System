import axios from 'axios';

const TOKEN_KEY = 'lpms_token';

const PRODUCTION_API_URL = 'https://lead-project-management-system.onrender.com/api';
const DEFAULT_API_URL = import.meta.env.DEV ? 'http://localhost:5000/api' : PRODUCTION_API_URL;
const resolvedBaseUrl = (import.meta.env.VITE_API_URL || DEFAULT_API_URL).replace(/\/+$/, '');

const api = axios.create({
  baseURL: resolvedBaseUrl,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem(TOKEN_KEY);
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      const requestUrl = error.config?.url || '';
      if (!requestUrl.includes('/auth/login')) {
        localStorage.removeItem(TOKEN_KEY);
      }
    }
    return Promise.reject(error);
  }
);

export { TOKEN_KEY };
export default api;
