import { useTrafficData } from '../../context/TrafficDataContext'
import { Panel } from '../common/Panel'
import { Badge } from '../common/Badge'

function WorkflowStep({ label, active, complete }: { label: string; active: boolean; complete: boolean }) {
  return (
    <div
      className={`flex items-center gap-2 rounded-xl px-3 py-1.5 text-xs transition-all ${
        active
          ? 'bg-emerald-500/15 border border-emerald-500/30'
          : complete
          ? 'border border-transparent bg-slate-800/30 text-slate-400'
          : 'border border-transparent opacity-40 text-slate-500'
      }`}
    >
      <span
        className={`shrink-0 h-1.5 w-1.5 rounded-full ${
          active ? 'bg-emerald-400 animate-pulse' : complete ? 'bg-slate-500' : 'bg-slate-700'
        }`}
      />
      <span className={active ? 'font-bold text-emerald-300' : complete ? 'line-through text-slate-400' : 'text-slate-500'}>
        {label}
      </span>
    </div>
  )
}

export function GreenCorridorPanel() {
  const { corridor, workflow, mode } = useTrafficData()
  const isActive = corridor.status === 'ACTIVE'

  return (
    <Panel
      title="Green Corridor & Priority Pre-emption"
      eyebrow={mode === 'demo' ? 'DEMO SIMULATION' : isActive ? 'PRE-EMPTION ACTIVE' : 'CORRIDOR STANDBY'}
    >
      {/* Ambulance summary */}
      <div
        className={`mb-3.5 flex items-center justify-between rounded-xl border p-3 ${
          isActive
            ? 'border-emerald-500/40 bg-emerald-500/10'
            : 'border-slate-800 bg-slate-900/60'
        }`}
      >
        <div>
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Pre-emption Priority Unit</p>
          <p className={`text-base font-bold font-mono ${isActive ? 'text-emerald-300' : 'text-slate-400'}`}>
            {isActive ? corridor.ambulance : 'None (Grid Standby)'}
          </p>
        </div>
        <Badge tone={isActive ? 'green' : 'white'}>{corridor.status}</Badge>
      </div>

      {/* Signal sequence */}
      <div className="mb-3.5 flex items-center gap-2 overflow-x-auto pb-1 text-xs">
        {[corridor.currentSignal, corridor.nextSignal, corridor.thirdSignal].map((sig, i) => (
          <div key={`${sig}-${i}`} className="flex items-center gap-1.5">
            <div
              className={`shrink-0 rounded-xl border px-2.5 py-1.5 text-center font-semibold ${
                isActive && i === 0
                  ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                  : 'border-slate-800 bg-slate-900/40 text-slate-400'
              }`}
            >
              <span
                className={`mb-1 block h-1.5 w-1.5 mx-auto rounded-full ${
                  isActive && i === 0 ? 'bg-emerald-400 animate-pulse' : 'bg-slate-600'
                }`}
              />
              <span className="truncate max-w-[100px] block">{sig}</span>
            </div>
            {i < 2 && <span className="text-slate-600 text-[10px]">→</span>}
          </div>
        ))}
      </div>

      <div className="mb-3.5 flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900/40 px-3 py-2 text-xs">
        <span className="text-slate-400">ETA to Destination</span>
        <span className={`font-mono font-bold ${isActive ? 'text-amber-300' : 'text-slate-500'}`}>
          {corridor.eta || '—'}
        </span>
      </div>

      {/* Workflow story */}
      <div className="border-t border-slate-800 pt-2.5">
        <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
          Pre-emption Sequence State
        </p>
        <div className="space-y-1">
          {workflow.map((step, i) => (
            <WorkflowStep key={i} label={step.label} active={step.active} complete={step.complete} />
          ))}
        </div>
      </div>
    </Panel>
  )
}
