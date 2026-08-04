import type { ReactNode } from 'react'
import { cn } from '../../utils/cn'

export function Panel({
  title,
  eyebrow,
  action,
  children,
  className,
  bodyClassName,
}: {
  title: string
  eyebrow?: string
  action?: ReactNode
  children: ReactNode
  className?: string
  bodyClassName?: string
}) {
  return (
    <section
      className={cn(
        'rounded-lg border border-slate-700/60 bg-[#1E293B]/92 shadow-xl shadow-black/15',
        className,
      )}
    >
      <div className="flex min-h-14 items-center justify-between gap-3 border-b border-slate-700/55 px-4 py-3">
        <div className="min-w-0">
          {eyebrow ? (
            <p className="text-xs font-semibold uppercase text-slate-400">
              {eyebrow}
            </p>
          ) : null}
          <h2 className="truncate text-base font-semibold text-[#F8FAFC]">
            {title}
          </h2>
        </div>
        {action ? <div className="shrink-0">{action}</div> : null}
      </div>
      <div className={cn('p-4', bodyClassName)}>{children}</div>
    </section>
  )
}
