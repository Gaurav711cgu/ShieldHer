import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';

const BASE_URL = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:5000/api';

const api = axios.create({
  baseURL: BASE_URL,
  timeout: 15000,
  headers: { 'Content-Type': 'application/json' },
});

// Attach token to every request
api.interceptors.request.use(async (config) => {
  const token = await AsyncStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Handle 401 globally
api.interceptors.response.use(
  (res) => res,
  async (error) => {
    if (error.response?.status === 401) {
      await AsyncStorage.removeItem('token');
      await AsyncStorage.removeItem('user');
    }
    return Promise.reject(error);
  }
);

// ─── Auth ────────────────────────────────────────────────────────────────────
export const authAPI = {
  register: (data: any) => api.post('/auth/register', data),
  login: (email: string, password: string) => api.post('/auth/login', { email, password }),
  me: () => api.get('/auth/me'),
};

// ─── SOS ─────────────────────────────────────────────────────────────────────
export const sosAPI = {
  trigger: (data: { coordinates: number[]; address?: string; triggerType?: string }) =>
    api.post('/sos/trigger', data),
  updateLocation: (sosId: string, coordinates: number[], accuracy?: number) =>
    api.put(`/sos/${sosId}/location`, { coordinates, accuracy }),
  resolve: (sosId: string) => api.put(`/sos/${sosId}/resolve`),
  getActive: () => api.get('/sos/active'),
  getHistory: (page = 1) => api.get(`/sos/history?page=${page}`),
  getByShareLink: (shareLink: string) => api.get(`/sos/track/${shareLink}`),
};

// ─── Guardians ───────────────────────────────────────────────────────────────
export const guardiansAPI = {
  list: () => api.get('/guardians'),
  add: (data: any) => api.post('/guardians', data),
  update: (id: string, data: any) => api.put(`/guardians/${id}`, data),
  remove: (id: string) => api.delete(`/guardians/${id}`),
};

// ─── Location ────────────────────────────────────────────────────────────────
export const locationAPI = {
  update: (coordinates: number[], accuracy?: number) =>
    api.post('/location/update', { coordinates, accuracy }),
};

// ─── Incidents ───────────────────────────────────────────────────────────────
export const incidentsAPI = {
  getHeatmap: (lat: number, lng: number, radius = 5000) =>
    api.get(`/incidents/heatmap?lat=${lat}&lng=${lng}&radius=${radius}`),
  getNearby: (lat: number, lng: number, radius = 1000) =>
    api.get(`/incidents/nearby?lat=${lat}&lng=${lng}&radius=${radius}`),
  report: (data: any) => api.post('/incidents/report', data),
};

// ─── Safe Route ──────────────────────────────────────────────────────────────
export const routeAPI = {
  getSafeRoute: (originLat: number, originLng: number, destLat: number, destLng: number) =>
    api.get(`/route/safe?originLat=${originLat}&originLng=${originLng}&destLat=${destLat}&destLng=${destLng}`),
  getDangerZones: (lat: number, lng: number, radius = 2000) =>
    api.get(`/route/danger-zones?lat=${lat}&lng=${lng}&radius=${radius}`),
};

// ─── Chatbot ─────────────────────────────────────────────────────────────────
export const chatbotAPI = {
  send: (message: string, history: any[] = []) =>
    api.post('/chatbot/message', { message, conversation_history: history }),
  analyzeAudio: (audioBase64: string) =>
    api.post('/chatbot/analyze-audio', { audioBase64 }),
};

// ─── User ────────────────────────────────────────────────────────────────────
export const userAPI = {
  getProfile: () => api.get('/users/profile'),
  updateProfile: (data: any) => api.put('/users/profile', data),
  updateSettings: (data: any) => api.put('/users/settings', data),
};

export default api;
