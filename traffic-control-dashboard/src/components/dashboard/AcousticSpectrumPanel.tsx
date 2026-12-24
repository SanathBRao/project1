import { useSTMS } from '../../context/STMSContext'
import { Mic } from 'lucide-react'

export function AcousticSpectrumPanel() {
  const { fusionState } = useSTMS()
  const { acoustic } = fusionState

  return (
    <div className="rounded-2xl border border-slate-800 bg-[#0B1220]/90 backdrop-blur shadow-2xl p-4 sm:p-5">
      {/* Header */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 pb-3">
        <div className="flex items-center gap-2.5">
          <div className="grid h-8 w-8 place-items-center rounded-lg border border-purple-500/30 bg-purple-500/10 text-purple-400">
            <Mic size={18} className={acoustic.detected ? 'animate-bounce' : ''} />
          </div>
          <div>
            <h2 className="text-sm font-bold text-white uppercase tracking-wider">
              Acoustic DSP & Siren Sweep Spectrum
            </h2>
            <p className="text-[11px] text-slate-400">
              INMP441 I2S Mic • 256-point Radix-2 FFT • Frequency Modulation Tracker
            </p>
          </div>
        </div>

        {/* Status Pill */}
        <div className="flex items-center gap-2">
          <div className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-bold ${
            acoustic.detected
              ? 'border-purple-500/40 bg-purple-950/80 text-purple-300 animate-pulse'
              : 'border-slate-800 bg-slate-900/60 text-slate-400'
          }`}>
            <span className={`h-2 w-2 rounded-full ${acoustic.detected ? 'bg-purple-400' : 'bg-slate-600'}`} />
            <span>{acoustic.detected ? 'SIREN DETECTED (SWEEP ACTIVE)' : 'AMBIENT TRAFFIC NOISE'}</span>
          </div>
        </div>
      </div>

      {/* Real-Time FFT Spectrum Visualizer */}
      <div className="rounded-xl border border-slate-800/80 bg-slate-950/80 p-3.5 shadow-inner mb-3">
        <div className="flex items-center justify-between mb-2 text-[10px] font-mono text-slate-400">
          <span>SPECTRUM ANALYZER (200 Hz — 2000 Hz)</span>
          <span className="text-purple-400 font-bold">
            Peak: {acoustic.peakFrequencyHz} Hz • Δf = {acoustic.sweepSpanHz} Hz
          </span>
        </div>

        {/* Animated FFT Frequency Bins */}
        <div className="flex h-24 items-end justify-between gap-1.5 pt-2">
          {acoustic.fftBins.map((val, idx) => {
            const freqHz = 200 + idx * 110
            const isSirenBand = freqHz >= 600 && freqHz <= 1300

            return (
              <div key={idx} className="flex-1 flex flex-col items-center gap-1">
                <div
                  className={`w-full rounded-t transition-all duration-100 ${
                    acoustic.detected && isSirenBand
                      ? 'bg-gradient-to-t from-purple-600 via-fuchsia-500 to-amber-300 shadow-sm shadow-purple-500/50'
                      : isSirenBand
                      ? 'bg-purple-900/50'
                      : 'bg-slate-800/60'
                  }`}
                  style={{ height: `${Math.max(6, val)}%` }}
                />
                <span className="text-[7.5px] font-mono text-slate-500">
                  {freqHz > 999 ? `${(freqHz / 1000).toFixed(1)}k` : freqHz}
                </span>
              </div>
            )
          })}
        </div>

        {/* Siren Target Band Bracket Overlay */}
        <div className="mt-2 flex items-center justify-between text-[9px] font-mono text-slate-400 border-t border-slate-800/80 pt-1.5">
          <span className="text-slate-500">Engine Rumble (&lt;500Hz)</span>
          <span className="text-purple-300 font-bold">▲ SIREN BAND (600 Hz — 1300 Hz) ▲</span>
          <span className="text-slate-500">Tire Screech (&gt;1500Hz)</span>
        </div>
      </div>

      {/* DSP Filter Diagnostic Badges */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-2.5">
          <span className="text-[10px] uppercase font-bold text-slate-400">Dominant Pitch</span>
          <p className="mt-0.5 font-mono font-bold text-purple-300 text-sm">
            {acoustic.peakFrequencyHz} Hz
          </p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-2.5">
          <span className="text-[10px] uppercase font-bold text-slate-400">Sweep Modulation</span>
          <p className="mt-0.5 font-mono font-bold text-emerald-400 text-sm">
            Δ {acoustic.sweepSpanHz} Hz
          </p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-2.5">
          <span className="text-[10px] uppercase font-bold text-slate-400">Anti-Horn Filter</span>
          <p className="mt-0.5 font-bold text-emerald-400 text-[11px]">
            {acoustic.detected ? '✓ Static Horn Rejected' : 'Standby'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-2.5">
          <span className="text-[10px] uppercase font-bold text-slate-400">Spectral Purity</span>
          <p className="mt-0.5 font-mono font-bold text-cyan-300 text-sm">
            {acoustic.spectralPurityPercent}% (Pure Tone)
          </p>
        </div>
      </div>
    </div>
  )
}
