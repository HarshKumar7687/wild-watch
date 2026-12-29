import axios from 'axios';

const api = axios.create({
  baseURL: '/api',
  timeout: 15000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('wildwatch_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      const path = window.location.pathname;
      if (path !== '/login') {
        localStorage.removeItem('wildwatch_token');
        localStorage.removeItem('wildwatch_user');
        window.dispatchEvent(new Event('wildwatch:unauthorized'));
      }
    }
    return Promise.reject(error);
  }
);

export default api;
