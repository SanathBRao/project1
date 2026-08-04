import { useState } from 'react'
import { useTrafficData } from '../../context/TrafficDataContext'
import { Panel } from '../common/Panel'
import { Badge } from '../common/Badge'
import type { Junction } from '../../services/mockTrafficData'

const stateStyle: Record<Junction['state'], { dot: string; badge: string; ring: string }> = {
  GREEN:  { dot: 'bg-[#22C55E]', badge: 'green',  ring: 'ring-[#22C55E]/40' },
  RED:    { dot: 'bg-[#EF4444]', badge: 'red',    ring: 'ring-[#EF4444]/40' },
  ORANGE: { dot: 'bg-[#F59E0B]', badge: 'orange', ring: 'ring-[#F59E0B]/40' },
}

export function TrafficSignalPanel() {
  const { junctions } = useTrafficData()
  const [selected, setSelected] = useState<Junction | null>(null)

  return (
    <Panel title="Traffic Signals" eyebrow="Junction Control">
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
        {junctions.map((j) => {
          const s = stateStyle[j.state]
          const active = selected?.id === j.id
          return (
            <button key={j.id} onClick={() => setSelected(active ? null : j)}
              className={`flex flex-col items-center gap-1.5 rounded-lg border p-3 transition hover:bg-slate-800/60
                ${active ? `ring-2 ${s.ring} border-transparent bg-slate-800/70` : 'border-slate-700/50 bg-slate-800/30'}`}>
              <span className={`h-4 w-4 rounded-full ${s.dot} ${active ? 'animate-pulse' : ''}`} />
              <span className="text-xs font-bold text-slate-200">{j.id}</span>
              <span className={`text-[10px] font-semibold ${j.state === 'GREEN' ? 'text-[#86EFAC]' : j.state === 'RED' ? 'text-[#FCA5A5]' : 'text-[#FCD34D]'}`}>{j.state}</span>
            </button>
          )
        })}
      </div>

      {selected && (
        <div className="mt-3 rounded-lg border border-slate-700/60 bg-slate-900/60 p-4">
          <div className="mb-3 flex items-center justify-between">
            <p className="font-semibold text-white">{selected.name}</p>
            <Badge tone={stateStyle[selected.state].badge as 'green' | 'red' | 'orange'}>{selected.state}</Badge>
          </div>
          <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
            <div><span className="text-slate-400">Timing:</span> <span className="text-white font-medium">{selected.timing}</span></div>
            <div><span className="text-slate-400">Queue:</span> <span className="text-white font-medium">{selected.queue} vehicles</span></div>
            <div><span className="text-slate-400">Sensor:</span> <span className="text-white font-medium">{selected.sensorStatus}</span></div>
            <div><span className="text-slate-400">Last emergency:</span> <span className="text-white font-medium">{selected.lastEmergency}</span></div>
            <div><span className="text-slate-400">Density:</span> <span className="text-white font-medium">{selected.density}%</span></div>
          </div>
        </div>
      )}
    </Panel>
  )
}
