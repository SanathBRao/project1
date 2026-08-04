import { useEffect, useState } from 'react'
import { Bell, Clock, ShieldAlert, Wifi } from 'lucide-react'
import { dispatchWS, DispatchWSEvent } from '../../services/ws'

export function Header() {
  const [time, setTime] = useState(new Date())
  const [wsConnected, setWsConnected] = useState(false)
  const [lastAlert, setLastAlert] = useState<string | null>(null)

  useEffect(() => {
    const timer = setInterval(() => setTime(new Date()), 1000)
    return () => clearInterval(timer)
  }, [])

  useEffect(() => {
    dispatchWS.connect()
    setWsConnected(true)

    const unsubscribe = dispatchWS.subscribe((event: DispatchWSEvent) => {
      if (event.event === 'mission_created') {
        setLastAlert(`New Emergency Mission: ${event.mission?.mission_code || 'EM'}`)
      } else if (event.event === 'corridor_activated') {
        setLastAlert(`Green Corridor Activated: ${event.corridor_id.slice(0, 8)}`)
      }
    })

    return () => unsubscribe()
  }, [])

  return (
    <header className="sticky top-0 z-40 flex h-16 items-center justify-between border-b border-slate-700/60 bg-[#0F172A]/90 px-4 backdrop-blur sm:px-6 lg:px-8">
      {/* Left branding / title */}
      <div className="flex items-center gap-3">
        <h1 className="text-lg font-bold text-white tracking-wide">
          Dispatch Command Center
        </h1>
        <span className="hidden rounded-full border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-0.5 text-xs font-semibold text-emerald-400 sm:inline-block">
          LIVE OPERATIONS
        </span>
      </div>

      {/* Center banner alert if active */}
      {lastAlert && (
        <div className="hidden md:flex items-center gap-2 rounded-lg border border-rose-500/50 bg-rose-500/10 px-3 py-1 text-xs font-semibold text-rose-300 animate-pulse">
          <ShieldAlert size={14} />
          <span>{lastAlert}</span>
        </div>
      )}

      {/* Right widgets */}
      <div className="flex items-center gap-4">
        {/* WS Connection Pill */}
        <div className="flex items-center gap-2 rounded-full border border-slate-700/60 bg-slate-800/80 px-3 py-1 text-xs font-semibold text-slate-300">
          <Wifi size={13} className={wsConnected ? 'text-emerald-400' : 'text-amber-400'} />
          <span>{wsConnected ? 'LIVE WS' : 'RECONNECTING'}</span>
        </div>

        {/* Live Clock */}
        <div className="hidden sm:flex items-center gap-2 text-xs font-semibold text-slate-300">
          <Clock size={14} className="text-rose-400" />
          <span>{time.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</span>
        </div>

        {/* Bell Icon */}
        <button className="relative grid h-9 w-9 place-items-center rounded-lg border border-slate-700/60 bg-slate-800/80 text-slate-300 hover:border-slate-600 hover:text-white transition">
          <Bell size={18} />
          {lastAlert && (
            <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-rose-500 animate-ping" />
          )}
        </button>
      </div>
    </header>
  )
}
