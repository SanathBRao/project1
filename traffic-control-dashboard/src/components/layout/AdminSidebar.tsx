import { NavLink } from 'react-router-dom'
import {
  Brain,
  Home,
  Radio,
  ScrollText,
  ShieldCheck,
  TrafficCone,
  type LucideIcon,
} from 'lucide-react'
import { cn } from '../../utils/cn'

type NavItem = {
  label: string
  path: string
  icon: LucideIcon
  badge?: string
  badgeColor?: string
}

const adminNavItems: NavItem[] = [
  { label: 'Overview Dashboard', path: '/admin/dashboard', icon: Home },
  { label: '3-Signal Traffic Control', path: '/admin/signals', icon: TrafficCone, badge: '3-SIG', badgeColor: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40' },
  { label: 'Acoustic & Vision AI', path: '/admin/ai-detection', icon: Brain, badge: 'AI', badgeColor: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40' },
  { label: 'Hardware & ESP32 Console', path: '/admin/sensors', icon: Radio, badge: 'GPIO', badgeColor: 'bg-amber-500/20 text-amber-300 border-amber-500/40' },
  { label: 'Event History & Logs', path: '/admin/event-logs', icon: ScrollText },
]

function SidebarLink({
  item,
  compact = false,
}: {
  item: NavItem
  compact?: boolean
}) {
  const Icon = item.icon

  return (
    <NavLink
      className={({ isActive }) =>
        cn(
          'flex items-center justify-between rounded-lg border px-3 py-2 text-xs font-medium transition',
          isActive
            ? 'border-emerald-500/50 bg-emerald-500/15 text-white font-bold shadow-sm shadow-emerald-500/10'
            : 'border-transparent text-slate-400 hover:border-slate-700/80 hover:bg-slate-800/60 hover:text-slate-100',
          compact && 'min-w-20 flex-col gap-1 px-2 py-2 text-center text-[10px]',
        )
      }
      end={item.path === '/admin/dashboard'}
      to={item.path}
    >
      <div className="flex items-center gap-2.5">
        <Icon className="shrink-0 text-emerald-400" size={compact ? 16 : 17} />
        <span className="truncate">{item.label}</span>
      </div>
      {item.badge && !compact && (
        <span className={cn('rounded border px-1.5 py-0.5 text-[9px] font-black', item.badgeColor)}>
          {item.badge}
        </span>
      )}
    </NavLink>
  )
}

export function AdminSidebar() {
  return (
    <>
      <aside className="fixed inset-y-0 left-0 z-50 hidden w-64 border-r border-slate-700/60 bg-[#0B1120] px-4 py-5 lg:flex lg:flex-col shadow-2xl">
        <div className="mb-5 flex items-center gap-3">
          <div className="grid h-10 w-10 place-items-center rounded-xl border border-emerald-500/40 bg-emerald-500/12 text-emerald-400 shadow-md shadow-emerald-500/15">
            <ShieldCheck size={22} />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-white tracking-wide">STMS Command</p>
            <p className="truncate text-[11px] font-medium text-slate-400">Traffic Authority Hub</p>
          </div>
        </div>

        <div className="mb-2 px-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
          Supervisory Operations
        </div>

        <nav className="space-y-1 overflow-y-auto pr-1 flex-1">
          {adminNavItems.map((item) => (
            <SidebarLink item={item} key={item.label} />
          ))}
        </nav>

        <div className="mt-auto pt-3">
          <div className="rounded-xl border border-slate-800 bg-[#111928] p-3 text-xs">
            <div className="mb-1 flex items-center justify-between font-semibold text-slate-400">
              <span>Hardware Setup</span>
              <span className="font-bold text-emerald-400 uppercase text-[10px]">
                ONLINE
              </span>
            </div>
            <div className="text-[11px] text-slate-300 truncate">3-Signal Green Corridor</div>
            <div className="text-[10px] text-slate-500 truncate mt-0.5">Master + Slave ESP32 + CAM</div>
            <div className="mt-2 h-1.5 rounded-full bg-slate-800">
              <div className="h-1.5 w-full rounded-full bg-emerald-500 animate-pulse" />
            </div>
          </div>
        </div>
      </aside>

      <nav className="fixed bottom-0 left-0 right-0 z-50 flex gap-2 overflow-x-auto border-t border-slate-700/70 bg-[#0B1120]/95 px-3 py-2 backdrop-blur lg:hidden">
        {adminNavItems.map((item) => (
          <SidebarLink compact item={item} key={item.label} />
        ))}
      </nav>
    </>
  )
}
