export type SignalColor = 'RED' | 'YELLOW' | 'GREEN' | '—'
export type TrafficMode = 'NORMAL' | 'EMERGENCY_PREEMPTION'

export interface VisionDetection {
  detected: boolean
  target: string
  confidence: number
  framesConfirmed: number
  framesRequired: number
  bbox: [number, number, number, number] // [x, y, width, height] in percentage
  distanceMeters: number
  speedKmH: number
  cameraModel: string
  streamStatus: 'LIVE' | 'MOCK' | 'OFFLINE'
  ipAddress: string
}

export interface AcousticDetection {
  detected: boolean
  peakFrequencyHz: number
  sweepSpanHz: number
  spectralPurityPercent: number
  confidence: number
  classification: string
  audioLevel: number
  antiHornStatus: 'PASSED' | 'REJECTED' | 'STANDBY'
  engineFilterStatus: 'FILTERED' | 'STANDBY'
  micStatus: 'ONLINE' | 'OFFLINE'
  fftBins: number[] // 16 frequency bin magnitudes for visualization
}

export interface IRDetection {
  detected: boolean
  lane: string
  location: string
  status: 'OCCUPIED' | 'CLEAR'
  exitTriggered: boolean
  responseLatencyMs: number
  sensorStatus: 'ONLINE' | 'OFFLINE'
}

export interface SensorFusionState {
  vision: VisionDetection
  acoustic: AcousticDetection
  ir: IRDetection
  fusionScore: number // 0 to 100%
  signalsConfirmedCount: number // 0, 1, 2, 3
  emergencyConfirmed: boolean
  greenCorridorActive: boolean
  decisionRationale: string
  lastTransitionTimestamp: string
}

export interface JunctionNode {
  id: string
  name: string
  role: 'MASTER' | 'SLAVE' | 'AHEAD'
  signal: SignalColor
  timerSeconds: number
  mode: TrafficMode
  gpio22: boolean // Sync pin 1
  gpio23: boolean // Sync pin 2
  vehicleQueue: number
  gantrySensors: string
  pinMapping: {
    red: number
    yellow: number
    green: number
  }
}

export interface HardwareNode {
  id: string
  name: string
  type: 'esp32_master' | 'esp32_slave' | 'esp32_cam' | 'microphone' | 'ir_sensor' | 'yolo_model' | 'backend'
  status: 'ONLINE' | 'OFFLINE' | 'DEGRADED' | 'STANDBY'
  role: string
  interfaceType: string
  lastHeartbeat: string
  latencyMs?: number
}

export interface STMSEventLog {
  id: string
  time: string
  category: 'VISION' | 'ACOUSTIC' | 'IR' | 'FUSION' | 'SIGNAL' | 'CORRIDOR' | 'SYSTEM'
  message: string
  tone: 'green' | 'red' | 'blue' | 'orange' | 'purple' | 'white'
}
