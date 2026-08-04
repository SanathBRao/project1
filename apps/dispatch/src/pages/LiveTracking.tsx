import React, { useEffect, useState } from 'react'
import { Radio, Truck, Layers } from 'lucide-react'
import { Badge } from '../components/common/Badge'
import { DispatchMap } from '../components/map/DispatchMap'
import {
  getMissions,
  getActiveCorridors,
  EmergencyMission,
  CorridorSession,
} from '../services/api'

export const LiveTracking: React.FC = () => {
  const [missions, setMissions] = useState<EmergencyMission[]>([])
  const [corridors, setCorridors] = useState<CorridorSession[]>([])
  const [selectedMission, setSelectedMission] = useState<EmergencyMission | null>(null)
  const [loading, setLoading] = useState(true)

  const loadTrackingData = async () => {
    try {
      const [mRes, cRes] = await Promise.all([getMissions({ limit: 30 }), getActiveCorridors()])
      setMissions(mRes.items || [])
      setCorridors(cRes || [])
    } catch (e) {
      console.error('Failed to load tracking map data', e)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadTrackingData()
    const interval = setInterval(loadTrackingData, 5000)
    return () => clearInterval(interval)
  }, [])

  return (
    <div className="space-y-4">
      {/* Page Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-extrabold text-white tracking-tight">Live Fleet & Corridor Tracking</h1>
          <p className="text-xs text-slate-400 mt-0.5">Real-time GPS telemetry for all active dispatch units in Bengaluru.</p>
        </div>

        <div className="flex items-center gap-2">
          <Badge variant="green">
            <Radio size={12} className="animate-pulse" />
            <span>GPS Tracking Active</span>
          </Badge>
        </div>
      </div>

      {/* Map + Side Telemetry Panel */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 h-[calc(100vh-210px)] min-h-[500px]">
        {/* Map Column */}
        <div className="lg:col-span-8 h-full">
          <DispatchMap
            missions={missions}
            activeCorridors={corridors}
            onSelectMission={(m) => setSelectedMission(m)}
          />
        </div>

        {/* Telemetry Drawer */}
        <div className="lg:col-span-4 flex flex-col space-y-4 h-full overflow-y-auto">
          {/* Active Corridors Panel */}
          <div className="rounded-2xl border border-slate-700/60 bg-[#1E293B]/90 p-5 space-y-3">
            <div className="flex items-center justify-between border-b border-slate-700/60 pb-3">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-2">
                <Layers size={14} className="text-emerald-400" />
                Active Green Corridors ({corridors.length})
              </span>
            </div>

            {corridors.length === 0 ? (
              <p className="text-xs text-slate-400 font-medium py-2">No green corridor sessions active.</p>
            ) : (
              corridors.map((c) => (
                <div key={c.id} className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-emerald-300">Session {c.id.slice(0, 8)}</span>
                    <Badge variant="green">{c.status}</Badge>
                  </div>
                  <p className="text-xs text-slate-300 font-semibold mt-1">
                    Sequence: {c.junction_sequence.join(' → ')}
                  </p>
                  <p className="text-[10px] text-emerald-400 font-bold mt-1">
                    ⚡ {c.signals_overridden} Traffic Signals Overridden to GREEN
                  </p>
                </div>
              ))
            )}
          </div>

          {/* Mission Detail Inspector */}
          <div className="flex-1 rounded-2xl border border-slate-700/60 bg-[#1E293B]/90 p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-700/60 pb-3">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-2">
                <Truck size={14} className="text-rose-400" />
                Selected Unit Details
              </span>
            </div>

            {selectedMission ? (
              <div className="space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-base font-extrabold text-white">{selectedMission.mission_code}</span>
                  <Badge variant="red">{selectedMission.priority}</Badge>
                </div>

                <div className="rounded-xl border border-slate-700 bg-[#0F172A] p-3 space-y-1.5 text-slate-300 font-semibold">
                  <p><strong>Status:</strong> {selectedMission.status.toUpperCase()}</p>
                  <p><strong>Pickup:</strong> {selectedMission.pickup_address || 'Bengaluru City'}</p>
                  <p><strong>Coordinates:</strong> {selectedMission.pickup_lat}, {selectedMission.pickup_lng}</p>
                  {selectedMission.patient_condition && (
                    <p><strong>Condition:</strong> {selectedMission.patient_condition}</p>
                  )}
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-400 text-center py-8">
                Click any ambulance marker on the map to inspect live telemetry.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
