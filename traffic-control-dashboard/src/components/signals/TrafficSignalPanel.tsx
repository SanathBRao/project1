import { useState } from 'react'
import { useTrafficData } from '../../context/TrafficDataContext'
import { Panel } from '../common/Panel'
import { Badge } from '../common/Badge'
import type { Junction } from '../../services/mockTrafficData'

const stateStyle: Record<Junction['state'], { dot: string; badge: 'green' | 'red' | 'orange' | 'white'; ring: string; text: string }> = {
  GREEN:  { dot: 'bg-emerald-500', badge: 'green',  ring: 'ring-emerald-500/40', text: 'text-emerald-300' },
  RED:    { dot: 'bg-rose-500',    badge: 'red',    ring: 'ring-rose-500/40',    text: 'text-rose-300' },
  ORANGE: { dot: 'bg-amber-500',  badge: 'orange', ring: 'ring-amber-500/40',   text: 'text-amber-300' },
  '—':    { dot: 'bg-slate-600',   badge: 'white',  ring: 'ring-slate-700/40',   text: 'text-slate-500' },
}

export function TrafficSignalPanel() {
  const { junctions, mode, systemStatus } = useTrafficData()
  const [selected, setSelected] = useState<Junction | null>(null)
  const isControllerOnline = Boolean(systemStatus?.devices?.traffic_controller?.is_active || mode === 'demo')

  return (
    <Panel
      title="Traffic Signal Controllers & Pre-emption"
      eyebrow={mode === 'demo' ? 'DEMO SIMULATION' : isControllerOnline ? 'ESP32 CONTROLLER ONLINE' : 'TRAFFIC CONTROLLER OFFLINE'}
    >
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-3">
        {junctions.map((j) => {
          const s = stateStyle[j.state] || stateStyle['—']
          const active = selected?.id === j.id
          const isOff = j.state === '—' || !isControllerOnline

          return (
            <button
              key={j.id}
              onClick={() => setSelected(active ? null : j)}
              className={`flex flex-col items-center gap-1.5 rounded-xl border p-3 transition ${
                active
                  ? `ring-2 ${s.ring} border-transparent bg-slate-800/90`
                  : 'border-slate-800 bg-slate-900/60 hover:bg-slate-800/40'
              }`}
            >
              <span className={`h-3.5 w-3.5 rounded-full ${s.dot} ${active && !isOff ? 'animate-pulse' : ''}`} />
              <span className="text-xs font-bold text-slate-200">{j.name.split(' - ')[1] || j.id}</span>
              <span className={`text-[10px] font-bold ${s.text}`}>
                {isOff ? 'OFFLINE' : j.state}
              </span>
            </button>
          )
        })}
      </div>

      {selected ? (
        <div className="mt-3 rounded-xl border border-slate-800 bg-slate-900/80 p-3.5 text-xs">
          <div className="mb-2.5 flex items-center justify-between">
            <p className="font-bold text-white">{selected.name}</p>
            <Badge tone={(stateStyle[selected.state] || stateStyle['—']).badge}>
              {selected.state === '—' ? 'OFFLINE' : selected.state}
            </Badge>
          </div>
          <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-slate-300">
            <div>
              <span className="text-slate-400">Timing Cycle:</span>{' '}
              <span className="text-white font-mono">{isControllerOnline ? selected.timing : '—'}</span>
            </div>
            <div>
              <span className="text-slate-400">Queue Count:</span>{' '}
              <span className="text-white font-mono">{isControllerOnline && selected.queue ? `${selected.queue} veh` : '—'}</span>
            </div>
            <div>
              <span className="text-slate-400">Hardware Link:</span>{' '}
              <span className={`font-semibold ${isControllerOnline ? 'text-emerald-400' : 'text-slate-500'}`}>
                {isControllerOnline ? selected.sensorStatus : 'No Heartbeat'}
              </span>
            </div>
            <div>
              <span className="text-slate-400">Traffic Density:</span>{' '}
              <span className="text-white font-mono">{isControllerOnline && selected.density ? `${selected.density}%` : '—'}</span>
            </div>
          </div>
        </div>
      ) : (
        <div className="mt-2 text-center text-[11px] text-slate-500">
          {!isControllerOnline && 'Traffic signal controllers are offline. Waiting for ESP32 serial / MQTT connection.'}
        </div>
      )}
    </Panel>
  )
}
