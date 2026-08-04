import { useTrafficData } from '../context/TrafficDataContext'
import { Badge } from '../components/common/Badge'
import { Panel } from '../components/common/Panel'

export function Ambulances() {
  const { ambulance, corridor } = useTrafficData()

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold text-[#F8FAFC]">Emergency Vehicles</h2>
      <div className="grid gap-4 lg:grid-cols-3">
        {/* Primary ambulance card */}
        <div className="lg:col-span-2 rounded-xl border border-[#EF4444]/30 bg-[#EF4444]/6 p-6 shadow-xl">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <span className="text-3xl">🚑</span>
              <div>
                <h3 className="text-xl font-bold text-[#FCA5A5]">{ambulance.id}</h3>
                <p className="text-sm text-slate-400">Active emergency unit</p>
              </div>
            </div>
            <Badge tone="red">DISPATCHED</Badge>
          </div>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
            {[
              { label: 'Driver', value: ambulance.driver },
              { label: 'Speed', value: `${ambulance.speed} km/h` },
              { label: 'ETA', value: ambulance.eta },
              { label: 'Destination', value: ambulance.destination },
              { label: 'Current Signal', value: ambulance.currentSignal },
              { label: 'Confidence', value: `${ambulance.confidence.toFixed(1)}%` },
            ].map((item) => (
              <div key={item.label} className="rounded-lg border border-slate-700/40 bg-slate-900/40 p-3">
                <p className="text-xs text-slate-500">{item.label}</p>
                <p className="mt-1 font-semibold text-white">{item.value}</p>
              </div>
            ))}
          </div>
          <div className="mt-4 rounded-lg border border-[#22C55E]/25 bg-[#22C55E]/8 px-4 py-3">
            <p className="text-xs text-slate-400 mb-1">Active Corridor</p>
            <p className="font-mono font-bold text-[#86EFAC] text-lg">{ambulance.corridor}</p>
          </div>
        </div>

        {/* Standby units */}
        <div className="space-y-3">
          <Panel title="Fleet Status" eyebrow="All Units">
            {[
              { id: 'AMB-102', status: 'ACTIVE', tone: 'red' as const, detail: 'Priority corridor' },
              { id: 'AMB-105', status: 'STANDBY', tone: 'orange' as const, detail: 'Ready to deploy' },
              { id: 'AMB-108', status: 'STANDBY', tone: 'orange' as const, detail: 'Ready to deploy' },
              { id: 'AMB-201', status: 'IDLE', tone: 'white' as const, detail: 'Base station' },
            ].map((u) => (
              <div key={u.id} className="flex items-center justify-between py-2 border-b border-slate-700/40 last:border-0">
                <div>
                  <p className="font-semibold text-white text-sm">{u.id}</p>
                  <p className="text-xs text-slate-500">{u.detail}</p>
                </div>
                <Badge tone={u.tone}>{u.status}</Badge>
              </div>
            ))}
          </Panel>
        </div>
      </div>
    </div>
  )
}
