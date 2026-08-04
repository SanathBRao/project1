import { useTrafficData } from '../../context/TrafficDataContext'
import { Panel } from '../common/Panel'
import { Badge } from '../common/Badge'

function HealthBar({ value, max = 100 }: { value: number; max?: number }) {
  const pct = Math.round((value / max) * 100)
  const color = pct > 80 ? '#EF4444' : pct > 60 ? '#F59E0B' : '#22C55E'
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
      <div className="h-full rounded-full transition-all duration-700" style={{ width: `${pct}%`, background: color }} />
    </div>
  )
}

const statusTone = (s: string): 'green' | 'red' | 'orange' =>
  s === 'Good' || s === 'Connected' || s === 'Healthy' ? 'green' : s === 'Degraded' ? 'orange' : 'red'

export function SystemHealthPanel() {
  const { systemHealth, sensors } = useTrafficData()

  return (
    <Panel title="System Health" eyebrow="Live Telemetry">
      {/* CPU / RAM / Temp */}
      <div className="mb-4 space-y-3">
        {[
          { label: 'CPU', value: systemHealth.cpu, unit: '%' },
          { label: 'RAM', value: systemHealth.ram, unit: '%' },
          { label: 'Temperature', value: systemHealth.temperature, unit: '°C', max: 100 },
        ].map((item) => (
          <div key={item.label}>
            <div className="mb-1 flex justify-between text-xs">
              <span className="text-slate-400">{item.label}</span>
              <span className="font-mono font-semibold text-slate-200">{item.value}{item.unit}</span>
            </div>
            <HealthBar value={item.value} max={item.max} />
          </div>
        ))}
      </div>

      {/* Network / MQTT / API */}
      <div className="mb-4 grid grid-cols-3 gap-2">
        {[
          { label: 'Network', value: systemHealth.network },
          { label: 'MQTT', value: systemHealth.mqtt },
          { label: 'API', value: systemHealth.api },
        ].map((item) => (
          <div key={item.label} className="rounded-lg border border-slate-700/50 bg-slate-800/30 p-2 text-center">
            <p className="text-[10px] text-slate-500">{item.label}</p>
            <Badge tone={statusTone(item.value)} className="mt-1 text-[10px]">{item.value}</Badge>
          </div>
        ))}
      </div>

      {/* Sensor health */}
      <div className="border-t border-slate-700/50 pt-3">
        <p className="mb-2 text-xs font-semibold uppercase text-slate-400">Sensor Status</p>
        <div className="space-y-2">
          {[
            { label: '🎙 Microphones', value: sensors.microphones },
            { label: '🔴 IR Sensors', value: sensors.ir },
            { label: '📡 ESP32', value: sensors.esp32 },
            { label: '🍓 Raspberry Pi', value: sensors.raspberryPi },
          ].map((s) => (
            <div key={s.label} className="flex items-center justify-between text-sm">
              <span className="text-slate-400">{s.label}</span>
              <Badge tone={s.value.includes('Online') || s.value === 'Connected' ? 'green' : 'red'}>{s.value}</Badge>
            </div>
          ))}
        </div>
      </div>
    </Panel>
  )
}
