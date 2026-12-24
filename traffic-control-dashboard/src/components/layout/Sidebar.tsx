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
  Navigation,
  PhoneCall,
  type LucideIcon,
} from 'lucide-react'
import { cn } from '../../utils/cn'
import { useAuth } from '../../context/AuthContext'

type NavItem = {
  label: string
  path: string
  icon: LucideIcon
  badge?: string
  badgeColor?: string
}

const adminNavItems: NavItem[] = [
  { label: 'Dashboard', path: '/', icon: Home },
  { label: 'Driver Console', path: '/driver', icon: Navigation, badge: 'PILOT', badgeColor: 'bg-rose-500/20 text-rose-300 border-rose-500/40' },
  { label: '108 Dispatch', path: '/dispatch', icon: PhoneCall, badge: 'HELPLINE', badgeColor: 'bg-blue-500/20 text-blue-300 border-blue-500/40' },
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

function getDriverNavItems(ambulanceId?: string): NavItem[] {
  return [
    { label: 'Ambulance Console', path: '/driver', icon: Navigation, badge: ambulanceId || 'AMB-108', badgeColor: 'bg-rose-500/20 text-rose-300 border-rose-500/40' },
    { label: 'Pilot Profile', path: '/profile', icon: User },
    { label: 'Vehicle Settings', path: '/settings', icon: Settings },
  ]
}

function getDispatcherNavItems(hospitalName?: string): NavItem[] {
  return [
    { label: '108 Dispatch Hub', path: '/dispatch', icon: PhoneCall, badge: hospitalName ? hospitalName.split(' ')[0] : '108 ER', badgeColor: 'bg-blue-500/20 text-blue-300 border-blue-500/40' },
    { label: 'Operator Profile', path: '/profile', icon: User },
    { label: 'Station Settings', path: '/settings', icon: Settings },
  ]
}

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
          'flex items-center justify-between rounded-md border px-3 py-2 text-sm font-medium transition',
          isActive
            ? 'border-[#22C55E]/45 bg-[#22C55E]/12 text-[#F8FAFC]'
            : 'border-transparent text-slate-400 hover:border-slate-700 hover:bg-slate-800/60 hover:text-slate-100',
          compact && 'min-w-20 flex-col gap-1 px-2 py-2 text-center text-xs',
        )
      }
      end={item.path === '/' || item.path === '/driver' || item.path === '/dispatch'}
      to={item.path}
    >
      <div className="flex items-center gap-3">
        <Icon className="shrink-0" size={compact ? 18 : 19} />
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

export function Sidebar() {
  const { user } = useAuth()

  const navItems = user?.role === 'driver' 
    ? getDriverNavItems(user.ambulanceId)
    : user?.role === 'dispatcher'
    ? getDispatcherNavItems(user.hospitalName)
    : adminNavItems

  const portalTitle = user?.role === 'driver' 
    ? 'Pilot Console' 
    : user?.role === 'dispatcher' 
    ? '108 Dispatch ER' 
    : 'STMS Control'

  const portalSubtitle = user?.role === 'driver'
    ? (user.ambulanceId || 'Ambulance Grid')
    : user?.role === 'dispatcher'
    ? 'Helpline Coordinator'
    : 'Acoustic & IR Fusion'

  const iconColor = user?.role === 'driver'
    ? 'border-rose-500/40 bg-rose-500/12 text-rose-400'
    : user?.role === 'dispatcher'
    ? 'border-blue-500/40 bg-blue-500/12 text-blue-400'
    : 'border-[#22C55E]/40 bg-[#22C55E]/12 text-[#86EFAC]'

  const IconComponent = user?.role === 'driver' ? Ambulance : user?.role === 'dispatcher' ? PhoneCall : ShieldCheck

  return (
    <>
      <aside className="fixed inset-y-0 left-0 z-50 hidden w-64 border-r border-slate-700/60 bg-[#0F172A]/96 px-4 py-5 lg:flex lg:flex-col">
        <div className="mb-5 flex items-center gap-3">
          <div className={`grid h-11 w-11 place-items-center rounded-lg border ${iconColor}`}>
            <IconComponent size={22} />
          </div>
          <div className="min-w-0">
            <p className="truncate text-base font-semibold text-white">{portalTitle}</p>
            <p className="truncate text-xs font-medium text-slate-400">{portalSubtitle}</p>
          </div>
        </div>

        <nav className="space-y-1 overflow-y-auto pr-1">
          {navItems.map((item) => (
            <SidebarLink item={item} key={item.label} />
          ))}
        </nav>

        <div className="mt-auto pt-3">
          <div className="rounded-lg border border-slate-700/60 bg-[#1E293B]/80 p-3">
            <div className="mb-2 flex items-center justify-between text-xs font-semibold text-slate-400">
              <span>Account Role</span>
              <span className={`font-bold uppercase ${
                user?.role === 'driver' ? 'text-rose-400' : user?.role === 'dispatcher' ? 'text-blue-400' : 'text-[#22C55E]'
              }`}>
                {user?.role || 'Admin'}
              </span>
            </div>
            <div className="h-1.5 rounded-full bg-slate-800">
              <div className={`h-1.5 w-full rounded-full ${
                user?.role === 'driver' ? 'bg-rose-500' : user?.role === 'dispatcher' ? 'bg-blue-500' : 'bg-[#22C55E]'
              }`} />
            </div>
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
