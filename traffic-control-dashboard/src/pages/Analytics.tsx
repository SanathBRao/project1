import { useTrafficData } from '../context/TrafficDataContext'
import { Panel } from '../components/common/Panel'
import {
  ResponsiveContainer, LineChart, Line, BarChart, Bar,
  XAxis, YAxis, Tooltip, CartesianGrid, Legend,
} from 'recharts'

const tooltipStyle = {
  contentStyle: { background: '#1E293B', border: '1px solid rgba(148,163,184,0.2)', borderRadius: 8 },
  labelStyle: { color: '#94a3b8' },
  itemStyle: { color: '#f8fafc' },
}

export function Analytics() {
  const { analytics } = useTrafficData()

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold text-[#F8FAFC]">Analytics Overview</h2>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Daily Emergencies" eyebrow="This Week">
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={analytics} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.08)" />
              <XAxis dataKey="label" tick={{ fill: '#94a3b8', fontSize: 12 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: '#94a3b8', fontSize: 12 }} axisLine={false} tickLine={false} />
              <Tooltip {...tooltipStyle} />
              <Bar dataKey="emergencies" fill="#EF4444" radius={[4, 4, 0, 0]} name="Emergencies" />
            </BarChart>
          </ResponsiveContainer>
        </Panel>

        <Panel title="Detection Accuracy (%)" eyebrow="This Week">
          <ResponsiveContainer width="100%" height={200}>
            <LineChart data={analytics} margin={{ top: 4, right: 8, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.08)" />
              <XAxis dataKey="label" tick={{ fill: '#94a3b8', fontSize: 12 }} axisLine={false} tickLine={false} />
              <YAxis domain={[95, 100]} tick={{ fill: '#94a3b8', fontSize: 12 }} axisLine={false} tickLine={false} />
              <Tooltip {...tooltipStyle} />
              <Line type="monotone" dataKey="accuracy" stroke="#22C55E" strokeWidth={2} dot={{ fill: '#22C55E', r: 4 }} name="Accuracy %" />
            </LineChart>
          </ResponsiveContainer>
        </Panel>

        <Panel title="Average Delay Saved (min)" eyebrow="This Week">
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={analytics} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.08)" />
              <XAxis dataKey="label" tick={{ fill: '#94a3b8', fontSize: 12 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: '#94a3b8', fontSize: 12 }} axisLine={false} tickLine={false} />
              <Tooltip {...tooltipStyle} />
              <Bar dataKey="delaySaved" fill="#3B82F6" radius={[4, 4, 0, 0]} name="Delay Saved (min)" />
            </BarChart>
          </ResponsiveContainer>
        </Panel>

        <Panel title="False Positives & Avg Speed" eyebrow="This Week">
          <ResponsiveContainer width="100%" height={200}>
            <LineChart data={analytics} margin={{ top: 4, right: 8, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.08)" />
              <XAxis dataKey="label" tick={{ fill: '#94a3b8', fontSize: 12 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: '#94a3b8', fontSize: 12 }} axisLine={false} tickLine={false} />
              <Tooltip {...tooltipStyle} />
              <Legend wrapperStyle={{ color: '#94a3b8', fontSize: 12 }} />
              <Line type="monotone" dataKey="falsePositives" stroke="#F59E0B" strokeWidth={2} dot={{ fill: '#F59E0B', r: 4 }} name="False Positives" />
              <Line type="monotone" dataKey="averageSpeed" stroke="#93C5FD" strokeWidth={2} dot={{ fill: '#93C5FD', r: 4 }} name="Avg Speed (km/h)" />
            </LineChart>
          </ResponsiveContainer>
        </Panel>
      </div>
    </div>
  )
}
