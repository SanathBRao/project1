import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react'
import type {
  SensorFusionState,
  JunctionNode,
  HardwareNode,
  STMSEventLog,
  SignalColor,
} from '../types/stms'
import { useTrafficData } from './TrafficDataContext'

export interface STMSContextType {
  fusionState: SensorFusionState
  junction1: JunctionNode
  junction2: JunctionNode
  junction3: JunctionNode
  hardwareNodes: HardwareNode[]
  events: STMSEventLog[]
  isEmergencyActive: boolean
  activeScenario: 'NORMAL' | 'VISION_ONLY' | 'ACOUSTIC_ONLY' | 'IR_ONLY' | 'EMERGENCY_FUSION' | 'CUSTOM'
  
  // Presentation & Demo Interactive Actions
  triggerNormalTraffic: () => void
  simulateVisionOnly: () => void
  simulateAcousticOnly: () => void
  simulateIROnly: () => void
  triggerEmergencyPreemption: () => void
  clearEmergencyAndRestore: () => void
  setManualSiren: (active: boolean) => void
  setManualVision: (active: boolean) => void
  setManualIR: (active: boolean) => void
}

const STMSContext = createContext<STMSContextType | undefined>(undefined)

const INITIAL_EVENTS: STMSEventLog[] = [
  { id: '1', time: '18:42:15', category: 'SYSTEM', message: 'Master ESP32 Node initialized on COM3 (115200 baud)', tone: 'blue' },
  { id: '2', time: '18:42:15', category: 'SYSTEM', message: 'Slave ESP32 synchronized via GPIO 22 & GPIO 23 bus', tone: 'blue' },
  { id: '3', time: '18:42:16', category: 'ACOUSTIC', message: 'INMP441 Microphone DSP: 256-point Radix-2 FFT armed', tone: 'purple' },
  { id: '4', time: '18:42:16', category: 'VISION', message: 'ESP32-CAM video stream online (VGA 640x480)', tone: 'orange' },
  { id: '5', time: '18:42:17', category: 'IR', message: 'IR Break-beam vehicle presence sensor active on GPIO 27', tone: 'white' },
  { id: '6', time: '18:42:17', category: 'SIGNAL', message: 'Normal traffic cycle started: Junction 1 GREEN, Junction 2 RED', tone: 'green' },
]

export function STMSProvider({ children }: { children: React.ReactNode }) {
  const { mode, isHardwareConnected } = useTrafficData()

  const [activeScenario, setActiveScenario] = useState<'NORMAL' | 'VISION_ONLY' | 'ACOUSTIC_ONLY' | 'IR_ONLY' | 'EMERGENCY_FUSION' | 'CUSTOM'>('NORMAL')

  // ─── 1. Sensor Fusion State ──────────────────────────────────────────────
  const [fusionState, setFusionState] = useState<SensorFusionState>({
    vision: {
      detected: false,
      target: 'Toy Model Ambulance (Scale 1:32)',
      confidence: 0,
      framesConfirmed: 0,
      framesRequired: 10,
      bbox: [32, 28, 36, 44],
      distanceMeters: 45.0,
      speedKmH: 0,
      cameraModel: 'AI-Thinker ESP32-CAM OV2640',
      streamStatus: 'LIVE',
      ipAddress: '10.240.71.213',
    },
    acoustic: {
      detected: false,
      peakFrequencyHz: 420,
      sweepSpanHz: 25,
      spectralPurityPercent: 22,
      confidence: 0,
      classification: 'Ambient Traffic / Idle',
      audioLevel: 1400,
      antiHornStatus: 'STANDBY',
      engineFilterStatus: 'STANDBY',
      micStatus: 'ONLINE',
      fftBins: [15, 20, 18, 25, 30, 22, 18, 14, 12, 10, 8, 7, 5, 4, 3, 2],
    },
    ir: {
      detected: false,
      lane: 'MG Road Emergency Lane 1',
      location: 'North Gantry Stop-Line',
      status: 'CLEAR',
      exitTriggered: false,
      responseLatencyMs: 16,
      sensorStatus: 'ONLINE',
    },
    fusionScore: 0,
    signalsConfirmedCount: 0,
    emergencyConfirmed: false,
    greenCorridorActive: false,
    decisionRationale: 'Normal traffic mode. Monitoring 3 sensor channels.',
    lastTransitionTimestamp: new Date().toLocaleTimeString(),
  })

  // ─── 2. Junction 1 (Master) State ─────────────────────────────────────────
  const [junction1, setJunction1] = useState<JunctionNode>({
    id: 'J1',
    name: 'Junction 01 — MG Road (Master Node)',
    role: 'MASTER',
    signal: 'GREEN',
    timerSeconds: 8,
    mode: 'NORMAL',
    gpio22: true,  // HIGH
    gpio23: false, // LOW -> tells Slave to be RED
    vehicleQueue: 4,
    gantrySensors: 'INMP441 Mic + IR Sensor + ESP32-CAM',
    pinMapping: { red: 25, yellow: 26, green: 33 },
  })

  // ─── 3. Junction 2 (Slave - Main Cross-Street) State ──────────────────────
  const [junction2, setJunction2] = useState<JunctionNode>({
    id: 'J2',
    name: 'Signal 02 — Main Cross-Street (Slave Node)',
    role: 'SLAVE',
    signal: 'RED',
    timerSeconds: 8,
    mode: 'NORMAL',
    gpio22: true,  // Input from J1
    gpio23: false, // Input from J1
    vehicleQueue: 9,
    gantrySensors: 'Hardware Sync Bus (GPIO 22/23)',
    pinMapping: { red: 25, yellow: 26, green: 33 },
  })

  // ─── 4. Junction 3 (Slave - Ahead of Junction Corridor Exit) State ─────────
  const [junction3, setJunction3] = useState<JunctionNode>({
    id: 'J3',
    name: 'Signal 03 — Ahead of Junction (Corridor Exit)',
    role: 'AHEAD',
    signal: 'GREEN',
    timerSeconds: 8,
    mode: 'NORMAL',
    gpio22: true,  // Input from J1
    gpio23: false, // Input from J1
    vehicleQueue: 3,
    gantrySensors: 'Downstream Sync Bus Node (Slave GPIO 18/19/21)',
    pinMapping: { red: 18, yellow: 19, green: 21 },
  })

  // ─── 4. Event Logs ────────────────────────────────────────────────────────
  const [events, setEvents] = useState<STMSEventLog[]>(INITIAL_EVENTS)

  const addEvent = useCallback((category: STMSEventLog['category'], message: string, tone: STMSEventLog['tone']) => {
    const newEntry: STMSEventLog = {
      id: Math.random().toString(36).substring(2, 9),
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      category,
      message,
      tone,
    }
    setEvents((prev) => [newEntry, ...prev.slice(0, 30)])
  }, [])

  // ─── 5. Hardware Nodes Status ─────────────────────────────────────────────
  const hardwareNodes: HardwareNode[] = useMemo(() => {
    const isLive = mode === 'live'
    const hwConnected = isLive ? isHardwareConnected : true

    return [
      {
        id: 'ESP32-MASTER',
        name: 'ESP32 #1 — Master Controller',
        type: 'esp32_master',
        status: hwConnected ? 'ONLINE' : 'OFFLINE',
        role: 'Signal 1 Approach (GPIO 25,26,33) & Sync Bus (GPIO 22/23)',
        interfaceType: 'UART Serial (115200) / GPIO',
        lastHeartbeat: hwConnected ? 'Active (< 1s ago)' : 'No Connection',
        latencyMs: 12,
      },
      {
        id: 'ESP32-SLAVE',
        name: 'ESP32 #2 — Slave Corridor Controller',
        type: 'esp32_slave',
        status: hwConnected ? 'ONLINE' : 'OFFLINE',
        role: 'Signal 2 Cross (25,26,33) & Signal 3 Ahead (18,19,21)',
        interfaceType: 'Hardware Sync Bus (GPIO 22/23)',
        lastHeartbeat: hwConnected ? 'Active (Hardware Locked)' : 'No Connection',
        latencyMs: 1,
      },
      {
        id: 'ESP32-CAM',
        name: 'ESP32-CAM AI Vision Node',
        type: 'esp32_cam',
        status: hwConnected ? 'ONLINE' : 'STANDBY',
        role: 'OV2640 Camera Stream & YOLO Ambulance Detection',
        interfaceType: 'HTTP / MJPEG Video Stream (:80/stream)',
        lastHeartbeat: hwConnected ? '24 FPS Stable' : 'Standby',
        latencyMs: 38,
      },
      {
        id: 'MIC-INMP441',
        name: 'INMP441 I2S Digital Microphone',
        type: 'microphone',
        status: hwConnected ? 'ONLINE' : 'OFFLINE',
        role: '8 kHz Sampling & 256-point Radix-2 FFT DSP',
        interfaceType: 'I2S Bus (SD:32, WS:14, SCK:13)',
        lastHeartbeat: hwConnected ? 'Continuous (8000 Hz)' : 'No I2S Clock',
        latencyMs: 4,
      },
      {
        id: 'IR-BEAM-01',
        name: 'IR Obstacle / Vehicle Sensor',
        type: 'ir_sensor',
        status: hwConnected ? 'ONLINE' : 'OFFLINE',
        role: 'Approach Stop-Line Vehicle Presence Verification',
        interfaceType: 'Digital GPIO 27 (Active LOW)',
        lastHeartbeat: hwConnected ? 'Active' : 'No Signal',
        latencyMs: 2,
      },
      {
        id: 'YOLO-MODEL',
        name: 'YOLOv8 Ambulance Classifier',
        type: 'yolo_model',
        status: 'ONLINE',
        role: 'Toy & Full-Scale Ambulance Object Tracking',
        interfaceType: 'PyTorch / ONNX Runtime',
        lastHeartbeat: 'Model Loaded (mAP: 94.2%)',
        latencyMs: 24,
      },
      {
        id: 'FASTAPI-BACKEND',
        name: 'STMS Backend & WebSocket Hub',
        type: 'backend',
        status: 'ONLINE',
        role: 'Sensor Fusion Engine & Real-Time Telemetry Hub',
        interfaceType: 'FastAPI / WebSocket ws://:8000',
        lastHeartbeat: 'Active',
        latencyMs: 5,
      },
    ]
  }, [mode, isHardwareConnected])

  // ─── 6. Normal Traffic Cyclic Controller (when not in emergency) ───────────
  // Uses a phase ref to drive a proper 4-phase round-robin cycle:
  //   Phase 0: Sig1 GREEN  / Sig2 RED    / Sig3 GREEN  (8 s) — Approach corridor open
  //   Phase 1: Sig1 YELLOW / Sig2 RED    / Sig3 YELLOW (3 s) — Clearance
  //   Phase 2: Sig1 RED    / Sig2 GREEN  / Sig3 RED    (8 s) — Cross-traffic moves
  //   Phase 3: Sig1 RED    / Sig2 YELLOW / Sig3 RED    (3 s) — Cross clearance
  // This avoids stale-closure bugs from reading junction2.signal inside setJunction1.

  const phaseRef = React.useRef(0)     // 0-3 cycle phase
  const tickRef  = React.useRef(8)     // seconds left in current phase

  useEffect(() => {
    if (fusionState.emergencyConfirmed) return

    // Phase definitions: [sig1, sig2, sig3, durationSeconds]
    const PHASES: [SignalColor, SignalColor, SignalColor, number, boolean, boolean][] = [
      // [sig1,    sig2,     sig3,    duration, gpio22, gpio23]
      ['GREEN',  'RED',    'GREEN',  8, true,  false], // Phase 0 — Approach corridor
      ['YELLOW', 'RED',    'YELLOW', 3, false, true ],  // Phase 1 — Clearance
      ['RED',    'GREEN',  'RED',    8, false, false], // Phase 2 — Cross-traffic
      ['RED',    'YELLOW', 'RED',    3, false, false], // Phase 3 — Cross clearance
    ]

    // Apply the current phase immediately so signals are correct on mount / re-entry
    const applyPhase = (phase: number, remaining: number) => {
      const [s1, s2, s3, , g22, g23] = PHASES[phase]
      setJunction1(prev => ({
        ...prev,
        signal: s1, timerSeconds: remaining, mode: 'NORMAL',
        gpio22: g22, gpio23: g23,
        vehicleQueue: Math.floor(Math.random() * 5) + 2,
      }))
      setJunction2(prev => ({
        ...prev,
        signal: s2, timerSeconds: remaining, mode: 'NORMAL',
        gpio22: g22, gpio23: g23,
        vehicleQueue: Math.floor(Math.random() * 6) + 4,
      }))
      setJunction3(prev => ({
        ...prev,
        signal: s3, timerSeconds: remaining, mode: 'NORMAL',
        gpio22: g22, gpio23: g23,
        vehicleQueue: Math.floor(Math.random() * 4) + 1,
      }))
    }

    applyPhase(phaseRef.current, tickRef.current)

    const timer = setInterval(() => {
      tickRef.current -= 1

      if (tickRef.current > 0) {
        // Just decrement the countdown on all three signals
        setJunction1(prev => ({ ...prev, timerSeconds: tickRef.current }))
        setJunction2(prev => ({ ...prev, timerSeconds: tickRef.current }))
        setJunction3(prev => ({ ...prev, timerSeconds: tickRef.current }))
        return
      }

      // Advance to next phase
      phaseRef.current = (phaseRef.current + 1) % 4
      const [, , , dur] = PHASES[phaseRef.current]
      tickRef.current = dur
      applyPhase(phaseRef.current, dur)
    }, 1000)

    return () => clearInterval(timer)
  }, [fusionState.emergencyConfirmed])

  // ─── 7. Live Dynamic Acoustic Waveform Simulation ─────────────────────────
  useEffect(() => {
    const interval = setInterval(() => {
      setFusionState((prev) => {
        if (prev.acoustic.detected) {
          // Sweeping Siren Spectrum: Peak shifts rhythmically between 700 Hz and 1100 Hz
          const time = Date.now() / 300
          const sweepHz = Math.round(850 + 260 * Math.sin(time))
          const peakBinIdx = Math.min(15, Math.max(0, Math.floor((sweepHz - 400) / 70)))
          
          const dynamicBins = Array.from({ length: 16 }, (_, idx) => {
            const dist = Math.abs(idx - peakBinIdx)
            if (dist === 0) return Math.floor(Math.random() * 15) + 85
            if (dist === 1) return Math.floor(Math.random() * 10) + 45
            if (dist === 2) return Math.floor(Math.random() * 8) + 20
            return Math.floor(Math.random() * 6) + 4
          })

          return {
            ...prev,
            acoustic: {
              ...prev.acoustic,
              peakFrequencyHz: sweepHz,
              sweepSpanHz: 260,
              spectralPurityPercent: Math.floor(Math.random() * 8) + 62,
              audioLevel: Math.floor(Math.random() * 3000) + 16500,
              fftBins: dynamicBins,
            },
          }
        } else {
          // Ambient spectrum
          const ambientBins = Array.from({ length: 16 }, (_, idx) => {
            return Math.floor(Math.random() * 12) + (16 - idx)
          })
          return {
            ...prev,
            acoustic: {
              ...prev.acoustic,
              peakFrequencyHz: Math.floor(Math.random() * 60) + 380,
              sweepSpanHz: 20,
              spectralPurityPercent: 22,
              audioLevel: Math.floor(Math.random() * 400) + 1200,
              fftBins: ambientBins,
            },
          }
        }
      })
    }, 120)

    return () => clearInterval(interval)
  }, [])

  // ─── Interactive Demo Control Handlers ─────────────────────────────────────

  const triggerNormalTraffic = useCallback(() => {
    setActiveScenario('NORMAL')
    setFusionState((prev) => ({
      ...prev,
      vision: {
        ...prev.vision,
        detected: false,
        confidence: 0,
        framesConfirmed: 0,
        speedKmH: 0,
      },
      acoustic: {
        ...prev.acoustic,
        detected: false,
        confidence: 0,
        classification: 'Ambient Traffic',
        antiHornStatus: 'STANDBY',
      },
      ir: {
        ...prev.ir,
        detected: false,
        status: 'CLEAR',
      },
      fusionScore: 0,
      signalsConfirmedCount: 0,
      emergencyConfirmed: false,
      greenCorridorActive: false,
      decisionRationale: 'System in Normal Traffic state. 0/3 emergency signals detected.',
      lastTransitionTimestamp: new Date().toLocaleTimeString(),
    }))

    setJunction1((prev) => ({
      ...prev,
      signal: 'GREEN',
      timerSeconds: 8,
      mode: 'NORMAL',
      gpio22: true,
      gpio23: false,
    }))

    setJunction2((prev) => ({
      ...prev,
      signal: 'RED',
      timerSeconds: 8,
      mode: 'NORMAL',
      gpio22: true,
      gpio23: false,
    }))

    setJunction3((prev) => ({
      ...prev,
      signal: 'GREEN',
      timerSeconds: 8,
      mode: 'NORMAL',
      gpio22: true,
      gpio23: false,
    }))

    // Reset the cycling refs so the phase restarts cleanly from Phase 0
    phaseRef.current = 0
    tickRef.current = 8

    addEvent('SYSTEM', 'Demo Control: Reset to Normal Cyclic Traffic (Sig 1 & 3 Green / Sig 2 Red)', 'blue')
  }, [addEvent])

  const simulateVisionOnly = useCallback(() => {
    setActiveScenario('VISION_ONLY')
    setFusionState((prev) => ({
      ...prev,
      vision: {
        ...prev.vision,
        detected: true,
        confidence: 88.4,
        framesConfirmed: 9,
        speedKmH: 42,
      },
      acoustic: {
        ...prev.acoustic,
        detected: false,
        confidence: 0,
        classification: 'Ambient (No Siren)',
      },
      ir: {
        ...prev.ir,
        detected: false,
        status: 'CLEAR',
      },
      fusionScore: 35,
      signalsConfirmedCount: 1,
      emergencyConfirmed: false,
      greenCorridorActive: false,
      decisionRationale: 'Vision Only: Toy Ambulance identified by ESP32-CAM (88.4%). Waiting for Acoustic/IR confirmation.',
    }))
    addEvent('VISION', '👁️ ESP32-CAM: Toy Ambulance detected (Confidence: 88.4%) — Standby for fusion', 'orange')
  }, [addEvent])

  const simulateAcousticOnly = useCallback(() => {
    setActiveScenario('ACOUSTIC_ONLY')
    setFusionState((prev) => ({
      ...prev,
      vision: {
        ...prev.vision,
        detected: false,
        confidence: 0,
        framesConfirmed: 0,
      },
      acoustic: {
        ...prev.acoustic,
        detected: true,
        peakFrequencyHz: 820,
        sweepSpanHz: 255,
        spectralPurityPercent: 64,
        confidence: 91.5,
        classification: 'Ambulance Siren (Wail/Yelp Sweep)',
        antiHornStatus: 'PASSED',
        audioLevel: 17800,
      },
      ir: {
        ...prev.ir,
        detected: false,
        status: 'CLEAR',
      },
      fusionScore: 40,
      signalsConfirmedCount: 1,
      emergencyConfirmed: false,
      greenCorridorActive: false,
      decisionRationale: 'Acoustic Only: Siren sweep 820 Hz detected (91.5%). Static horn rejected. Waiting for Vision/IR.',
    }))
    addEvent('ACOUSTIC', '🎤 INMP441 Microphone: Siren sweep confirmed (91.5% confidence) — Standby for fusion', 'purple')
  }, [addEvent])

  const simulateIROnly = useCallback(() => {
    setActiveScenario('IR_ONLY')
    setFusionState((prev) => ({
      ...prev,
      vision: {
        ...prev.vision,
        detected: false,
        confidence: 0,
      },
      acoustic: {
        ...prev.acoustic,
        detected: false,
        confidence: 0,
      },
      ir: {
        ...prev.ir,
        detected: true,
        status: 'OCCUPIED',
      },
      fusionScore: 15,
      signalsConfirmedCount: 1,
      emergencyConfirmed: false,
      greenCorridorActive: false,
      decisionRationale: 'IR Only: Standard vehicle beam-break on Lane 1. Normal traffic vehicle (No siren / No ambulance).',
    }))
    addEvent('IR', '📡 IR Sensor: Vehicle presence detected on Lane 1 — Normal Traffic classification', 'white')
  }, [addEvent])

  const triggerEmergencyPreemption = useCallback(() => {
    setActiveScenario('EMERGENCY_FUSION')
    
    // 1. Update Fusion state with 3 / 3 verified signals
    setFusionState({
      vision: {
        detected: true,
        target: 'Toy Model Ambulance (Scale 1:32)',
        confidence: 87.6,
        framesConfirmed: 10,
        framesRequired: 10,
        bbox: [30, 24, 40, 52],
        distanceMeters: 28.0,
        speedKmH: 48,
        cameraModel: 'AI-Thinker ESP32-CAM OV2640',
        streamStatus: 'LIVE',
        ipAddress: '10.240.71.213',
      },
      acoustic: {
        detected: true,
        peakFrequencyHz: 840,
        sweepSpanHz: 270,
        spectralPurityPercent: 68,
        confidence: 93.2,
        classification: 'Ambulance Siren (Indian Standard Wail)',
        audioLevel: 18400,
        antiHornStatus: 'PASSED',
        engineFilterStatus: 'FILTERED',
        micStatus: 'ONLINE',
        fftBins: [10, 15, 25, 45, 85, 95, 80, 50, 25, 18, 12, 8, 6, 4, 3, 2],
      },
      ir: {
        detected: true,
        lane: 'MG Road Emergency Lane 1',
        location: 'North Gantry Stop-Line',
        status: 'OCCUPIED',
        exitTriggered: false,
        responseLatencyMs: 14,
        sensorStatus: 'ONLINE',
      },
      fusionScore: 100,
      signalsConfirmedCount: 3,
      emergencyConfirmed: true,
      greenCorridorActive: true,
      decisionRationale: '3 / 3 MODALITIES CONFIRMED: ESP32-CAM Vision (87.6%) + I2S Siren DSP (93.2%) + IR Beam. Emergency Corridor Activated!',
      lastTransitionTimestamp: new Date().toLocaleTimeString(),
    })

    // 2. Preempt Traffic Signals: Signal 1 FORCED GREEN, Signal 2 FORCED RED, Signal 3 FORCED GREEN
    setJunction1({
      id: 'J1',
      name: 'Signal 01 — Approach Entry (Master Node)',
      role: 'MASTER',
      signal: 'GREEN',
      timerSeconds: 13,
      mode: 'EMERGENCY_PREEMPTION',
      gpio22: true,  // HIGH
      gpio23: false, // LOW -> tells Slave bus to lock corridor
      vehicleQueue: 0,
      gantrySensors: 'EMERGENCY PREEMPTION ACTIVE',
      pinMapping: { red: 25, yellow: 26, green: 33 },
    })

    setJunction2({
      id: 'J2',
      name: 'Signal 02 — Main Cross-Street (Slave Node)',
      role: 'SLAVE',
      signal: 'RED',
      timerSeconds: 13,
      mode: 'EMERGENCY_PREEMPTION',
      gpio22: true,
      gpio23: false,
      vehicleQueue: 14,
      gantrySensors: 'Opposing Cross-Traffic Halted',
      pinMapping: { red: 25, yellow: 26, green: 33 },
    })

    setJunction3({
      id: 'J3',
      name: 'Signal 03 — Ahead of Junction (Corridor Exit)',
      role: 'AHEAD',
      signal: 'GREEN',
      timerSeconds: 13,
      mode: 'EMERGENCY_PREEMPTION',
      gpio22: true,
      gpio23: false,
      vehicleQueue: 0,
      gantrySensors: 'GREEN CORRIDOR CONTINUATION HELD OPEN',
      pinMapping: { red: 18, yellow: 19, green: 21 },
    })

    // 3. Log high-priority events
    addEvent('VISION', '👁️ ESP32-CAM: Toy Ambulance confirmed (87.6% confidence)', 'orange')
    addEvent('ACOUSTIC', '🎤 INMP441 Mic: Siren frequency sweep confirmed (93.2% confidence)', 'purple')
    addEvent('IR', '📡 IR Sensor: Emergency vehicle present at Lane 1 stop-line', 'blue')
    addEvent('FUSION', '🧠 SENSOR FUSION: 3/3 Modalities Confirmed → 100% Emergency Confidence', 'red')
    addEvent('SIGNAL', '🚦 Signal 01 (Approach) & Signal 03 (Ahead) → FORCED GREEN CORRIDOR', 'green')
    addEvent('SIGNAL', '🚦 Signal 02 (Cross-Street) → FORCED RED (GPIO 22:HIGH, GPIO 23:LOW)', 'red')
    addEvent('CORRIDOR', '🚨 THREE-SIGNAL GREEN CORRIDOR ACTIVE: Clear uninterrupted trajectory', 'green')
  }, [addEvent])

  const clearEmergencyAndRestore = useCallback(() => {
    addEvent('IR', '📡 IR Exit Gantry: Ambulance cleared intersection boundary', 'blue')
    addEvent('CORRIDOR', '🚑 Ambulance clearance verified → Restoring normal traffic cycle', 'green')
    
    // Brief yellow transition before normal
    setJunction1((prev) => ({
      ...prev,
      signal: 'YELLOW',
      timerSeconds: 2,
      mode: 'NORMAL',
    }))

    setJunction3((prev) => ({
      ...prev,
      signal: 'YELLOW',
      timerSeconds: 2,
      mode: 'NORMAL',
    }))

    setTimeout(() => {
      triggerNormalTraffic()
    }, 2000)
  }, [addEvent, triggerNormalTraffic])

  const setManualSiren = useCallback((active: boolean) => {
    setFusionState((prev) => {
      const nextAcoustic = {
        ...prev.acoustic,
        detected: active,
        confidence: active ? 92.4 : 0,
        classification: active ? 'Ambulance Siren (Sweep)' : 'Ambient',
      }
      const count = (prev.vision.detected ? 1 : 0) + (active ? 1 : 0) + (prev.ir.detected ? 1 : 0)
      const score = Math.round((count / 3) * 100)
      const confirmed = count >= 2

      return {
        ...prev,
        acoustic: nextAcoustic,
        signalsConfirmedCount: count,
        fusionScore: score,
        emergencyConfirmed: confirmed,
        greenCorridorActive: confirmed,
      }
    })
  }, [])

  const setManualVision = useCallback((active: boolean) => {
    setFusionState((prev) => {
      const nextVision = {
        ...prev.vision,
        detected: active,
        confidence: active ? 88.0 : 0,
        framesConfirmed: active ? 10 : 0,
      }
      const count = (active ? 1 : 0) + (prev.acoustic.detected ? 1 : 0) + (prev.ir.detected ? 1 : 0)
      const score = Math.round((count / 3) * 100)
      const confirmed = count >= 2

      return {
        ...prev,
        vision: nextVision,
        signalsConfirmedCount: count,
        fusionScore: score,
        emergencyConfirmed: confirmed,
        greenCorridorActive: confirmed,
      }
    })
  }, [])

  const setManualIR = useCallback((active: boolean) => {
    setFusionState((prev) => {
      const nextIR = {
        ...prev.ir,
        detected: active,
        status: active ? ('OCCUPIED' as const) : ('CLEAR' as const),
      }
      const count = (prev.vision.detected ? 1 : 0) + (prev.acoustic.detected ? 1 : 0) + (active ? 1 : 0)
      const score = Math.round((count / 3) * 100)
      const confirmed = count >= 2

      return {
        ...prev,
        ir: nextIR,
        signalsConfirmedCount: count,
        fusionScore: score,
        emergencyConfirmed: confirmed,
        greenCorridorActive: confirmed,
      }
    })
  }, [])

  // ─── 8. Real Hardware Live Telemetry Sync (Only in Live Mode) ──────────────
  const { junctions: liveJunctions, sensors: liveSensors, ai: liveAi, corridor: liveCorridor } = useTrafficData()

  useEffect(() => {
    if (mode !== 'live' || !isHardwareConnected) return

    // Sync live signal phases from hardware serial telemetry
    if (liveJunctions && liveJunctions.length >= 2) {
      const j1 = liveJunctions.find((j) => j.id === 'J1')
      const j2 = liveJunctions.find((j) => j.id === 'J2')
      const j3 = liveJunctions.find((j) => j.id === 'J3')

      if (j1 && j1.state !== '—') {
        const sig1: SignalColor = j1.state === 'ORANGE' ? 'YELLOW' : (j1.state as SignalColor)
        const isCorridor = liveCorridor?.status === 'ACTIVE'
        
        setJunction1((prev) => ({
          ...prev,
          signal: sig1,
          mode: isCorridor ? 'EMERGENCY_PREEMPTION' : 'NORMAL',
          gpio22: sig1 === 'GREEN' || isCorridor,
          gpio23: sig1 === 'YELLOW' && !isCorridor,
        }))

        // Derive Signal 2 and Signal 3 following the 2-wire hardware bus truth table (Master -> Slave)
        // GPIO 22 HIGH + GPIO 23 LOW  = Sig1 GREEN  -> Sig2 RED,   Sig3 GREEN
        // GPIO 22 LOW  + GPIO 23 HIGH = Sig1 YELLOW -> Sig2 RED,   Sig3 YELLOW
        // GPIO 22 LOW  + GPIO 23 LOW  = Sig1 RED    -> Sig2 GREEN, Sig3 RED
        const derivedSig2: SignalColor = isCorridor ? 'RED' : (sig1 === 'RED' ? 'GREEN' : 'RED')
        const derivedSig3: SignalColor = isCorridor ? 'GREEN' : (sig1 === 'GREEN' ? 'GREEN' : sig1 === 'YELLOW' ? 'YELLOW' : 'RED')

        const finalSig2 = (j2 && j2.state !== '—' && !isCorridor) 
          ? (j2.state === 'ORANGE' ? 'YELLOW' : (j2.state as SignalColor)) 
          : derivedSig2

        const finalSig3 = (j3 && j3.state !== '—' && !isCorridor) 
          ? (j3.state === 'ORANGE' ? 'YELLOW' : (j3.state as SignalColor)) 
          : derivedSig3

        setJunction2((prev) => ({
          ...prev,
          signal: finalSig2,
          mode: isCorridor ? 'EMERGENCY_PREEMPTION' : 'NORMAL',
          gpio22: sig1 === 'GREEN' || isCorridor,
          gpio23: sig1 === 'YELLOW' && !isCorridor,
        }))

        setJunction3((prev) => ({
          ...prev,
          signal: finalSig3,
          mode: isCorridor ? 'EMERGENCY_PREEMPTION' : 'NORMAL',
          gpio22: sig1 === 'GREEN' || isCorridor,
          gpio23: sig1 === 'YELLOW' && !isCorridor,
        }))
      } else {
        if (j2 && j2.state !== '—') {
          const sig2: SignalColor = j2.state === 'ORANGE' ? 'YELLOW' : (j2.state as SignalColor)
          setJunction2((prev) => ({
            ...prev,
            signal: sig2,
            mode: liveCorridor?.status === 'ACTIVE' ? 'EMERGENCY_PREEMPTION' : 'NORMAL',
          }))
        }

        if (j3 && j3.state !== '—') {
          const sig3: SignalColor = j3.state === 'ORANGE' ? 'YELLOW' : (j3.state as SignalColor)
          setJunction3((prev) => ({
            ...prev,
            signal: sig3,
            mode: liveCorridor?.status === 'ACTIVE' ? 'EMERGENCY_PREEMPTION' : 'NORMAL',
          }))
        }
      }
    }

    // Sync sensor detections
    const isSiren = liveAi?.acoustic === 'ACTIVE_EMERGENCY' || Boolean(liveAi?.siren && !liveAi.siren.includes('None') && !liveAi.siren.includes('Ambient'))
    const isIr = liveSensors?.ir === 'OCCUPIED' || liveSensors?.ir === 'VEHICLE_DETECTED' || liveSensors?.ir === 'Vehicle Verified' || liveSensors?.ir === 'BEAM_BROKEN'
    const isCamVerified = liveSensors?.camera === 'VERIFIED'
    const isCorridorActive = liveCorridor?.status === 'ACTIVE'

    // Strict 3-channel fusion:
    // emergencyConfirmed is true ONLY when green corridor is active on Master ESP32 (or siren + IR + camera are all true)
    const emergencyConfirmed = isCorridorActive || (isSiren && isIr && isCamVerified)
    const confirmedCount = (isSiren ? 1 : 0) + (isIr ? 1 : 0) + (isCamVerified ? 1 : 0)

    let rationale = 'Normal traffic mode. Monitoring Acoustic (I2S), IR (GPIO 27), and Vision (ESP32-CAM).'
    if (emergencyConfirmed) {
      rationale = '>>> EMERGENCY PRE-EMPTION ACTIVE <<< Siren + IR Vehicle + Camera Ambulance Confirmed.'
    } else if (isSiren && isIr) {
      rationale = 'Acoustic + IR verified. Waiting for Camera ambulance confirmation.'
    } else if (isSiren) {
      rationale = 'Acoustic siren candidate detected. Waiting for IR vehicle presence & Camera verification.'
    } else if (isCamVerified) {
      rationale = 'Ambulance visually verified by ESP32-CAM. Waiting for Acoustic siren & IR vehicle presence.'
    }

    setFusionState((prev) => ({
      ...prev,
      emergencyConfirmed,
      greenCorridorActive: isCorridorActive,
      signalsConfirmedCount: confirmedCount,
      decisionRationale: rationale,
      vision: {
        ...prev.vision,
        detected: isCamVerified,
        confidence: isCamVerified ? 88.5 : (prev.vision.detected ? prev.vision.confidence : 0),
        framesConfirmed: isCamVerified ? 3 : 0,
        framesRequired: 3,
      },
      acoustic: {
        ...prev.acoustic,
        detected: isSiren,
        confidence: liveAi?.confidence ?? prev.acoustic.confidence,
        classification: liveAi?.siren ?? prev.acoustic.classification,
        micStatus: liveSensors?.microphones === 'ONLINE' ? 'ONLINE' : 'OFFLINE',
      },
      ir: {
        ...prev.ir,
        detected: isIr,
        status: isIr ? 'OCCUPIED' : 'CLEAR',
        sensorStatus: liveSensors?.ir === 'OFFLINE' ? 'OFFLINE' : 'ONLINE',
      },
    }))
  }, [mode, isHardwareConnected, liveJunctions, liveSensors, liveAi, liveCorridor])

  const value = useMemo(() => ({
    fusionState,
    junction1,
    junction2,
    junction3,
    hardwareNodes,
    events,
    isEmergencyActive: fusionState.emergencyConfirmed,
    activeScenario,
    triggerNormalTraffic,
    simulateVisionOnly,
    simulateAcousticOnly,
    simulateIROnly,
    triggerEmergencyPreemption,
    clearEmergencyAndRestore,
    setManualSiren,
    setManualVision,
    setManualIR,
  }), [
    fusionState,
    junction1,
    junction2,
    junction3,
    hardwareNodes,
    events,
    activeScenario,
    triggerNormalTraffic,
    simulateVisionOnly,
    simulateAcousticOnly,
    simulateIROnly,
    triggerEmergencyPreemption,
    clearEmergencyAndRestore,
    setManualSiren,
    setManualVision,
    setManualIR,
  ])

  return <STMSContext.Provider value={value}>{children}</STMSContext.Provider>
}

export function useSTMS() {
  const context = useContext(STMSContext)
  if (!context) {
    throw new Error('useSTMS must be used within an STMSProvider')
  }
  return context
}
