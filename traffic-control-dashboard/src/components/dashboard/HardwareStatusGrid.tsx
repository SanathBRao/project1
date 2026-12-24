import { useSTMS } from '../../context/STMSContext'
import { Server } from 'lucide-react'

export function HardwareStatusGrid() {
  const { hardwareNodes } = useSTMS()

  return (
    <div className="rounded-2xl border border-slate-800 bg-[#0B1220]/90 backdrop-blur shadow-2xl p-4 sm:p-5">
      {/* Header */}
      <div className="mb-3 flex items-center justify-between border-b border-slate-800/80 pb-2.5">
        <div className="flex items-center gap-2">
          <Server size={18} className="text-cyan-400" />
          <h2 className="text-sm font-bold text-white uppercase tracking-wider">
            System & Hardware Health Matrix
          </h2>
        </div>
        <span className="text-[11px] font-mono text-slate-400">
          {hardwareNodes.filter((n) => n.status === 'ONLINE').length} / {hardwareNodes.length} Subsystems Active
        </span>
      </div>

      {/* Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2.5 text-xs">
        {hardwareNodes.map((node) => {
          const isOnline = node.status === 'ONLINE'
          return (
            <div
              key={node.id}
              className={`rounded-xl border p-3 flex flex-col justify-between transition ${
                isOnline ? 'border-slate-800 bg-slate-900/60' : 'border-rose-500/30 bg-rose-950/20'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-1.5 mb-1">
                  <span className="font-bold text-white truncate text-[11.5px]">{node.name}</span>
                  <span
                    className={`flex items-center gap-1 rounded px-1.5 py-0.5 text-[9.5px] font-bold font-mono ${
                      isOnline
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                        : 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                    }`}
                  >
                    <span className={`h-1.5 w-1.5 rounded-full ${isOnline ? 'bg-emerald-400' : 'bg-rose-400'}`} />
                    {node.status}
                  </span>
                </div>
                <p className="text-[10px] text-slate-400 line-clamp-1">{node.role}</p>
              </div>

              <div className="mt-2.5 pt-2 border-t border-slate-800/80 flex items-center justify-between text-[10px] text-slate-500 font-mono">
                <span>{node.interfaceType}</span>
                <span className={isOnline ? 'text-emerald-400' : 'text-slate-500'}>
                  {node.lastHeartbeat}
                </span>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
