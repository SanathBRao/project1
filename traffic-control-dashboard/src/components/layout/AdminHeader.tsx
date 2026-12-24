import { useState } from 'react'
import { Bell, Clock3, LogOut, ShieldCheck, Radio, Activity, AlertCircle, Sparkles } from 'lucide-react'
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

export function AdminHeader() {
  const { date, time } = useClock()
  const { logout } = useAuth()
  const { notifications, userMode, setUserMode, systemStatus, isHardwareConnected } = useTrafficData()
  const [open, setOpen] = useState(false)

  const activeCount = systemStatus?.active_devices_count || 0

  return (
    <header className="sticky top-0 z-40 border-b border-slate-800/90 bg-[#0B1120]/95 backdrop-blur shadow-xl">
      {/* Top Persistent Mode Banner */}
      <div className={`w-full px-4 py-1.5 text-center text-[11px] font-bold tracking-wider uppercase transition-colors flex items-center justify-center gap-2 ${
        userMode === 'demo'
          ? 'bg-purple-950/80 text-purple-300 border-b border-purple-800/50'
          : isHardwareConnected
          ? 'bg-emerald-950/80 text-emerald-300 border-b border-emerald-800/50'
          : 'bg-rose-950/80 text-rose-300 border-b border-rose-800/50'
      }`}>
        {userMode === 'demo' ? (
          <>
            <Sparkles size={13} className="text-purple-400" />
            <span>🟣 DEMO MODE — SIMULATED DATA — NOT FROM HARDWARE</span>
          </>
        ) : isHardwareConnected ? (
          <>
            <Activity size={13} className="text-emerald-400 animate-pulse" />
            <span>🟢 LIVE MODE — REAL HARDWARE CONNECTED ({activeCount}/6 NODES ONLINE)</span>
          </>
        ) : (
          <>
            <AlertCircle size={13} className="text-rose-400" />
            <span>🔴 LIVE MODE — NO HARDWARE CONNECTION — WAITING FOR SENSOR DATA</span>
          </>
        )}
      </div>

      <div className="flex min-h-16 flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6 lg:px-8">
        <div className="flex min-w-0 items-center gap-3">
          <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-cyan-500/40 bg-cyan-500/10 text-cyan-400 shadow-lg shadow-cyan-500/20">
            <ShieldCheck size={24} />
          </div>
          <div className="min-w-0">
            <h1 className="truncate text-base font-black tracking-wide text-white sm:text-xl uppercase">
              ACOUSTIC & VISION FUSION
            </h1>
            <p className="text-xs font-bold tracking-wider text-cyan-400 uppercase">
              SMART EMERGENCY TRAFFIC MANAGEMENT SYSTEM (STMS)
            </p>
          </div>
        </div>

        <div className="flex min-w-0 flex-wrap items-center gap-2 sm:gap-3">
          {/* Explicit Mode Selector Switch */}
          <div className="flex items-center rounded-xl border border-slate-700 bg-slate-900/90 p-1 text-xs font-bold">
            <button
              onClick={() => setUserMode('live')}
              className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1 transition ${
                userMode === 'live'
                  ? 'bg-rose-500 text-white shadow-sm shadow-rose-500/30'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Radio size={12} className={userMode === 'live' ? 'animate-pulse' : ''} />
              <span>LIVE</span>
            </button>

            <button
              onClick={() => setUserMode('demo')}
              className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1 transition ${
                userMode === 'demo'
                  ? 'bg-purple-600 text-white shadow-sm shadow-purple-600/30'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Sparkles size={12} />
              <span>DEMO</span>
            </button>
          </div>

          <div className="hidden items-center gap-2 rounded-lg border border-slate-700/70 bg-[#111928] px-3 py-1.5 text-xs text-slate-200 sm:flex">
            <Clock3 size={15} className="text-emerald-400" />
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
              <Bell size={17} />
              {notifications.length > 0 && (
                <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-emerald-400 ring-2 ring-slate-900" />
              )}
            </Button>

            {open ? (
              <div className="absolute right-0 top-12 w-80 rounded-xl border border-slate-700/70 bg-[#111928] p-3 shadow-2xl shadow-black/50 z-50">
                <div className="mb-3 flex items-center justify-between">
                  <p className="font-bold text-white text-xs">Traffic & AI Alerts</p>
                  <Badge tone="green">{notifications.length} Active</Badge>
                </div>
                <div className="space-y-2 max-h-72 overflow-y-auto">
                  {notifications.length === 0 ? (
                    <p className="text-xs text-slate-500 text-center py-4">No active notifications.</p>
                  ) : (
                    notifications.map((item) => (
                      <div
                        className="flex items-center justify-between gap-2.5 rounded-lg border border-slate-800 bg-slate-950/40 px-3 py-2 text-xs"
                        key={item.id}
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <span className={`h-2 w-2 shrink-0 rounded-full ${toneDot[item.tone]}`} />
                          <span className="truncate text-slate-200">{item.label}</span>
                        </div>
                        <span className="shrink-0 text-[10px] text-slate-400">{item.time}</span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            ) : null}
          </div>

          <div className="hidden items-center gap-2.5 rounded-lg border border-slate-700/70 bg-[#111928] px-3 py-1.5 md:flex">
            <Radio size={16} className="text-emerald-400 animate-pulse" />
            <div className="min-w-0">
              <p className="truncate text-xs font-bold text-white">
                STMS Master Controller
              </p>
              <p className="truncate text-[10px] font-mono text-emerald-400">
                COM Port • Dual ESP32 Linked
              </p>
            </div>
          </div>

          <Button
            aria-label="Log out"
            onClick={logout}
            size="icon"
            variant="secondary"
            className="hover:bg-rose-500/20 hover:text-rose-400 hover:border-rose-500/30"
          >
            <LogOut size={17} />
          </Button>
        </div>
      </div>
    </header>
  )
}
