import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import {
  buildTrafficSnapshot,
  type TrafficSnapshot,
} from '../services/mockTrafficData'

// ─── Types ────────────────────────────────────────────────────────────────────
type Mode = 'demo' | 'live'

type TrafficDataContextValue = TrafficSnapshot & {
  mode: Mode
  wsStatus: 'connecting' | 'open' | 'closed' | 'error'
}

// ─── Context ──────────────────────────────────────────────────────────────────
const TrafficDataContext = createContext<TrafficDataContextValue | undefined>(undefined)

// ─── Detect whether backend is configured ─────────────────────────────────────
//  Set VITE_API_URL in your .env file to enable live mode.
//  Example:  VITE_API_URL=http://localhost:8000
//
//  The WebSocket URL is derived automatically:
//    http://localhost:8000  →  ws://localhost:8000/ws/traffic
//    https://your-server    →  wss://your-server/ws/traffic
const RAW_API_URL = import.meta.env.VITE_API_URL as string | undefined
const IS_LIVE = Boolean(RAW_API_URL)

function toWsUrl(apiUrl: string): string {
  return apiUrl.replace(/^http/, 'ws') + '/ws/traffic'
}

// ─── Provider ─────────────────────────────────────────────────────────────────
export function TrafficDataProvider({ children }: { children: ReactNode }) {
  // ── Demo state ─────────────────────────────────────────────────────────────
  const [tick, setTick] = useState(0)
  const mockSnapshot = useMemo(() => buildTrafficSnapshot(tick), [tick])

  // ── Live state ─────────────────────────────────────────────────────────────
  const [liveSnapshot, setLiveSnapshot] = useState<TrafficSnapshot | null>(null)
  const [wsStatus, setWsStatus] = useState<TrafficDataContextValue['wsStatus']>('closed')
  const wsRef = useRef<WebSocket | null>(null)
  const retryRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  // ── Demo ticker (always runs; ignored in live mode) ────────────────────────
  useEffect(() => {
    if (IS_LIVE) return   // don't burn CPU on tick when live
    const id = window.setInterval(() => setTick((v) => v + 1), 2500)
    return () => window.clearInterval(id)
  }, [])

  // ── WebSocket connection (only when VITE_API_URL is set) ───────────────────
  const connect = useCallback(() => {
    if (!IS_LIVE || !RAW_API_URL) return

    const url = toWsUrl(RAW_API_URL)
    setWsStatus('connecting')

    const ws = new WebSocket(url)
    wsRef.current = ws

    ws.onopen = () => setWsStatus('open')

    ws.onmessage = (event: MessageEvent) => {
      try {
        const data = JSON.parse(event.data as string) as TrafficSnapshot
        setLiveSnapshot(data)
      } catch {
        console.warn('[STMS] WebSocket message parse error')
      }
    }

    ws.onerror = () => setWsStatus('error')

    ws.onclose = () => {
      setWsStatus('closed')
      // Auto-reconnect after 3 s
      retryRef.current = setTimeout(connect, 3000)
    }
  }, [])

  useEffect(() => {
    if (!IS_LIVE) return
    connect()
    return () => {
      wsRef.current?.close()
      if (retryRef.current) clearTimeout(retryRef.current)
    }
  }, [connect])

  // ── Merge & expose ─────────────────────────────────────────────────────────
  const mode: Mode = IS_LIVE ? 'live' : 'demo'
  const snapshot: TrafficSnapshot = IS_LIVE && liveSnapshot ? liveSnapshot : mockSnapshot

  const value: TrafficDataContextValue = {
    ...snapshot,
    mode,
    wsStatus: IS_LIVE ? wsStatus : 'open',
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
