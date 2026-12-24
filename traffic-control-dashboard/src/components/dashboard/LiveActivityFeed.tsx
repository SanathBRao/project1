import { useState } from 'react'
import { useSTMS } from '../../context/STMSContext'
import { ListFilter, Radio, Siren, Eye, Mic, Cpu, ShieldCheck, Terminal } from 'lucide-react'
import { SerialMonitorConsole } from './SerialMonitorConsole'

const categoryIcons = {
  VISION: <Eye size={13} className="text-orange-400" />,
  ACOUSTIC: <Mic size={13} className="text-purple-400" />,
  IR: <Radio size={13} className="text-blue-400" />,
  FUSION: <Cpu size={13} className="text-rose-400" />,
  SIGNAL: <ShieldCheck size={13} className="text-emerald-400" />,
  CORRIDOR: <Siren size={13} className="text-emerald-400" />,
  SYSTEM: <Radio size={13} className="text-cyan-400" />,
}

const toneStyles = {
  green: 'border-emerald-500/30 bg-emerald-950/20 text-emerald-300',
  red: 'border-rose-500/30 bg-rose-950/20 text-rose-300 font-bold',
  blue: 'border-blue-500/30 bg-blue-950/20 text-blue-300',
  orange: 'border-orange-500/30 bg-orange-950/20 text-orange-300',
  purple: 'border-purple-500/30 bg-purple-950/20 text-purple-300',
  white: 'border-slate-800 bg-slate-900/60 text-slate-300',
}

export function LiveActivityFeed() {
  const { events } = useSTMS()
  const [viewTab, setViewTab] = useState<'ACTIVITY' | 'SERIAL'>('ACTIVITY')
  const [filter, setFilter] = useState<'ALL' | 'FUSION' | 'ACOUSTIC' | 'VISION' | 'SIGNAL'>('ALL')

  const filteredEvents = events.filter((e) => {
    if (filter === 'ALL') return true
    if (filter === 'FUSION') return e.category === 'FUSION' || e.category === 'CORRIDOR'
    return e.category === filter
  })

  return (
    <div className="rounded-2xl border border-slate-800 bg-[#0B1220]/90 backdrop-blur shadow-2xl p-4 sm:p-5 flex flex-col h-full">
      {/* Top Header & Tab Selector */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 pb-3">
        <div className="flex items-center gap-2">
          {viewTab === 'ACTIVITY' ? (
            <ListFilter size={18} className="text-cyan-400" />
          ) : (
            <Terminal size={18} className="text-emerald-400" />
          )}
          <h2 className="text-sm font-bold text-white uppercase tracking-wider">
            {viewTab === 'ACTIVITY' ? 'Live Activity & Telemetry Feed' : 'Microcontroller Hardware Serial Stream'}
          </h2>
        </div>

        {/* Tab Toggle: Activity vs Serial Console */}
        <div className="flex items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-950/80 p-1 text-xs font-bold">
          <button
            onClick={() => setViewTab('ACTIVITY')}
            className={`flex items-center gap-1.5 px-3 py-1 rounded-lg transition ${
              viewTab === 'ACTIVITY'
                ? 'bg-cyan-500 text-black font-extrabold shadow-sm'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <ListFilter size={12} />
            <span>Workflow Feed</span>
          </button>
          <button
            onClick={() => setViewTab('SERIAL')}
            className={`flex items-center gap-1.5 px-3 py-1 rounded-lg transition ${
              viewTab === 'SERIAL'
                ? 'bg-emerald-500 text-black font-extrabold shadow-sm'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Terminal size={12} />
            <span>Hardware Serial Monitor</span>
          </button>
        </div>
      </div>

      {viewTab === 'SERIAL' ? (
        <SerialMonitorConsole />
      ) : (
        <>
          {/* Subheader Filter Pills */}
          <div className="mb-2.5 flex items-center justify-between text-[10px] font-bold">
            <span className="text-slate-400 uppercase tracking-wider">Category Filters:</span>
            <div className="flex items-center gap-1">
              {(['ALL', 'FUSION', 'ACOUSTIC', 'VISION', 'SIGNAL'] as const).map((cat) => (
                <button
                  key={cat}
                  onClick={() => setFilter(cat)}
                  className={`px-2 py-0.5 rounded transition ${
                    filter === cat ? 'bg-cyan-500 text-black font-extrabold' : 'bg-slate-800 text-slate-400 hover:text-white'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {/* Events List */}
          <div className="space-y-2 overflow-y-auto max-h-[380px] pr-1 dashboard-scroll flex-1">
            {filteredEvents.length === 0 ? (
              <p className="text-center text-xs text-slate-500 py-6">No events found for this filter.</p>
            ) : (
              filteredEvents.map((evt) => (
                <div
                  key={evt.id}
                  className={`flex items-start gap-2.5 rounded-xl border p-2.5 text-xs transition-all ${
                    toneStyles[evt.tone] || toneStyles.white
                  }`}
                >
                  <div className="mt-0.5 shrink-0">{categoryIcons[evt.category] || categoryIcons.SYSTEM}</div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                        [{evt.category}]
                      </span>
                      <span className="font-mono text-[10px] text-slate-500">{evt.time}</span>
                    </div>
                    <p className="text-[11.5px] mt-0.5 text-slate-200 leading-snug">{evt.message}</p>
                  </div>
                </div>
              ))
            )}
          </div>
        </>
      )}
    </div>
  )
}
