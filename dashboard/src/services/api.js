import axios from 'axios';

const BASE = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';

const api = axios.create({ baseURL: BASE, timeout: 15000 });

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      localStorage.removeItem('token');
      window.location.href = '/login';
    }
    return Promise.reject(err);
  }
);

export const authAPI = {
  login: (email, password) => api.post('/auth/login', { email, password }),
  me: () => api.get('/auth/me'),
};

export const sosAPI = {
  getActive: () => api.get('/sos/active'),
  getHistory: (page = 1) => api.get(`/sos/history?page=${page}`),
  resolve: (id) => api.put(`/sos/${id}/resolve`),
  getByShareLink: (link) => api.get(`/sos/track/${link}`),
};

export const incidentsAPI = {
  getHeatmap: (lat, lng, radius = 8000) =>
    api.get(`/incidents/heatmap?lat=${lat}&lng=${lng}&radius=${radius}`),
  getStats: () => api.get('/incidents/stats'),
};

export const guardiansAPI = {
  list: () => api.get('/guardians'),
};

export const userAPI = {
  getProfile: () => api.get('/users/profile'),
};

export default api;
