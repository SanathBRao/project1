import axios from 'axios';
import { API_BASE_URL } from './constants';
import { useAppStore } from './store';

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
});

// Auto-attach token
api.interceptors.request.use((config) => {
  const token = useAppStore.getState().token;
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// ── Auth ──────────────────────────────────────────────────────────────────────
export const login = async (identifier: string, password: string) => {
  const { data } = await api.post('/auth/login', { identifier, password });
  return data; // { access_token, token_type }
};

// ── Missions ──────────────────────────────────────────────────────────────────
export const fetchMissions = async (status?: string) => {
  const { data } = await api.get('/missions', { params: { status, limit: 20 } });
  return data;
};

export const fetchMission = async (id: string) => {
  const { data } = await api.get(`/missions/${id}`);
  return data;
};

export const acceptMission = async (id: string) => {
  const { data } = await api.post(`/missions/${id}/accept`);
  return data;
};

export const rejectMission = async (id: string) => {
  const { data } = await api.post(`/missions/${id}/reject`);
  return data;
};

export const setMissionEnRoute = async (id: string) => {
  const { data } = await api.post(`/missions/${id}/en-route`);
  return data;
};

export const setMissionArrived = async (id: string) => {
  const { data } = await api.post(`/missions/${id}/arrived`);
  return data;
};

// ── Corridor ──────────────────────────────────────────────────────────────────
export const fetchActiveCorridor = async () => {
  const { data } = await api.get('/corridor/active');
  return data; // array of active corridors
};

export default api;
