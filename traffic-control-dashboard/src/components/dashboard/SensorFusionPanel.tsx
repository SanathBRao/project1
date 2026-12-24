import { useSTMS } from '../../context/STMSContext'
import { Eye, Mic, Radio, Zap, ShieldAlert, CheckCircle2, AlertTriangle } from 'lucide-react'

export function SensorFusionPanel() {
  const { fusionState, isEmergencyActive, setManualVision, setManualSiren, setManualIR } = useSTMS()
  const { vision, acoustic, ir, fusionScore, signalsConfirmedCount } = fusionState

  return (
    <div className="rounded-2xl border border-slate-800 bg-[#0B1220]/90 backdrop-blur shadow-2xl p-4 sm:p-5">
      {/* Panel Header */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 pb-3">
        <div className="flex items-center gap-2.5">
          <div className="grid h-8 w-8 place-items-center rounded-lg border border-purple-500/30 bg-purple-500/10 text-purple-400">
            <Zap size={18} />
          </div>
          <div>
            <h2 className="text-sm font-bold text-white uppercase tracking-wider">
              Multi-Modal Sensor Fusion Engine
            </h2>
            <p className="text-[11px] text-slate-400">
              Corroborates Vision + Acoustic + Physical IR to eliminate false positives
            </p>
          </div>
        </div>

        {/* Confirmation Count Pill */}
        <div className="flex items-center gap-2">
          <div className={`flex items-center gap-1.5 rounded-xl border px-3 py-1 text-xs font-black ${
            signalsConfirmedCount === 3
              ? 'border-emerald-500/50 bg-emerald-950/80 text-emerald-300 animate-pulse'
              : signalsConfirmedCount >= 1
              ? 'border-amber-500/50 bg-amber-950/80 text-amber-300'
              : 'border-slate-800 bg-slate-900/80 text-slate-400'
          }`}>
            <ShieldAlert size={14} />
            <span>{signalsConfirmedCount} / 3 SIGNALS CONFIRMED</span>
          </div>
        </div>
      </div>

      {/* 3 Evidence Streams Columns */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 mb-4">
        {/* 1. VISION STREAM */}
        <div className={`rounded-xl border p-3.5 transition-all ${
          vision.detected
            ? 'border-orange-500/40 bg-orange-950/20 shadow-lg shadow-orange-950/30'
            : 'border-slate-800/80 bg-slate-900/50'
        }`}>
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <span className="grid h-7 w-7 place-items-center rounded-lg border border-orange-500/30 bg-orange-500/10 text-orange-400">
                <Eye size={15} />
              </span>
              <span className="text-xs font-bold text-slate-200">1. VISION (AI-CAM)</span>
            </div>
            <button
              onClick={() => setManualVision(!vision.detected)}
              className={`text-[10px] font-bold px-2 py-0.5 rounded-md border transition ${
                vision.detected ? 'bg-orange-500/20 text-orange-300 border-orange-500/40' : 'bg-slate-800 text-slate-400 border-slate-700'
              }`}
            >
              {vision.detected ? 'DETECTED' : 'STANDBY'}
            </button>
          </div>

          <div className="space-y-1.5 text-[11px] text-slate-300">
            <div className="flex justify-between">
              <span className="text-slate-400">Target Object:</span>
              <span className="font-semibold text-white truncate max-w-[130px]">{vision.target}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Confidence:</span>
              <span className={`font-mono font-bold ${vision.detected ? 'text-orange-400' : 'text-slate-500'}`}>
                {vision.confidence > 0 ? `${vision.confidence.toFixed(1)}%` : '0.0%'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Frame Verification:</span>
              <span className="font-mono text-slate-300">{vision.framesConfirmed} / {vision.framesRequired} frames</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Optical Model:</span>
              <span className="text-slate-300 font-mono text-[10px]">YOLOv8-Nano (Toy Model)</span>
            </div>
          </div>

          {/* Mini progress bar */}
          <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full bg-orange-500 transition-all duration-300"
              style={{ width: `${vision.confidence}%` }}
            />
          </div>
        </div>

        {/* 2. ACOUSTIC STREAM */}
        <div className={`rounded-xl border p-3.5 transition-all ${
          acoustic.detected
            ? 'border-purple-500/40 bg-purple-950/20 shadow-lg shadow-purple-950/30'
            : 'border-slate-800/80 bg-slate-900/50'
        }`}>
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <span className="grid h-7 w-7 place-items-center rounded-lg border border-purple-500/30 bg-purple-500/10 text-purple-400">
                <Mic size={15} />
              </span>
              <span className="text-xs font-bold text-slate-200">2. ACOUSTIC (DSP)</span>
            </div>
            <button
              onClick={() => setManualSiren(!acoustic.detected)}
              className={`text-[10px] font-bold px-2 py-0.5 rounded-md border transition ${
                acoustic.detected ? 'bg-purple-500/20 text-purple-300 border-purple-500/40' : 'bg-slate-800 text-slate-400 border-slate-700'
              }`}
            >
              {acoustic.detected ? 'DETECTED' : 'STANDBY'}
            </button>
          </div>

          <div className="space-y-1.5 text-[11px] text-slate-300">
            <div className="flex justify-between">
              <span className="text-slate-400">Acoustic Signal:</span>
              <span className="font-semibold text-white truncate max-w-[130px]">{acoustic.classification}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Peak Frequency:</span>
              <span className={`font-mono font-bold ${acoustic.detected ? 'text-purple-300' : 'text-slate-500'}`}>
                {acoustic.peakFrequencyHz} Hz (Δ {acoustic.sweepSpanHz} Hz)
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Spectral Purity:</span>
              <span className="font-mono text-slate-300">{acoustic.spectralPurityPercent}% (Tone vs Noise)</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Anti-Horn Filter:</span>
              <span className="font-semibold text-emerald-400 text-[10px]">
                {acoustic.detected ? '✓ Horn Rejected (Δ > 240Hz)' : 'Standby'}
              </span>
            </div>
          </div>

          {/* Mini progress bar */}
          <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full bg-purple-500 transition-all duration-300"
              style={{ width: `${acoustic.confidence}%` }}
            />
          </div>
        </div>

        {/* 3. IR VEHICLE SENSOR STREAM */}
        <div className={`rounded-xl border p-3.5 transition-all ${
          ir.detected
            ? 'border-blue-500/40 bg-blue-950/20 shadow-lg shadow-blue-950/30'
            : 'border-slate-800/80 bg-slate-900/50'
        }`}>
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <span className="grid h-7 w-7 place-items-center rounded-lg border border-blue-500/30 bg-blue-500/10 text-blue-400">
                <Radio size={15} />
              </span>
              <span className="text-xs font-bold text-slate-200">3. IR SENSOR (LANE)</span>
            </div>
            <button
              onClick={() => setManualIR(!ir.detected)}
              className={`text-[10px] font-bold px-2 py-0.5 rounded-md border transition ${
                ir.detected ? 'bg-blue-500/20 text-blue-300 border-blue-500/40' : 'bg-slate-800 text-slate-400 border-slate-700'
              }`}
            >
              {ir.detected ? 'OCCUPIED' : 'CLEAR'}
            </button>
          </div>

          <div className="space-y-1.5 text-[11px] text-slate-300">
            <div className="flex justify-between">
              <span className="text-slate-400">Monitored Lane:</span>
              <span className="font-semibold text-white">Emergency Lane 1</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Beam Break State:</span>
              <span className={`font-mono font-bold ${ir.detected ? 'text-emerald-400' : 'text-slate-500'}`}>
                {ir.detected ? '● BEAM INTERRUPTED' : '○ CLEAR (Continuous)'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Hardware Pin:</span>
              <span className="font-mono text-slate-300">GPIO 27 (Active LOW)</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Latency:</span>
              <span className="font-mono text-emerald-400 text-[10px]">{ir.responseLatencyMs} ms</span>
            </div>
          </div>

          {/* Mini progress bar */}
          <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className={`h-full transition-all duration-300 ${ir.detected ? 'bg-blue-500 w-full' : 'w-0'}`}
            />
          </div>
        </div>
      </div>

      {/* Fusion Engine Decision Box */}
      <div className={`rounded-xl border p-4 transition-all ${
        isEmergencyActive
          ? 'border-emerald-500/60 bg-emerald-950/40 shadow-xl shadow-emerald-950/40'
          : 'border-slate-800 bg-slate-900/70'
      }`}>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-2.5">
          <div className="flex items-center gap-2">
            {isEmergencyActive ? (
              <CheckCircle2 size={20} className="text-emerald-400 animate-bounce" />
            ) : (
              <AlertTriangle size={20} className="text-slate-500" />
            )}
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-slate-200">
                Fusion Engine Status: {isEmergencyActive ? '🚨 EMERGENCY CORRIDOR ENGAGED' : 'MONITORING STANDBY'}
              </p>
              <p className="text-[11px] text-slate-400">
                Decision: {fusionState.decisionRationale}
              </p>
            </div>
          </div>

          {/* Fusion Score Badge */}
          <div className="text-right">
            <span className="text-[10px] uppercase font-bold text-slate-400">Overall Fusion Score</span>
            <p className={`text-lg font-black font-mono ${
              fusionScore >= 80 ? 'text-emerald-300' : fusionScore >= 35 ? 'text-amber-300' : 'text-slate-500'
            }`}>
              {fusionScore}%
            </p>
          </div>
        </div>

        {/* Master Weighted Fusion Progress Bar */}
        <div className="relative h-3 w-full overflow-hidden rounded-full bg-slate-800/90 border border-slate-700/50">
          <div
            className={`h-full transition-all duration-500 ${
              isEmergencyActive
                ? 'bg-gradient-to-r from-emerald-500 to-teal-400 shadow-md shadow-emerald-500/50'
                : fusionScore >= 35
                ? 'bg-amber-500'
                : 'bg-slate-600'
            }`}
            style={{ width: `${Math.max(5, fusionScore)}%` }}
          />
        </div>

        {/* Convergence flow badges */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono text-slate-400 border-t border-slate-800/60 pt-2">
          <span>VISION: {vision.detected ? '✓ 87.6%' : '○ STANDBY'}</span>
          <span>+</span>
          <span>ACOUSTIC: {acoustic.detected ? '✓ 93.2%' : '○ STANDBY'}</span>
          <span>+</span>
          <span>IR BEAM: {ir.detected ? '✓ OCCUPIED' : '○ CLEAR'}</span>
          <span>➔</span>
          <span className={`font-bold ${isEmergencyActive ? 'text-emerald-400' : 'text-slate-400'}`}>
            OUTPUT: {isEmergencyActive ? 'FORCED GREEN (CORRIDOR LOCK)' : 'NORMAL CYCLE'}
          </span>
        </div>

        {/* 6-Phase Fusion Engine State Machine Visualizer */}
        <div className="mt-3 pt-3 border-t border-slate-800/80">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider">
              Fusion Engine State Machine
            </span>
            <span className={`text-[10.5px] font-mono font-bold px-2 py-0.5 rounded border ${
              isEmergencyActive
                ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40 animate-pulse'
                : acoustic.detected
                ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                : 'bg-slate-800 text-slate-400 border-slate-700'
            }`}>
              {isEmergencyActive
                ? (ir.detected ? 'STATE 4: PREEMPTION_ACTIVE' : 'STATE 5: CLEARING_INTERSECTION')
                : (vision.detected && acoustic.detected)
                ? 'STATE 3: VISION_CONFIRMED'
                : acoustic.detected
                ? 'STATE 2: ACOUSTIC_VERIFYING'
                : 'STATE 1: IDLE_MONITORING'}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-1.5">
            {[
              { id: '1', key: 'IDLE', label: 'IDLE', desc: 'Standby' },
              { id: '2', key: 'ACOUSTIC', label: 'ACOUSTIC', desc: 'Verifying' },
              { id: '3', key: 'VISION', label: 'VISION', desc: 'Confirmed' },
              { id: '4', key: 'PREEMPT', label: 'PREEMPTION', desc: 'Corridor Lock' },
              { id: '5', key: 'CLEARING', label: 'CLEARING', desc: 'IR Exit' },
              { id: '6', key: 'RECOVERY', label: 'RECOVERY', desc: 'Yellow/Red' }
            ].map((st) => {
              const activeKey = isEmergencyActive
                ? (ir.detected ? 'PREEMPT' : 'CLEARING')
                : (vision.detected && acoustic.detected)
                ? 'VISION'
                : acoustic.detected
                ? 'ACOUSTIC'
                : 'IDLE'
              const isActive = activeKey === st.key

              return (
                <div
                  key={st.key}
                  className={`rounded-lg border px-2 py-1.5 text-center transition-all ${
                    isActive
                      ? 'border-cyan-500/80 bg-cyan-950/80 text-cyan-200 ring-1 ring-cyan-400 shadow-md shadow-cyan-950'
                      : 'border-slate-800/80 bg-slate-900/40 text-slate-500'
                  }`}
                >
                  <span className="text-[9px] font-mono font-bold block text-slate-400">{st.id}</span>
                  <span className="text-[10px] font-bold font-mono block leading-tight">{st.label}</span>
                  <span className="text-[8.5px] text-slate-500 block">{st.desc}</span>
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}
