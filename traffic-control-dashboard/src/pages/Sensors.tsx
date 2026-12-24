import { useState, useEffect } from 'react'
import { useTrafficData } from '../context/TrafficDataContext'
import { Panel } from '../components/common/Panel'
import { Badge } from '../components/common/Badge'
import {
  postSensorIngest,
  getHardwarePorts,
  getHardwareStatus,
  connectHardware,
  disconnectHardware,
  sendHardwareCommand,
  sendHeartbeat,
  sendIRReading,
  sendSirenInference,
  sendTrafficState,
} from '../services/api'
import {
  CheckCircle2,
  Send,
  RefreshCw,
  Usb,
  Power,
  Zap,
  Activity,
  Layers,
  Radio,
  Volume2,
} from 'lucide-react'

function HealthBar({ value, max = 100 }: { value: number; max?: number }) {
  const pct = Math.round((value / max) * 100)
  const color = pct > 80 ? '#EF4444' : pct > 60 ? '#F59E0B' : '#22C55E'
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
      <div
        className="h-full rounded-full transition-all duration-700"
        style={{ width: `${pct}%`, background: color }}
      />
    </div>
  )
}

function getSensorTone(value: string): 'green' | 'orange' | 'red' | 'white' {
  const v = value.toLowerCase()
  if (v.includes('disconnect') || v.includes('offline') || v.includes('error'))
    return 'orange'
  if (
    v.includes('standby') ||
    v.includes('simulation') ||
    v.includes('lane clear') ||
    v.includes('waiting')
  )
    return 'white'
  if (
    v.includes('online') ||
    v.includes('connected') ||
    v.includes('verified') ||
    v.includes('live')
  )
    return 'green'
  return 'white'
}

type PortInfo = {
  port: string
  description: string
  hwid: string
  is_esp32_candidate: boolean
}

export function Sensors() {
  const { systemHealth, sensors } = useTrafficData()
  const [ingestStatus, setIngestStatus] = useState<string | null>(null)
  const [isSending, setIsSending] = useState(false)

  // Hardware State
  const [ports, setPorts] = useState<PortInfo[]>([])
  const [selectedPort, setSelectedPort] = useState<string>('')
  const [hwStatus, setHwStatus] = useState<{
    connected: boolean
    port: string
    baudrate: number
    messages_count: number
    bytes_received: number
    last_ir_detected: boolean
    last_sound_level: number
    mode: string
  } | null>(null)
  const [isConnecting, setIsConnecting] = useState(false)
  const [isScanning, setIsScanning] = useState(false)
  const [commandFeedback, setCommandFeedback] = useState<string | null>(null)

  // Refresh ports & status
  const refreshHardware = async () => {
    setIsScanning(true)
    try {
      const pData = await getHardwarePorts()
      setPorts(pData.ports || [])
      if (pData.recommended_port && !selectedPort) {
        setSelectedPort(pData.recommended_port)
      } else if (pData.ports?.length > 0 && !selectedPort) {
        setSelectedPort(pData.ports[0].port)
      }

      const sData = await getHardwareStatus()
      setHwStatus(sData)
    } catch {
      // Backend offline or unreachable
    } finally {
      setIsScanning(false)
    }
  }

  useEffect(() => {
    refreshHardware()
    const interval = setInterval(async () => {
      try {
        const sData = await getHardwareStatus()
        setHwStatus(sData)
      } catch {
        /* noop */
      }
    }, 2000)
    return () => clearInterval(interval)
  }, [])

  const handleConnect = async () => {
    setIsConnecting(true)
    setCommandFeedback(null)
    try {
      const res = await connectHardware(selectedPort || undefined, 115200)
      setCommandFeedback(`Connected to ESP32 on ${res.port} @ 115200 baud!`)
      refreshHardware()
    } catch (e: any) {
      setCommandFeedback(
        e.response?.data?.detail ||
          'Failed to connect. Ensure ESP32 is plugged in and Serial Monitor is closed in Arduino IDE.'
      )
    } finally {
      setIsConnecting(false)
    }
  }

  const handleDisconnect = async () => {
    try {
      await disconnectHardware()
      setCommandFeedback('Disconnected from ESP32.')
      refreshHardware()
    } catch {
      setCommandFeedback('Disconnect failed.')
    }
  }

  const handleSendCommand = async (cmd: string, label: string) => {
    try {
      await sendHardwareCommand(cmd)
      setCommandFeedback(`Sent command to ESP32: ${label} (${cmd})`)
    } catch (e: any) {
      setCommandFeedback(
        e.response?.data?.detail || 'Command failed — Hardware not connected.'
      )
    }
  }

  const handleSendHeartbeat = async (deviceId: string) => {
    try {
      await sendHeartbeat({ deviceId, status: 'CONNECTED', telemetry: { uptime: '1h 24m' } })
      setCommandFeedback(`Sent heartbeat for ${deviceId} -> Status is now CONNECTED (15s TTL)`)
    } catch {
      setCommandFeedback(`Failed to send heartbeat for ${deviceId}`)
    }
  }

  const handleSendIRTrigger = async (vehiclePresent: boolean) => {
    try {
      await sendIRReading({ junctionId: 'J1', vehiclePresent, lane: 'North MG Road' })
      setCommandFeedback(`IR Gantry reading sent: ${vehiclePresent ? 'VEHICLE PRESENT' : 'LANE CLEAR'}`)
    } catch {
      setCommandFeedback('Failed to send IR sensor reading')
    }
  }

  const handleSendSirenTrigger = async (sirenDetected: boolean) => {
    try {
      await sendSirenInference({
        junctionId: 'J1',
        sirenDetected,
        classification: sirenDetected ? 'Ambulance Siren (Indian Standard)' : 'Ambient Traffic',
        confidence: sirenDetected ? 98.4 : 12.0,
        direction: sirenDetected ? 'North-East' : '—',
        angle: sirenDetected ? 42.0 : 0.0,
      })
      setCommandFeedback(`2D Audio CNN inference sent: ${sirenDetected ? 'SIREN DETECTED (98.4%)' : 'NO SIREN'}`)
    } catch {
      setCommandFeedback('Failed to send siren inference')
    }
  }

  const handleSendSignalUpdate = async (signal: string) => {
    try {
      await sendTrafficState({ junctionId: 'J1', signal, direction: 'North' })
      setCommandFeedback(`Physical signal state updated: J1 -> ${signal}`)
    } catch {
      setCommandFeedback('Failed to update traffic signal state')
    }
  }

  const handleSimulateHardwareIngest = async () => {
    setIsSending(true)
    setIngestStatus(null)
    try {
      await postSensorIngest({
        junction_id: 'J1',
        approach: 'North (MG Road)',
        ir_presence: true,
        siren_detected: true,
        confidence: 99.0,
      })
      setIngestStatus(
        'Test hardware pulse sent to backend (:8000/sensors/ingest). 2D CNN pre-emption triggered!'
      )
    } catch {
      setIngestStatus('Ingest error — check if backend is running.')
    } finally {
      setIsSending(false)
    }
  }

  const isHwConnected = hwStatus?.connected ?? false

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#F8FAFC]">
            Hardware Interface & Sensor Telemetry
          </h2>
          <p className="text-xs text-slate-400">
            ESP32 Microcontroller Serial Bridge, Hardware Heartbeats & Live Ingest APIs
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={refreshHardware}
            disabled={isScanning}
            className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-bold text-slate-200 transition hover:bg-slate-700 disabled:opacity-50"
          >
            <RefreshCw size={13} className={isScanning ? 'animate-spin' : ''} />
            <span>Scan Ports</span>
          </button>

          <button
            onClick={handleSimulateHardwareIngest}
            disabled={isSending}
            className="flex items-center gap-2 rounded-lg border border-blue-500/50 bg-blue-600/80 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-blue-500 disabled:opacity-60"
          >
            <Send size={14} />
            {isSending ? 'Sending Pulse…' : 'Send Test ESP32 Pulse'}
          </button>
        </div>
      </div>

      {/* Feedback Alerts */}
      {commandFeedback && (
        <div className="flex items-center gap-2 rounded-lg border border-blue-500/40 bg-blue-950/60 px-4 py-2.5 text-xs text-blue-200">
          <Activity size={16} className="shrink-0 text-blue-400" />
          <span>{commandFeedback}</span>
        </div>
      )}

      {ingestStatus && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-950/60 px-4 py-2.5 text-xs text-emerald-200">
          <CheckCircle2 size={16} className="shrink-0 text-emerald-400" />
          <span>{ingestStatus}</span>
        </div>
      )}

      {/* ─── NEW: Real Hardware Heartbeat & Ingest Testing Bar ────────────────── */}
      <Panel title="Live Mode Hardware REST Ingestion Controls" eyebrow="HTTP /api/devices & /api/sensors Testing">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 text-xs">
          <div className="rounded-xl border border-slate-700/60 bg-slate-900/60 p-3 space-y-2">
            <div className="flex items-center gap-1.5 font-bold text-slate-300">
              <Radio size={14} className="text-emerald-400" />
              <span>ESP32 Heartbeat</span>
            </div>
            <p className="text-[11px] text-slate-500">Post heartbeat to keep node alive for 15s</p>
            <button
              onClick={() => handleSendHeartbeat('ESP32-JUNCTION-01')}
              className="w-full rounded-lg border border-emerald-500/40 bg-emerald-500/10 py-1.5 font-bold text-emerald-300 hover:bg-emerald-500/20"
            >
              Pulse ESP32 Heartbeat
            </button>
          </div>

          <div className="rounded-xl border border-slate-700/60 bg-slate-900/60 p-3 space-y-2">
            <div className="flex items-center gap-1.5 font-bold text-slate-300">
              <Zap size={14} className="text-rose-400" />
              <span>IR Beam Sensor</span>
            </div>
            <p className="text-[11px] text-slate-500">Simulate vehicle break-beam event</p>
            <div className="flex gap-1.5">
              <button
                onClick={() => handleSendIRTrigger(true)}
                className="flex-1 rounded-lg border border-rose-500/40 bg-rose-500/10 py-1.5 font-bold text-rose-300 hover:bg-rose-500/20"
              >
                Trigger Break
              </button>
              <button
                onClick={() => handleSendIRTrigger(false)}
                className="flex-1 rounded-lg border border-slate-700 bg-slate-800 py-1.5 font-bold text-slate-400 hover:bg-slate-700"
              >
                Clear
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-slate-700/60 bg-slate-900/60 p-3 space-y-2">
            <div className="flex items-center gap-1.5 font-bold text-slate-300">
              <Volume2 size={14} className="text-amber-400" />
              <span>Acoustic 2D CNN</span>
            </div>
            <p className="text-[11px] text-slate-500">Post siren audio classification</p>
            <div className="flex gap-1.5">
              <button
                onClick={() => handleSendSirenTrigger(true)}
                className="flex-1 rounded-lg border border-amber-500/40 bg-amber-500/10 py-1.5 font-bold text-amber-300 hover:bg-amber-500/20"
              >
                Siren (98%)
              </button>
              <button
                onClick={() => handleSendSirenTrigger(false)}
                className="flex-1 rounded-lg border border-slate-700 bg-slate-800 py-1.5 font-bold text-slate-400 hover:bg-slate-700"
              >
                Mute
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-slate-700/60 bg-slate-900/60 p-3 space-y-2">
            <div className="flex items-center gap-1.5 font-bold text-slate-300">
              <Activity size={14} className="text-blue-400" />
              <span>Traffic Controller</span>
            </div>
            <p className="text-[11px] text-slate-500">Post relay phase transition</p>
            <div className="flex gap-1.5">
              <button
                onClick={() => handleSendSignalUpdate('GREEN')}
                className="flex-1 rounded-lg border border-emerald-500/40 bg-emerald-500/10 py-1.5 font-bold text-emerald-300 hover:bg-emerald-500/20"
              >
                GREEN
              </button>
              <button
                onClick={() => handleSendSignalUpdate('RED')}
                className="flex-1 rounded-lg border border-rose-500/40 bg-rose-500/10 py-1.5 font-bold text-rose-300 hover:bg-rose-500/20"
              >
                RED
              </button>
            </div>
          </div>
        </div>
      </Panel>

      {/* ─── NEW: ESP32 Hardware Connection Hub ────────────────────────────── */}
      <Panel title="ESP32 Physical Hardware Bridge" eyebrow="Serial COM Port Interface">
        <div className="grid gap-6 md:grid-cols-3">
          {/* Col 1: Connection Controls */}
          <div className="space-y-4 rounded-xl border border-slate-700/60 bg-slate-900/60 p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Usb size={18} className="text-emerald-400" />
                <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
                  COM Port Selector
                </span>
              </div>
              <Badge tone={isHwConnected ? 'green' : 'orange'}>
                {isHwConnected ? 'ESP32 CONNECTED' : 'DISCONNECTED'}
              </Badge>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-400">
                Available Serial Ports
              </label>
              {ports.length > 0 ? (
                <select
                  value={selectedPort}
                  onChange={(e) => setSelectedPort(e.target.value)}
                  disabled={isHwConnected}
                  className="h-10 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 text-xs text-white outline-none focus:border-emerald-500 disabled:opacity-60"
                >
                  {ports.map((p) => (
                    <option key={p.port} value={p.port}>
                      {p.port} — {p.description}{' '}
                      {p.is_esp32_candidate ? '(ESP32)' : ''}
                    </option>
                  ))}
                </select>
              ) : (
                <div className="rounded-lg border border-slate-800 bg-slate-950 p-2.5 text-center text-xs text-slate-400">
                  No COM ports found. Plug in ESP32 via USB.
                </div>
              )}
            </div>

            <div className="flex gap-2 pt-1">
              {!isHwConnected ? (
                <button
                  onClick={handleConnect}
                  disabled={isConnecting || ports.length === 0}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-emerald-500 py-2.5 text-xs font-bold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400 disabled:opacity-50"
                >
                  <Power size={14} />
                  <span>{isConnecting ? 'Connecting…' : 'Connect ESP32'}</span>
                </button>
              ) : (
                <button
                  onClick={handleDisconnect}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-rose-500/50 bg-rose-600/80 py-2.5 text-xs font-bold text-white shadow-lg shadow-rose-500/20 transition hover:bg-rose-500"
                >
                  <Power size={14} />
                  <span>Disconnect</span>
                </button>
              )}
            </div>
          </div>

          {/* Col 2: Live Hardware Telemetry Stream */}
          <div className="space-y-3 rounded-xl border border-slate-700/60 bg-slate-900/60 p-4">
            <div className="flex items-center gap-2">
              <Activity size={18} className="text-blue-400" />
              <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
                Live Sensor Ingest
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-2.5">
                <span className="block text-[11px] text-slate-400">Active Port</span>
                <span className="font-mono font-bold text-slate-200">
                  {hwStatus?.port || 'None'}
                </span>
              </div>
              <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-2.5">
                <span className="block text-[11px] text-slate-400">Baud Rate</span>
                <span className="font-mono font-bold text-slate-200">
                  {hwStatus?.baudrate || 115200}
                </span>
              </div>
              <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-2.5">
                <span className="block text-[11px] text-slate-400">Packets Ingested</span>
                <span className="font-mono font-bold text-emerald-400">
                  {hwStatus?.messages_count || 0}
                </span>
              </div>
              <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-2.5">
                <span className="block text-[11px] text-slate-400">IR Gantry State</span>
                <span
                  className={`font-mono font-bold ${
                    hwStatus?.last_ir_detected
                      ? 'text-rose-400'
                      : 'text-slate-400'
                  }`}
                >
                  {hwStatus?.last_ir_detected ? 'DETECTED' : 'CLEAR'}
                </span>
              </div>
            </div>

            <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-2 text-[11px] text-slate-400">
              <span className="font-semibold text-slate-300">Operational Mode: </span>
              <span>{hwStatus?.mode || 'Virtual Ingest Active'}</span>
            </div>
          </div>

          {/* Col 3: Two-Way Hardware Command Feedback */}
          <div className="space-y-3 rounded-xl border border-slate-700/60 bg-slate-900/60 p-4">
            <div className="flex items-center gap-2">
              <Zap size={18} className="text-amber-400" />
              <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
                Direct LED Hardware Control
              </span>
            </div>
            <p className="text-[11px] text-slate-400">
              Send manual override commands directly to ESP32 physical LEDs (GPIO
              25, 26, 33):
            </p>

            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => handleSendCommand('CMD:GREEN', 'Force GREEN LED')}
                className="rounded-lg border border-emerald-500/50 bg-emerald-500/20 py-2 text-xs font-bold text-emerald-300 transition hover:bg-emerald-500/30"
              >
                Force GREEN LED
              </button>
              <button
                onClick={() => handleSendCommand('CMD:RED', 'Force RED LED')}
                className="rounded-lg border border-rose-500/50 bg-rose-500/20 py-2 text-xs font-bold text-rose-300 transition hover:bg-rose-500/30"
              >
                Force RED LED
              </button>
              <button
                onClick={() =>
                  handleSendCommand('CMD:YELLOW', 'Force YELLOW LED')
                }
                className="rounded-lg border border-amber-500/50 bg-amber-500/20 py-2 text-xs font-bold text-amber-300 transition hover:bg-amber-500/30"
              >
                Force YELLOW
              </button>
              <button
                onClick={() =>
                  handleSendCommand('CMD:RESET', 'Resume Normal Cycle')
                }
                className="rounded-lg border border-slate-700 bg-slate-800 py-2 text-xs font-bold text-slate-300 transition hover:bg-slate-700"
              >
                Resume Normal
              </button>
            </div>
          </div>
        </div>
      </Panel>

      {/* Sensor Status Grid & Pinout */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Hardware Sensors Status */}
        <Panel title="Sensor Array Health" eyebrow="Field Transceivers">
          <div className="grid grid-cols-2 gap-4">
            {[
              {
                emoji: '🎙',
                label: 'Acoustic Microphones',
                value: isHwConnected
                  ? 'I2S Stream Active'
                  : sensors.microphones,
                sub: '4-MEMS / I2S array',
              },
              {
                emoji: '🔴',
                label: 'IR Presence Sensors',
                value: isHwConnected
                  ? hwStatus?.last_ir_detected
                    ? 'Vehicle Detected'
                    : 'Lane Clear'
                  : sensors.ir,
                sub: 'GPIO 27 input gantry',
              },
              {
                emoji: '📡',
                label: 'ESP32 Microcontroller',
                value: isHwConnected
                  ? `Connected (${hwStatus?.port})`
                  : 'Disconnected',
                sub: 'GPIO edge controller',
              },
              {
                emoji: '💻',
                label: '2D Audio CNN Engine',
                value: sensors.laptop,
                sub: 'Log-Mel Spectrogram server',
              },
            ].map((s) => (
              <div
                key={s.label}
                className="rounded-xl border border-slate-700/60 bg-slate-900/60 p-4"
              >
                <span className="text-2xl">{s.emoji}</span>
                <p className="mt-2 text-sm font-semibold text-white">{s.label}</p>
                <p className="mb-2 text-xs text-slate-500">{s.sub}</p>
                <Badge tone={getSensorTone(s.value)}>{s.value}</Badge>
              </div>
            ))}
          </div>

          <div className="mt-4 rounded-xl border border-blue-500/30 bg-blue-950/20 p-3.5 text-xs text-blue-200">
            <div className="mb-1 flex items-center gap-2 font-bold">
              <Layers size={15} className="shrink-0 text-blue-400" />
              <span>ESP32 Hardware Pinout Reference</span>
            </div>
            <div className="grid grid-cols-2 gap-2 pt-1 font-mono text-[11px] text-slate-300">
              <div>
                • <strong className="text-white">IR Sensor OUT:</strong> GPIO 27
              </div>
              <div>
                • <strong className="text-white">Red LED:</strong> GPIO 25
              </div>
              <div>
                • <strong className="text-white">I2S Mic SD:</strong> GPIO 32
              </div>
              <div>
                • <strong className="text-white">Yellow LED:</strong> GPIO 26
              </div>
              <div>
                • <strong className="text-white">I2S Mic WS:</strong> GPIO 14
              </div>
              <div>
                • <strong className="text-white">Green LED:</strong> GPIO 33
              </div>
            </div>
          </div>
        </Panel>

        {/* System Resources Telemetry */}
        <Panel title="System Resources" eyebrow="Live Telemetry">
          <div className="space-y-4">
            {[
              { label: 'CPU Usage', value: systemHealth.cpu, unit: '%' },
              { label: 'RAM Usage', value: systemHealth.ram, unit: '%' },
              {
                label: 'System Temperature',
                value: systemHealth.temperature,
                unit: '°C',
                max: 100,
              },
            ].map((item) => (
              <div key={item.label}>
                <div className="mb-1.5 flex justify-between text-sm">
                  <span className="text-slate-400">{item.label}</span>
                  <span className="font-mono font-bold text-slate-200">
                    {item.value}
                    {item.unit}
                  </span>
                </div>
                <HealthBar value={item.value} max={item.max} />
              </div>
            ))}

            <div className="mt-4 grid grid-cols-3 gap-2">
              {[
                { label: 'Network Link', value: systemHealth.network },
                {
                  label: 'Serial Bridge',
                  value: isHwConnected ? 'Active' : 'Standby',
                },
                { label: 'REST & WS API', value: systemHealth.api },
              ].map((item) => (
                <div
                  key={item.label}
                  className="rounded-lg border border-slate-700/50 bg-slate-800/30 p-3 text-center"
                >
                  <p className="mb-1 text-xs text-slate-500">{item.label}</p>
                  <Badge tone={item.value === 'Active' || item.value === 'Good' || item.value === 'Healthy' ? 'green' : 'white'}>
                    {item.value}
                  </Badge>
                </div>
              ))}
            </div>
          </div>
        </Panel>
      </div>
    </div>
  )
}
