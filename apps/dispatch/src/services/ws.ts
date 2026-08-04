const WS_BASE_URL = import.meta.env.VITE_WS_BASE_URL || 'ws://localhost:8000'

export type DispatchWSEvent = 
  | { event: 'dashboard_snapshot'; active_missions: number; pending_missions: number; total_ambulances: number; available_ambulances: number; available_drivers: number }
  | { event: 'mission_created'; mission: any }
  | { event: 'mission_accepted'; mission_id: string; driver_id: string }
  | { event: 'mission_en_route'; mission_id: string }
  | { event: 'mission_complete'; mission_id: string; response_time_min: number }
  | { event: 'mission_needs_reassignment'; mission_id: string }
  | { event: 'corridor_activated'; corridor_id: string; mission_id: string; junction_sequence: string[]; signals_overridden: number }
  | { event: 'corridor_completed'; corridor_id: string; mission_id: string; total_duration_s: number }
  | { event: 'corridor_aborted'; corridor_id: string; mission_id: string }
  | { event: 'pong' }

type Listener = (data: DispatchWSEvent) => void

class DispatchWebSocketService {
  private ws: WebSocket | null = null
  private listeners: Set<Listener> = new Set()
  private isConnected = false
  private reconnectTimer: number | null = null

  public connect() {
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return
    }

    try {
      this.ws = new WebSocket(`${WS_BASE_URL}/ws/dispatch`)

      this.ws.onopen = () => {
        console.log('[Dispatch WS] Connected to hub')
        this.isConnected = true
        if (this.reconnectTimer) {
          clearTimeout(this.reconnectTimer)
          this.reconnectTimer = null
        }
      }

      this.ws.onmessage = (event) => {
        try {
          const parsed = JSON.parse(event.data) as DispatchWSEvent
          this.listeners.forEach((fn) => fn(parsed))
        } catch (e) {
          console.error('[Dispatch WS] Parse error', e)
        }
      }

      this.ws.onclose = () => {
        console.log('[Dispatch WS] Connection closed, retrying in 3s...')
        this.isConnected = false
        this.scheduleReconnect()
      }

      this.ws.onerror = (err) => {
        console.error('[Dispatch WS] Error', err)
        this.ws?.close()
      }
    } catch (e) {
      console.error('[Dispatch WS] Init failed', e)
      this.scheduleReconnect()
    }
  }

  private scheduleReconnect() {
    if (!this.reconnectTimer) {
      this.reconnectTimer = window.setTimeout(() => this.connect(), 3000)
    }
  }

  public subscribe(listener: Listener) {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  public sendPing() {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'ping' }))
    }
  }

  public get getIsConnected() {
    return this.isConnected
  }
}

export const dispatchWS = new DispatchWebSocketService()
