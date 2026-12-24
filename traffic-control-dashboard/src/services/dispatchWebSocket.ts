/**
 * Dispatch & Hospital Helpline WebSocket Service
 * Connects to ws://localhost:8000/ws/dispatch:
 * - Real-time fleet position tracking
 * - Immediate notification of new 108 emergency calls
 * - Hospital ER bed preparation alerts
 */

function getBaseWsUrl(): string {
  if (import.meta.env.VITE_WS_URL) {
    return import.meta.env.VITE_WS_URL.replace('/ws/traffic', '')
  }
  if (typeof window !== 'undefined') {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
    if (window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1') {
      return `${protocol}//${window.location.host}`
    }
    return `${protocol}//${window.location.hostname}:8000`
  }
  return 'ws://localhost:8000'
}

type DispatchMessageHandler = (data: any) => void

export class DispatchWebSocketService {
  private ws: WebSocket | null = null
  private handlers: Set<DispatchMessageHandler> = new Set()
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null
  private _isConnected = false

  get isConnected() { return this._isConnected }

  connect() {
    if (this.ws?.readyState === WebSocket.OPEN) return

    const url = `${getBaseWsUrl()}/ws/dispatch`

    try {
      this.ws = new WebSocket(url)

      this.ws.onopen = () => {
        this._isConnected = true
        console.log('[Dispatch WS] Connected to 108 helpline hub')
      }

      this.ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data)
          this.handlers.forEach((h) => h(data))
        } catch (e) {
          console.error('[Dispatch WS] Parse error:', e)
        }
      }

      this.ws.onclose = () => {
        this._isConnected = false
        console.log('[Dispatch WS] Disconnected. Reconnecting in 3s...')
        this.reconnectTimer = setTimeout(() => this.connect(), 3000)
      }

      this.ws.onerror = (err) => {
        console.error('[Dispatch WS] Error:', err)
        this.ws?.close()
      }
    } catch (e) {
      console.error('[Dispatch WS] Connection failed:', e)
      this.reconnectTimer = setTimeout(() => this.connect(), 3000)
    }
  }

  sendDispatchCommand(type: string, payload: any) {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type, ...payload, timestamp: new Date().toISOString() }))
    }
  }

  onMessage(handler: DispatchMessageHandler) {
    this.handlers.add(handler)
    return () => { this.handlers.delete(handler) }
  }

  disconnect() {
    this._isConnected = false
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer)
    this.ws?.close()
    this.ws = null
  }
}

export const dispatchWS = new DispatchWebSocketService()
