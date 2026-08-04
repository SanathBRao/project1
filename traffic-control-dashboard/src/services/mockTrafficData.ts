export type SignalState = 'GREEN' | 'RED' | 'ORANGE'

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
  raspberryPi: string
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
    name: 'Victoria Hospital',
    capacity: 'ER bay ready',
    position: [12.9704, 77.5925],
  },
  {
    name: 'St. Johns Trauma Center',
    capacity: 'Cardiac team online',
    position: [12.9347, 77.6186],
  },
  {
    name: 'Command Medical Hub',
    capacity: 'Dispatch linked',
    position: [12.9782, 77.6032],
  },
]

const analytics: AnalyticsPoint[] = [
  {
    label: 'Mon',
    emergencies: 8,
    accuracy: 97.8,
    delaySaved: 12,
    falsePositives: 2,
    averageSpeed: 49,
  },
  {
    label: 'Tue',
    emergencies: 10,
    accuracy: 98.1,
    delaySaved: 15,
    falsePositives: 1,
    averageSpeed: 52,
  },
  {
    label: 'Wed',
    emergencies: 7,
    accuracy: 98.4,
    delaySaved: 13,
    falsePositives: 1,
    averageSpeed: 51,
  },
  {
    label: 'Thu',
    emergencies: 12,
    accuracy: 98.8,
    delaySaved: 19,
    falsePositives: 0,
    averageSpeed: 55,
  },
  {
    label: 'Fri',
    emergencies: 9,
    accuracy: 98.6,
    delaySaved: 16,
    falsePositives: 1,
    averageSpeed: 53,
  },
  {
    label: 'Sat',
    emergencies: 11,
    accuracy: 99.1,
    delaySaved: 21,
    falsePositives: 0,
    averageSpeed: 57,
  },
]

const workflowLabels = [
  'Emergency dispatched',
  'Ambulance moving',
  'GPS route locked',
  'Siren detected',
  'TDOA direction resolved',
  'IR verified',
  'Green corridor active',
  'Signals sequencing',
  'Route cleared',
  'Normal mode restored',
]

export function buildTrafficSnapshot(tick: number): TrafficSnapshot {
  const routeIndex = tick % ambulanceRoute.length
  const activeSignal =
    routeIndex < 2 ? 'Junction 2' : routeIndex < 4 ? 'Junction 3' : 'Junction 5'
  const speed = 61 + ((tick * 3) % 9)
  const confidence = 98.2 + (tick % 5) * 0.12
  const completedSteps = Math.min(workflowLabels.length, 5 + (tick % 6))

  const junctions: Junction[] = [
    {
      id: 'J1',
      name: 'Junction 1',
      state: 'GREEN',
      queue: 11 + (tick % 4),
      timing: '00:42',
      sensorStatus: 'Stable',
      lastEmergency: '10:24',
      density: 34,
      position: [12.9701, 77.5908],
    },
    {
      id: 'J2',
      name: 'Junction 2',
      state: 'GREEN',
      queue: 6 + (tick % 3),
      timing: '00:58',
      sensorStatus: 'Priority locked',
      lastEmergency: '10:24',
      density: 22,
      position: [12.9718, 77.5937],
    },
    {
      id: 'J3',
      name: 'Junction 3',
      state: routeIndex > 1 ? 'GREEN' : 'RED',
      queue: 19 - (tick % 5),
      timing: routeIndex > 1 ? '01:12' : '00:18',
      sensorStatus: 'IR ready',
      lastEmergency: '10:25',
      density: 48,
      position: [12.9735, 77.5962],
    },
    {
      id: 'J4',
      name: 'Junction 4',
      state: 'RED',
      queue: 27 + (tick % 4),
      timing: '00:31',
      sensorStatus: 'Stable',
      lastEmergency: '09:48',
      density: 63,
      position: [12.9722, 77.599],
    },
    {
      id: 'J5',
      name: 'Junction 5',
      state: routeIndex > 3 ? 'GREEN' : 'RED',
      queue: 14 - (tick % 3),
      timing: routeIndex > 3 ? '01:04' : '00:22',
      sensorStatus: 'Acoustic linked',
      lastEmergency: '10:25',
      density: 37,
      position: [12.9755, 77.5992],
    },
    {
      id: 'J6',
      name: 'Junction 6',
      state: 'RED',
      queue: 31 + (tick % 5),
      timing: '00:27',
      sensorStatus: 'Stable',
      lastEmergency: '09:12',
      density: 71,
      position: [12.978, 77.6022],
    },
  ]

  return {
    metrics: [
      {
        label: 'Emergency Vehicles',
        value: `${4 + (tick % 2)}`,
        detail: '2 assigned, 2 standby',
        tone: 'red',
      },
      {
        label: 'Current Emergencies',
        value: `${1 + (tick % 2)}`,
        detail: 'One route in priority mode',
        tone: 'orange',
      },
      {
        label: 'Signals Online',
        value: '6/6',
        detail: 'All junction controllers linked',
        tone: 'green',
      },
      {
        label: 'Green Corridors',
        value: '1',
        detail: 'AMB-102 corridor active',
        tone: 'green',
      },
      {
        label: 'Avg Response Time',
        value: `${(4.1 + (tick % 3) * 0.1).toFixed(1)} min`,
        detail: 'Down 38 sec today',
        tone: 'blue',
      },
      {
        label: 'Detection Accuracy',
        value: `${confidence.toFixed(1)}%`,
        detail: 'CNN-LSTM acoustic model',
        tone: 'white',
      },
    ],
    ambulance: {
      id: 'AMB-102',
      driver: 'Ravi Kumar',
      hospital: 'Victoria Hospital',
      eta: `${4 - Math.min(routeIndex, 3)} min`,
      speed,
      currentSignal: activeSignal,
      destination: 'Victoria Hospital',
      confidence,
      corridor: 'J2 -> J3 -> J5',
      position: ambulanceRoute[routeIndex],
    },
    junctions,
    hospitals,
    logs: [
      { time: '10:20', label: 'Driver accepted mission', tone: 'blue' },
      { time: '10:23', label: 'GPS route started', tone: 'blue' },
      { time: '10:24', label: 'Acoustic detection confirmed', tone: 'green' },
      { time: '10:24', label: 'IR verified ambulance lane', tone: 'green' },
      { time: '10:24', label: 'Green corridor activated', tone: 'green' },
      { time: '10:25', label: 'Ambulance cleared J2', tone: 'orange' },
      { time: '10:25', label: 'Normal mode queued for restore', tone: 'white' },
    ],
    notifications: [
      { id: 'n1', label: 'New emergency', tone: 'red', time: 'Now' },
      { id: 'n2', label: 'AI restarted', tone: 'blue', time: '2 min' },
      { id: 'n3', label: 'GPS quality recovered', tone: 'green', time: '4 min' },
      { id: 'n4', label: 'Sensor J4 needs review', tone: 'orange', time: '8 min' },
    ],
    analytics,
    systemHealth: {
      cpu: 32 + (tick % 8),
      ram: 29 + (tick % 5),
      temperature: 49 + (tick % 3),
      network: 'Good',
      mqtt: 'Connected',
      api: 'Healthy',
    },
    ai: {
      acoustic: 'ACTIVE',
      confidence,
      siren: 'Indian Wail',
      model: 'CNN-LSTM',
      feature: 'MFCC running',
      lastDetection: new Date(Date.now() - 8000).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      }),
      direction: 'North-East',
      angle: 38,
    },
    sensors: {
      microphones: '4/4 Online',
      ir: '4/4 Online',
      esp32: 'Connected',
      raspberryPi: 'Connected',
    },
    corridor: {
      ambulance: 'AMB-102',
      status: 'ACTIVE',
      currentSignal: 'Junction 2',
      nextSignal: 'Junction 3',
      thirdSignal: 'Junction 5',
      eta: '1 min 24 sec',
    },
    route: ambulanceRoute,
    trafficDensity: [
      {
        id: 'd1',
        from: [12.9694, 77.5893],
        to: [12.9719, 77.5938],
        density: 26,
      },
      {
        id: 'd2',
        from: [12.9719, 77.5938],
        to: [12.9748, 77.5981],
        density: 42,
      },
      {
        id: 'd3',
        from: [12.9748, 77.5981],
        to: [12.9781, 77.6024],
        density: 68,
      },
      {
        id: 'd4',
        from: [12.9721, 77.599],
        to: [12.9347, 77.6186],
        density: 74,
      },
    ],
    workflow: workflowLabels.map((label, index) => ({
      label,
      active: index === completedSteps - 1,
      complete: index < completedSteps,
    })),
  }
}
