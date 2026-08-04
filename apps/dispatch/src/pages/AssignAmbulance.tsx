import React, { useEffect, useState } from 'react'
import { AlertCircle, CheckCircle2, ShieldCheck, Truck, Route } from 'lucide-react'
import { Badge } from '../components/common/Badge'
import {
  getMissions,
  acceptMission,
  activateCorridor,
  EmergencyMission,
} from '../services/api'

// Available fleet mock details for assignment
const AVAILABLE_UNITS = [
  { id: 'amb-102', code: 'AMB-102', driver: 'Ravi Kumar', distance: '2.1 km', type: 'ALS', status: 'available' },
  { id: 'amb-105', code: 'AMB-105', driver: 'Priya Sharma', distance: '3.4 km', type: 'BLS', status: 'available' },
  { id: 'amb-108', code: 'AMB-108', driver: 'Aman Gupta', distance: '5.1 km', type: 'ALS', status: 'available' },
]

export const AssignAmbulance: React.FC = () => {
  const [pendingMissions, setPendingMissions] = useState<EmergencyMission[]>([])
  const [selectedMission, setSelectedMission] = useState<EmergencyMission | null>(null)
  const [selectedUnit, setSelectedUnit] = useState<typeof AVAILABLE_UNITS[0] | null>(null)
  const [autoActivateCorridor, setAutoActivateCorridor] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const loadPending = async () => {
    try {
      const res = await getMissions({ status: 'pending' })
      setPendingMissions(res.items || [])
      if (res.items && res.items.length > 0) {
        setSelectedMission(res.items[0])
      } else {
        setSelectedMission(null)
      }
    } catch (e) {
      console.error('Failed to load pending missions', e)
    }
  }

  useEffect(() => {
    loadPending()
  }, [])

  const handleAssign = async () => {
    if (!selectedMission || !selectedUnit) {
      setError('Please select both an emergency mission and an available ambulance unit.')
      return
    }

    setSubmitting(true)
    setError(null)
    setSuccessMessage(null)

    try {
      // 1. Accept mission
      await acceptMission(selectedMission.id)

      // 2. If auto activate corridor requested
      if (autoActivateCorridor) {
        await activateCorridor({
          mission_id: selectedMission.id,
          ambulance_id: selectedUnit.code,
          junction_sequence: ['J1', 'J2', 'J3'],
        })
      }

      setSuccessMessage(
        `Successfully assigned ${selectedUnit.code} (${selectedUnit.driver}) to mission ${selectedMission.mission_code}${
          autoActivateCorridor ? ' & activated Green Corridor (J1 → J2 → J3).' : '.'
        }`
      )

      setSelectedUnit(null)
      loadPending()
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Failed to assign ambulance unit.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-xl font-extrabold text-white tracking-tight">Assign Ambulance</h1>
        <p className="text-xs text-slate-400 mt-1">
          Dispatch available units to incoming emergency calls and activate green corridors.
        </p>
      </div>

      {/* Messages */}
      {successMessage && (
        <div className="flex items-center gap-2.5 rounded-xl border border-emerald-500/50 bg-emerald-500/10 p-4 text-xs font-semibold text-emerald-300">
          <CheckCircle2 size={18} className="shrink-0 text-emerald-400" />
          <span>{successMessage}</span>
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2.5 rounded-xl border border-rose-500/50 bg-rose-500/10 p-4 text-xs font-semibold text-rose-300">
          <AlertCircle size={18} className="shrink-0 text-rose-400" />
          <span>{error}</span>
        </div>
      )}

      {pendingMissions.length === 0 ? (
        <div className="rounded-2xl border border-slate-700/60 bg-[#1E293B]/80 p-12 text-center">
          <ShieldCheck size={40} className="mx-auto text-emerald-400 mb-3" />
          <h3 className="text-base font-bold text-white">No Pending Emergencies</h3>
          <p className="text-xs text-slate-400 mt-1">All emergency calls have been assigned and are en-route.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left: Pending Emergencies List */}
          <div className="lg:col-span-5 space-y-4">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-300">
              1. Select Pending Emergency ({pendingMissions.length})
            </h2>

            <div className="space-y-3">
              {pendingMissions.map((m) => {
                const isSelected = selectedMission?.id === m.id
                return (
                  <div
                    key={m.id}
                    onClick={() => setSelectedMission(m)}
                    className={`cursor-pointer rounded-xl border p-4 transition ${
                      isSelected
                        ? 'border-rose-500/60 bg-rose-500/10 shadow-lg shadow-rose-500/10'
                        : 'border-slate-700/60 bg-[#1E293B]/80 hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-extrabold text-white">{m.mission_code}</span>
                      <Badge variant={m.priority === 'critical' ? 'red' : 'orange'}>{m.priority}</Badge>
                    </div>

                    <p className="mt-2 text-xs font-semibold text-slate-200">📍 {m.pickup_address || 'Bengaluru City'}</p>
                    <p className="mt-1 text-xs text-slate-400">Condition: {m.patient_condition || 'Emergency dispatch'}</p>
                    <p className="mt-2 text-[10px] font-semibold text-slate-500">
                      Dispatched: {new Date(m.dispatched_at).toLocaleTimeString()}
                    </p>
                  </div>
                )
              })}
            </div>
          </div>

          {/* Right: Available Ambulances & Dispatch Action */}
          <div className="lg:col-span-7 space-y-6">
            <div className="rounded-2xl border border-slate-700/60 bg-[#1E293B]/90 p-6 space-y-6">
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-300">
                2. Select Available Ambulance Unit
              </h2>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                {AVAILABLE_UNITS.map((unit) => {
                  const isSelected = selectedUnit?.id === unit.id
                  return (
                    <div
                      key={unit.id}
                      onClick={() => setSelectedUnit(unit)}
                      className={`cursor-pointer rounded-xl border p-4 text-center transition ${
                        isSelected
                          ? 'border-emerald-500/60 bg-emerald-500/10 shadow-lg shadow-emerald-500/10'
                          : 'border-slate-700/60 bg-[#0F172A] hover:border-slate-600'
                      }`}
                    >
                      <div className="mx-auto grid h-10 w-10 place-items-center rounded-xl bg-emerald-500/20 text-emerald-400 mb-2">
                        <Truck size={20} />
                      </div>
                      <p className="font-extrabold text-white text-sm">{unit.code}</p>
                      <p className="text-xs font-semibold text-slate-300 mt-0.5">{unit.driver}</p>
                      <p className="text-[11px] text-slate-400 mt-1">{unit.type} • {unit.distance}</p>
                    </div>
                  )
                })}
              </div>

              {/* Corridor Toggle */}
              <div className="flex items-center justify-between rounded-xl border border-slate-700/60 bg-[#0F172A] p-4">
                <div className="flex items-center gap-3">
                  <div className="grid h-9 w-9 place-items-center rounded-lg bg-emerald-500/20 text-emerald-400">
                    <Route size={18} />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-white">Auto-Activate Green Corridor</p>
                    <p className="text-[11px] text-slate-400">Pre-clear traffic signals along route (J1 → J2 → J3)</p>
                  </div>
                </div>

                <input
                  type="checkbox"
                  checked={autoActivateCorridor}
                  onChange={(e) => setAutoActivateCorridor(e.target.checked)}
                  className="h-5 w-5 rounded border-slate-700 bg-slate-900 text-rose-500 focus:ring-rose-500"
                />
              </div>

              {/* Confirm Dispatch Button */}
              <button
                onClick={handleAssign}
                disabled={submitting || !selectedMission || !selectedUnit}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-rose-500 py-4 text-sm font-bold text-white shadow-lg shadow-rose-500/25 hover:bg-rose-600 disabled:opacity-40 transition"
              >
                {submitting ? (
                  <span>Dispatching Unit...</span>
                ) : (
                  <>
                    <span>Confirm Dispatch & Assign {selectedUnit?.code || 'Unit'}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
