import { useAuth } from '../context/AuthContext'
import { Panel } from '../components/common/Panel'
import { Badge } from '../components/common/Badge'
import { UserCircle, ShieldCheck, Clock3, MapPin } from 'lucide-react'

export function Profile() {
  const { user, logout } = useAuth()

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold text-[#F8FAFC]">Profile</h2>
      <div className="grid gap-4 lg:grid-cols-3">
        {/* Profile card */}
        <div className="lg:col-span-1 rounded-xl border border-slate-700/60 bg-[#1E293B]/90 p-6 text-center shadow-xl">
          <div className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-full border-2 border-[#3B82F6]/40 bg-[#3B82F6]/12 text-[#93C5FD]">
            <UserCircle size={44} />
          </div>
          <h3 className="text-xl font-bold text-white">{user?.name ?? 'Traffic Admin'}</h3>
          <p className="text-sm text-slate-400 mt-1">{user?.role ?? 'Admin Controller'}</p>
          <Badge tone="green" className="mt-3">ACTIVE SESSION</Badge>

          <div className="mt-6 space-y-2 text-sm text-left">
            {[
              { icon: ShieldCheck, label: 'Access Level', value: 'Super Admin' },
              { icon: MapPin, label: 'Station', value: 'Central Control, Bengaluru' },
              { icon: Clock3, label: 'Shift', value: 'Day — 06:00–18:00' },
            ].map((item) => (
              <div key={item.label} className="flex items-center gap-3 rounded-lg border border-slate-700/40 bg-slate-800/30 px-3 py-2">
                <item.icon size={14} className="text-slate-400 shrink-0" />
                <span className="text-slate-400">{item.label}:</span>
                <span className="text-white font-medium ml-auto">{item.value}</span>
              </div>
            ))}
          </div>

          <button onClick={logout}
            className="mt-6 w-full rounded-lg border border-[#EF4444]/40 bg-[#EF4444]/12 px-4 py-2 text-sm font-semibold text-[#FCA5A5] transition hover:bg-[#EF4444]/20">
            Sign Out
          </button>
        </div>

        {/* Activity */}
        <Panel title="Session Activity" eyebrow="Current Session" className="lg:col-span-2">
          <div className="space-y-3 text-sm">
            {[
              { time: 'Login', value: new Date().toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' }), tone: 'blue' as const },
              { time: 'Alerts Reviewed', value: '4 notifications', tone: 'orange' as const },
              { time: 'Corridors Managed', value: '1 active (AMB-102)', tone: 'green' as const },
              { time: 'Map Views', value: 'Continuous monitoring', tone: 'white' as const },
              { time: 'AI Events', value: '3 siren detections', tone: 'green' as const },
            ].map((item, i) => (
              <div key={i} className="flex items-center justify-between border-b border-slate-700/40 pb-3 last:border-0">
                <span className="text-slate-400">{item.time}</span>
                <Badge tone={item.tone}>{item.value}</Badge>
              </div>
            ))}
          </div>
        </Panel>
      </div>
    </div>
  )
}
