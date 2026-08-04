import React from 'react'
import { LucideIcon } from 'lucide-react'
import { cn } from '../../utils/cn'

interface StatCardProps {
  title: string
  value: string | number
  subtext?: string
  icon: LucideIcon
  color?: 'green' | 'red' | 'blue' | 'orange'
  trend?: string
}

export const StatCard: React.FC<StatCardProps> = ({
  title,
  value,
  subtext,
  icon: Icon,
  color = 'blue',
  trend,
}) => {
  const borderColors = {
    green: 'border-emerald-500/40 hover:border-emerald-500/60',
    red: 'border-rose-500/40 hover:border-rose-500/60',
    blue: 'border-sky-500/40 hover:border-sky-500/60',
    orange: 'border-amber-500/40 hover:border-amber-500/60',
  }

  const iconBg = {
    green: 'bg-emerald-500/12 text-emerald-400 border-emerald-500/30',
    red: 'bg-rose-500/12 text-rose-400 border-rose-500/30',
    blue: 'bg-sky-500/12 text-sky-400 border-sky-500/30',
    orange: 'bg-amber-500/12 text-amber-400 border-amber-500/30',
  }

  return (
    <div
      className={cn(
        'relative overflow-hidden rounded-xl border bg-[#1E293B]/80 p-5 backdrop-blur transition hover:shadow-lg',
        borderColors[color]
      )}
    >
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">{title}</p>
          <p className="mt-2 text-3xl font-extrabold text-white tracking-tight">{value}</p>
          {subtext && <p className="mt-1 text-xs text-slate-400 font-medium">{subtext}</p>}
          {trend && <span className="mt-2 inline-block text-xs font-bold text-emerald-400">{trend}</span>}
        </div>
        <div className={cn('grid h-12 w-12 place-items-center rounded-xl border', iconBg[color])}>
          <Icon size={24} />
        </div>
      </div>
    </div>
  )
}
