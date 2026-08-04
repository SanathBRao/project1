import { useTrafficData } from '../context/TrafficDataContext'
import { Badge } from '../components/common/Badge'
import { Panel } from '../components/common/Panel'

function WorkflowStep({ label, active, complete }: { label: string; active: boolean; complete: boolean }) {
  return (
    <div className={`flex items-center gap-3 rounded-lg border px-4 py-3 transition-all
      ${active ? 'border-[#22C55E]/40 bg-[#22C55E]/10 shadow-lg shadow-[#22C55E]/5' : complete ? 'border-slate-700/40 bg-slate-800/20' : 'border-transparent opacity-35'}`}>
      <span className={`shrink-0 flex h-3 w-3 items-center justify-center rounded-full
        ${active ? 'bg-[#22C55E] animate-pulse ring-4 ring-[#22C55E]/20' : complete ? 'bg-slate-500' : 'bg-slate-700'}`} />
      <span className={`text-sm ${active ? 'font-semibold text-[#86EFAC]' : complete ? 'text-slate-400 line-through' : 'text-slate-700'}`}>{label}</span>
      {active && <Badge tone="green" className="ml-auto">ACTIVE</Badge>}
      {complete && !active && <span className="ml-auto text-xs text-slate-600">✓</span>}
    </div>
  )
}

export function GreenCorridor() {
  const { corridor, workflow, ambulance } = useTrafficData()

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold text-[#F8FAFC]">Green Corridor Management</h2>
      <div className="grid gap-4 lg:grid-cols-2">
        {/* Corridor status */}
        <Panel title="Active Corridor" eyebrow="Priority Routing System">
          <div className="mb-5 flex items-center justify-between rounded-xl border border-[#22C55E]/30 bg-[#22C55E]/10 px-5 py-4">
            <div>
              <p className="text-xs font-semibold uppercase text-slate-400 mb-1">Active Ambulance</p>
              <p className="text-2xl font-bold text-[#86EFAC]">{corridor.ambulance}</p>
            </div>
            <div className="text-right">
              <Badge tone="green">{corridor.status}</Badge>
              <p className="mt-2 font-mono text-[#FCD34D] font-bold">{corridor.eta}</p>
            </div>
          </div>

          {/* Signal chain */}
          <p className="mb-3 text-xs font-semibold uppercase text-slate-400">Signal Sequence</p>
          <div className="flex items-center gap-2 overflow-x-auto pb-2">
            {[
              { label: corridor.currentSignal, tag: 'Current', tone: 'green' as const },
              { label: corridor.nextSignal, tag: 'Next', tone: 'orange' as const },
              { label: corridor.thirdSignal, tag: 'Queued', tone: 'white' as const },
            ].map((sig, i) => (
              <div key={sig.label} className="flex items-center gap-2">
                <div className="shrink-0 rounded-xl border border-slate-700/50 bg-slate-800/60 px-4 py-3 text-center min-w-[110px]">
                  <span className={`block mb-1.5 h-2.5 w-2.5 mx-auto rounded-full ${i === 0 ? 'bg-[#22C55E] animate-pulse' : i === 1 ? 'bg-[#F59E0B]' : 'bg-slate-600'}`} />
                  <p className="text-xs text-slate-500 mb-0.5">{sig.tag}</p>
                  <p className="text-sm font-semibold text-white">{sig.label}</p>
                </div>
                {i < 2 && <span className="text-2xl text-slate-600 shrink-0">→</span>}
              </div>
            ))}
          </div>

          {/* Ambulance details */}
          <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
            {[
              { label: 'Driver', value: ambulance.driver },
              { label: 'Speed', value: `${ambulance.speed} km/h` },
              { label: 'Destination', value: ambulance.destination },
              { label: 'Confidence', value: `${ambulance.confidence.toFixed(1)}%` },
            ].map((item) => (
              <div key={item.label} className="rounded-lg border border-slate-700/40 bg-slate-800/30 p-3">
                <p className="text-xs text-slate-500">{item.label}</p>
                <p className="font-semibold text-white">{item.value}</p>
              </div>
            ))}
          </div>
        </Panel>

        {/* Workflow story */}
        <Panel title="Operational Story" eyebrow="Emergency Workflow Timeline">
          <div className="space-y-2">
            {workflow.map((step, i) => (
              <WorkflowStep key={i} label={step.label} active={step.active} complete={step.complete} />
            ))}
          </div>
          <p className="mt-4 text-xs text-slate-500 border-t border-slate-700/40 pt-3">
            This timeline tells the complete story of a single emergency dispatch — from detection to corridor clearance.
          </p>
        </Panel>
      </div>
    </div>
  )
}
