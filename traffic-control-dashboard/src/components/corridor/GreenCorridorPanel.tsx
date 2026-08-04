import { useTrafficData } from '../../context/TrafficDataContext'
import { Panel } from '../common/Panel'
import { Badge } from '../common/Badge'

// Workflow story steps
function WorkflowStep({ label, active, complete }: { label: string; active: boolean; complete: boolean }) {
  return (
    <div className={`flex items-center gap-2 rounded-md px-3 py-2 text-sm transition-all
      ${active ? 'bg-[#22C55E]/15 border border-[#22C55E]/30' : complete ? 'border border-transparent bg-slate-800/30' : 'border border-transparent opacity-40'}`}>
      <span className={`shrink-0 h-2 w-2 rounded-full ${active ? 'bg-[#22C55E] animate-pulse' : complete ? 'bg-slate-500' : 'bg-slate-700'}`} />
      <span className={active ? 'font-semibold text-[#86EFAC]' : complete ? 'text-slate-400 line-through' : 'text-slate-600'}>{label}</span>
    </div>
  )
}

export function GreenCorridorPanel() {
  const { corridor, workflow, ambulance } = useTrafficData()

  return (
    <Panel title="Green Corridor" eyebrow="Priority Routing">
      {/* Ambulance summary */}
      <div className="mb-4 flex items-center justify-between rounded-lg border border-[#22C55E]/25 bg-[#22C55E]/8 px-4 py-3">
        <div>
          <p className="text-xs font-semibold uppercase text-slate-400">Active Unit</p>
          <p className="text-lg font-bold text-[#86EFAC]">{corridor.ambulance}</p>
        </div>
        <Badge tone="green">{corridor.status}</Badge>
      </div>

      {/* Signal sequence */}
      <div className="mb-4 flex items-center gap-2 overflow-x-auto pb-1">
        {[corridor.currentSignal, corridor.nextSignal, corridor.thirdSignal].map((sig, i) => (
          <div key={sig} className="flex items-center gap-2">
            <div className={`shrink-0 rounded-lg border px-3 py-2 text-center text-xs font-semibold
              ${i === 0 ? 'border-[#22C55E]/40 bg-[#22C55E]/12 text-[#86EFAC]' : 'border-slate-700/50 bg-slate-800/30 text-slate-400'}`}>
              <span className={`mb-1 block h-2 w-2 mx-auto rounded-full ${i === 0 ? 'bg-[#22C55E] animate-pulse' : 'bg-slate-600'}`} />
              {sig}
            </div>
            {i < 2 && <span className="text-slate-600">→</span>}
          </div>
        ))}
      </div>

      <div className="mb-4 flex items-center justify-between rounded-lg border border-slate-700/50 bg-slate-800/30 px-3 py-2">
        <span className="text-xs text-slate-400">ETA to destination</span>
        <span className="font-mono text-sm font-bold text-[#FCD34D]">{corridor.eta}</span>
      </div>

      {/* Workflow story */}
      <div className="border-t border-slate-700/50 pt-3">
        <p className="mb-2 text-xs font-semibold uppercase text-slate-400">Operational Story</p>
        <div className="space-y-1">
          {workflow.map((step, i) => (
            <WorkflowStep key={i} label={step.label} active={step.active} complete={step.complete} />
          ))}
        </div>
      </div>
    </Panel>
  )
}
