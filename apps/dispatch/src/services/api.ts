import axios from 'axios'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000'

export const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
})

// Auto-attach JWT token if stored
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('stms_dispatch_token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config;
})

export interface UserProfile {
  id: string
  name: string
  email: string
  phone?: string
  role: 'admin' | 'dispatcher' | 'driver'
}

export interface EmergencyMission {
  id: string
  mission_code: string
  ambulance_id?: string
  driver_id?: string
  hospital_id?: string
  dispatched_by?: string
  status: 'pending' | 'accepted' | 'en_route' | 'arrived' | 'complete' | 'cancelled'
  priority: 'low' | 'medium' | 'high' | 'critical'
  patient_condition?: string
  pickup_lat?: number
  pickup_lng?: number
  pickup_address?: string
  dispatched_at: string
  accepted_at?: string
  pickup_at?: string
  arrived_at?: string
  response_time_min?: number
  ai_confidence?: number
  notes?: string
}

export interface CorridorSession {
  id: string
  mission_id: string
  ambulance_id: string
  junction_sequence: string[]
  status: 'active' | 'completed' | 'aborted'
  activated_at: string
  completed_at?: string
  total_duration_s?: number
  delay_saved_min?: number
  signals_overridden: number
}

export interface AnalyticsSummary {
  total_missions: number
  active_missions: number
  completed_missions: number
  avg_response_time_min: number
  total_delay_saved_min: number
  active_corridors: number
  total_corridors_run: number
  system_uptime_pct: number
}

// Auth API
export const login = async (identifier: string, password: string) => {
  const { data } = await api.post('/auth/login', { identifier, password })
  return data
}

export const getMe = async (): Promise<UserProfile> => {
  const { data } = await api.get('/auth/me')
  return data
}

// Missions API
export const getMissions = async (params?: { status?: string; priority?: string; limit?: number; offset?: number }) => {
  const { data } = await api.get('/missions', { params })
  return data as { total: number; items: EmergencyMission[] }
}

export const getMission = async (id: string) => {
  const { data } = await api.get(`/missions/${id}`)
  return data as EmergencyMission
}

export const updateMission = async (id: string, payload: Partial<EmergencyMission>) => {
  const { data } = await api.patch(`/missions/${id}`, payload)
  return data as EmergencyMission
}

export const acceptMission = async (id: string) => {
  const { data } = await api.post(`/missions/${id}/accept`)
  return data as EmergencyMission
}

export const cancelMission = async (id: string) => {
  const { data } = await api.post(`/missions/${id}/cancel`)
  return data as EmergencyMission
}

// Corridor API
export const getCorridors = async () => {
  const { data } = await api.get('/corridor')
  return data as CorridorSession[]
}

export const getActiveCorridors = async () => {
  const { data } = await api.get('/corridor/active')
  return data as CorridorSession[]
}

export const activateCorridor = async (payload: { mission_id: string; ambulance_id: string; junction_sequence: string[] }) => {
  const { data } = await api.post('/corridor/activate', payload)
  return data as CorridorSession
}

export const completeCorridor = async (id: string, delay_saved_min?: number) => {
  const { data } = await api.post(`/corridor/${id}/complete`, { delay_saved_min })
  return data as CorridorSession
}

// Analytics API
export const getAnalyticsSummary = async () => {
  const { data } = await api.get('/analytics/summary')
  return data as AnalyticsSummary
}
