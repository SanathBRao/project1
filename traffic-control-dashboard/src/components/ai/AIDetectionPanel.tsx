import { useTrafficData } from '../../context/TrafficDataContext'
import { Panel } from '../common/Panel'
import { Badge } from '../common/Badge'

// Animated TDOA compass
function TDOACompass({ angle }: { angle: number }) {
  const rad = (angle * Math.PI) / 180
  const r = 38
  const cx = 50
  const cy = 50
  const needleX = cx + r * Math.sin(rad)
  const needleY = cy - r * Math.cos(rad)

  return (
    <div className="tdoa-radar relative mx-auto flex h-28 w-28 items-center justify-center rounded-full border border-[#22C55E]/25">
      <svg width={100} height={100} viewBox="0 0 100 100" className="absolute inset-0">
        {/* Compass rings */}
        <circle cx={50} cy={50} r={44} fill="none" stroke="rgba(148,163,184,0.15)" strokeWidth={1} />
        <circle cx={50} cy={50} r={30} fill="none" stroke="rgba(148,163,184,0.08)" strokeWidth={1} />
        {/* Cardinal labels */}
        <text x={50} y={10}  textAnchor="middle" fontSize={8} fill="#94a3b8">N</text>
        <text x={93} y={53}  textAnchor="middle" fontSize={8} fill="#94a3b8">E</text>
        <text x={50} y={96}  textAnchor="middle" fontSize={8} fill="#94a3b8">S</text>
        <text x={7}  y={53}  textAnchor="middle" fontSize={8} fill="#94a3b8">W</text>
        {/* Sweep pulse */}
        <circle cx={50} cy={50} r={18} fill="rgba(34,197,94,0.06)" />
        {/* Needle */}
        <line x1={cx} y1={cy} x2={needleX} y2={needleY} stroke="#22C55E" strokeWidth={2} strokeLinecap="round" />
        {/* Center dot */}
        <circle cx={50} cy={50} r={3} fill="#22C55E" />
      </svg>
    </div>
  )
}

export function AIDetectionPanel() {
  const { ai } = useTrafficData()

  return (
    <Panel title="AI Detection" eyebrow="CNN-LSTM · Acoustic">
      {/* Acoustic row */}
      <div className="mb-4 grid grid-cols-2 gap-3">
        <div className="rounded-lg border border-[#22C55E]/25 bg-[#22C55E]/8 p-3">
          <p className="text-xs font-semibold uppercase text-slate-400">Acoustic Status</p>
          <div className="mt-1 flex items-center gap-2">
            <span className="h-2 w-2 animate-pulse rounded-full bg-[#22C55E]" />
            <span className="text-sm font-bold text-[#86EFAC]">{ai.acoustic}</span>
          </div>
        </div>
        <div className="rounded-lg border border-slate-700/50 bg-slate-800/40 p-3">
          <p className="text-xs font-semibold uppercase text-slate-400">Confidence</p>
          <p className="mt-1 text-sm font-bold text-[#F8FAFC]">{ai.confidence.toFixed(1)}%</p>
        </div>
        <div className="rounded-lg border border-slate-700/50 bg-slate-800/40 p-3">
          <p className="text-xs font-semibold uppercase text-slate-400">Siren Type</p>
          <p className="mt-1 text-sm font-bold text-[#93C5FD]">{ai.siren}</p>
        </div>
        <div className="rounded-lg border border-slate-700/50 bg-slate-800/40 p-3">
          <p className="text-xs font-semibold uppercase text-slate-400">Model</p>
          <p className="mt-1 text-sm font-bold text-[#F8FAFC]">{ai.model}</p>
        </div>
      </div>

      <div className="mb-4 flex items-center justify-between rounded-lg border border-slate-700/50 bg-slate-800/30 px-3 py-2">
        <span className="text-xs text-slate-400">Feature</span>
        <Badge tone="blue">{ai.feature}</Badge>
      </div>
      <div className="mb-5 flex items-center justify-between rounded-lg border border-slate-700/50 bg-slate-800/30 px-3 py-2">
        <span className="text-xs text-slate-400">Last Detection</span>
        <span className="font-mono text-sm text-[#FCD34D]">{ai.lastDetection}</span>
      </div>

      {/* TDOA */}
      <div className="border-t border-slate-700/50 pt-4">
        <p className="mb-3 text-xs font-semibold uppercase text-slate-400">TDOA Direction Finder</p>
        <TDOACompass angle={ai.angle} />
        <div className="mt-3 grid grid-cols-2 gap-3 text-center">
          <div className="rounded-lg border border-slate-700/50 bg-slate-800/30 py-2">
            <p className="text-xs text-slate-400">Direction</p>
            <p className="text-sm font-bold text-[#86EFAC]">{ai.direction}</p>
          </div>
          <div className="rounded-lg border border-slate-700/50 bg-slate-800/30 py-2">
            <p className="text-xs text-slate-400">Angle</p>
            <p className="text-sm font-bold text-[#F8FAFC]">{ai.angle}°</p>
          </div>
        </div>
      </div>
    </Panel>
  )
}
