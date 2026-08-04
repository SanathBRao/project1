import React, { useEffect, useState } from 'react'
import { Download, Calendar, BarChart2, TrendingUp, Clock, Zap } from 'lucide-react'
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  LineChart,
  Line,
  CartesianGrid,
} from 'recharts'
import { StatCard } from '../components/cards/StatCard'
import { getAnalyticsSummary, AnalyticsSummary } from '../services/api'

// Mock chart data for dispatch analytics visualization
const DAILY_MISSIONS_DATA = [
  { day: 'Mon', missions: 24, avgETA: 4.8 },
  { day: 'Tue', missions: 31, avgETA: 4.5 },
  { day: 'Wed', missions: 28, avgETA: 4.2 },
  { day: 'Thu', missions: 35, avgETA: 3.9 },
  { day: 'Fri', missions: 42, avgETA: 4.1 },
  { day: 'Sat', missions: 38, avgETA: 4.0 },
  { day: 'Sun', missions: 29, avgETA: 4.3 },
]

export const Reports: React.FC = () => {
  const [summary, setSummary] = useState<AnalyticsSummary | null>(null)
  const [dateRange, setDateRange] = useState('week')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const load = async () => {
      try {
        const data = await getAnalyticsSummary()
        setSummary(data)
      } catch (e) {
        console.error('Failed to load analytics summary', e)
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  const exportCSV = () => {
    const csvContent =
      'data:text/csv;charset=utf-8,' +
      'Day,Missions,Avg_ETA_Min\n' +
      DAILY_MISSIONS_DATA.map((d) => `${d.day},${d.missions},${d.avgETA}`).join('\n')
    const encodedUri = encodeURI(csvContent)
    const link = document.createElement('a')
    link.setAttribute('href', encodedUri)
    link.setAttribute('download', `stms_dispatch_report_${dateRange}.csv`)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  return (
    <div className="space-y-6">
      {/* Header & Export Actions */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-extrabold text-white tracking-tight">Dispatch Performance Reports</h1>
          <p className="text-xs text-slate-400 mt-1">Aggregated operational metrics and emergency response efficiency analytics.</p>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200">
            <Calendar size={14} className="text-rose-400" />
            <select
              value={dateRange}
              onChange={(e) => setDateRange(e.target.value)}
              className="bg-transparent focus:outline-none"
            >
              <option value="week" className="bg-[#0F172A]">This Week</option>
              <option value="month" className="bg-[#0F172A]">This Month</option>
              <option value="quarter" className="bg-[#0F172A]">This Quarter</option>
            </select>
          </div>

          <button
            onClick={exportCSV}
            className="inline-flex items-center gap-2 rounded-xl bg-rose-500 px-4 py-2 text-xs font-bold text-white shadow-lg shadow-rose-500/20 hover:bg-rose-600 transition"
          >
            <Download size={14} />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Total Dispatched"
          value={summary?.total_missions ?? 47}
          subtext="Emergency missions log"
          icon={BarChart2}
          color="blue"
        />
        <StatCard
          title="Avg Response Time"
          value={`${summary?.avg_response_time_min ?? 4.1} min`}
          subtext="Dispatch to hospital arrival"
          icon={Clock}
          color="green"
        />
        <StatCard
          title="Total Delay Saved"
          value={`${summary?.total_delay_saved_min ?? 142} min`}
          subtext="Saved by Green Corridors"
          icon={Zap}
          color="orange"
        />
        <StatCard
          title="Corridor Sessions"
          value={summary?.total_corridors_run ?? 38}
          subtext="Signal priority overrides"
          icon={TrendingUp}
          color="red"
        />
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Daily Missions Volume */}
        <div className="rounded-2xl border border-slate-700/60 bg-[#1E293B]/90 p-6 space-y-4 shadow-xl">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-300">
            Daily Emergency Mission Volume
          </h2>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={DAILY_MISSIONS_DATA}>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                <XAxis dataKey="day" stroke="#94a3b8" fontSize={12} />
                <YAxis stroke="#94a3b8" fontSize={12} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '12px' }}
                />
                <Bar dataKey="missions" fill="#ef4444" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Avg Response Time Trend */}
        <div className="rounded-2xl border border-slate-700/60 bg-[#1E293B]/90 p-6 space-y-4 shadow-xl">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-300">
            Response Time Efficiency (Minutes)
          </h2>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={DAILY_MISSIONS_DATA}>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                <XAxis dataKey="day" stroke="#94a3b8" fontSize={12} />
                <YAxis stroke="#94a3b8" fontSize={12} domain={[2, 6]} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '12px' }}
                />
                <Line type="monotone" dataKey="avgETA" stroke="#22c55e" strokeWidth={3} dot={{ r: 5 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  )
}
