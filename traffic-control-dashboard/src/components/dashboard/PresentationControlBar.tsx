import { useSTMS } from '../../context/STMSContext'
import { Sparkles, Siren, RefreshCw, Eye, Mic, Radio, PlayCircle } from 'lucide-react'

export function PresentationControlBar() {
  const {
    activeScenario,
    triggerNormalTraffic,
    simulateVisionOnly,
    simulateAcousticOnly,
    simulateIROnly,
    triggerEmergencyPreemption,
    clearEmergencyAndRestore,
    isEmergencyActive,
  } = useSTMS()

  return (
    <div className="rounded-2xl border border-purple-500/40 bg-[#0E1528]/95 backdrop-blur shadow-2xl p-4 sm:p-4 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3 border-b border-slate-800 pb-2.5">
        <div className="flex items-center gap-2">
          <div className="grid h-7 w-7 place-items-center rounded-lg bg-purple-500/20 text-purple-400">
            <Sparkles size={16} />
          </div>
          <div>
            <h3 className="font-bold text-white uppercase tracking-wider text-xs">
              Live Presentation & Evaluation Demo Controls
            </h3>
            <p className="text-[11px] text-slate-400">
              Interactive scenario injector for demonstrations in front of evaluators/professors
            </p>
          </div>
        </div>

        <span className="rounded-lg border border-purple-500/30 bg-purple-950/60 px-2.5 py-0.5 text-[10.5px] font-mono font-bold text-purple-300">
          CURRENT SCENARIO: {activeScenario}
        </span>
      </div>

      {/* Action Buttons Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 font-bold text-[11px]">
        {/* 1. Normal Traffic */}
        <button
          onClick={triggerNormalTraffic}
          className={`flex items-center justify-center gap-1.5 rounded-xl border p-2.5 transition shadow-sm ${
            activeScenario === 'NORMAL' && !isEmergencyActive
              ? 'border-emerald-500 bg-emerald-950/60 text-emerald-300 ring-2 ring-emerald-500/30'
              : 'border-slate-800 bg-slate-900/80 text-slate-300 hover:bg-slate-800'
          }`}
        >
          <PlayCircle size={15} className="text-emerald-400" />
          <span>1. Normal Traffic</span>
        </button>

        {/* 2. Vision Only */}
        <button
          onClick={simulateVisionOnly}
          className={`flex items-center justify-center gap-1.5 rounded-xl border p-2.5 transition shadow-sm ${
            activeScenario === 'VISION_ONLY'
              ? 'border-orange-500 bg-orange-950/60 text-orange-300 ring-2 ring-orange-500/30'
              : 'border-slate-800 bg-slate-900/80 text-slate-300 hover:bg-slate-800'
          }`}
        >
          <Eye size={15} className="text-orange-400" />
          <span>2. Vision Only (Cam)</span>
        </button>

        {/* 3. Siren Only */}
        <button
          onClick={simulateAcousticOnly}
          className={`flex items-center justify-center gap-1.5 rounded-xl border p-2.5 transition shadow-sm ${
            activeScenario === 'ACOUSTIC_ONLY'
              ? 'border-purple-500 bg-purple-950/60 text-purple-300 ring-2 ring-purple-500/30'
              : 'border-slate-800 bg-slate-900/80 text-slate-300 hover:bg-slate-800'
          }`}
        >
          <Mic size={15} className="text-purple-400" />
          <span>3. Siren Only (820Hz)</span>
        </button>

        {/* 4. IR Only */}
        <button
          onClick={simulateIROnly}
          className={`flex items-center justify-center gap-1.5 rounded-xl border p-2.5 transition shadow-sm ${
            activeScenario === 'IR_ONLY'
              ? 'border-blue-500 bg-blue-950/60 text-blue-300 ring-2 ring-blue-500/30'
              : 'border-slate-800 bg-slate-900/80 text-slate-300 hover:bg-slate-800'
          }`}
        >
          <Radio size={15} className="text-blue-400" />
          <span>4. IR Car (No Siren)</span>
        </button>

        {/* 5. Trigger Full Emergency Fusion */}
        <button
          onClick={triggerEmergencyPreemption}
          className={`flex items-center justify-center gap-1.5 rounded-xl border p-2.5 transition shadow-md col-span-2 sm:col-span-1 lg:col-span-1 ${
            isEmergencyActive
              ? 'border-rose-500 bg-rose-950 text-white ring-2 ring-rose-500/50 animate-pulse'
              : 'border-rose-600/80 bg-rose-600/20 text-rose-300 hover:bg-rose-600/30'
          }`}
        >
          <Siren size={15} className="text-rose-400" />
          <span>5. FUSE EMERGENCY (3/3)</span>
        </button>

        {/* 6. Clear & Restore Normal */}
        <button
          onClick={clearEmergencyAndRestore}
          className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/90 p-2.5 text-slate-200 hover:bg-slate-700 transition col-span-2 sm:col-span-1 lg:col-span-1"
        >
          <RefreshCw size={14} className="text-emerald-400" />
          <span>6. Clear & Restore</span>
        </button>
      </div>
    </div>
  )
}
