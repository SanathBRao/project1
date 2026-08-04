import { NavLink } from 'react-router-dom'
import {
  LayoutDashboard,
  MapPin,
  ListOrdered,
  Truck,
  BarChart3,
  Radio,
  LogOut,
  Headphones,
} from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { cn } from '../../utils/cn'

const navItems = [
  { label: 'Dispatch Home', path: '/', icon: LayoutDashboard },
  { label: 'Emergency Queue', path: '/queue', icon: ListOrdered },
  { label: 'Assign Ambulance', path: '/assign', icon: Truck },
  { label: 'Live Fleet Tracking', path: '/tracking', icon: MapPin },
  { label: 'Dispatch Reports', path: '/reports', icon: BarChart3 },
]

export function Sidebar() {
  const { logout, user } = useAuth()

  return (
    <aside className="fixed inset-y-0 left-0 z-50 hidden w-64 border-r border-slate-700/60 bg-[#0F172A]/96 px-4 py-5 lg:flex lg:flex-col">
      {/* Brand Header */}
      <div className="mb-6 flex items-center gap-3">
        <div className="grid h-11 w-11 place-items-center rounded-lg border border-rose-500/40 bg-rose-500/12 text-rose-400">
          <Radio className="animate-pulse" size={22} />
        </div>
        <div>
          <p className="text-base font-bold tracking-tight text-white">STMS Dispatch</p>
          <p className="text-xs font-semibold text-rose-400">Emergency Control</p>
        </div>
      </div>

      {/* Controller badge */}
      <div className="mb-6 rounded-lg border border-slate-700/60 bg-[#1E293B]/90 p-3">
        <div className="flex items-center gap-2.5">
          <div className="grid h-8 w-8 place-items-center rounded-full bg-rose-500/20 text-rose-400">
            <Headphones size={16} />
          </div>
          <div className="overflow-hidden">
            <p className="truncate text-xs font-bold text-slate-200">{user?.name || 'Dispatcher'}</p>
            <p className="truncate text-[10px] uppercase font-semibold tracking-wider text-rose-400">
              {user?.role || 'Dispatcher'}
            </p>
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav className="space-y-1.5 flex-1">
        {navItems.map((item) => {
          const Icon = item.icon
          return (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.path === '/'}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 rounded-lg border px-3 py-2.5 text-sm font-semibold transition',
                  isActive
                    ? 'border-rose-500/50 bg-rose-500/12 text-white shadow-sm'
                    : 'border-transparent text-slate-400 hover:border-slate-700 hover:bg-slate-800/60 hover:text-slate-100'
                )
              }
            >
              <Icon size={18} />
              <span>{item.label}</span>
            </NavLink>
          )
        })}
      </nav>

      {/* Footer / Sign out */}
      <div className="mt-auto border-t border-slate-700/60 pt-4">
        <button
          onClick={logout}
          className="flex w-full items-center gap-3 rounded-lg border border-transparent px-3 py-2.5 text-sm font-semibold text-slate-400 hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-400 transition"
        >
          <LogOut size={18} />
          <span>Sign Out</span>
        </button>
      </div>
    </aside>
  )
}
