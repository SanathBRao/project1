import { useTrafficData } from '../context/TrafficDataContext'
import { Panel } from '../components/common/Panel'
import { Badge } from '../components/common/Badge'

function HealthBar({ value, max = 100 }: { value: number; max?: number }) {
  const pct = Math.round((value / max) * 100)
  const color = pct > 80 ? '#EF4444' : pct > 60 ? '#F59E0B' : '#22C55E'
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
      <div className="h-full rounded-full transition-all duration-700" style={{ width: `${pct}%`, background: color }} />
    </div>
  )
}

export function Sensors() {
  const { systemHealth, sensors } = useTrafficData()

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold text-[#F8FAFC]">Sensors & System Health</h2>
      <div className="grid gap-4 lg:grid-cols-2">
        {/* Hardware sensors */}
        <Panel title="Hardware Sensors" eyebrow="Physical Devices">
          <div className="grid grid-cols-2 gap-4">
            {[
              { emoji: '🎙', label: 'Microphones', value: sensors.microphones, sub: 'Acoustic array' },
              { emoji: '🔴', label: 'IR Sensors', value: sensors.ir, sub: 'Lane verification' },
              { emoji: '📡', label: 'ESP32', value: sensors.esp32, sub: 'Edge controller' },
              { emoji: '🍓', label: 'Raspberry Pi', value: sensors.raspberryPi, sub: 'AI processor' },
            ].map((s) => (
              <div key={s.label} className="rounded-xl border border-[#22C55E]/20 bg-[#22C55E]/6 p-4">
                <span className="text-2xl">{s.emoji}</span>
                <p className="mt-2 text-sm font-semibold text-white">{s.label}</p>
                <p className="text-xs text-slate-500 mb-2">{s.sub}</p>
                <Badge tone="green">{s.value}</Badge>
              </div>
            ))}
          </div>
        </Panel>

        {/* System resources */}
        <Panel title="System Resources" eyebrow="Live Telemetry">
          <div className="space-y-4">
            {[
              { label: 'CPU Usage', value: systemHealth.cpu, unit: '%' },
              { label: 'RAM Usage', value: systemHealth.ram, unit: '%' },
              { label: 'Temperature', value: systemHealth.temperature, unit: '°C', max: 100 },
            ].map((item) => (
              <div key={item.label}>
                <div className="mb-1.5 flex justify-between text-sm">
                  <span className="text-slate-400">{item.label}</span>
                  <span className="font-mono font-bold text-slate-200">{item.value}{item.unit}</span>
                </div>
                <HealthBar value={item.value} max={item.max} />
              </div>
            ))}

            <div className="mt-4 grid grid-cols-3 gap-2">
              {[
                { label: 'Network', value: systemHealth.network },
                { label: 'MQTT', value: systemHealth.mqtt },
                { label: 'API', value: systemHealth.api },
              ].map((item) => (
                <div key={item.label} className="rounded-lg border border-slate-700/50 bg-slate-800/30 p-3 text-center">
                  <p className="text-xs text-slate-500 mb-1">{item.label}</p>
                  <Badge tone="green">{item.value}</Badge>
                </div>
              ))}
            </div>
          </div>
        </Panel>
      </div>
    </div>
  )
}
