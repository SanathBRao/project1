import { useTrafficData } from '../context/TrafficDataContext'
import { Badge } from '../components/common/Badge'
import type { Tone } from '../services/mockTrafficData'

const toneIcon: Record<Tone, string> = { green: '✅', blue: '🔵', orange: '🟡', red: '🔴', white: '⬜' }

export function EventLogs() {
  const { logs } = useTrafficData()

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold text-[#F8FAFC]">Event Logs</h2>
      <div className="rounded-xl border border-slate-700/60 bg-[#1E293B]/90 p-6">
        <p className="mb-5 text-xs font-semibold uppercase tracking-wider text-slate-400">Emergency Workflow · Live Feed</p>

        {/* Timeline */}
        <div className="relative space-y-0">
          <div className="absolute left-[22px] top-0 h-full w-px bg-gradient-to-b from-[#22C55E]/40 via-slate-700/50 to-transparent" />

          {logs.map((log, i) => (
            <div key={i} className="relative flex items-start gap-4 pb-6 last:pb-0 pl-12">
              {/* Node */}
              <span className={`absolute left-[14px] top-1.5 h-4 w-4 rounded-full border-2 border-[#0F172A] flex-shrink-0
                ${log.tone === 'green' ? 'bg-[#22C55E]' : log.tone === 'red' ? 'bg-[#EF4444]' : log.tone === 'blue' ? 'bg-[#3B82F6]' : log.tone === 'orange' ? 'bg-[#F59E0B]' : 'bg-slate-400'}`} />

              <div className="flex flex-1 flex-wrap items-start gap-3 pt-0.5">
                <span className="shrink-0 font-mono text-sm font-semibold text-slate-500 bg-slate-800/60 rounded-md px-2 py-0.5">{log.time}</span>
                <span className="text-slate-200 text-sm leading-relaxed">{log.label}</span>
                <Badge tone={log.tone} className="ml-auto shrink-0">{toneIcon[log.tone]}</Badge>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
