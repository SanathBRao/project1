import axios from 'axios'

function getApiBaseUrl(): string {
  if (import.meta.env.VITE_API_URL) return import.meta.env.VITE_API_URL
  if (typeof window !== 'undefined') {
    if (window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1') {
      return ''
    }
    return `${window.location.protocol}//${window.location.hostname}:8000`
  }
  return 'http://localhost:8000'
}

export const apiClient = axios.create({
  baseURL: getApiBaseUrl(),
  timeout: 10000,
})

apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem('token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

// ─── Auth ─────────────────────────────────────────────────────────────────────
export interface RegisterData {
  name: string
  email: string
  password?: string
  role: string
  badge_id?: string
  ambulance_id?: string
  station_id?: string
  hospital_name?: string
  department?: string
  phone?: string
  vehicle_model?: string
}

export async function loginUser(identifier: string, password: string) {
  const response = await apiClient.post('/auth/login', { identifier, password })
  return response.data
}

export async function registerUser(payload: RegisterData) {
  const response = await apiClient.post('/auth/register', payload)
  return response.data
}

export async function getMe() {
  const response = await apiClient.get('/auth/me')
  return response.data
}

export async function getUsers() {
  const response = await apiClient.get('/auth/users')
  return response.data
}


// ─── Signals & Junctions ──────────────────────────────────────────────────────
export async function fetchJunctions() {
  const response = await apiClient.get('/signals/junctions')
  return response.data
}

export async function fetchSignals() {
  const response = await apiClient.get('/signals')
  return response.data
}

export async function overrideSignal(junctionId: string, direction: string, state: string) {
  const response = await apiClient.patch(`/signals/${junctionId}/override`, { direction, state })
  return response.data
}

// ─── 108 Emergency Missions & Dispatch ────────────────────────────────────────
export interface MissionPayload {
  caller_name?: string
  caller_phone?: string
  emergency_type: string
  priority: 'P1' | 'P2' | 'P3'
  pickup_address: string
  pickup_lat?: number
  pickup_lng?: number
  hospital_id?: string
  hospital_name: string
  hospital_lat?: number
  hospital_lng?: number
  ambulance_id?: string
  patient_vitals?: string
}

export async function fetchMissions(params?: { status?: string; priority?: string }) {
  const response = await apiClient.get('/missions', { params })
  return response.data
}

export async function createMission(payload: MissionPayload) {
  const response = await apiClient.post('/missions', payload)
  return response.data
}

export async function updateMissionStatus(missionId: string, status: string, notes?: string) {
  const response = await apiClient.patch(`/missions/${missionId}`, { status, notes })
  return response.data
}

export async function assignAmbulanceToMission(missionId: string, ambulanceId: string) {
  const response = await apiClient.patch(`/missions/${missionId}`, { ambulance_id: ambulanceId, status: 'assigned' })
  return response.data
}

// ─── Corridor Pre-emption ─────────────────────────────────────────────────────
export async function activateCorridor(ambulanceId: string, route: string[], priority: string = 'P1') {
  const response = await apiClient.post('/corridor/activate', {
    ambulance_id: ambulanceId,
    junction_sequence: route,
    priority,
  })
  return response.data
}

export async function completeCorridor(corridorId: string) {
  const response = await apiClient.post('/corridor/complete', { corridor_id: corridorId })
  return response.data
}

// ─── Sensors & AI Predictions ─────────────────────────────────────────────────
export async function postSensorIngest(data: {
  junction_id: string
  approach: string
  ir_presence: boolean
  siren_detected: boolean
  confidence: number
  audio_buffer?: number[]
}) {
  const response = await apiClient.post('/sensors/ingest', data)
  return response.data
}

export async function fetchAIAnalysis(file?: File) {
  const formData = new FormData()
  if (file) formData.append('file', file)
  const response = await apiClient.post('/ai/classify', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  })
  return response.data
}

// ─── Real Hardware Heartbeats & Telemetry API ─────────────────────────────────
export interface DeviceStatusItem {
  id: string
  name: string
  type: string
  status: 'CONNECTED' | 'DISCONNECTED' | 'NO DATA' | 'NOT AVAILABLE' | 'STALE DATA'
  is_active: boolean
  last_seen_seconds_ago: number | null
  last_seen_iso: string | null
  payload?: any
}

export interface SystemStatusResponse {
  system_mode: string
  is_hardware_connected: boolean
  active_devices_count: number
  total_devices_count: number
  heartbeat_timeout_seconds: number
  timestamp: string
  devices: {
    esp32: DeviceStatusItem
    ir_sensor: DeviceStatusItem
    acoustic_ai: DeviceStatusItem
    camera: DeviceStatusItem
    yolo: DeviceStatusItem
    traffic_controller: DeviceStatusItem
    [key: string]: DeviceStatusItem
  }
}

export async function fetchSystemStatus(): Promise<SystemStatusResponse> {
  const response = await apiClient.get('/api/system/status')
  return response.data
}

export async function fetchDevices(): Promise<DeviceStatusItem[]> {
  const response = await apiClient.get('/api/devices')
  return response.data
}

export async function fetchLiveSensors() {
  const response = await apiClient.get('/api/sensors/live')
  return response.data
}

export async function fetchLiveTraffic() {
  const response = await apiClient.get('/api/traffic/live')
  return response.data
}

export async function fetchLiveEvents(limit = 50) {
  const response = await apiClient.get('/api/events/live', { params: { limit } })
  return response.data
}

export async function sendHeartbeat(payload: {
  deviceId: string
  deviceType?: string
  status?: string
  telemetry?: any
}) {
  const response = await apiClient.post('/api/devices/heartbeat', payload)
  return response.data
}

export async function sendIRReading(payload: {
  junctionId?: string
  vehiclePresent: boolean
  lane?: string
}) {
  const response = await apiClient.post('/api/sensors/ir', payload)
  return response.data
}

export async function sendSirenInference(payload: {
  junctionId?: string
  sirenDetected: boolean
  classification?: string
  confidence: number
  direction?: string
  angle?: number
}) {
  const response = await apiClient.post('/api/ai/siren', payload)
  return response.data
}

export async function sendCameraDetection(payload: {
  junctionId?: string
  ambulanceDetected: boolean
  confidence: number
  bbox?: number[]
}) {
  const response = await apiClient.post('/api/ai/vehicle', payload)
  return response.data
}

export async function sendTrafficState(payload: {
  junctionId?: string
  signal: string
  direction?: string
}) {
  const response = await apiClient.post('/api/traffic/state', payload)
  return response.data
}

// ─── Hardware Serial Bridge Endpoints ─────────────────────────────────────────
export async function getHardwarePorts() {
  const response = await apiClient.get('/hardware/ports')
  return response.data
}

export async function getHardwareStatus() {
  const response = await apiClient.get('/hardware/status')
  return response.data
}

export async function connectHardware(port?: string, baudrate: number = 115200) {
  const response = await apiClient.post('/hardware/connect', { port, baudrate })
  return response.data
}

export async function disconnectHardware() {
  const response = await apiClient.post('/hardware/disconnect')
  return response.data
}

export async function sendHardwareCommand(command: string) {
  const response = await apiClient.post('/hardware/command', { command })
  return response.data
}



