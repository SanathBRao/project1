import { useState } from 'react'
import { NavLink } from 'react-router-dom'
import { Bell, Clock3, LogOut, ShieldCheck, UserCircle, Navigation, PhoneCall, Radio, Ambulance } from 'lucide-react'
import { Badge } from '../common/Badge'
import { Button } from '../common/Button'
import { useAuth } from '../../context/AuthContext'
import { useTrafficData } from '../../context/TrafficDataContext'
import { useClock } from '../../hooks/useClock'
import type { Tone } from '../../services/mockTrafficData'

const toneDot: Record<Tone, string> = {
  green: 'bg-[#22C55E]',
  red: 'bg-[#EF4444]',
  blue: 'bg-[#3B82F6]',
  orange: 'bg-[#F59E0B]',
  white: 'bg-slate-200',
}

export function Header() {
  const { date, time } = useClock()
  const { logout, user } = useAuth()
  const { notifications, userMode, setUserMode } = useTrafficData()
  const [open, setOpen] = useState(false)

  const isAdmin = user?.role === 'admin' || !user?.role

  return (
    <header className="sticky top-0 z-40 border-b border-slate-700/60 bg-[#0F172A]/94 backdrop-blur">
      <div className="flex min-h-18 flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
        <div className="flex min-w-0 items-center gap-3">
          <div className={`grid h-10 w-10 shrink-0 place-items-center rounded-lg border ${
            user?.role === 'driver'
              ? 'border-rose-500/40 bg-rose-500/12 text-rose-400'
              : user?.role === 'dispatcher'
              ? 'border-blue-500/40 bg-blue-500/12 text-blue-400'
              : 'border-[#3B82F6]/40 bg-[#3B82F6]/12 text-[#93C5FD]'
          }`}>
            {user?.role === 'driver' ? <Ambulance size={21} /> : user?.role === 'dispatcher' ? <PhoneCall size={21} /> : <ShieldCheck size={21} />}
          </div>
          <div className="min-w-0">
            <h1 className="truncate text-base font-semibold text-[#F8FAFC] sm:text-lg">
              {user?.role === 'driver' 
                ? 'Ambulance Pilot Console' 
                : user?.role === 'dispatcher' 
                ? '108 Emergency Dispatch Hub' 
                : 'Acoustic & IR Fusion for Intelligent Traffic'}
            </h1>
            <p className="text-xs font-medium text-slate-400">
              {user?.role === 'driver'
                ? `Unit: ${user.ambulanceId || 'AMB-108-KA-01'} • Priority Corridor Ready`
                : user?.role === 'dispatcher'
                ? `Emergency Operations • ${user.hospitalName || 'Victoria Hospital Base'}`
                : 'Bengaluru Smart Emergency Corridor Grid'}
            </p>
          </div>
        </div>

        {/* Admin-Only Multi-Portal Switcher Tabs */}
        {isAdmin && (
          <div className="flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-900/90 p-1">
            <NavLink
              to="/"
              end
              className={({ isActive }) =>
                `flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-bold transition ${
                  isActive
                    ? 'bg-emerald-500 text-slate-950 shadow'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800'
                }`
              }
            >
              <ShieldCheck size={14} />
              <span>Traffic Control</span>
            </NavLink>

            <NavLink
              to="/driver"
              className={({ isActive }) =>
                `flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-bold transition ${
                  isActive
                    ? 'bg-rose-500 text-white shadow shadow-rose-500/30'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800'
                }`
              }
            >
              <Navigation size={14} />
              <span>Driver Portal</span>
            </NavLink>

            <NavLink
              to="/dispatch"
              className={({ isActive }) =>
                `flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-bold transition ${
                  isActive
                    ? 'bg-blue-500 text-white shadow shadow-blue-500/30'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800'
                }`
              }
            >
              <PhoneCall size={14} />
              <span>108 Dispatch</span>
            </NavLink>
          </div>
        )}

        <div className="flex min-w-0 flex-wrap items-center gap-2 sm:gap-3">
          {/* Live / Demo Mode Toggle */}
          <button
            onClick={() => setUserMode(userMode === 'live' ? 'demo' : 'live')}
            className={`flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-black transition ${
              userMode === 'live'
                ? 'border-emerald-500/60 bg-emerald-500/20 text-emerald-300'
                : 'border-amber-500/60 bg-amber-500/20 text-amber-300'
            }`}
          >
            <Radio size={13} className={userMode === 'live' ? 'animate-pulse text-emerald-400' : 'text-amber-400'} />
            <span>{userMode === 'live' ? 'LIVE DATA (WS)' : 'DEMO MODE'}</span>
          </button>

          <div className="hidden items-center gap-2 rounded-md border border-slate-700/70 bg-[#1E293B]/80 px-3 py-2 text-sm text-slate-200 sm:flex">
            <Clock3 size={16} className="text-[#3B82F6]" />
            <span className="font-semibold">{time}</span>
            <span className="text-slate-500">|</span>
            <span className="text-slate-400">{date}</span>
          </div>

          <div className="relative">
            <Button
              aria-label="Notifications"
              onClick={() => setOpen((value) => !value)}
              size="icon"
              variant="secondary"
            >
              <Bell size={18} />
              <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-[#EF4444]" />
            </Button>

            {open ? (
              <div className="absolute right-0 top-12 w-72 rounded-lg border border-slate-700/70 bg-[#1E293B] p-3 shadow-2xl shadow-black/30">
                <div className="mb-3 flex items-center justify-between">
                  <p className="font-semibold text-white">Notifications</p>
                  <Badge tone="red">{notifications.length}</Badge>
                </div>
                <div className="space-y-2">
                  {notifications.map((item) => (
                    <div
                      className="flex items-center justify-between gap-3 rounded-md border border-slate-700/50 bg-slate-950/30 px-3 py-2"
                      key={item.id}
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <span
                          className={`h-2.5 w-2.5 shrink-0 rounded-full ${toneDot[item.tone]}`}
                        />
                        <span className="truncate text-sm text-slate-100">
                          {item.label}
                        </span>
                      </div>
                      <span className="shrink-0 text-xs text-slate-400">
                        {item.time}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </div>

          <div className="hidden items-center gap-3 rounded-md border border-slate-700/70 bg-[#1E293B]/80 px-3 py-2 md:flex">
            <UserCircle size={18} className="text-slate-300" />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-white">
                {user?.name ?? 'Traffic Admin'}
              </p>
              <p className="truncate text-xs text-slate-400">
                {user?.roleLabel ?? (user?.role === 'driver' ? 'Ambulance Pilot' : user?.role === 'dispatcher' ? '108 Dispatcher' : 'Traffic Admin')}
              </p>
            </div>
          </div>

          <Button
            aria-label="Log out"
            onClick={logout}
            size="icon"
            variant="secondary"
          >
            <LogOut size={18} />
          </Button>
        </div>
      </div>
    </header>
  )
}
