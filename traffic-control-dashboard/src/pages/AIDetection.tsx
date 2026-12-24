import { useTrafficData } from '../context/TrafficDataContext'
import { useSTMS } from '../context/STMSContext'
import { Badge } from '../components/common/Badge'
import { Panel } from '../components/common/Panel'
import { Camera, Volume2, Activity } from 'lucide-react'

export function AIDetection() {
  const { isHardwareConnected } = useTrafficData()
  const { fusionState, isEmergencyActive } = useSTMS()

  const acousticActive = fusionState.acoustic.detected
  const visionActive = fusionState.vision.detected
  const irActive = fusionState.ir.detected

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#F8FAFC]">Acoustic & Vision AI Detection System</h2>
          <p className="text-xs text-slate-400">
            Real-time inference telemetry from INMP441 microphone (DSP + 2D CNN) and ESP32-CAM (96x96 Mobile CNN)
          </p>
        </div>
        <Badge tone={isEmergencyActive ? 'red' : isHardwareConnected ? 'green' : 'white'}>
          {isEmergencyActive ? '🚨 PRE-EMPTION TRIGGERED' : isHardwareConnected ? '🟢 HARDWARE SENSORS LIVE' : '🔴 OFFLINE / STANDBY'}
        </Badge>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* 1. Acoustic AI Detection (INMP441 + 2D CNN) */}
        <Panel title="Acoustic Siren Detection" eyebrow="INMP441 I2S Mic • 2D Audio CNN & DSP">
          <div className="grid grid-cols-2 gap-3 mb-4">
            <div className="rounded-xl border border-slate-700/50 bg-slate-800/40 p-3">
              <p className="text-xs text-slate-400 mb-1">Detection Status</p>
              <p className={`font-bold text-sm ${acousticActive ? 'text-emerald-400' : 'text-slate-300'}`}>
                {acousticActive ? 'SIREN CONFIRMED' : 'MONITORING'}
              </p>
            </div>
            <div className="rounded-xl border border-slate-700/50 bg-slate-800/40 p-3">
              <p className="text-xs text-slate-400 mb-1">Acoustic Confidence</p>
              <p className="font-bold text-sm text-emerald-300">
                {fusionState.acoustic.confidence.toFixed(1)}%
              </p>
            </div>
            <div className="rounded-xl border border-slate-700/50 bg-slate-800/40 p-3">
              <p className="text-xs text-slate-400 mb-1">Frequency Range</p>
              <p className="font-bold text-sm text-cyan-300 font-mono">
                {fusionState.acoustic.peakFrequencyHz > 0 ? `${fusionState.acoustic.peakFrequencyHz.toFixed(0)} Hz` : '500 - 1600 Hz'}
              </p>
            </div>
            <div className="rounded-xl border border-slate-700/50 bg-slate-800/40 p-3">
              <p className="text-xs text-slate-400 mb-1">Sweep Delta (Δf)</p>
              <p className="font-bold text-sm text-amber-300 font-mono">
                {fusionState.acoustic.sweepSpanHz > 0 ? `Δ ${fusionState.acoustic.sweepSpanHz.toFixed(0)} Hz (≥120Hz)` : 'Threshold ≥120 Hz'}
              </p>
            </div>
          </div>

          <div className="space-y-2 text-xs">
            <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900/60 px-3 py-2">
              <span className="text-slate-400">Microphone Hardware</span>
              <span className="font-mono text-slate-200">INMP441 I2S (SCK:13, WS:14, SD:32)</span>
            </div>
            <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900/60 px-3 py-2">
              <span className="text-slate-400">ESP32 On-Chip DSP</span>
              <span className="font-mono text-emerald-400">256-point Radix-2 FFT @ 8000 Hz</span>
            </div>
            <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900/60 px-3 py-2">
              <span className="text-slate-400">Deep Learning Model</span>
              <span className="font-mono text-purple-300">2D Audio CNN (128x173 Log-Mel) + ExtraTrees</span>
            </div>
            <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900/60 px-3 py-2">
              <span className="text-slate-400">Horn Rejection Filter</span>
              <span className="font-mono text-cyan-400">ACTIVE (&lt;70 Hz Delta Rejection)</span>
            </div>
          </div>
        </Panel>

        {/* 2. Vision AI Detection (ESP32-CAM + 96x96 Mobile CNN) */}
        <Panel title="Vision Ambulance Detection" eyebrow="ESP32-CAM • 96x96 Lightweight CNN">
          <div className="grid grid-cols-2 gap-3 mb-4">
            <div className="rounded-xl border border-slate-700/50 bg-slate-800/40 p-3">
              <p className="text-xs text-slate-400 mb-1">Visual Status</p>
              <p className={`font-bold text-sm ${visionActive ? 'text-emerald-400' : 'text-slate-300'}`}>
                {visionActive ? 'AMBULANCE IDENTIFIED' : 'SCANNING APPROACH'}
              </p>
            </div>
            <div className="rounded-xl border border-slate-700/50 bg-slate-800/40 p-3">
              <p className="text-xs text-slate-400 mb-1">Vision Confidence</p>
              <p className="font-bold text-sm text-emerald-300">
                {fusionState.vision.confidence.toFixed(1)}%
              </p>
            </div>
            <div className="rounded-xl border border-slate-700/50 bg-slate-800/40 p-3">
              <p className="text-xs text-slate-400 mb-1">Input Resolution</p>
              <p className="font-bold text-sm text-cyan-300 font-mono">96 x 96 RGB</p>
            </div>
            <div className="rounded-xl border border-slate-700/50 bg-slate-800/40 p-3">
              <p className="text-xs text-slate-400 mb-1">Inference Latency</p>
              <p className="font-bold text-sm text-amber-300 font-mono">~35 ms (Edge / Host)</p>
            </div>
          </div>

          <div className="space-y-2 text-xs">
            <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900/60 px-3 py-2">
              <span className="text-slate-400">Camera Device</span>
              <span className="font-mono text-slate-200">ESP32-CAM (OV2640 Sensor)</span>
            </div>
            <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900/60 px-3 py-2">
              <span className="text-slate-400">Live Video Stream</span>
              <span className="font-mono text-emerald-400">http://10.240.71.213/stream</span>
            </div>
            <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900/60 px-3 py-2">
              <span className="text-slate-400">Model Architecture</span>
              <span className="font-mono text-purple-300">Conv2D (32/64/128) + GAP + Dense</span>
            </div>
            <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900/60 px-3 py-2">
              <span className="text-slate-400">Validation Recall</span>
              <span className="font-mono text-cyan-400">99.3% on Bengaluru 108 Dataset</span>
            </div>
          </div>
        </Panel>

        {/* 3. Sensor Fusion Verification (Acoustic + Vision + IR) */}
        <Panel title="Multi-Modal Sensor Fusion Engine" eyebrow="Acoustic + Vision + IR Hardware Arbitration" className="lg:col-span-2">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-4 items-center">
            {/* INMP441 Status */}
            <div className={`flex items-center justify-between rounded-xl border p-3.5 ${
              acousticActive ? 'border-emerald-500/40 bg-emerald-950/20' : 'border-slate-800 bg-slate-900/60'
            }`}>
              <div>
                <p className="text-[11px] text-slate-400 flex items-center gap-1.5">
                  <Volume2 size={13} className="text-emerald-400" />
                  <span>Acoustic AI</span>
                </p>
                <p className={`text-sm font-bold mt-1 ${acousticActive ? 'text-emerald-300' : 'text-slate-300'}`}>
                  {acousticActive ? 'SIREN CONFIRMED' : 'NO SIREN'}
                </p>
              </div>
              <Badge tone={acousticActive ? 'green' : 'white'}>
                {fusionState.acoustic.confidence.toFixed(0)}%
              </Badge>
            </div>

            {/* ESP32-CAM Status */}
            <div className={`flex items-center justify-between rounded-xl border p-3.5 ${
              visionActive ? 'border-emerald-500/40 bg-emerald-950/20' : 'border-slate-800 bg-slate-900/60'
            }`}>
              <div>
                <p className="text-[11px] text-slate-400 flex items-center gap-1.5">
                  <Camera size={13} className="text-cyan-400" />
                  <span>Vision AI</span>
                </p>
                <p className={`text-sm font-bold mt-1 ${visionActive ? 'text-cyan-300' : 'text-slate-300'}`}>
                  {visionActive ? 'AMBULANCE' : 'CLEAR'}
                </p>
              </div>
              <Badge tone={visionActive ? 'green' : 'white'}>
                {fusionState.vision.confidence.toFixed(0)}%
              </Badge>
            </div>

            {/* IR Sensor Status */}
            <div className={`flex items-center justify-between rounded-xl border p-3.5 ${
              irActive ? 'border-emerald-500/40 bg-emerald-950/20' : 'border-slate-800 bg-slate-900/60'
            }`}>
              <div>
                <p className="text-[11px] text-slate-400 flex items-center gap-1.5">
                  <Activity size={13} className="text-amber-400" />
                  <span>IR Sensor (GPIO 27)</span>
                </p>
                <p className={`text-sm font-bold mt-1 ${irActive ? 'text-amber-300' : 'text-slate-300'}`}>
                  {irActive ? 'VEHICLE PRESENT' : 'LANE CLEAR'}
                </p>
              </div>
              <Badge tone={irActive ? 'green' : 'white'}>
                {irActive ? 'TRIGGERED' : 'CLEAR'}
              </Badge>
            </div>

            {/* Decision */}
            <div className={`rounded-xl border p-3.5 text-center transition-all ${
              isEmergencyActive
                ? 'border-emerald-500/60 bg-emerald-950/30 shadow-lg shadow-emerald-950/50'
                : 'border-slate-800 bg-slate-900/60'
            }`}>
              <p className="text-[10px] uppercase font-bold tracking-wider text-slate-400">Fusion Decision</p>
              <p className={`text-base font-black mt-0.5 ${isEmergencyActive ? 'text-emerald-300 animate-pulse' : 'text-slate-400'}`}>
                {isEmergencyActive ? 'CORRIDOR GREEN' : 'NORMAL TRAFFIC'}
              </p>
              <p className="text-[10px] text-slate-500 mt-0.5">
                {isEmergencyActive ? 'Confidence ≥70% Confirmed' : 'Waiting for Sensory Confirmation'}
              </p>
            </div>
          </div>
        </Panel>
      </div>
    </div>
  )
}
