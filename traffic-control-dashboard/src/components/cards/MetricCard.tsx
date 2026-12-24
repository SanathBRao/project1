import type { Tone } from '../../services/mockTrafficData'
import { cn } from '../../utils/cn'

const toneStyles: Record<Tone, { border: string; bg: string; value: string; dot: string; glow: string }> = {
  green:  { border: 'border-[#22C55E]/30', bg: 'bg-[#22C55E]/8',   value: 'text-[#86EFAC]',  dot: 'bg-[#22C55E]',  glow: 'from-[#22C55E]/20' },
  red:    { border: 'border-[#EF4444]/30', bg: 'bg-[#EF4444]/8',   value: 'text-[#FCA5A5]',  dot: 'bg-[#EF4444]',  glow: 'from-[#EF4444]/20' },
  blue:   { border: 'border-[#3B82F6]/30', bg: 'bg-[#3B82F6]/8',   value: 'text-[#93C5FD]',  dot: 'bg-[#3B82F6]',  glow: 'from-[#3B82F6]/20' },
  orange: { border: 'border-[#F59E0B]/30', bg: 'bg-[#F59E0B]/8',   value: 'text-[#FCD34D]',  dot: 'bg-[#F59E0B]',  glow: 'from-[#F59E0B]/20' },
  white:  { border: 'border-slate-700/60', bg: 'bg-slate-900/60',   value: 'text-slate-300',   dot: 'bg-slate-500',  glow: 'from-slate-700/10'  },
}

export function MetricCard({ label, value, detail, tone }: { label: string; value: string; detail: string; tone: Tone }) {
  const s = toneStyles[tone]
  const isNoData = value === '—' || value === 'N/A' || value === '0/6'

  return (
    <div className={cn('relative overflow-hidden rounded-xl border p-4 shadow-lg transition-all duration-300 bg-[#111928]', s.border, s.bg)}>
      <div className={cn('pointer-events-none absolute -right-4 -top-4 h-20 w-20 rounded-full blur-2xl opacity-50 bg-gradient-radial', s.glow)} />
      <div className="relative">
        <div className="mb-2 flex items-center justify-between gap-1.5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 truncate">{label}</p>
          <span className={cn('h-1.5 w-1.5 shrink-0 rounded-full', isNoData ? 'bg-slate-600' : s.dot, !isNoData && 'animate-pulse')} />
        </div>
        <p className={cn('text-2xl font-black tracking-tight tabular-nums', isNoData ? 'text-slate-500' : s.value)}>{value}</p>
        <p className={cn('mt-1.5 text-[11px] truncate', isNoData ? 'text-slate-500 italic' : 'text-slate-400')}>{detail}</p>
      </div>
    </div>
  )
}
