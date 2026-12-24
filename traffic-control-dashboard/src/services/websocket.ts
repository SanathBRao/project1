/**
 * WebSocket client for receiving live traffic data from STMS backend.
 * Connects to ws://localhost:8000/ws/traffic
 */

function getWsUrl(): string {
  if (import.meta.env.VITE_WS_URL) return import.meta.env.VITE_WS_URL
  if (typeof window !== 'undefined') {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
    if (window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1') {
      return `${protocol}//${window.location.host}/ws/traffic`
    }
    return `${protocol}//${window.location.hostname}:8000/ws/traffic`
  }
  return 'ws://localhost:8000/ws/traffic'
}

type MessageHandler = (data: any) => void

class TrafficWebSocket {
  private ws: WebSocket | null = null
  private handlers: Set<MessageHandler> = new Set()
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null
  private _isConnected = false

  get isConnected() { return this._isConnected }

  connect() {
    if (this.ws?.readyState === WebSocket.OPEN) return
    
    try {
      this.ws = new WebSocket(getWsUrl())
      
      this.ws.onopen = () => {
        this._isConnected = true
        console.log('[STMS WS] Connected to backend')
      }
      
      this.ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data)
          this.handlers.forEach(handler => handler(data))
        } catch (e) {
          console.error('[STMS WS] Parse error:', e)
        }
      }
      
      this.ws.onclose = () => {
        this._isConnected = false
        console.log('[STMS WS] Disconnected, reconnecting in 3s...')
        this.reconnectTimer = setTimeout(() => this.connect(), 3000)
      }
      
      this.ws.onerror = (err) => {
        console.error('[STMS WS] Error:', err)
        this.ws?.close()
      }
    } catch (e) {
      console.error('[STMS WS] Connection failed:', e)
      this.reconnectTimer = setTimeout(() => this.connect(), 3000)
    }
  }

  disconnect() {
    this._isConnected = false
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer)
    this.ws?.close()
    this.ws = null
  }

  onMessage(handler: MessageHandler) {
    this.handlers.add(handler)
    return () => { this.handlers.delete(handler) }
  }
}

export const trafficWS = new TrafficWebSocket()
