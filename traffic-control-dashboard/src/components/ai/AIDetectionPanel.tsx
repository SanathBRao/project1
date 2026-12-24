import { useTrafficData } from '../../context/TrafficDataContext'
import { Panel } from '../common/Panel'
import { Badge } from '../common/Badge'

// Animated TDOA compass
function TDOACompass({ angle, active = true }: { angle: number; active?: boolean }) {
  const rad = (angle * Math.PI) / 180
  const r = 38
  const cx = 50
  const cy = 50
  const needleX = active ? cx + r * Math.sin(rad) : cx
  const needleY = active ? cy - r * Math.cos(rad) : cy - 10

  return (
    <div className="tdoa-radar relative mx-auto flex h-28 w-28 items-center justify-center rounded-full border border-slate-700/50 bg-slate-900/40">
      <svg width={100} height={100} viewBox="0 0 100 100" className="absolute inset-0">
        {/* Compass rings */}
        <circle cx={50} cy={50} r={44} fill="none" stroke="rgba(148,163,184,0.15)" strokeWidth={1} />
        <circle cx={50} cy={50} r={30} fill="none" stroke="rgba(148,163,184,0.08)" strokeWidth={1} />
        {/* Cardinal labels */}
        <text x={50} y={10} textAnchor="middle" fontSize={8} fill="#94a3b8">N</text>
        <text x={93} y={53} textAnchor="middle" fontSize={8} fill="#94a3b8">E</text>
        <text x={50} y={96} textAnchor="middle" fontSize={8} fill="#94a3b8">S</text>
        <text x={7} y={53} textAnchor="middle" fontSize={8} fill="#94a3b8">W</text>
        {/* Sweep pulse */}
        {active && <circle cx={50} cy={50} r={18} fill="rgba(34,197,94,0.06)" />}
        {/* Needle */}
        <line
          x1={cx}
          y1={cy}
          x2={needleX}
          y2={needleY}
          stroke={active ? '#22C55E' : '#64748b'}
          strokeWidth={2}
          strokeLinecap="round"
        />
        {/* Center dot */}
        <circle cx={50} cy={50} r={3} fill={active ? '#22C55E' : '#64748b'} />
      </svg>
    </div>
  )
}

export function AIDetectionPanel() {
  const { ai, mode, systemStatus } = useTrafficData()
  const isAcousticActive = Boolean(systemStatus?.devices?.acoustic_ai?.is_active || mode === 'demo')
  const isSirenDetected = ai.acoustic === 'ACTIVE_EMERGENCY'

  return (
    <Panel title="Acoustic AI & Siren Classification" eyebrow={mode === 'demo' ? 'DEMO SIMULATION' : '2D Audio CNN'}>
      {/* Acoustic status header */}
      <div className="mb-4 grid grid-cols-2 gap-3 text-xs">
        <div className={`rounded-xl border p-3 ${
          isSirenDetected
            ? 'border-rose-500/40 bg-rose-500/10'
            : isAcousticActive
            ? 'border-emerald-500/30 bg-emerald-500/10'
            : 'border-slate-800 bg-slate-900/60'
        }`}>
          <p className="font-bold uppercase tracking-wider text-slate-400 text-[10px]">Acoustic AI Feed</p>
          <div className="mt-1 flex items-center gap-2">
            <span className={`h-2 w-2 rounded-full ${
              isSirenDetected ? 'bg-rose-400 animate-ping' : isAcousticActive ? 'bg-emerald-400' : 'bg-slate-600'
            }`} />
            <span className={`font-bold ${
              isSirenDetected ? 'text-rose-300' : isAcousticActive ? 'text-emerald-300' : 'text-slate-500'
            }`}>
              {isAcousticActive ? (isSirenDetected ? 'SIREN ACTIVE' : 'CONNECTED') : 'NO DATA'}
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3">
          <p className="font-bold uppercase tracking-wider text-slate-400 text-[10px]">Inference Confidence</p>
          <p className={`mt-1 text-sm font-black ${isAcousticActive ? 'text-white' : 'text-slate-500'}`}>
            {isAcousticActive ? (ai.confidence > 0 ? `${ai.confidence.toFixed(1)}%` : '0.0% (Ambient)') : '—'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3">
          <p className="font-bold uppercase tracking-wider text-slate-400 text-[10px]">Acoustic Signature</p>
          <p className={`mt-1 font-semibold truncate ${isAcousticActive ? 'text-blue-300' : 'text-slate-500'}`}>
            {isAcousticActive ? ai.siren : 'Not connected'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3">
          <p className="font-bold uppercase tracking-wider text-slate-400 text-[10px]">Model Architecture</p>
          <p className="mt-1 font-semibold text-slate-300 truncate">
            {ai.model || '2D Log-Mel CNN'}
          </p>
        </div>
      </div>

      <div className="mb-3 flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900/40 px-3 py-2 text-xs">
        <span className="text-slate-400">Feature Extraction</span>
        <Badge tone={isAcousticActive ? 'blue' : 'white'}>{ai.feature}</Badge>
      </div>

      <div className="mb-4 flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900/40 px-3 py-2 text-xs">
        <span className="text-slate-400">Last Telemetry Event</span>
        <span className={`font-mono ${isAcousticActive ? 'text-amber-300 font-bold' : 'text-slate-500 italic'}`}>
          {ai.lastDetection}
        </span>
      </div>

      {/* TDOA Direction Finder */}
      <div className="border-t border-slate-800 pt-3 text-xs">
        <p className="mb-2 font-bold uppercase tracking-wider text-slate-400 text-[10px]">
          4-MEMS TDOA Direction Finder
        </p>
        <TDOACompass angle={ai.angle || 0} active={isAcousticActive && (ai.angle > 0 || isSirenDetected)} />
        <div className="mt-3 grid grid-cols-2 gap-3 text-center">
          <div className="rounded-xl border border-slate-800 bg-slate-900/40 py-2">
            <p className="text-[10px] text-slate-400 uppercase font-semibold">Direction</p>
            <p className={`text-xs font-bold ${isAcousticActive ? 'text-emerald-300' : 'text-slate-500'}`}>
              {isAcousticActive ? ai.direction : '—'}
            </p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-900/40 py-2">
            <p className="text-[10px] text-slate-400 uppercase font-semibold">TDOA Angle</p>
            <p className={`text-xs font-bold ${isAcousticActive && ai.angle ? 'text-white' : 'text-slate-500'}`}>
              {isAcousticActive && ai.angle ? `${ai.angle}°` : '—'}
            </p>
          </div>
        </div>
      </div>
    </Panel>
  )
}
