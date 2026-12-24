import { useState } from 'react'
import { useTrafficData } from '../context/TrafficDataContext'
import { Badge } from '../components/common/Badge'
import { SerialMonitorConsole } from '../components/dashboard/SerialMonitorConsole'
import type { Tone } from '../services/mockTrafficData'
import { BellOff, Terminal, ListOrdered } from 'lucide-react'

const toneIcon: Record<Tone, string> = { green: '✅', blue: '🔵', orange: '🟡', red: '🔴', white: '⬜' }

export function EventLogs() {
  const { logs, mode, isHardwareConnected } = useTrafficData()
  const [activeTab, setActiveTab] = useState<'console' | 'timeline'>('console')

  return (
    <div className="space-y-4">
      {/* Header with View Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#F8FAFC]">System Event Audit & Incident Logs</h2>
          <p className="text-xs text-slate-400">
            Real-time hardware serial console & chronological audit of acoustic sirens, vision frames, and corridor preemption
          </p>
        </div>

        <div className="flex items-center gap-3">
          {/* Tab Switcher */}
          <div className="flex items-center rounded-xl border border-slate-800 bg-slate-900/90 p-1">
            <button
              onClick={() => setActiveTab('console')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-mono font-bold transition-all ${
                activeTab === 'console'
                  ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Terminal size={14} />
              <span>Hardware Serial Monitor</span>
            </button>
            <button
              onClick={() => setActiveTab('timeline')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-mono font-bold transition-all ${
                activeTab === 'timeline'
                  ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <ListOrdered size={14} />
              <span>Workflow Timeline</span>
            </button>
          </div>

          <Badge tone={mode === 'demo' ? 'orange' : isHardwareConnected ? 'green' : 'white'}>
            {mode === 'demo' ? '🟣 DEMO SIMULATION' : isHardwareConnected ? '🟢 HARDWARE LINKED' : '🔴 TELEMETRY STANDBY'}
          </Badge>
        </div>
      </div>

      {/* Main Content Area */}
      {activeTab === 'console' ? (
        <SerialMonitorConsole />
      ) : (
        <div className="rounded-xl border border-slate-700/60 bg-[#1E293B]/90 p-6">
          <p className="mb-5 text-xs font-semibold uppercase tracking-wider text-slate-400">
            Emergency Workflow · Live Event Sequence
          </p>

          {logs.length === 0 ? (
            <div className="py-12 text-center text-slate-400 space-y-3">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-slate-800 text-slate-500">
                <BellOff size={24} />
              </div>
              <p className="text-sm font-semibold text-slate-300">No live events received from hardware or AI pipeline.</p>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                When ESP32, IR sensors, or the Acoustic CNN detect vehicle presence or sirens, events will stream here in real time.
              </p>
            </div>
          ) : (
            /* Timeline */
            <div className="relative space-y-0">
              <div className="absolute left-[22px] top-0 h-full w-px bg-gradient-to-b from-[#22C55E]/40 via-slate-700/50 to-transparent" />

              {logs.map((log, i) => (
                <div key={i} className="relative flex items-start gap-4 pb-6 last:pb-0 pl-12">
                  {/* Node */}
                  <span
                    className={`absolute left-[14px] top-1.5 h-4 w-4 rounded-full border-2 border-[#0F172A] flex-shrink-0
                    ${
                      log.tone === 'green'
                        ? 'bg-[#22C55E]'
                        : log.tone === 'red'
                        ? 'bg-[#EF4444]'
                        : log.tone === 'blue'
                        ? 'bg-[#3B82F6]'
                        : log.tone === 'orange'
                        ? 'bg-[#F59E0B]'
                        : 'bg-slate-400'
                    }`}
                  />

                  <div className="flex flex-1 flex-wrap items-start gap-3 pt-0.5">
                    <span className="shrink-0 font-mono text-sm font-semibold text-slate-400 bg-slate-800/60 rounded-md px-2 py-0.5">
                      {log.time}
                    </span>
                    <span className="text-slate-200 text-sm leading-relaxed">{log.label}</span>
                    <Badge tone={log.tone} className="ml-auto shrink-0">
                      {toneIcon[log.tone]}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
