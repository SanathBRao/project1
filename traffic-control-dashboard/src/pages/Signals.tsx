import { useSTMS } from '../context/STMSContext'
import { Badge } from '../components/common/Badge'
import { Cpu, Zap } from 'lucide-react'

export function Signals() {
  const {
    junction1,
    junction2,
    junction3,
    isEmergencyActive,
    triggerEmergencyPreemption,
    clearEmergencyAndRestore,
  } = useSTMS()

  // Hardware bus pins
  const syncPin22High = junction1.signal === 'GREEN' || isEmergencyActive
  const syncPin23High = junction1.signal === 'YELLOW' && !isEmergencyActive

  const signals = [
    {
      id: 'SIG-1',
      title: 'SIGNAL 1 — APPROACH SIGNAL',
      role: 'Approach Corridor',
      board: 'Master ESP32',
      pins: { red: 25, yellow: 26, green: 33 },
      state: junction1.signal,
      mode: junction1.mode,
      duration: junction1.timerSeconds,
      purpose: 'Detects approaching ambulance via INMP441 FFT + IR vehicle sensor',
    },
    {
      id: 'SIG-2',
      title: 'SIGNAL 2 — MAIN JUNCTION CROSSROAD',
      role: 'Crossroad Intersection',
      board: 'Slave ESP32',
      pins: { red: 25, yellow: 26, green: 33 },
      state: junction2.signal,
      mode: junction2.mode,
      duration: junction2.timerSeconds,
      purpose: 'Main junction signal synchronized over GPIO 22/23 hardware bus',
    },
    {
      id: 'SIG-3',
      title: 'SIGNAL 3 — AHEAD-OF-JUNCTION CORRIDOR',
      role: 'Corridor Continuation',
      board: 'Slave ESP32',
      pins: { red: 18, yellow: 19, green: 21 },
      state: junction3.signal,
      mode: junction3.mode,
      duration: junction3.timerSeconds,
      purpose: 'Advance exit clearance signal along ambulance evacuation path',
    },
  ]

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#F8FAFC]">Three-Signal Hardware Control Console</h2>
          <p className="text-xs text-slate-400">
            Real-time GPIO output states and hardware bus synchronization for Signal 1 (Master) and Signals 2 & 3 (Slave)
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge tone={isEmergencyActive ? 'red' : 'green'}>
            {isEmergencyActive ? '🚨 CORRIDOR PRE-EMPTION ENGAGED' : '🟢 NORMAL SYNCHRONIZED CYCLING'}
          </Badge>
          {isEmergencyActive ? (
            <button
              onClick={clearEmergencyAndRestore}
              className="rounded-lg bg-emerald-500/20 border border-emerald-500/50 px-3 py-1.5 text-xs font-bold text-emerald-300 hover:bg-emerald-500/30 transition"
            >
              Resume Normal Cycle
            </button>
          ) : (
            <button
              onClick={triggerEmergencyPreemption}
              className="rounded-lg bg-rose-500/20 border border-rose-500/50 px-3 py-1.5 text-xs font-bold text-rose-300 hover:bg-rose-500/30 transition flex items-center gap-1.5"
            >
              <Zap size={13} />
              <span>Override: Trigger Corridor Green</span>
            </button>
          )}
        </div>
      </div>

      {/* 3 Physical Signals Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {signals.map((sig) => {
          const isGreen = sig.state === 'GREEN'
          const isYellow = sig.state === 'YELLOW'
          const isRed = sig.state === 'RED'

          return (
            <div
              key={sig.id}
              className={`rounded-2xl border p-5 transition-all bg-[#0B1220]/95 backdrop-blur shadow-xl flex flex-col justify-between ${
                isEmergencyActive
                  ? isGreen
                    ? 'border-emerald-500/60 shadow-emerald-950/30'
                    : 'border-rose-500/50 shadow-rose-950/20'
                  : 'border-slate-800'
              }`}
            >
              <div>
                <div className="mb-3 flex items-center justify-between">
                  <span className="text-[10px] font-mono font-bold tracking-wider text-cyan-400">
                    {sig.id} • {sig.board}
                  </span>
                  <Badge tone={isGreen ? 'green' : isYellow ? 'orange' : 'red'}>
                    {sig.state}
                  </Badge>
                </div>

                <h3 className="font-bold text-base text-white">{sig.title}</h3>
                <p className="text-xs text-slate-400 mt-1 mb-4 leading-relaxed">{sig.purpose}</p>

                {/* Physical Traffic Signal Enclosure */}
                <div className="flex items-center gap-6 bg-slate-950/80 rounded-xl p-4 border border-slate-800/80">
                  {/* Traffic Light Housing */}
                  <div className="flex flex-col gap-2.5 bg-slate-900 border-2 border-slate-700/80 p-2.5 rounded-2xl shadow-inner">
                    {/* Red Lamp */}
                    <div
                      className={`h-7 w-7 rounded-full border transition-all duration-300 ${
                        isRed
                          ? 'bg-rose-500 border-rose-300 shadow-[0_0_15px_rgba(239,68,68,0.9)] animate-pulse'
                          : 'bg-rose-950/40 border-rose-900/50 opacity-40'
                      }`}
                    />
                    {/* Yellow Lamp */}
                    <div
                      className={`h-7 w-7 rounded-full border transition-all duration-300 ${
                        isYellow
                          ? 'bg-amber-400 border-amber-200 shadow-[0_0_15px_rgba(245,158,11,0.9)] animate-pulse'
                          : 'bg-amber-950/40 border-amber-900/50 opacity-40'
                      }`}
                    />
                    {/* Green Lamp */}
                    <div
                      className={`h-7 w-7 rounded-full border transition-all duration-300 ${
                        isGreen
                          ? 'bg-emerald-400 border-emerald-200 shadow-[0_0_15px_rgba(34,197,94,0.9)] animate-pulse'
                          : 'bg-emerald-950/40 border-emerald-900/50 opacity-40'
                      }`}
                    />
                  </div>

                  {/* Pin Mapping Details */}
                  <div className="flex-1 space-y-1.5 text-xs">
                    <p className="text-[10px] uppercase font-bold text-slate-500">Physical GPIO Pins</p>
                    <div className="flex items-center justify-between text-slate-300">
                      <span className="flex items-center gap-1.5">
                        <span className="h-2 w-2 rounded-full bg-rose-500" /> Red LED:
                      </span>
                      <span className="font-mono font-bold text-white">GPIO {sig.pins.red}</span>
                    </div>
                    <div className="flex items-center justify-between text-slate-300">
                      <span className="flex items-center gap-1.5">
                        <span className="h-2 w-2 rounded-full bg-amber-400" /> Yellow LED:
                      </span>
                      <span className="font-mono font-bold text-white">GPIO {sig.pins.yellow}</span>
                    </div>
                    <div className="flex items-center justify-between text-slate-300">
                      <span className="flex items-center gap-1.5">
                        <span className="h-2 w-2 rounded-full bg-emerald-400" /> Green LED:
                      </span>
                      <span className="font-mono font-bold text-white">GPIO {sig.pins.green}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Footer status */}
              <div className="mt-4 pt-3 border-t border-slate-800/80 flex items-center justify-between text-xs">
                <span className="text-slate-400">Mode: <strong className="text-slate-200">{sig.mode}</strong></span>
                <span className="font-mono text-cyan-400 font-bold">{sig.duration}s</span>
              </div>
            </div>
          )
        })}
      </div>

      {/* Hardware Bus Synchronization Protocol Card */}
      <div className="rounded-2xl border border-slate-800 bg-[#0B1220]/90 p-5 shadow-xl">
        <div className="flex items-center gap-2.5 mb-3">
          <Cpu className="text-cyan-400" size={18} />
          <h3 className="text-sm font-bold uppercase text-white tracking-wider">
            Hardware Bus State & Truth Table Encoding
          </h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2 text-xs text-slate-300">
            <p className="text-slate-400">
              The Master ESP32 transmits active phase codes to the Slave ESP32 via direct hardware lines to guarantee zero latency (&lt;2ms), independent of Wi-Fi or backend status.
            </p>
            <div className="grid grid-cols-2 gap-2 pt-2">
              <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3">
                <span className="text-[10px] text-slate-500 uppercase font-bold">Bus Line 1 (Green Signal)</span>
                <div className="flex items-center justify-between mt-1">
                  <span className="font-mono font-bold text-white">GPIO 22</span>
                  <span className={`px-2 py-0.5 rounded text-[11px] font-mono font-bold ${
                    syncPin22High ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40' : 'bg-slate-800 text-slate-400'
                  }`}>
                    {syncPin22High ? 'HIGH (1)' : 'LOW (0)'}
                  </span>
                </div>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3">
                <span className="text-[10px] text-slate-500 uppercase font-bold">Bus Line 2 (Transition/State)</span>
                <div className="flex items-center justify-between mt-1">
                  <span className="font-mono font-bold text-white">GPIO 23</span>
                  <span className={`px-2 py-0.5 rounded text-[11px] font-mono font-bold ${
                    syncPin23High ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40' : 'bg-slate-800 text-slate-400'
                  }`}>
                    {syncPin23High ? 'HIGH (1)' : 'LOW (0)'}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-[10px] uppercase text-slate-400">
                  <th className="py-2 px-2">GPIO 22</th>
                  <th className="py-2 px-2">GPIO 23</th>
                  <th className="py-2 px-2">Signal 1 (Master)</th>
                  <th className="py-2 px-2">Signal 2 (Slave)</th>
                  <th className="py-2 px-2">Signal 3 (Slave)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 font-mono text-[11px]">
                <tr className={syncPin22High && !syncPin23High && !isEmergencyActive ? 'bg-emerald-500/10 font-bold' : ''}>
                  <td className="py-2 px-2 text-emerald-400">HIGH</td>
                  <td className="py-2 px-2 text-slate-400">LOW</td>
                  <td className="py-2 px-2 text-emerald-400">GREEN</td>
                  <td className="py-2 px-2 text-rose-400">RED</td>
                  <td className="py-2 px-2 text-rose-400">RED</td>
                </tr>
                <tr className={!syncPin22High && syncPin23High ? 'bg-amber-500/10 font-bold' : ''}>
                  <td className="py-2 px-2 text-slate-400">LOW</td>
                  <td className="py-2 px-2 text-amber-400">HIGH</td>
                  <td className="py-2 px-2 text-amber-400">YELLOW</td>
                  <td className="py-2 px-2 text-rose-400">RED</td>
                  <td className="py-2 px-2 text-rose-400">RED</td>
                </tr>
                <tr className={!syncPin22High && !syncPin23High && !isEmergencyActive ? 'bg-emerald-500/10 font-bold' : ''}>
                  <td className="py-2 px-2 text-slate-400">LOW</td>
                  <td className="py-2 px-2 text-slate-400">LOW</td>
                  <td className="py-2 px-2 text-rose-400">RED</td>
                  <td className="py-2 px-2 text-emerald-400">GREEN</td>
                  <td className="py-2 px-2 text-emerald-400">GREEN</td>
                </tr>
                <tr className={isEmergencyActive ? 'bg-rose-500/15 font-bold text-rose-300' : ''}>
                  <td className="py-2 px-2 text-emerald-400">HIGH (Override)</td>
                  <td className="py-2 px-2 text-slate-400">LOW</td>
                  <td className="py-2 px-2 text-emerald-400">GREEN (Corridor)</td>
                  <td className="py-2 px-2 text-rose-400">RED (Locked)</td>
                  <td className="py-2 px-2 text-emerald-400">GREEN (Advance)</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  )
}
