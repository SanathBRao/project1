import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  useCallback,
  type ReactNode,
} from 'react'
import {
  buildTrafficSnapshot,
  buildLiveInitialState,
  type TrafficSnapshot,
} from '../services/mockTrafficData'
import { trafficWS } from '../services/websocket'
import { fetchSystemStatus, type SystemStatusResponse } from '../services/api'

// ─── Types ────────────────────────────────────────────────────────────────────
export type Mode = 'demo' | 'live'

export type TrafficDataContextValue = TrafficSnapshot & {
  mode: Mode
  userMode: Mode
  setUserMode: (mode: Mode) => void
  wsStatus: 'connecting' | 'open' | 'closed' | 'error'
  systemStatus: SystemStatusResponse | null
  isHardwareConnected: boolean
}

// ─── Context ──────────────────────────────────────────────────────────────────
const TrafficDataContext = createContext<TrafficDataContextValue | undefined>(undefined)

// ─── Provider ─────────────────────────────────────────────────────────────────
export function TrafficDataProvider({ children }: { children: ReactNode }) {
  // ── User-selected mode (persisted in localStorage) ────────────────────────
  const [userMode, setUserModeState] = useState<Mode>(() => {
    try {
      const stored = localStorage.getItem('stms_mode')
      return (stored === 'live' || stored === 'demo') ? stored : 'live'
    } catch {
      return 'live'
    }
  })

  const [systemStatus, setSystemStatus] = useState<SystemStatusResponse | null>(null)

  const setUserMode = useCallback((mode: Mode) => {
    setUserModeState(mode)
    try { localStorage.setItem('stms_mode', mode) } catch { /* noop */ }
    if (mode === 'live') {
      // Clear all demo state immediately upon switching back to live
      setLiveSnapshot(null)
    }
  }, [])

  // ── Demo state (STRICTLY isolated) ─────────────────────────────────────────
  const [tick, setTick] = useState(0)
  const mockSnapshot = useMemo(() => buildTrafficSnapshot(tick), [tick])

  // ── Live state (Pure baseline real data, no demo bleed) ────────────────────
  const liveInitialState = useMemo(() => buildLiveInitialState(), [])
  const [liveSnapshot, setLiveSnapshot] = useState<TrafficSnapshot | null>(null)
  const [wsStatus, setWsStatus] = useState<TrafficDataContextValue['wsStatus']>('closed')

  // ── Demo ticker (STRICTLY only runs when user is in demo mode) ────────────
  useEffect(() => {
    if (userMode !== 'demo') return
    const id = window.setInterval(() => setTick((v) => v + 1), 2500)
    return () => window.clearInterval(id)
  }, [userMode])

  // ── System Status Poller (Live hardware heartbeats) ────────────────────────
  useEffect(() => {
    let mounted = true

    async function pollStatus() {
      try {
        const res = await fetchSystemStatus()
        if (mounted) {
          setSystemStatus(res)
        }
      } catch {
        if (mounted) {
          setSystemStatus(null)
        }
      }
    }

    pollStatus()
    const interval = window.setInterval(pollStatus, 3000)
    return () => {
      mounted = false
      window.clearInterval(interval)
    }
  }, [])

  // ── WebSocket connection (only when user is in live mode) ─────────────────
  useEffect(() => {
    if (userMode !== 'live') {
      setWsStatus('closed')
      trafficWS.disconnect()
      return
    }

    trafficWS.connect()
    
    const statusInterval = window.setInterval(() => {
      setWsStatus(trafficWS.isConnected ? 'open' : 'closed')
    }, 1000)

    const unsubscribe = trafficWS.onMessage((data) => {
      if (data.event === 'vision_update') {
        setLiveSnapshot((prev) => {
          if (!prev) return prev
          const isVerified = Boolean(data.is_verified)
          const camLabel = isVerified
            ? `Ambulance Verified (${(data.confidence || 0).toFixed(1)}%) [${data.hits}/${data.required_hits || 3}]`
            : (data.is_ambulance ? `Detected (${(data.confidence || 0).toFixed(1)}%) [${data.hits || 1}/3]` : 'Scanning Scene')
          return {
            ...prev,
            sensors: {
              ...prev.sensors,
              camera: isVerified ? 'VERIFIED' : 'ONLINE',
            },
            logs: [
              {
                time: new Date().toLocaleTimeString(),
                label: `[ESP32-CAM] ${camLabel}`,
                tone: isVerified ? 'orange' : 'white',
              },
              ...prev.logs.slice(0, 15),
            ],
          }
        })
      }

      if (data.event === 'live_snapshot' || data.event === 'traffic_update') {
        const isHw = Boolean(data.is_hardware_connected)

        setLiveSnapshot((prev) => {
          const base = prev || liveInitialState

          // If no hardware is connected, keep values as clean "—"
          if (!isHw && !data.ambulance?.lat) {
            return {
              ...liveInitialState,
              isHardwareConnected: false,
              sensors: {
                microphones: data.sensors?.microphones || 'NO DATA',
                ir: data.sensors?.ir || 'NO DATA',
                esp32: data.sensors?.esp32 || 'DISCONNECTED',
                laptop: data.sensors?.laptop || 'NOT AVAILABLE',
                camera: data.sensors?.camera || 'DISCONNECTED',
              },
              logs: data.latest_event ? [
                {
                  time: data.latest_event.time || new Date().toLocaleTimeString(),
                  label: data.latest_event.message,
                  tone: 'white',
                }
              ] : [],
            }
          }
          
          return {
            ...base,
            isHardwareConnected: isHw,
            ambulance: {
              ...base.ambulance,
              ...(data.ambulance || {}),
              position: data.ambulance?.lat && data.ambulance?.lng 
                ? [data.ambulance.lat, data.ambulance.lng] 
                : base.ambulance.position
            },
            junctions: base.junctions.map(j => {
              const dj = data.junctions?.find((x: any) => x.id === j.id)
              if (dj) {
                return {
                  ...j,
                  ...dj,
                  state: dj.signal_state || j.state,
                }
              }
              return j
            }),
            ai: {
              ...base.ai,
              ...(data.ai || {}),
              confidence: data.ai?.confidence ?? base.ai.confidence,
              siren: data.ai?.siren_type ?? base.ai.siren,
              direction: data.tdoa?.direction ?? base.ai.direction,
              angle: data.tdoa?.angle ?? base.ai.angle
            },
            corridor: {
              ...base.corridor,
              ...(data.corridor || {})
            },
            metrics: data.metrics ? base.metrics.map((m, i) => ({
              ...m,
              ...(data.metrics[i] || {})
            })) : base.metrics,
            sensors: {
              ...base.sensors,
              ...(data.sensors || {})
            },
            logs: data.latest_event ? [
              {
                time: data.latest_event.time || new Date().toLocaleTimeString(),
                label: data.latest_event.message,
                tone: data.latest_event.severity === 'emergency' ? 'red' : 'green',
              },
              ...base.logs.slice(0, 15)
            ] : base.logs
          }
        })
      }
    })

    return () => {
      unsubscribe()
      window.clearInterval(statusInterval)
      trafficWS.disconnect()
    }
  }, [userMode, liveInitialState])

  // ── Effective Mode & Snapshot Resolution ──────────────────────────────────
  const effectiveMode: Mode = userMode === 'live' ? 'live' : 'demo'
  const isHardwareConnected = Boolean(systemStatus?.is_hardware_connected || liveSnapshot?.isHardwareConnected)

  const snapshot: TrafficSnapshot = userMode === 'live' 
    ? (liveSnapshot || liveInitialState) 
    : mockSnapshot

  const value: TrafficDataContextValue = {
    ...snapshot,
    mode: effectiveMode,
    userMode,
    setUserMode,
    wsStatus,
    systemStatus,
    isHardwareConnected,
  }

  return (
    <TrafficDataContext.Provider value={value}>
      {children}
    </TrafficDataContext.Provider>
  )
}

// ─── Hook ─────────────────────────────────────────────────────────────────────
export function useTrafficData() {
  const context = useContext(TrafficDataContext)
  if (!context) throw new Error('useTrafficData must be used inside TrafficDataProvider')
  return context
}
