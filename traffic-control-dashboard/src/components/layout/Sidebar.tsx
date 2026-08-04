import { NavLink } from 'react-router-dom'
import {
  Ambulance,
  BarChart3,
  Brain,
  Home,
  Map,
  Radio,
  Route,
  ScrollText,
  Settings,
  ShieldCheck,
  TrafficCone,
  User,
  type LucideIcon,
} from 'lucide-react'
import { cn } from '../../utils/cn'

type NavItem = {
  label: string
  path: string
  icon: LucideIcon
}

const navItems: NavItem[] = [
  { label: 'Dashboard', path: '/', icon: Home },
  { label: 'Live Map', path: '/live-map', icon: Map },
  { label: 'Ambulances', path: '/ambulances', icon: Ambulance },
  { label: 'Traffic Signals', path: '/signals', icon: TrafficCone },
  { label: 'AI Detection', path: '/ai-detection', icon: Brain },
  { label: 'Sensors', path: '/sensors', icon: Radio },
  { label: 'Green Corridor', path: '/green-corridor', icon: Route },
  { label: 'Analytics', path: '/analytics', icon: BarChart3 },
  { label: 'Event Logs', path: '/event-logs', icon: ScrollText },
  { label: 'Settings', path: '/settings', icon: Settings },
  { label: 'Profile', path: '/profile', icon: User },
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
          'flex items-center gap-3 rounded-md border px-3 py-2.5 text-sm font-medium transition',
          isActive
            ? 'border-[#22C55E]/45 bg-[#22C55E]/12 text-[#F8FAFC]'
            : 'border-transparent text-slate-400 hover:border-slate-700 hover:bg-slate-800/60 hover:text-slate-100',
          compact && 'min-w-20 flex-col gap-1 px-2 py-2 text-center text-xs',
        )
      }
      end={item.path === '/'}
      to={item.path}
    >
      <Icon className="shrink-0" size={compact ? 18 : 19} />
      <span className="truncate">{item.label}</span>
    </NavLink>
  )
}

export function Sidebar() {
  return (
    <>
      <aside className="fixed inset-y-0 left-0 z-50 hidden w-64 border-r border-slate-700/60 bg-[#0F172A]/96 px-4 py-5 lg:flex lg:flex-col">
        <div className="mb-6 flex items-center gap-3">
          <div className="grid h-11 w-11 place-items-center rounded-lg border border-[#22C55E]/40 bg-[#22C55E]/12 text-[#86EFAC]">
            <ShieldCheck size={22} />
          </div>
          <div>
            <p className="text-base font-semibold text-white">STMS Control</p>
            <p className="text-xs font-medium text-slate-500">v1.0 command UI</p>
          </div>
        </div>

        <nav className="space-y-1.5">
          {navItems.map((item) => (
            <SidebarLink item={item} key={item.label} />
          ))}
        </nav>

        <div className="mt-auto rounded-lg border border-slate-700/60 bg-[#1E293B]/80 p-3">
          <div className="mb-2 flex items-center justify-between text-xs font-semibold text-slate-400">
            <span>System Mode</span>
            <span className="text-[#22C55E]">LIVE</span>
          </div>
          <div className="h-2 rounded-full bg-slate-800">
            <div className="h-2 w-4/5 rounded-full bg-[#22C55E]" />
          </div>
        </div>
      </aside>

      <nav className="fixed bottom-0 left-0 right-0 z-50 flex gap-2 overflow-x-auto border-t border-slate-700/70 bg-[#0F172A]/96 px-3 py-2 backdrop-blur lg:hidden">
        {navItems.map((item) => (
          <SidebarLink compact item={item} key={item.label} />
        ))}
      </nav>
    </>
  )
}
