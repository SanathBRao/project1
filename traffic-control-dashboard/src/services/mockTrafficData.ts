export type SignalState = 'GREEN' | 'RED' | 'ORANGE' | '—'

export type Tone = 'green' | 'red' | 'blue' | 'orange' | 'white'

export type Metric = {
  label: string
  value: string
  detail: string
  tone: Tone
}

export type LatLngTuple = [number, number]

export type Ambulance = {
  id: string
  driver: string
  hospital: string
  eta: string
  speed: number
  currentSignal: string
  destination: string
  confidence: number
  corridor: string
  position: LatLngTuple
}

export type Junction = {
  id: string
  name: string
  state: SignalState
  queue: number
  timing: string
  sensorStatus: string
  lastEmergency: string
  density: number
  position: LatLngTuple
}

export type Hospital = {
  name: string
  capacity: string
  position: LatLngTuple
}

export type EventLog = {
  time: string
  label: string
  tone: Tone
}

export type Notification = {
  id: string
  label: string
  tone: Tone
  time: string
}

export type AnalyticsPoint = {
  label: string
  emergencies: number
  accuracy: number
  delaySaved: number
  falsePositives: number
  averageSpeed: number
}

export type SystemHealth = {
  cpu: number
  ram: number
  temperature: number
  network: string
  mqtt: string
  api: string
}

export type AIStatus = {
  acoustic: string
  confidence: number
  siren: string
  model: string
  feature: string
  lastDetection: string
  direction: string
  angle: number
}

export type SensorHealth = {
  microphones: string
  ir: string
  esp32: string
  laptop: string
  camera?: string
}

export type CorridorStatus = {
  ambulance: string
  status: string
  currentSignal: string
  nextSignal: string
  thirdSignal: string
  eta: string
}

export type TrafficDensity = {
  id: string
  from: LatLngTuple
  to: LatLngTuple
  density: number
}

export type WorkflowStep = {
  label: string
  active: boolean
  complete: boolean
}

export type TrafficSnapshot = {
  isHardwareConnected?: boolean
  metrics: Metric[]
  ambulance: Ambulance
  junctions: Junction[]
  hospitals: Hospital[]
  logs: EventLog[]
  notifications: Notification[]
  analytics: AnalyticsPoint[]
  systemHealth: SystemHealth
  ai: AIStatus
  sensors: SensorHealth
  corridor: CorridorStatus
  route: LatLngTuple[]
  trafficDensity: TrafficDensity[]
  workflow: WorkflowStep[]
}

const ambulanceRoute: LatLngTuple[] = [
  [12.9698, 77.5898],
  [12.971, 77.5922],
  [12.9725, 77.5946],
  [12.974, 77.5967],
  [12.9755, 77.5988],
  [12.9768, 77.6007],
]

const hospitals: Hospital[] = [
  {
    name: 'Victoria Hospital ER Hub',
    capacity: 'Trauma Center Active',
    position: [12.9704, 77.5925],
  },
  {
    name: 'Bowring & Lady Curzon Hospital',
    capacity: 'Emergency Wing Online',
    position: [12.9818, 77.6042],
  },
  {
    name: 'Command Hospital Air Force',
    capacity: 'Critical Care Linked',
    position: [12.9632, 77.6321],
  },
]

const demoAnalytics: AnalyticsPoint[] = [
  { label: 'Mon', emergencies: 8, accuracy: 97.8, delaySaved: 12, falsePositives: 2, averageSpeed: 49 },
  { label: 'Tue', emergencies: 10, accuracy: 98.1, delaySaved: 15, falsePositives: 1, averageSpeed: 52 },
  { label: 'Wed', emergencies: 7, accuracy: 98.4, delaySaved: 13, falsePositives: 1, averageSpeed: 51 },
  { label: 'Thu', emergencies: 12, accuracy: 98.8, delaySaved: 19, falsePositives: 0, averageSpeed: 55 },
  { label: 'Fri', emergencies: 9, accuracy: 98.6, delaySaved: 16, falsePositives: 1, averageSpeed: 53 },
  { label: 'Sat', emergencies: 11, accuracy: 99.1, delaySaved: 21, falsePositives: 0, averageSpeed: 57 },
]

const demoWorkflowLabels = [
  '[DEMO] Emergency dispatched',
  '[DEMO] Ambulance moving',
  '[DEMO] GPS route locked',
  '[DEMO] Siren detected (2D CNN)',
  '[DEMO] TDOA direction resolved',
  '[DEMO] IR vehicle verified',
  '[DEMO] Green corridor active',
  '[DEMO] Signals sequencing',
  '[DEMO] Route cleared',
  '[DEMO] Normal mode restored',
]

/**
 * PURE LIVE INITIAL STATE — ZERO FABRICATION
 * Used in Live Mode when waiting for hardware heartbeats.
 * Every value explicitly reports "—" or "Waiting for live data".
 */
export function buildLiveInitialState(): TrafficSnapshot {
  const junctions: Junction[] = [
    {
      id: 'J1',
      name: 'Junction 1 - MG Road Signal',
      state: '—',
      queue: 0,
      timing: '—',
      sensorStatus: 'DISCONNECTED',
      lastEmergency: 'No live events',
      density: 0,
      position: [12.9710, 77.5922],
    },
    {
      id: 'J2',
      name: 'Junction 2 - Brigade Road Cross',
      state: '—',
      queue: 0,
      timing: '—',
      sensorStatus: 'DISCONNECTED',
      lastEmergency: 'No live events',
      density: 0,
      position: [12.9725, 77.5946],
    },
    {
      id: 'J3',
      name: 'Junction 3 - Residency Road',
      state: '—',
      queue: 0,
      timing: '—',
      sensorStatus: 'DISCONNECTED',
      lastEmergency: 'No live events',
      density: 0,
      position: [12.9740, 77.5967],
    },
  ]

  return {
    isHardwareConnected: false,
    metrics: [
      {
        label: 'Active Emergencies',
        value: '—',
        detail: 'Waiting for live data',
        tone: 'white',
      },
      {
        label: 'Acoustic AI Confidence',
        value: '—',
        detail: 'Waiting for microphone',
        tone: 'white',
      },
      {
        label: 'Traffic Signals Online',
        value: '—',
        detail: 'Traffic Controller Offline',
        tone: 'white',
      },
      {
        label: 'Green Corridors',
        value: '—',
        detail: 'Waiting for live data',
        tone: 'white',
      },
      {
        label: 'IR Vehicle Sensors',
        value: '—',
        detail: 'IR Sensor Offline',
        tone: 'white',
      },
      {
        label: 'Hardware Telemetry',
        value: '0/6',
        detail: 'Waiting for Heartbeats',
        tone: 'white',
      },
    ],
    ambulance: {
      id: '—',
      driver: '—',
      hospital: '—',
      eta: '—',
      speed: 0,
      currentSignal: '—',
      destination: 'Waiting for live GPS',
      confidence: 0,
      corridor: 'No active pre-emption',
      position: [12.9710, 77.5922],
    },
    junctions,
    hospitals,
    logs: [],
    notifications: [],
    analytics: [],
    systemHealth: {
      cpu: 0,
      ram: 0,
      temperature: 0,
      network: 'Standby (Port 8000)',
      mqtt: 'Disconnected',
      api: 'FastAPI Listening',
    },
    ai: {
      acoustic: 'NO DATA',
      confidence: 0,
      siren: 'Not connected',
      model: '2D Audio CNN',
      feature: 'Microphone Offline',
      lastDetection: 'Waiting for microphone connection',
      direction: '—',
      angle: 0,
    },
    sensors: {
      microphones: 'NO DATA',
      ir: 'NO DATA',
      esp32: 'DISCONNECTED',
      laptop: 'NOT AVAILABLE',
      camera: 'DISCONNECTED',
    },
    corridor: {
      ambulance: '—',
      status: 'INACTIVE',
      currentSignal: 'Traffic Controller Offline',
      nextSignal: '—',
      thirdSignal: '—',
      eta: '—',
    },
    route: [],
    trafficDensity: [],
    workflow: [
      { label: 'System Live Monitoring', active: false, complete: false },
      { label: 'Waiting for ESP32 / Sensor Heartbeat', active: false, complete: false },
      { label: 'Acoustic 2D CNN Standby', active: false, complete: false },
      { label: 'IR Lane Verification Standby', active: false, complete: false },
      { label: 'Green Corridor Ready', active: false, complete: false },
    ],
  }
}

/**
 * ISOLATED DEMO SIMULATION SNAPSHOT
 * Only executed when user explicitly selects DEMO MODE.
 * Every item is stamped as simulated data.
 */
export function buildTrafficSnapshot(tick: number): TrafficSnapshot {
  const routeIndex = tick % ambulanceRoute.length
  const activeSignal = routeIndex < 2 ? 'Junction 2' : routeIndex < 4 ? 'Junction 3' : 'Junction 1'
  const speed = 60 + ((tick * 3) % 12)
  const confidence = 98.4 + (tick % 5) * 0.15
  const completedSteps = Math.min(demoWorkflowLabels.length, 4 + (tick % 7))

  const junctions: Junction[] = [
    {
      id: 'J1',
      name: 'Junction 1 - MG Road [DEMO]',
      state: routeIndex === 0 ? 'GREEN' : 'RED',
      queue: 11 + (tick % 4),
      timing: '00:45',
      sensorStatus: 'Simulation Active',
      lastEmergency: '10:24',
      density: 34,
      position: [12.9710, 77.5922],
    },
    {
      id: 'J2',
      name: 'Junction 2 - Brigade Road [DEMO]',
      state: routeIndex === 1 ? 'GREEN' : 'ORANGE',
      queue: 6 + (tick % 3),
      timing: '00:30',
      sensorStatus: 'Simulation Active',
      lastEmergency: '10:24',
      density: 22,
      position: [12.9725, 77.5946],
    },
    {
      id: 'J3',
      name: 'Junction 3 - Residency Road [DEMO]',
      state: routeIndex > 1 ? 'GREEN' : 'RED',
      queue: 15 - (tick % 4),
      timing: '00:50',
      sensorStatus: 'Simulation Active',
      lastEmergency: '10:25',
      density: 40,
      position: [12.9740, 77.5967],
    },
  ]

  return {
    isHardwareConnected: true,
    metrics: [
      {
        label: '[DEMO] Active Emergencies',
        value: '1 Active',
        detail: 'Simulated Priority Pre-emption',
        tone: 'red',
      },
      {
        label: '[DEMO] Acoustic AI Confidence',
        value: `${confidence.toFixed(1)}%`,
        detail: 'Simulated 2D CNN Inference',
        tone: 'red',
      },
      {
        label: '[DEMO] Signals Controlled',
        value: '3/3',
        detail: 'Simulated Green Wave Corridor',
        tone: 'green',
      },
      {
        label: '[DEMO] Green Corridors',
        value: '1 Active',
        detail: 'AMB-108 Corridor Cleared',
        tone: 'green',
      },
      {
        label: '[DEMO] IR Vehicle Sensors',
        value: '1/1',
        detail: 'Vehicle Verified on Lane 1',
        tone: 'green',
      },
      {
        label: '[DEMO] System Telemetry',
        value: '6/6',
        detail: 'Simulation Engine Active',
        tone: 'blue',
      },
    ],
    ambulance: {
      id: 'AMB-108-KA-01 [DEMO]',
      driver: 'Ravi Kumar (Pilot)',
      hospital: 'Victoria Hospital Base',
      eta: `${4 - Math.min(routeIndex, 3)} min`,
      speed,
      currentSignal: activeSignal,
      destination: 'Victoria Hospital Trauma Center',
      confidence,
      corridor: 'Pre-emption: J1 -> J2 -> J3',
      position: ambulanceRoute[routeIndex],
    },
    junctions,
    hospitals,
    logs: [
      { time: '10:20', label: '[DEMO] Mission assigned to AMB-108-KA-01', tone: 'blue' },
      { time: '10:23', label: '[DEMO] GPS coordinate stream locked', tone: 'blue' },
      { time: '10:24', label: '[DEMO] 2D Audio CNN detected siren at J1 (98.6%)', tone: 'green' },
      { time: '10:24', label: '[DEMO] IR sensor confirmed vehicle presence', tone: 'green' },
      { time: '10:24', label: '[DEMO] Green wave pre-emption activated at J1', tone: 'green' },
      { time: '10:25', label: '[DEMO] Pre-clearing sequence triggered at J2', tone: 'orange' },
    ],
    notifications: [
      { id: 'n1', label: '[DEMO] Simulated siren event generated', tone: 'red', time: 'Now' },
      { id: 'n2', label: '[DEMO] Simulated green corridor active', tone: 'green', time: '1 min' },
    ],
    analytics: demoAnalytics,
    systemHealth: {
      cpu: 35 + (tick % 6),
      ram: 42 + (tick % 4),
      temperature: 50 + (tick % 2),
      network: 'Simulation Loop',
      mqtt: 'Simulated',
      api: 'Simulated',
    },
    ai: {
      acoustic: 'ACTIVE_EMERGENCY',
      confidence,
      siren: 'Ambulance Siren (Indian Standard)',
      model: '2D Audio CNN (Mel-Spectrogram)',
      feature: 'Log-Mel Spectrogram (128x173)',
      lastDetection: new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      }),
      direction: 'North-East',
      angle: 38.4,
    },
    sensors: {
      microphones: '4/4 [DEMO]',
      ir: 'Verified [DEMO]',
      esp32: 'Simulated',
      laptop: 'Simulated',
      camera: 'Simulated',
    },
    corridor: {
      ambulance: 'AMB-108-KA-01',
      status: 'ACTIVE',
      currentSignal: 'Junction 1 - MG Road',
      nextSignal: 'Junction 2 - Brigade Road',
      thirdSignal: 'Junction 3 - Residency Road',
      eta: '1 min 20 sec',
    },
    route: ambulanceRoute,
    trafficDensity: [
      { id: 'd1', from: [12.9694, 77.5893], to: [12.9719, 77.5938], density: 26 },
      { id: 'd2', from: [12.9719, 77.5938], to: [12.9748, 77.5981], density: 42 },
      { id: 'd3', from: [12.9748, 77.5981], to: [12.9781, 77.6024], density: 68 },
    ],
    workflow: demoWorkflowLabels.map((label, index) => ({
      label,
      active: index === completedSteps - 1,
      complete: index < completedSteps,
    })),
  }
}
