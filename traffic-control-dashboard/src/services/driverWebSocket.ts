/**
 * Driver WebSocket Service
 * Handles bidirectional communication between Ambulance Driver App and Backend:
 * - Streams GPS updates from vehicle/browser to backend
 * - Sends siren activation triggers
 * - Receives mission assignments and dynamic green corridor junction states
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

type DriverMessageHandler = (data: any) => void

export class DriverWebSocketService {
  private ws: WebSocket | null = null
  private handlers: Set<DriverMessageHandler> = new Set()
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null
  private currentAmbId: string = 'AMB-108-KA-01'
  private _isConnected = false

  get isConnected() { return this._isConnected }
  get ambulanceId() { return this.currentAmbId }

  connect(ambulanceId: string = 'AMB-108-KA-01') {
    this.currentAmbId = ambulanceId
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.disconnect()
    }

    const url = `${getBaseWsUrl()}/ws/driver/${ambulanceId}`
    
    try {
      this.ws = new WebSocket(url)

      this.ws.onopen = () => {
        this._isConnected = true
        console.log(`[Driver WS] Connected for ${ambulanceId}`)
      }

      this.ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data)
          this.handlers.forEach((h) => h(data))
        } catch (e) {
          console.error('[Driver WS] Parse error:', e)
        }
      }

      this.ws.onclose = () => {
        this._isConnected = false
        console.log('[Driver WS] Disconnected. Reconnecting in 3s...')
        this.reconnectTimer = setTimeout(() => this.connect(this.currentAmbId), 3000)
      }

      this.ws.onerror = (err) => {
        console.error('[Driver WS] Error:', err)
        this.ws?.close()
      }
    } catch (e) {
      console.error('[Driver WS] Connection failed:', e)
      this.reconnectTimer = setTimeout(() => this.connect(this.currentAmbId), 3000)
    }
  }

  sendGpsUpdate(lat: number, lng: number, speed: number = 60, heading: number = 90) {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({
        type: 'gps_update',
        lat,
        lng,
        speed,
        heading,
        timestamp: new Date().toISOString(),
      }))
    }
  }

  sendSirenTrigger(active: boolean) {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({
        type: 'siren_event',
        siren_active: active,
        ambulance_id: this.currentAmbId,
        timestamp: new Date().toISOString(),
      }))
    }
  }

  onMessage(handler: DriverMessageHandler) {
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

export const driverWS = new DriverWebSocketService()
