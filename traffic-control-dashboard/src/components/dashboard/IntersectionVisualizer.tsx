import { useSTMS } from '../../context/STMSContext'
import { Siren, Radio } from 'lucide-react'

export function IntersectionVisualizer() {
  const { junction1, junction2, junction3, fusionState, isEmergencyActive } = useSTMS()

  return (
    <div className="relative overflow-hidden rounded-2xl border border-slate-800 bg-[#0B1220]/90 backdrop-blur shadow-2xl p-4 sm:p-5">
      {/* Panel Header */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="grid h-8 w-8 place-items-center rounded-lg border border-cyan-500/30 bg-cyan-500/10 text-cyan-400">
            <Radio size={18} className={isEmergencyActive ? 'animate-pulse' : ''} />
          </div>
          <div>
            <h2 className="text-sm font-bold text-white uppercase tracking-wider">
              Three-Signal Emergency Green Corridor Grid
            </h2>
            <p className="text-[11px] text-slate-400">
              Signal 1 (Approach) ➔ Signal 2 (Main Junction Crossroad) ➔ Signal 3 (Ahead of Junction)
            </p>
          </div>
        </div>

        {/* Emergency status pill */}
        <div className="flex items-center gap-2">
          {isEmergencyActive ? (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-500/50 bg-emerald-950/80 px-3 py-1 text-xs font-black text-emerald-300 shadow-lg shadow-emerald-950/50 animate-pulse">
              <Siren size={15} className="text-emerald-400" />
              <span>3-SIGNAL GREEN CORRIDOR ACTIVE — CLEAR TRAJECTORY</span>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 rounded-xl border border-slate-700/60 bg-slate-900/80 px-2.5 py-1 text-xs font-semibold text-slate-300">
              <span className="h-2 w-2 rounded-full bg-emerald-400" />
              <span>NORMAL TRAFFIC CYCLE</span>
            </div>
          )}
        </div>
      </div>

      {/* Main Top-Down SVG Visualizer */}
      <div className="relative w-full rounded-xl border border-slate-800/80 bg-[#070D18] p-2 sm:p-4 overflow-hidden shadow-inner">
        <svg
          viewBox="0 0 920 480"
          className="w-full h-auto select-none"
          style={{ minHeight: '340px' }}
        >
          <defs>
            {/* Road Textures & Gradients */}
            <linearGradient id="roadGrad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#131B2E" />
              <stop offset="100%" stopColor="#0E1626" />
            </linearGradient>

            <linearGradient id="corridorGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="rgba(16, 185, 129, 0.05)" />
              <stop offset="50%" stopColor="rgba(16, 185, 129, 0.35)" />
              <stop offset="100%" stopColor="rgba(16, 185, 129, 0.05)" />
            </linearGradient>

            <filter id="glowGreen" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="6" result="blur" />
              <feComposite in="SourceGraphic" in2="blur" operator="over" />
            </filter>

            <filter id="glowRed" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="5" result="blur" />
              <feComposite in="SourceGraphic" in2="blur" operator="over" />
            </filter>
          </defs>

          {/* Background Grid Lines */}
          <pattern id="gridPattern" width="30" height="30" patternUnits="userSpaceOnUse">
            <path d="M 30 0 L 0 0 0 30" fill="none" stroke="rgba(51, 65, 85, 0.15)" strokeWidth="0.8" />
          </pattern>
          <rect width="920" height="480" fill="url(#gridPattern)" />

          {/* ═══════════════════════════════════════════════════════════════ */}
          {/* 1. ROAD INFRASTRUCTURE                                          */}
          {/* ═══════════════════════════════════════════════════════════════ */}

          {/* Main Corridor Road (East-West MG Road Corridor: Across all 3 signals) */}
          <rect x="30" y="160" width="860" height="160" fill="url(#roadGrad)" rx="6" stroke="#1E293B" strokeWidth="1.5" />

          {/* Signal 1 Approach Entry Crossroad (Residency) */}
          <rect x="180" y="20" width="110" height="440" fill="url(#roadGrad)" rx="6" stroke="#1E293B" strokeWidth="1.5" />

          {/* Signal 2 Main Junction Crossroad (Brigade Road) */}
          <rect x="470" y="20" width="120" height="440" fill="url(#roadGrad)" rx="6" stroke="#1E293B" strokeWidth="1.5" />

          {/* Road Center Divider Dashes (Horizontal Main Corridor) */}
          <line x1="30" y1="240" x2="175" y2="240" stroke="#E2E8F0" strokeWidth="2.5" strokeDasharray="16, 12" opacity="0.4" />
          <line x1="295" y1="240" x2="465" y2="240" stroke="#E2E8F0" strokeWidth="2.5" strokeDasharray="16, 12" opacity="0.4" />
          <line x1="595" y1="240" x2="890" y2="240" stroke="#E2E8F0" strokeWidth="2.5" strokeDasharray="16, 12" opacity="0.4" />

          {/* Stop Bars at Signal 1 */}
          <line x1="175" y1="165" x2="175" y2="235" stroke="#F8FAFC" strokeWidth="4" opacity="0.8" />
          <line x1="295" y1="245" x2="295" y2="315" stroke="#F8FAFC" strokeWidth="4" opacity="0.8" />

          {/* Stop Bars at Signal 2 */}
          <line x1="465" y1="165" x2="465" y2="235" stroke="#F8FAFC" strokeWidth="4" opacity="0.8" />
          <line x1="595" y1="245" x2="595" y2="315" stroke="#F8FAFC" strokeWidth="4" opacity="0.8" />

          {/* Stop Bar at Signal 3 (Ahead of Junction Exit) */}
          <line x1="720" y1="165" x2="720" y2="235" stroke="#F8FAFC" strokeWidth="4" opacity="0.8" />

          {/* ═══════════════════════════════════════════════════════════════ */}
          {/* 2. ACTIVE GREEN CORRIDOR OVERLAY (WHEN EMERGENCY IS ACTIVE)     */}
          {/* ═══════════════════════════════════════════════════════════════ */}
          {isEmergencyActive && (
            <g>
              {/* Glowing unbroken green corridor pathway */}
              <rect x="30" y="165" width="860" height="70" fill="url(#corridorGrad)" filter="url(#glowGreen)" />

              {/* Clearance Flow Chevrons across the full 3-signal line */}
              {[80, 160, 240, 330, 420, 510, 600, 690, 780, 850].map((cx, idx) => (
                <path
                  key={idx}
                  d={`M ${cx} 190 L ${cx + 18} 200 L ${cx} 210`}
                  fill="none"
                  stroke="#10B981"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="animate-pulse"
                />
              ))}

              <text x="470" y="185" textAnchor="middle" fill="#34D399" fontSize="11" fontWeight="bold" letterSpacing="2">
                ⚡ 3-SIGNAL CONTINUOUS GREEN CORRIDOR: APPROACH ➔ MAIN JUNCTION ➔ AHEAD ROUTE ⚡
              </text>
            </g>
          )}

          {/* ═══════════════════════════════════════════════════════════════ */}
          {/* 3. HARDWARE SYNCHRONIZATION DATA BUS (GPIO 22 / GPIO 23)        */}
          {/* ═══════════════════════════════════════════════════════════════ */}
          <g>
            {/* Sync Cable connecting Master (Breadboard 1) to Slave (Breadboard 2) */}
            <path
              d="M 235 125 L 235 90 L 530 90 L 530 125"
              fill="none"
              stroke="#0284C7"
              strokeWidth="2.5"
              strokeDasharray="6, 4"
              opacity="0.8"
            />
            {/* Second bus extension to Signal 3 controller */}
            <path
              d="M 530 90 L 745 90 L 745 125"
              fill="none"
              stroke="#0284C7"
              strokeWidth="2"
              strokeDasharray="4, 4"
              opacity="0.6"
            />
            {/* Pulse Indicator */}
            <circle cx="380" cy="90" r="5" fill="#38BDF8" className="animate-ping" />
            <rect x="300" y="75" width="165" height="28" rx="6" fill="#0B1324" stroke="#0284C7" strokeWidth="1.2" />
            <text x="382" y="93" textAnchor="middle" fill="#7DD3FC" fontSize="9" fontWeight="bold" fontFamily="monospace">
              GPIO 22: {junction1.gpio22 ? 'HIGH (1)' : 'LOW (0)'} | GPIO 23: {junction1.gpio23 ? 'HIGH (1)' : 'LOW (0)'}
            </text>
          </g>

          {/* ═══════════════════════════════════════════════════════════════ */}
          {/* 4. SENSORS & FOV CONES AT APPROACH (MASTER)                     */}
          {/* ═══════════════════════════════════════════════════════════════ */}

          {/* ESP32-CAM Field of View Cone */}
          <g>
            <path
              d="M 140 140 L 40 170 L 40 230 Z"
              fill={fusionState.vision.detected ? 'rgba(249, 115, 22, 0.18)' : 'rgba(56, 189, 248, 0.08)'}
              stroke={fusionState.vision.detected ? '#F97316' : '#38BDF8'}
              strokeWidth="1"
              strokeDasharray="3, 3"
            />
            <rect x="135" y="125" width="20" height="20" rx="4" fill="#1E293B" stroke="#0284C7" strokeWidth="1.5" />
            <circle cx="145" cy="135" r="3.5" fill={fusionState.vision.detected ? '#F97316' : '#38BDF8'} />
            <text x="145" y="118" textAnchor="middle" fill="#94A3B8" fontSize="8" fontWeight="bold">
              ESP32-CAM
            </text>
          </g>

          {/* INMP441 Acoustic Range Wave */}
          <g>
            <circle
              cx="160"
              cy="200"
              r={fusionState.acoustic.detected ? 55 : 40}
              fill="none"
              stroke={fusionState.acoustic.detected ? '#A855F7' : 'rgba(148, 163, 184, 0.2)'}
              strokeWidth="1.5"
              strokeDasharray="4, 4"
              className={fusionState.acoustic.detected ? 'animate-pulse' : ''}
            />
            <text x="160" y="270" textAnchor="middle" fill="#C084FC" fontSize="7.5" fontWeight="bold">
              🎤 I2S MIC
            </text>
          </g>

          {/* IR Break-Beam Sensor Line on Lane 1 */}
          <g>
            <line
              x1="172"
              y1="170"
              x2="172"
              y2="230"
              stroke={fusionState.ir.detected ? '#EF4444' : '#22C55E'}
              strokeWidth="3"
              strokeDasharray="2, 2"
              className={fusionState.ir.detected ? 'animate-pulse' : ''}
            />
            <text x="172" y="156" textAnchor="middle" fill="#4ADE80" fontSize="7.5" fontWeight="bold">
              IR BEAM
            </text>
          </g>

          {/* ═══════════════════════════════════════════════════════════════ */}
          {/* 5. THE THREE TRAFFIC SIGNAL HEADS                                */}
          {/* ═══════════════════════════════════════════════════════════════ */}

          {/* Signal 1: Approach Signal (Master ESP32) */}
          <g transform="translate(195, 115)">
            <rect x="0" y="0" width="44" height="20" rx="5" fill="#090E1A" stroke="#334155" strokeWidth="1.5" />
            <circle cx="9" cy="10" r="5" fill={junction1.signal === 'RED' ? '#EF4444' : '#331B1E'} filter={junction1.signal === 'RED' ? 'url(#glowRed)' : undefined} />
            <circle cx="22" cy="10" r="5" fill={junction1.signal === 'YELLOW' ? '#F59E0B' : '#332712'} />
            <circle cx="35" cy="10" r="5" fill={junction1.signal === 'GREEN' ? '#10B981' : '#0B291E'} filter={junction1.signal === 'GREEN' ? 'url(#glowGreen)' : undefined} />
            <text x="22" y="-6" textAnchor="middle" fill="#E2E8F0" fontSize="9" fontWeight="bold">
              SIGNAL 1: APPROACH
            </text>
            <text x="22" y="32" textAnchor="middle" fill={junction1.signal === 'GREEN' ? '#34D399' : '#F87171'} fontSize="8.5" fontWeight="bold">
              {junction1.signal} ({junction1.timerSeconds}s)
            </text>
          </g>

          {/* Signal 2: Main Junction Crossroad (Slave ESP32 GPIO 25/26/33) */}
          <g transform="translate(485, 115)">
            <rect x="0" y="0" width="44" height="20" rx="5" fill="#090E1A" stroke="#334155" strokeWidth="1.5" />
            <circle cx="9" cy="10" r="5" fill={junction2.signal === 'RED' ? '#EF4444' : '#331B1E'} filter={junction2.signal === 'RED' ? 'url(#glowRed)' : undefined} />
            <circle cx="22" cy="10" r="5" fill={junction2.signal === 'YELLOW' ? '#F59E0B' : '#332712'} />
            <circle cx="35" cy="10" r="5" fill={junction2.signal === 'GREEN' ? '#10B981' : '#0B291E'} filter={junction2.signal === 'GREEN' ? 'url(#glowGreen)' : undefined} />
            <text x="22" y="-6" textAnchor="middle" fill="#E2E8F0" fontSize="9" fontWeight="bold">
              SIGNAL 2: CROSSROAD
            </text>
            <text x="22" y="32" textAnchor="middle" fill={junction2.signal === 'GREEN' ? '#34D399' : '#F87171'} fontSize="8.5" fontWeight="bold">
              {junction2.signal} ({junction2.timerSeconds}s)
            </text>
          </g>

          {/* Signal 3: Ahead of Junction Corridor Exit (Slave ESP32 GPIO 18/19/21) */}
          <g transform="translate(730, 115)">
            <rect x="0" y="0" width="44" height="20" rx="5" fill="#090E1A" stroke="#334155" strokeWidth="1.5" />
            <circle cx="9" cy="10" r="5" fill={junction3.signal === 'RED' ? '#EF4444' : '#331B1E'} filter={junction3.signal === 'RED' ? 'url(#glowRed)' : undefined} />
            <circle cx="22" cy="10" r="5" fill={junction3.signal === 'YELLOW' ? '#F59E0B' : '#332712'} />
            <circle cx="35" cy="10" r="5" fill={junction3.signal === 'GREEN' ? '#10B981' : '#0B291E'} filter={junction3.signal === 'GREEN' ? 'url(#glowGreen)' : undefined} />
            <text x="22" y="-6" textAnchor="middle" fill="#E2E8F0" fontSize="9" fontWeight="bold">
              SIGNAL 3: AHEAD ROUTE
            </text>
            <text x="22" y="32" textAnchor="middle" fill={junction3.signal === 'GREEN' ? '#34D399' : '#F87171'} fontSize="8.5" fontWeight="bold">
              {junction3.signal} ({junction3.timerSeconds}s)
            </text>
          </g>

          {/* ═══════════════════════════════════════════════════════════════ */}
          {/* 6. VEHICLES (NORMAL CARS + TOY AMBULANCE)                       */}
          {/* ═══════════════════════════════════════════════════════════════ */}

          {/* Crossroad Traffic Queue (Halted at Signal 2 on RED) */}
          <g>
            <rect x="500" y="35" width="20" height="32" rx="4" fill="#334155" stroke="#475569" strokeWidth="1" />
            <rect x="500" y="75" width="20" height="30" rx="4" fill="#1E293B" stroke="#475569" strokeWidth="1" />
            <rect x="530" y="340" width="20" height="32" rx="4" fill="#334155" stroke="#475569" strokeWidth="1" />
            <rect x="530" y="385" width="20" height="30" rx="4" fill="#1E293B" stroke="#475569" strokeWidth="1" />
          </g>

          {/* Normal Traffic on Corridor Lane 2 */}
          <g>
            <rect x="360" y="260" width="40" height="22" rx="4" fill="#334155" stroke="#64748B" strokeWidth="1" />
            <rect x="660" y="260" width="40" height="22" rx="4" fill="#1E293B" stroke="#475569" strokeWidth="1" />
          </g>

          {/* 🚑 TOY AMBULANCE IN EMERGENCY LANE 1 */}
          <g transform={`translate(${isEmergencyActive ? 350 : (fusionState.vision.detected ? 120 : 50)}, 182)`}>
            <rect x="0" y="0" width="54" height="26" rx="5" fill="#FFFFFF" stroke="#EF4444" strokeWidth="2" />
            <rect x="17" y="10" width="14" height="4" fill="#EF4444" />
            <rect x="22" y="5" width="4" height="14" fill="#EF4444" />
            <rect x="38" y="4" width="9" height="18" rx="2" fill="#1E293B" />
            <rect x="19" y="1" width="5" height="3.5" rx="1" fill={isEmergencyActive ? '#EF4444' : '#94A3B8'} className={isEmergencyActive ? 'animate-ping' : ''} />
            <rect x="25" y="1" width="5" height="3.5" rx="1" fill={isEmergencyActive ? '#3B82F6' : '#94A3B8'} className={isEmergencyActive ? 'animate-ping' : ''} />
            <text x="27" y="-6" textAnchor="middle" fill="#FFFFFF" fontSize="8.5" fontWeight="bold">
              🚑 AMBULANCE
            </text>
          </g>

          {/* ═══════════════════════════════════════════════════════════════ */}
          {/* 7. ROAD LABELS & COMPASS                                         */}
          {/* ═══════════════════════════════════════════════════════════════ */}
          <text x="50" y="305" fill="#64748B" fontSize="9.5" fontWeight="bold">
            MG ROAD (3-SIGNAL CORRIDOR) ➔
          </text>
          <text x="50" y="210" fill="#38BDF8" fontSize="8.5" fontWeight="bold">
            EMERGENCY PREEMPTION LANE 1
          </text>
          <text x="235" y="465" textAnchor="middle" fill="#64748B" fontSize="8.5" fontWeight="bold">
            SIGNAL 1: APPROACH
          </text>
          <text x="530" y="465" textAnchor="middle" fill="#64748B" fontSize="8.5" fontWeight="bold">
            SIGNAL 2: CROSSROAD
          </text>
          <text x="750" y="465" textAnchor="middle" fill="#64748B" fontSize="8.5" fontWeight="bold">
            SIGNAL 3: AHEAD ROUTE
          </text>
        </svg>
      </div>

      {/* Bottom Summary Bar — 4 Matrix Cards */}
      <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
        {/* Signal 1 Card */}
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-2.5">
          <span className="text-[9.5px] font-bold uppercase text-slate-400">Sig 1: Approach</span>
          <div className="flex items-center gap-1.5 mt-1">
            <span className={`h-2.5 w-2.5 rounded-full ${junction1.signal === 'GREEN' ? 'bg-emerald-400' : junction1.signal === 'YELLOW' ? 'bg-amber-400' : 'bg-rose-400'}`} />
            <span className="font-bold text-white">{junction1.signal} ({junction1.timerSeconds}s)</span>
          </div>
          <span className="text-[9px] font-mono text-slate-500 block mt-0.5">Master GPIO 25,26,33</span>
        </div>

        {/* Signal 2 Card */}
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-2.5">
          <span className="text-[9.5px] font-bold uppercase text-slate-400">Sig 2: Crossroad</span>
          <div className="flex items-center gap-1.5 mt-1">
            <span className={`h-2.5 w-2.5 rounded-full ${junction2.signal === 'GREEN' ? 'bg-emerald-400' : junction2.signal === 'YELLOW' ? 'bg-amber-400' : 'bg-rose-400'}`} />
            <span className="font-bold text-white">{junction2.signal} ({junction2.timerSeconds}s)</span>
          </div>
          <span className="text-[9px] font-mono text-slate-500 block mt-0.5">Slave GPIO 25,26,33</span>
        </div>

        {/* Signal 3 Card */}
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-2.5">
          <span className="text-[9.5px] font-bold uppercase text-slate-400">Sig 3: Ahead Route</span>
          <div className="flex items-center gap-1.5 mt-1">
            <span className={`h-2.5 w-2.5 rounded-full ${junction3.signal === 'GREEN' ? 'bg-emerald-400' : junction3.signal === 'YELLOW' ? 'bg-amber-400' : 'bg-rose-400'}`} />
            <span className="font-bold text-white">{junction3.signal} ({junction3.timerSeconds}s)</span>
          </div>
          <span className="text-[9px] font-mono text-slate-500 block mt-0.5">Slave GPIO 18,19,21</span>
        </div>

        {/* Corridor / Bus Card */}
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-2.5">
          <span className="text-[9.5px] font-bold uppercase text-slate-400">Sync Bus & Corridor</span>
          <p className="mt-1 font-mono font-bold text-cyan-300">
            {junction1.gpio22 ? 'HIGH' : 'LOW'} / {junction1.gpio23 ? 'HIGH' : 'LOW'}
          </p>
          <span className={`text-[9px] font-bold block mt-0.5 ${isEmergencyActive ? 'text-emerald-400' : 'text-slate-400'}`}>
            {isEmergencyActive ? 'CORRIDOR LOCKED' : 'NORMAL CYCLIC'}
          </span>
        </div>
      </div>
    </div>
  )
}
