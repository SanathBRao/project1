import { useTrafficData } from '../context/TrafficDataContext'
import { Badge } from '../components/common/Badge'
import { Panel } from '../components/common/Panel'

function TDOACompass({ angle }: { angle: number }) {
  const rad = (angle * Math.PI) / 180
  const r = 70, cx = 100, cy = 100
  const nx = cx + r * Math.sin(rad), ny = cy - r * Math.cos(rad)
  return (
    <div className="tdoa-radar mx-auto flex h-52 w-52 items-center justify-center rounded-full border border-[#22C55E]/25">
      <svg width={200} height={200} viewBox="0 0 200 200">
        <circle cx={100} cy={100} r={88} fill="none" stroke="rgba(148,163,184,0.12)" strokeWidth={1} />
        <circle cx={100} cy={100} r={60} fill="none" stroke="rgba(148,163,184,0.08)" strokeWidth={1} />
        <circle cx={100} cy={100} r={30} fill="none" stroke="rgba(148,163,184,0.05)" strokeWidth={1} />
        <text x={100} y={16} textAnchor="middle" fontSize={12} fill="#94a3b8">N</text>
        <text x={188} y={105} textAnchor="middle" fontSize={12} fill="#94a3b8">E</text>
        <text x={100} y={194} textAnchor="middle" fontSize={12} fill="#94a3b8">S</text>
        <text x={12} y={105} textAnchor="middle" fontSize={12} fill="#94a3b8">W</text>
        {/* Crosshairs */}
        <line x1={100} y1={15} x2={100} y2={185} stroke="rgba(148,163,184,0.1)" strokeWidth={1}/>
        <line x1={15} y1={100} x2={185} y2={100} stroke="rgba(148,163,184,0.1)" strokeWidth={1}/>
        {/* Direction needle */}
        <line x1={cx} y1={cy} x2={nx} y2={ny} stroke="#22C55E" strokeWidth={3} strokeLinecap="round" />
        <circle cx={cx} cy={cy} r={5} fill="#22C55E" />
        <circle cx={nx} cy={ny} r={4} fill="#22C55E" fillOpacity={0.6} />
      </svg>
    </div>
  )
}

export function AIDetection() {
  const { ai, sensors } = useTrafficData()

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold text-[#F8FAFC]">AI Detection System</h2>
      <div className="grid gap-4 lg:grid-cols-2">
        {/* Acoustic Detection */}
        <Panel title="Acoustic Detection" eyebrow="CNN-LSTM Model">
          <div className="grid grid-cols-2 gap-3 mb-4">
            {[
              { label: 'Status', value: ai.acoustic, tone: 'green' },
              { label: 'Confidence', value: `${ai.confidence.toFixed(1)}%`, tone: 'white' },
              { label: 'Siren Type', value: ai.siren, tone: 'blue' },
              { label: 'Model', value: ai.model, tone: 'white' },
            ].map((item) => (
              <div key={item.label} className="rounded-lg border border-slate-700/50 bg-slate-800/40 p-3">
                <p className="text-xs text-slate-400 mb-1">{item.label}</p>
                <p className={`font-bold text-sm ${item.tone === 'green' ? 'text-[#86EFAC]' : item.tone === 'blue' ? 'text-[#93C5FD]' : 'text-white'}`}>{item.value}</p>
              </div>
            ))}
          </div>
          <div className="space-y-2 text-sm">
            <div className="flex items-center justify-between rounded-md border border-slate-700/40 bg-slate-800/30 px-3 py-2">
              <span className="text-slate-400">Feature Extraction</span>
              <Badge tone="blue">{ai.feature}</Badge>
            </div>
            <div className="flex items-center justify-between rounded-md border border-slate-700/40 bg-slate-800/30 px-3 py-2">
              <span className="text-slate-400">Last Detection</span>
              <span className="font-mono text-[#FCD34D]">{ai.lastDetection}</span>
            </div>
          </div>
        </Panel>

        {/* TDOA */}
        <Panel title="TDOA Direction Finder" eyebrow="Time Difference of Arrival">
          <TDOACompass angle={ai.angle} />
          <div className="mt-4 grid grid-cols-2 gap-3 text-center">
            <div className="rounded-lg border border-slate-700/50 bg-slate-800/30 py-3">
              <p className="text-xs text-slate-400">Direction</p>
              <p className="mt-1 text-base font-bold text-[#86EFAC]">{ai.direction}</p>
            </div>
            <div className="rounded-lg border border-slate-700/50 bg-slate-800/30 py-3">
              <p className="text-xs text-slate-400">Bearing Angle</p>
              <p className="mt-1 text-base font-bold text-[#F8FAFC]">{ai.angle}°</p>
            </div>
          </div>
        </Panel>

        {/* Sensor Health */}
        <Panel title="Sensor Health" eyebrow="Hardware Status" className="lg:col-span-2">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { label: '🎙 Microphones', value: sensors.microphones, ok: true },
              { label: '🔴 IR Sensors', value: sensors.ir, ok: true },
              { label: '📡 ESP32', value: sensors.esp32, ok: true },
              { label: '🍓 Raspberry Pi', value: sensors.raspberryPi, ok: true },
            ].map((s) => (
              <div key={s.label} className="rounded-xl border border-[#22C55E]/20 bg-[#22C55E]/6 p-4 text-center">
                <p className="mb-2 text-sm text-slate-400">{s.label}</p>
                <Badge tone="green">{s.value}</Badge>
              </div>
            ))}
          </div>
        </Panel>
      </div>
    </div>
  )
}
