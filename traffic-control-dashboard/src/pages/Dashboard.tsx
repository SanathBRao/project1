import { useTrafficData } from '../context/TrafficDataContext'
import { MetricCard } from '../components/cards/MetricCard'
import { LiveMapPanel } from '../components/map/LiveMapPanel'
import { AIDetectionPanel } from '../components/ai/AIDetectionPanel'
import { TrafficSignalPanel } from '../components/signals/TrafficSignalPanel'
import { GreenCorridorPanel } from '../components/corridor/GreenCorridorPanel'
import { EventLogPanel } from '../components/logs/EventLogPanel'
import { SystemHealthPanel } from '../components/sensors/SystemHealthPanel'

export function Dashboard() {
  const data = useTrafficData()

  return (
    <div className="space-y-4">
      {/* Metric Cards Row */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
        {data.metrics.map((m) => (
          <MetricCard key={m.label} label={m.label} value={m.value} detail={m.detail} tone={m.tone} />
        ))}
      </div>

      {/* Main 2-column grid */}
      <div className="grid gap-4 lg:grid-cols-5">
        {/* Left column — map takes 3 cols */}
        <div className="space-y-4 lg:col-span-3">
          <LiveMapPanel />
          <TrafficSignalPanel />
          <EventLogPanel />
        </div>

        {/* Right column — panels take 2 cols */}
        <div className="space-y-4 lg:col-span-2">
          <AIDetectionPanel />
          <GreenCorridorPanel />
          <SystemHealthPanel />
        </div>
      </div>
    </div>
  )
}
