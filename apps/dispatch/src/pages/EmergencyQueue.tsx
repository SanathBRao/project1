import React, { useEffect, useState } from 'react'
import { Filter, RefreshCw, XCircle, CheckCircle } from 'lucide-react'
import { Badge } from '../components/common/Badge'
import {
  getMissions,
  cancelMission,
  EmergencyMission,
} from '../services/api'

export const EmergencyQueue: React.FC = () => {
  const [missions, setMissions] = useState<EmergencyMission[]>([])
  const [loading, setLoading] = useState(true)
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [priorityFilter, setPriorityFilter] = useState<string>('all')

  const fetchQueue = async () => {
    setLoading(true)
    try {
      const res = await getMissions({ limit: 50 })
      setMissions(res.items || [])
    } catch (e) {
      console.error('Failed to fetch emergency queue', e)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchQueue()
  }, [])

  const handleCancel = async (id: string) => {
    if (confirm('Are you sure you want to cancel this emergency mission?')) {
      try {
        await cancelMission(id)
        fetchQueue()
      } catch (e) {
        alert('Failed to cancel mission')
      }
    }
  }

  const filteredMissions = missions.filter((m) => {
    if (statusFilter !== 'all' && m.status !== statusFilter) return false
    if (priorityFilter !== 'all' && m.priority !== priorityFilter) return false
    return true
  })

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-extrabold text-white tracking-tight">Emergency Mission Queue</h1>
          <p className="text-xs text-slate-400 mt-1">Real-time status tracking for all emergency response calls.</p>
        </div>

        <button
          onClick={fetchQueue}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700 transition"
        >
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          <span>Refresh Queue</span>
        </button>
      </div>

      {/* Filters Bar */}
      <div className="flex flex-wrap items-center gap-4 rounded-xl border border-slate-700/60 bg-[#1E293B]/80 p-4">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-400">
          <Filter size={14} />
          <span>Filters:</span>
        </div>

        {/* Status Dropdown */}
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-slate-700 bg-[#0F172A] px-3 py-1.5 text-xs font-semibold text-slate-200 focus:border-rose-500 focus:outline-none"
        >
          <option value="all">All Statuses</option>
          <option value="pending">Pending</option>
          <option value="accepted">Accepted</option>
          <option value="en_route">En Route</option>
          <option value="arrived">Arrived</option>
          <option value="complete">Complete</option>
          <option value="cancelled">Cancelled</option>
        </select>

        {/* Priority Dropdown */}
        <select
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value)}
          className="rounded-lg border border-slate-700 bg-[#0F172A] px-3 py-1.5 text-xs font-semibold text-slate-200 focus:border-rose-500 focus:outline-none"
        >
          <option value="all">All Priorities</option>
          <option value="critical">Critical</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>

        <span className="ml-auto text-xs font-semibold text-slate-400">
          Showing {filteredMissions.length} of {missions.length} missions
        </span>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-700/60 bg-[#1E293B]/90 shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-700/60 bg-[#0F172A] uppercase tracking-wider text-slate-400 font-bold">
              <tr>
                <th className="px-5 py-3.5">Mission Code</th>
                <th className="px-5 py-3.5">Dispatched</th>
                <th className="px-5 py-3.5">Priority</th>
                <th className="px-5 py-3.5">Pickup Location</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5">Response Time</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-700/60 text-slate-200">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-5 py-8 text-center text-slate-400">
                    Loading missions queue...
                  </td>
                </tr>
              ) : filteredMissions.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-8 text-center text-slate-400">
                    No missions match the selected filter criteria.
                  </td>
                </tr>
              ) : (
                filteredMissions.map((m) => (
                  <tr key={m.id} className="hover:bg-slate-800/50 transition">
                    <td className="px-5 py-4 font-bold text-white text-sm">{m.mission_code}</td>
                    <td className="px-5 py-4 text-slate-400 font-medium">
                      {new Date(m.dispatched_at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                    </td>
                    <td className="px-5 py-4">
                      <Badge variant={m.priority === 'critical' ? 'red' : m.priority === 'high' ? 'orange' : 'blue'}>
                        {m.priority}
                      </Badge>
                    </td>
                    <td className="px-5 py-4 font-semibold">{m.pickup_address || 'Bengaluru City'}</td>
                    <td className="px-5 py-4">
                      <span className="font-extrabold uppercase tracking-wider text-rose-400">{m.status}</span>
                    </td>
                    <td className="px-5 py-4 font-semibold text-emerald-400">
                      {m.response_time_min ? `${m.response_time_min} min` : 'In Progress'}
                    </td>
                    <td className="px-5 py-4 text-right">
                      {['pending', 'accepted', 'en_route'].includes(m.status) ? (
                        <button
                          onClick={() => handleCancel(m.id)}
                          className="inline-flex items-center gap-1 rounded bg-rose-500/10 px-2.5 py-1 font-bold text-rose-400 hover:bg-rose-500/20 transition"
                        >
                          <XCircle size={13} />
                          <span>Cancel</span>
                        </button>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-slate-500 font-semibold">
                          <CheckCircle size={13} />
                          <span>Closed</span>
                        </span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
