import { useTrafficData } from '../../context/TrafficDataContext'
import { Panel } from '../common/Panel'
import { Badge } from '../common/Badge'

export function SystemHealthPanel() {
  const { systemStatus, mode, isHardwareConnected } = useTrafficData()

  const devices = [
    {
      key: 'esp32',
      label: 'ESP32 Microcontroller',
      icon: '📡',
      item: systemStatus?.devices?.esp32,
      fallback: 'DISCONNECTED',
    },
    {
      key: 'ir_sensor',
      label: 'IR Vehicle Gantry Sensor',
      icon: '🔴',
      item: systemStatus?.devices?.ir_sensor,
      fallback: 'NO DATA',
    },
    {
      key: 'acoustic_ai',
      label: '4-MEMS Acoustic AI (2D CNN)',
      icon: '🎙',
      item: systemStatus?.devices?.acoustic_ai,
      fallback: 'NO DATA',
    },
    {
      key: 'camera',
      label: 'Junction Traffic Camera',
      icon: '📷',
      item: systemStatus?.devices?.camera,
      fallback: 'DISCONNECTED',
    },
    {
      key: 'yolo',
      label: 'YOLO Vision Inference Engine',
      icon: '🧠',
      item: systemStatus?.devices?.yolo,
      fallback: 'NOT AVAILABLE',
    },
    {
      key: 'traffic_controller',
      label: 'Traffic Signal Controller (Relays)',
      icon: '🚦',
      item: systemStatus?.devices?.traffic_controller,
      fallback: 'DISCONNECTED',
    },
  ]

  return (
    <Panel
      title="Hardware & AI Subsystem Connectivity"
      eyebrow={mode === 'demo' ? 'DEMO SIMULATION' : isHardwareConnected ? 'HEARTBEAT MATRIX ACTIVE' : 'NO LIVE HARDWARE CONNECTION'}
    >
      <div className="space-y-2.5 text-xs">
        {devices.map((dev) => {
          const status = mode === 'demo' 
            ? 'CONNECTED' 
            : (dev.item?.status || dev.fallback)
          const isOnline = status === 'CONNECTED'
          const lastSeenSec = dev.item?.last_seen_seconds_ago

          return (
            <div
              key={dev.key}
              className={`flex items-center justify-between rounded-xl border p-2.5 transition ${
                isOnline
                  ? 'border-emerald-500/40 bg-emerald-500/10'
                  : 'border-slate-800 bg-slate-900/60'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="text-sm">{dev.icon}</span>
                <div className="min-w-0">
                  <p className="font-bold text-slate-200 truncate text-[11px]">{dev.label}</p>
                  <p className="text-[10px] text-slate-500 font-mono">
                    {mode === 'demo'
                      ? 'Simulated Node'
                      : lastSeenSec !== undefined && lastSeenSec !== null
                      ? `Last seen: ${lastSeenSec}s ago`
                      : 'No heartbeat received'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <span
                  className={`h-2 w-2 rounded-full ${
                    isOnline ? 'bg-emerald-400 animate-pulse' : 'bg-slate-600'
                  }`}
                />
                <Badge tone={isOnline ? 'green' : 'white'} className="text-[9px] font-bold">
                  {status}
                </Badge>
              </div>
            </div>
          )
        })}
      </div>

      <div className="mt-4 border-t border-slate-800 pt-3 text-[11px] text-slate-400 flex items-center justify-between">
        <span>Heartbeat Timeout: 15s</span>
        <span className="font-mono text-emerald-400">
          {mode === 'demo' ? '6/6 Simulated' : `${systemStatus?.active_devices_count || 0}/6 Hardware Active`}
        </span>
      </div>
    </Panel>
  )
}
