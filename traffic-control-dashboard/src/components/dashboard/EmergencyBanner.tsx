import { useSTMS } from '../../context/STMSContext'
import { Siren, ArrowRight, CheckCircle2 } from 'lucide-react'

export function EmergencyBanner() {
  const { isEmergencyActive, fusionState } = useSTMS()
  const { vision, acoustic, ir, fusionScore } = fusionState

  if (!isEmergencyActive) {
    return (
      <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-3.5 backdrop-blur flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-3">
          <span className="flex h-3 w-3 relative">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500" />
          </span>
          <div>
            <p className="font-bold text-white text-sm">SYSTEM MODE: NORMAL 3-SIGNAL TRAFFIC MONITORING</p>
            <p className="text-[11px] text-slate-400">
              Master ESP32 (Sig 1) & Slave ESP32 (Sig 2 & 3) running synchronized cyclic state machine. All sensor channels armed.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 font-mono text-[11px] text-slate-400">
          <span className="rounded bg-slate-800 px-2 py-1 border border-slate-700">SIG 1: GREEN</span>
          <ArrowRight size={14} className="text-slate-500" />
          <span className="rounded bg-slate-800 px-2 py-1 border border-slate-700">SIG 2: RED</span>
          <ArrowRight size={14} className="text-slate-500" />
          <span className="rounded bg-slate-800 px-2 py-1 border border-slate-700">SIG 3: GREEN</span>
        </div>
      </div>
    )
  }

  return (
    <div className="relative overflow-hidden rounded-2xl border-2 border-emerald-500 bg-gradient-to-r from-emerald-950/90 via-slate-950/95 to-emerald-950/90 p-4 sm:p-5 shadow-2xl shadow-emerald-950/60 animate-pulse">
      {/* Background glow lines */}
      <div className="absolute inset-0 opacity-15 bg-[radial-gradient(#10b981_1px,transparent_1px)] [background-size:16px_16px]" />

      <div className="relative z-10 flex flex-col lg:flex-row items-center justify-between gap-4">
        {/* Left: Big Alert Banner */}
        <div className="flex items-center gap-3.5 text-center lg:text-left">
          <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl border-2 border-emerald-400 bg-emerald-500/20 text-emerald-300 shadow-xl shadow-emerald-500/30 animate-bounce">
            <Siren size={28} />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2 justify-center lg:justify-start">
              <span className="rounded-md bg-emerald-500 px-2 py-0.5 text-[10px] font-black uppercase text-black">
                PRE-EMPTION ENGAGED
              </span>
              <span className="font-mono text-xs text-emerald-400 font-bold">CONFIRMATION: {fusionScore}% (3/3 MATCH)</span>
            </div>
            <h1 className="text-base sm:text-lg font-black text-white uppercase tracking-wider mt-0.5">
              🚨 EMERGENCY PRE-EMPTION ACTIVE — GREEN CORRIDOR LOCKED
            </h1>
            <p className="text-xs text-emerald-200">
              Emergency vehicle confirmed by multi-modal AI fusion. Primary corridor granted continuous green priority.
            </p>
          </div>
        </div>

        {/* Center: Modality Checks */}
        <div className="flex flex-wrap items-center justify-center gap-2 text-xs font-bold font-mono">
          <div className="flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-900/60 px-2.5 py-1 text-emerald-300">
            <CheckCircle2 size={14} className="text-emerald-400" />
            <span>VISION: {vision.detected ? `${vision.confidence.toFixed(1)}%` : '✓'}</span>
          </div>
          <div className="flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-900/60 px-2.5 py-1 text-emerald-300">
            <CheckCircle2 size={14} className="text-emerald-400" />
            <span>ACOUSTIC: {acoustic.detected ? `${acoustic.confidence.toFixed(1)}%` : '✓'}</span>
          </div>
          <div className="flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-900/60 px-2.5 py-1 text-emerald-300">
            <CheckCircle2 size={14} className="text-emerald-400" />
            <span>IR SENSOR: {ir.detected ? 'OCCUPIED' : '✓'}</span>
          </div>
        </div>

        {/* Right: Path Flow Sequence */}
        <div className="flex items-center gap-1.5 text-xs font-mono font-bold text-white bg-slate-950/80 px-3 py-2 rounded-xl border border-emerald-500/30">
          <span>🚑 AMBULANCE</span>
          <ArrowRight size={13} className="text-emerald-400 animate-pulse" />
          <span className="text-emerald-400">🟢 SIG 1</span>
          <ArrowRight size={13} className="text-emerald-400 animate-pulse" />
          <span className="text-rose-400">🔴 SIG 2</span>
          <ArrowRight size={13} className="text-emerald-400 animate-pulse" />
          <span className="text-emerald-400">🟢 SIG 3</span>
          <ArrowRight size={13} className="text-emerald-400 animate-pulse" />
          <span className="text-emerald-300">CLEAR</span>
        </div>
      </div>
    </div>
  )
}
