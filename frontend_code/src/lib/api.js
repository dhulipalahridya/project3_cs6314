import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL
    || (import.meta.env.PROD ? '/api' : 'http://localhost:3001'),
  withCredentials: true,
});

api.interceptors.request.use((config) => {
  console.info(`[frontend] ${config.method?.toUpperCase()} ${config.url}`);
  return config;
});

api.interceptors.response.use((response) => response, (error) => {
  console.error('[frontend] API error', {
    status: error.response?.status,
    url: error.config?.url,
    response: error.response?.data,
  });
  return Promise.reject(error);
});

export default api;
