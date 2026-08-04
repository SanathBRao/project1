import type { Tone } from '../../services/mockTrafficData'
import { cn } from '../../utils/cn'

const toneStyles: Record<Tone, { border: string; bg: string; value: string; dot: string; glow: string }> = {
  green:  { border: 'border-[#22C55E]/30', bg: 'bg-[#22C55E]/8',   value: 'text-[#86EFAC]',  dot: 'bg-[#22C55E]',  glow: 'from-[#22C55E]/20' },
  red:    { border: 'border-[#EF4444]/30', bg: 'bg-[#EF4444]/8',   value: 'text-[#FCA5A5]',  dot: 'bg-[#EF4444]',  glow: 'from-[#EF4444]/20' },
  blue:   { border: 'border-[#3B82F6]/30', bg: 'bg-[#3B82F6]/8',   value: 'text-[#93C5FD]',  dot: 'bg-[#3B82F6]',  glow: 'from-[#3B82F6]/20' },
  orange: { border: 'border-[#F59E0B]/30', bg: 'bg-[#F59E0B]/8',   value: 'text-[#FCD34D]',  dot: 'bg-[#F59E0B]',  glow: 'from-[#F59E0B]/20' },
  white:  { border: 'border-slate-600/40', bg: 'bg-slate-200/4',   value: 'text-[#F8FAFC]',  dot: 'bg-slate-400',  glow: 'from-slate-400/15'  },
}

export function MetricCard({ label, value, detail, tone }: { label: string; value: string; detail: string; tone: Tone }) {
  const s = toneStyles[tone]
  return (
    <div className={cn('relative overflow-hidden rounded-xl border p-5 shadow-lg transition-all duration-300 hover:-translate-y-0.5 hover:shadow-xl bg-[#1E293B]/90', s.border, s.bg)}>
      <div className={cn('pointer-events-none absolute -right-4 -top-4 h-20 w-20 rounded-full blur-2xl opacity-60 bg-gradient-radial', s.glow)} />
      <div className="relative">
        <div className="mb-3 flex items-center gap-2">
          <span className={cn('h-2 w-2 rounded-full animate-pulse', s.dot)} />
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">{label}</p>
        </div>
        <p className={cn('text-3xl font-bold tracking-tight tabular-nums', s.value)}>{value}</p>
        <p className="mt-2 text-xs text-slate-500">{detail}</p>
      </div>
    </div>
  )
}
