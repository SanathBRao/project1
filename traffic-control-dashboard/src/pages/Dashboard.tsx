import { PresentationControlBar } from '../components/dashboard/PresentationControlBar'
import { EmergencyBanner } from '../components/dashboard/EmergencyBanner'
import { IntersectionVisualizer } from '../components/dashboard/IntersectionVisualizer'
import { SensorFusionPanel } from '../components/dashboard/SensorFusionPanel'
import { LiveCameraFeedPanel } from '../components/dashboard/LiveCameraFeedPanel'
import { AcousticSpectrumPanel } from '../components/dashboard/AcousticSpectrumPanel'
import { SynchronizedSignalsPanel } from '../components/dashboard/SynchronizedSignalsPanel'
import { HardwareStatusGrid } from '../components/dashboard/HardwareStatusGrid'
import { LiveActivityFeed } from '../components/dashboard/LiveActivityFeed'

export function Dashboard() {
  return (
    <div className="space-y-4 max-w-[1600px] mx-auto pb-8">
      {/* 1. Presentation & Demo Controls Bar */}
      <PresentationControlBar />

      {/* 2. Top Emergency State Banner (Normal vs Emergency Pre-emption) */}
      <EmergencyBanner />

      {/* 3. The Visual Centerpiece: Main Live Dual-Intersection Grid */}
      <IntersectionVisualizer />

      {/* 4. Core Evidence & Signal Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left 7 Columns: Sensor Fusion Decision Engine */}
        <div className="lg:col-span-7 space-y-4">
          <SensorFusionPanel />
        </div>

        {/* Right 5 Columns: Synchronized Hardware Signal Controllers */}
        <div className="lg:col-span-5 space-y-4">
          <SynchronizedSignalsPanel />
        </div>
      </div>

      {/* 5. Sensory Deep-Dives: ESP32-CAM Vision & INMP441 Acoustic Spectrum */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left 6 Columns: ESP32-CAM AI Vision Feed */}
        <div className="lg:col-span-6">
          <LiveCameraFeedPanel />
        </div>

        {/* Right 6 Columns: Acoustic DSP Frequency Sweep Spectrum */}
        <div className="lg:col-span-6">
          <AcousticSpectrumPanel />
        </div>
      </div>

      {/* 6. System Health & Hardware Subsystem Matrix */}
      <HardwareStatusGrid />

      {/* 7. Live Activity & Telemetry Feed */}
      <LiveActivityFeed />
    </div>
  )
}
