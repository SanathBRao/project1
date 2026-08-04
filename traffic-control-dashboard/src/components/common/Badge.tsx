import type { ReactNode } from 'react'
import type { Tone } from '../../services/mockTrafficData'
import { cn } from '../../utils/cn'

const toneClasses: Record<Tone, string> = {
  green: 'border-[#22C55E]/40 bg-[#22C55E]/12 text-[#86EFAC]',
  red: 'border-[#EF4444]/45 bg-[#EF4444]/12 text-[#FCA5A5]',
  blue: 'border-[#3B82F6]/45 bg-[#3B82F6]/12 text-[#93C5FD]',
  orange: 'border-[#F59E0B]/45 bg-[#F59E0B]/12 text-[#FCD34D]',
  white: 'border-slate-300/25 bg-slate-200/8 text-[#F8FAFC]',
}

export function Badge({
  children,
  tone = 'white',
  className,
}: {
  children: ReactNode
  tone?: Tone
  className?: string
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-semibold',
        toneClasses[tone],
        className,
      )}
    >
      {children}
    </span>
  )
}
