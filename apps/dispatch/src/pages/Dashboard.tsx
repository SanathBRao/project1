import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Activity,
  AlertTriangle,
  Clock,
  Truck,
  ArrowRight,
  UserCheck,
  CheckCircle2,
} from 'lucide-react'
import { StatCard } from '../components/cards/StatCard'
import { Badge } from '../components/common/Badge'
import { DispatchMap } from '../components/map/DispatchMap'
import {
  getMissions,
  getActiveCorridors,
  EmergencyMission,
  CorridorSession,
} from '../services/api'
import { dispatchWS, DispatchWSEvent } from '../services/ws'

export const Dashboard: React.FC = () => {
  const [missions, setMissions] = useState<EmergencyMission[]>([])
  const [corridors, setCorridors] = useState<CorridorSession[]>([])
  const [loading, setLoading] = useState(true)
  const [stats, setStats] = useState({
    activeMissions: 0,
    pendingMissions: 0,
    totalAmbulances: 6,
    availableAmbulances: 4,
    avgResponseMin: 4.1,
  })

  const loadData = async () => {
    try {
      const [mRes, cRes] = await Promise.all([getMissions({ limit: 20 }), getActiveCorridors()])
      setMissions(mRes.items || [])
      setCorridors(cRes || [])

      const active = (mRes.items || []).filter((m) => ['accepted', 'en_route', 'arrived'].includes(m.status)).length
      const pending = (mRes.items || []).filter((m) => m.status === 'pending').length

      setStats((prev) => ({
        ...prev,
        activeMissions: active,
        pendingMissions: pending,
      }))
    } catch (e) {
      console.error('Failed to load dashboard data', e)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()

    const unsubscribe = dispatchWS.subscribe((event: DispatchWSEvent) => {
      if (event.event === 'dashboard_snapshot') {
        setStats((prev) => ({
          ...prev,
          activeMissions: event.active_missions,
          pendingMissions: event.pending_missions,
          totalAmbulances: event.total_ambulances,
          availableAmbulances: event.available_ambulances,
        }))
      } else if (['mission_created', 'mission_accepted', 'mission_complete', 'corridor_activated'].includes(event.event)) {
        loadData()
      }
    })

    return () => unsubscribe()
  }, [])

  const pendingQueue = missions.filter((m) => m.status === 'pending')
  const activeQueue = missions.filter((m) => ['accepted', 'en_route', 'arrived'].includes(m.status))

  return (
    <div className="space-y-6">
      {/* KPI Cards Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Active Emergencies"
          value={stats.activeMissions}
          subtext="En-route & at hospital"
          icon={Activity}
          color="red"
        />
        <StatCard
          title="Pending Queue"
          value={stats.pendingMissions}
          subtext="Awaiting ambulance assignment"
          icon={AlertTriangle}
          color="orange"
        />
        <StatCard
          title="Fleet Availability"
          value={`${stats.availableAmbulances}/${stats.totalAmbulances}`}
          subtext="Idle units ready for dispatch"
          icon={Truck}
          color="green"
        />
        <StatCard
          title="Average Response"
          value={`${stats.avgResponseMin} min`}
          subtext="Target < 5.0 min"
          icon={Clock}
          color="blue"
          trend="⚡ 18% Faster"
        />
      </div>

      {/* Main Grid: Map & Live Feed */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Column — Live Map */}
        <div className="lg:col-span-8 flex flex-col space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-white tracking-wide">Live Dispatch Map</h2>
            <Link
              to="/tracking"
              className="inline-flex items-center gap-1 text-xs font-bold text-rose-400 hover:text-rose-300 transition"
            >
              <span>Full Screen Map</span>
              <ArrowRight size={14} />
            </Link>
          </div>

          <div className="h-[520px] w-full">
            <DispatchMap missions={missions} activeCorridors={corridors} />
          </div>
        </div>

        {/* Right Column — Live Queue Feed */}
        <div className="lg:col-span-4 flex flex-col space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-white tracking-wide">Emergency Queue</h2>
            <Link
              to="/queue"
              className="inline-flex items-center gap-1 text-xs font-bold text-rose-400 hover:text-rose-300 transition"
            >
              <span>View All ({missions.length})</span>
              <ArrowRight size={14} />
            </Link>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto max-h-[520px] pr-1">
            {/* Unassigned Pending Warning Card */}
            {pendingQueue.length > 0 && (
              <div className="rounded-xl border border-amber-500/50 bg-amber-500/10 p-4 backdrop-blur">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs font-bold text-amber-300">
                    <AlertTriangle size={16} />
                    <span>UNASSIGNED EMERGENCIES ({pendingQueue.length})</span>
                  </div>
                  <Link
                    to="/assign"
                    className="rounded-lg bg-amber-500 px-2.5 py-1 text-xs font-extrabold text-slate-950 hover:bg-amber-400 transition"
                  >
                    Assign Now
                  </Link>
                </div>
              </div>
            )}

            {/* List of active & pending missions */}
            {loading ? (
              <div className="rounded-xl border border-slate-700/60 bg-[#1E293B]/80 p-6 text-center text-xs text-slate-400">
                Loading emergency queue...
              </div>
            ) : missions.length === 0 ? (
              <div className="rounded-xl border border-slate-700/60 bg-[#1E293B]/80 p-8 text-center">
                <CheckCircle2 size={32} className="mx-auto text-emerald-400 mb-2" />
                <p className="text-sm font-bold text-white">All Clear</p>
                <p className="text-xs text-slate-400 mt-1">No active or pending emergency dispatch requests.</p>
              </div>
            ) : (
              missions.slice(0, 5).map((m) => (
                <div
                  key={m.id}
                  className="rounded-xl border border-slate-700/60 bg-[#1E293B]/80 p-4 transition hover:border-slate-600"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-extrabold text-white text-sm">{m.mission_code}</span>
                    <Badge variant={m.priority === 'critical' ? 'red' : m.priority === 'high' ? 'orange' : 'blue'}>
                      {m.priority}
                    </Badge>
                  </div>

                  <p className="mt-2 text-xs font-semibold text-slate-200 truncate">
                    📍 {m.pickup_address || 'Bengaluru City'}
                  </p>
                  {m.patient_condition && (
                    <p className="mt-1 text-xs text-slate-400 truncate">
                      Patient: {m.patient_condition}
                    </p>
                  )}

                  <div className="mt-3 flex items-center justify-between border-t border-slate-700/60 pt-2.5 text-[11px]">
                    <span className="font-semibold text-slate-400">
                      Status: <strong className="text-rose-400">{m.status.toUpperCase()}</strong>
                    </span>

                    {m.status === 'pending' ? (
                      <Link
                        to="/assign"
                        className="flex items-center gap-1 text-xs font-bold text-amber-400 hover:text-amber-300"
                      >
                        <UserCheck size={13} />
                        <span>Assign Unit</span>
                      </Link>
                    ) : (
                      <span className="font-bold text-emerald-400">Dispatch active</span>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
