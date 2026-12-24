import { useSTMS } from '../../context/STMSContext'
import { useTrafficData } from '../../context/TrafficDataContext'
import { Cpu, AlertTriangle, ShieldCheck } from 'lucide-react'

export function SynchronizedSignalsPanel() {
  const { junction1, junction2, junction3 } = useSTMS()
  const { isHardwareConnected } = useTrafficData()

  return (
    <div className="rounded-2xl border border-slate-800 bg-[#0B1220]/90 backdrop-blur shadow-2xl p-4 sm:p-5">
      {/* Header */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 pb-3">
        <div className="flex items-center gap-2.5">
          <div className="grid h-8 w-8 place-items-center rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-emerald-400">
            <Cpu size={18} />
          </div>
          <div>
            <h2 className="text-sm font-bold text-white uppercase tracking-wider">
              Three-Signal Green Corridor Synchronization
            </h2>
            <p className="text-[11px] text-slate-400">
              Hardware Bus Encoding: Master ESP32 (GPIO 22/23) ➔ Slave ESP32 (GPIO 22/23) ➔ Signal 1, 2, & 3 Control
            </p>
          </div>
        </div>

        {/* Sync Status Badge */}
        <div className="flex items-center gap-2">
          {isHardwareConnected ? (
            <div className="flex items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-950/70 px-2.5 py-1 text-xs font-mono font-bold text-cyan-300">
              <ShieldCheck size={14} className="text-cyan-400" />
              <span>HARDWARE BUS: LOCKED (&lt; 2ms)</span>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-950/70 px-2.5 py-1 text-xs font-mono font-bold text-amber-300">
              <AlertTriangle size={14} className="text-amber-400 animate-pulse" />
              <span>HARDWARE STANDBY: DIGITAL TWIN MIRROR</span>
            </div>
          )}
        </div>
      </div>

      {/* Side-by-Side 3-Signal Heads */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-4">
        {/* 1. SIGNAL 01 — APPROACH SIGNAL (MASTER) */}
        <div className={`rounded-xl border p-3.5 transition-all flex flex-col justify-between ${
          junction1.mode === 'EMERGENCY_PREEMPTION'
            ? 'border-emerald-500/60 bg-emerald-950/25 shadow-lg shadow-emerald-950/40'
            : 'border-slate-800 bg-slate-900/60'
        }`}>
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-[9.5px] font-bold uppercase tracking-wider text-cyan-400">SIGNAL 1: APPROACH</span>
              <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded border ${
                junction1.mode === 'EMERGENCY_PREEMPTION'
                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40 animate-pulse'
                  : 'bg-slate-800 text-slate-300 border-slate-700'
              }`}>
                {junction1.mode === 'EMERGENCY_PREEMPTION' ? '🚨 PREEMPTION' : 'NORMAL'}
              </span>
            </div>
            <h3 className="text-xs font-bold text-white mb-2">Master ESP32 (Breadboard 1)</h3>
          </div>

          <div className="flex items-center justify-between gap-2.5 my-2">
            {/* 3-Bulb Graphic */}
            <div className="flex items-center gap-1.5 rounded-xl border border-slate-700/80 bg-black/80 px-2.5 py-1.5 shadow-inner">
              <span className={`h-5 w-5 rounded-full transition-all duration-300 ${
                junction1.signal === 'RED'
                  ? 'bg-rose-500 shadow-lg shadow-rose-500/70 ring-2 ring-rose-300'
                  : 'bg-rose-950/40 opacity-40'
              }`} />
              <span className={`h-5 w-5 rounded-full transition-all duration-300 ${
                junction1.signal === 'YELLOW'
                  ? 'bg-amber-400 shadow-lg shadow-amber-400/70 ring-2 ring-amber-200'
                  : 'bg-amber-950/40 opacity-40'
              }`} />
              <span className={`h-5 w-5 rounded-full transition-all duration-300 ${
                junction1.signal === 'GREEN'
                  ? 'bg-emerald-400 shadow-lg shadow-emerald-400/70 ring-2 ring-emerald-200'
                  : 'bg-emerald-950/40 opacity-40'
              }`} />
            </div>

            <div className="text-right">
              <span className="text-[9px] uppercase font-bold text-slate-400">Phase</span>
              <p className={`text-base font-black ${
                junction1.signal === 'GREEN' ? 'text-emerald-300' : junction1.signal === 'YELLOW' ? 'text-amber-300' : 'text-rose-400'
              }`}>
                {junction1.signal} ({junction1.timerSeconds}s)
              </p>
            </div>
          </div>

          <div className="mt-2 pt-2 border-t border-slate-800/80 text-[10px] font-mono text-slate-400 space-y-0.5">
            <div className="flex justify-between">
              <span>GPIO:</span>
              <span className="text-white">R:25 | Y:26 | G:33</span>
            </div>
            <div className="flex justify-between">
              <span>Sync Out:</span>
              <span className="text-cyan-300">22:{junction1.gpio22 ? '1' : '0'} • 23:{junction1.gpio23 ? '1' : '0'}</span>
            </div>
          </div>
        </div>

        {/* 2. SIGNAL 02 — MAIN JUNCTION CROSS TRAFFIC (SLAVE) */}
        <div className={`rounded-xl border p-3.5 transition-all flex flex-col justify-between ${
          junction2.mode === 'EMERGENCY_PREEMPTION'
            ? 'border-rose-500/60 bg-rose-950/25 shadow-lg shadow-rose-950/40'
            : 'border-slate-800 bg-slate-900/60'
        }`}>
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-[9.5px] font-bold uppercase tracking-wider text-rose-400">SIGNAL 2: CROSSROAD</span>
              <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded border ${
                junction2.mode === 'EMERGENCY_PREEMPTION'
                  ? 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                  : 'bg-slate-800 text-slate-300 border-slate-700'
              }`}>
                {junction2.mode === 'EMERGENCY_PREEMPTION' ? 'HALTED' : 'NORMAL'}
              </span>
            </div>
            <h3 className="text-xs font-bold text-white mb-2">Slave ESP32 (Breadboard 2)</h3>
          </div>

          <div className="flex items-center justify-between gap-2.5 my-2">
            {/* 3-Bulb Graphic */}
            <div className="flex items-center gap-1.5 rounded-xl border border-slate-700/80 bg-black/80 px-2.5 py-1.5 shadow-inner">
              <span className={`h-5 w-5 rounded-full transition-all duration-300 ${
                junction2.signal === 'RED'
                  ? 'bg-rose-500 shadow-lg shadow-rose-500/70 ring-2 ring-rose-300'
                  : 'bg-rose-950/40 opacity-40'
              }`} />
              <span className={`h-5 w-5 rounded-full transition-all duration-300 ${
                junction2.signal === 'YELLOW'
                  ? 'bg-amber-400 shadow-lg shadow-amber-400/70 ring-2 ring-amber-200'
                  : 'bg-amber-950/40 opacity-40'
              }`} />
              <span className={`h-5 w-5 rounded-full transition-all duration-300 ${
                junction2.signal === 'GREEN'
                  ? 'bg-emerald-400 shadow-lg shadow-emerald-400/70 ring-2 ring-emerald-200'
                  : 'bg-emerald-950/40 opacity-40'
              }`} />
            </div>

            <div className="text-right">
              <span className="text-[9px] uppercase font-bold text-slate-400">Phase</span>
              <p className={`text-base font-black ${
                junction2.signal === 'GREEN' ? 'text-emerald-300' : junction2.signal === 'YELLOW' ? 'text-amber-300' : 'text-rose-400'
              }`}>
                {junction2.signal} ({junction2.timerSeconds}s)
              </p>
            </div>
          </div>

          <div className="mt-2 pt-2 border-t border-slate-800/80 text-[10px] font-mono text-slate-400 space-y-0.5">
            <div className="flex justify-between">
              <span>GPIO:</span>
              <span className="text-white">R:25 | Y:26 | G:33</span>
            </div>
            <div className="flex justify-between">
              <span>Traffic:</span>
              <span className={junction2.signal === 'GREEN' ? 'text-emerald-400' : 'text-rose-400 font-bold'}>
                {junction2.signal === 'GREEN' ? 'CROSSING' : 'BLOCKED'}
              </span>
            </div>
          </div>
        </div>

        {/* 3. SIGNAL 03 — AHEAD OF JUNCTION (SLAVE CORRIDOR EXTENSION) */}
        <div className={`rounded-xl border p-3.5 transition-all flex flex-col justify-between ${
          junction3.mode === 'EMERGENCY_PREEMPTION'
            ? 'border-emerald-500/60 bg-emerald-950/25 shadow-lg shadow-emerald-950/40'
            : 'border-slate-800 bg-slate-900/60'
        }`}>
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-[9.5px] font-bold uppercase tracking-wider text-emerald-400">SIGNAL 3: AHEAD ROUTE</span>
              <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded border ${
                junction3.mode === 'EMERGENCY_PREEMPTION'
                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40 animate-pulse'
                  : 'bg-slate-800 text-slate-300 border-slate-700'
              }`}>
                {junction3.mode === 'EMERGENCY_PREEMPTION' ? '🟢 CORRIDOR OPEN' : 'NORMAL'}
              </span>
            </div>
            <h3 className="text-xs font-bold text-white mb-2">Slave ESP32 (Breadboard 2)</h3>
          </div>

          <div className="flex items-center justify-between gap-2.5 my-2">
            {/* 3-Bulb Graphic */}
            <div className="flex items-center gap-1.5 rounded-xl border border-slate-700/80 bg-black/80 px-2.5 py-1.5 shadow-inner">
              <span className={`h-5 w-5 rounded-full transition-all duration-300 ${
                junction3.signal === 'RED'
                  ? 'bg-rose-500 shadow-lg shadow-rose-500/70 ring-2 ring-rose-300'
                  : 'bg-rose-950/40 opacity-40'
              }`} />
              <span className={`h-5 w-5 rounded-full transition-all duration-300 ${
                junction3.signal === 'YELLOW'
                  ? 'bg-amber-400 shadow-lg shadow-amber-400/70 ring-2 ring-amber-200'
                  : 'bg-amber-950/40 opacity-40'
              }`} />
              <span className={`h-5 w-5 rounded-full transition-all duration-300 ${
                junction3.signal === 'GREEN'
                  ? 'bg-emerald-400 shadow-lg shadow-emerald-400/70 ring-2 ring-emerald-200'
                  : 'bg-emerald-950/40 opacity-40'
              }`} />
            </div>

            <div className="text-right">
              <span className="text-[9px] uppercase font-bold text-slate-400">Phase</span>
              <p className={`text-base font-black ${
                junction3.signal === 'GREEN' ? 'text-emerald-300' : junction3.signal === 'YELLOW' ? 'text-amber-300' : 'text-rose-400'
              }`}>
                {junction3.signal} ({junction3.timerSeconds}s)
              </p>
            </div>
          </div>

          <div className="mt-2 pt-2 border-t border-slate-800/80 text-[10px] font-mono text-slate-400 space-y-0.5">
            <div className="flex justify-between">
              <span>GPIO:</span>
              <span className="text-white">R:18 | Y:19 | G:21</span>
            </div>
            <div className="flex justify-between">
              <span>Downstream:</span>
              <span className={junction3.signal === 'GREEN' ? 'text-emerald-400 font-bold' : 'text-slate-400'}>
                {junction3.signal === 'GREEN' ? 'CLEARED' : 'HELD'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Hardware Bus Encoding Protocol Reference Table */}
      <div className="rounded-xl border border-slate-800/80 bg-slate-950/70 p-3 text-xs">
        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2">
          3-Signal Hardware Synchronization Truth Table (Master GPIO 22/23 ➔ Slave ESP32)
        </p>
        <div className="grid grid-cols-5 gap-1.5 text-center text-[10px] font-mono">
          {/* Row 1: Cross Traffic Green */}
          <div className="rounded border border-slate-800 bg-slate-900/80 p-1.5">
            <span className="text-slate-500 text-[8.5px] block">Sig 1 (Approach)</span>
            <span className="font-bold text-rose-400">RED</span>
          </div>
          <div className="rounded border border-slate-800 bg-slate-900/80 p-1.5">
            <span className="text-slate-500 text-[8.5px] block">GPIO 22 / 23</span>
            <span className="font-bold text-cyan-300">LOW / LOW</span>
          </div>
          <div className="rounded border border-slate-800 bg-slate-900/80 p-1.5">
            <span className="text-slate-500 text-[8.5px] block">Sig 2 (Cross)</span>
            <span className="font-bold text-emerald-400">GREEN</span>
          </div>
          <div className="rounded border border-slate-800 bg-slate-900/80 p-1.5">
            <span className="text-slate-500 text-[8.5px] block">Sig 3 (Ahead)</span>
            <span className="font-bold text-rose-400">RED</span>
          </div>
          <div className="rounded border border-slate-800 bg-slate-900/80 p-1.5 flex items-center justify-center">
            <span className="text-slate-300 text-[9.5px]">Cross-Traffic Move</span>
          </div>

          {/* Row 2: Caution Transition */}
          <div className="rounded border border-slate-800 bg-slate-900/80 p-1.5">
            <span className="text-slate-500 text-[8.5px] block">Sig 1 (Approach)</span>
            <span className="font-bold text-amber-300">YELLOW</span>
          </div>
          <div className="rounded border border-slate-800 bg-slate-900/80 p-1.5">
            <span className="text-slate-500 text-[8.5px] block">GPIO 22 / 23</span>
            <span className="font-bold text-cyan-300">LOW / HIGH</span>
          </div>
          <div className="rounded border border-slate-800 bg-slate-900/80 p-1.5">
            <span className="text-slate-500 text-[8.5px] block">Sig 2 (Cross)</span>
            <span className="font-bold text-rose-400">RED</span>
          </div>
          <div className="rounded border border-slate-800 bg-slate-900/80 p-1.5">
            <span className="text-slate-500 text-[8.5px] block">Sig 3 (Ahead)</span>
            <span className="font-bold text-amber-300">YELLOW</span>
          </div>
          <div className="rounded border border-slate-800 bg-slate-900/80 p-1.5 flex items-center justify-center">
            <span className="text-slate-300 text-[9.5px]">Corridor Caution</span>
          </div>

          {/* Row 3: Emergency Preemption Green Corridor */}
          <div className="rounded border border-emerald-500/40 bg-emerald-950/30 p-1.5 col-span-5 grid grid-cols-5 items-center">
            <span className="font-bold text-emerald-300">Sig 1: GREEN</span>
            <span className="font-bold text-cyan-300">HIGH / LOW</span>
            <span className="font-bold text-rose-400">Sig 2: RED</span>
            <span className="font-bold text-emerald-300">Sig 3: GREEN</span>
            <span className="font-bold text-emerald-400 text-[9.5px]">⚡ GREEN CORRIDOR LOCKED</span>
          </div>
        </div>
      </div>
    </div>
  )
}
