import { useState } from 'react'
import { useTrafficData } from '../context/TrafficDataContext'
import { Badge } from '../components/common/Badge'
import { Panel } from '../components/common/Panel'
import type { Junction } from '../services/mockTrafficData'

const stateColor: Record<Junction['state'], { dot: string; ring: string; badge: 'green' | 'red' | 'orange' }> = {
  GREEN:  { dot: 'bg-[#22C55E]', ring: 'ring-[#22C55E]/40 border-[#22C55E]/30', badge: 'green' },
  RED:    { dot: 'bg-[#EF4444]', ring: 'ring-[#EF4444]/40 border-[#EF4444]/30', badge: 'red' },
  ORANGE: { dot: 'bg-[#F59E0B]', ring: 'ring-[#F59E0B]/40 border-[#F59E0B]/30', badge: 'orange' },
}

export function Signals() {
  const { junctions } = useTrafficData()
  const [selected, setSelected] = useState<Junction | null>(null)

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold text-[#F8FAFC]">Traffic Signals</h2>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {junctions.map((j) => {
          const s = stateColor[j.state]
          const active = selected?.id === j.id
          return (
            <button key={j.id} onClick={() => setSelected(active ? null : j)}
              className={`text-left rounded-xl border p-5 transition-all hover:-translate-y-0.5 bg-[#1E293B]/90
                ${active ? `ring-2 ${s.ring} shadow-xl` : 'border-slate-700/50 hover:border-slate-600'}`}>
              <div className="mb-3 flex items-center justify-between">
                <span className="font-bold text-lg text-white">{j.name}</span>
                <Badge tone={s.badge}>{j.state}</Badge>
              </div>
              <div className="flex items-center gap-3 mb-3">
                <span className={`h-5 w-5 rounded-full ${s.dot} ${active ? 'animate-pulse' : ''}`} />
                <span className="text-sm text-slate-400">Queue: <strong className="text-slate-200">{j.queue}</strong></span>
                <span className="text-sm text-slate-400">Density: <strong className="text-slate-200">{j.density}%</strong></span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                <div className="h-full rounded-full transition-all duration-700"
                  style={{ width: `${j.density}%`, background: j.density > 60 ? '#EF4444' : j.density > 35 ? '#F59E0B' : '#22C55E' }} />
              </div>
              {active && (
                <div className="mt-4 border-t border-slate-700/50 pt-4 grid grid-cols-2 gap-3 text-sm">
                  <div><p className="text-slate-500 text-xs">Timing</p><p className="font-semibold text-white">{j.timing}</p></div>
                  <div><p className="text-slate-500 text-xs">Sensor</p><p className="font-semibold text-white">{j.sensorStatus}</p></div>
                  <div><p className="text-slate-500 text-xs">Last emergency</p><p className="font-semibold text-white">{j.lastEmergency}</p></div>
                  <div><p className="text-slate-500 text-xs">Queue</p><p className="font-semibold text-white">{j.queue} vehicles</p></div>
                </div>
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}
