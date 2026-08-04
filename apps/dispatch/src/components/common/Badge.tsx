import React from 'react'
import { cn } from '../../utils/cn'

interface BadgeProps {
  variant?: 'green' | 'red' | 'blue' | 'orange' | 'slate'
  children: React.ReactNode
  className?: string
}

export const Badge: React.FC<BadgeProps> = ({ variant = 'slate', children, className }) => {
  const styles = {
    green: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-400',
    red: 'border-rose-500/40 bg-rose-500/10 text-rose-400',
    blue: 'border-sky-500/40 bg-sky-500/10 text-sky-400',
    orange: 'border-amber-500/40 bg-amber-500/10 text-amber-400',
    slate: 'border-slate-600/40 bg-slate-800/80 text-slate-300',
  }

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wider',
        styles[variant],
        className
      )}
    >
      {children}
    </span>
  )
}
