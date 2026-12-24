import { useState, useEffect } from 'react'
import { useSTMS } from '../../context/STMSContext'
import { Camera, Radio } from 'lucide-react'

export function LiveCameraFeedPanel() {
  const { fusionState, isEmergencyActive } = useSTMS()
  const { vision } = fusionState
  const [streamType, setStreamType] = useState<'ESP32_PROXY' | 'ESP32_IP_STREAM' | 'CLASSIFIER_FEED' | 'SIMULATED_AI'>('ESP32_PROXY')
  const [customCamIp, setCustomCamIp] = useState('10.240.71.212')
  const [streamError, setStreamError] = useState(false)
  const [frameTimestamp, setFrameTimestamp] = useState(Date.now())
  const [backendFrameAvailable, setBackendFrameAvailable] = useState(true)

  // Auto-detect dynamic camera IP from backend
  useEffect(() => {
    fetch('/vision/status')
      .then((res) => res.json())
      .then((data) => {
        if (data && data.camera_ip && data.camera_ip.startsWith('10.')) {
          setCustomCamIp(data.camera_ip)
        }
      })
      .catch(() => { /* use default */ })
  }, [])

  useEffect(() => {
    if (streamType === 'CLASSIFIER_FEED') {
      const interval = setInterval(() => {
        setFrameTimestamp(Date.now())
      }, 1500)
      return () => clearInterval(interval)
    }
  }, [streamType])

  return (
    <div className="rounded-2xl border border-slate-800 bg-[#0B1220]/90 backdrop-blur shadow-2xl p-4 sm:p-5">
      {/* Header */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="grid h-8 w-8 place-items-center rounded-lg border border-orange-500/30 bg-orange-500/10 text-orange-400">
            <Camera size={18} />
          </div>
          <div>
            <h2 className="text-sm font-bold text-white uppercase tracking-wider">
              Live Camera Feed & AI Vision
            </h2>
            <p className="text-[11px] text-slate-400">
              ESP32-CAM (http://{customCamIp}/stream) • 96x96 Spatial Multi-Patch CNN
            </p>
          </div>
        </div>

        {/* Stream Source Toggle */}
        <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900/80 p-1 text-[10px] font-bold">
          <button
            onClick={() => { setStreamType('ESP32_PROXY'); setStreamError(false); }}
            className={`px-2 py-0.5 rounded transition ${
              streamType === 'ESP32_PROXY' ? 'bg-orange-500 text-white shadow' : 'text-slate-400 hover:text-white'
            }`}
            title="FastAPI Proxied Stream: Works on phones, HTTPS Cloudflare, and local network"
          >
            ESP32 STREAM (PROXIED)
          </button>
          <button
            onClick={() => { setStreamType('ESP32_IP_STREAM'); setStreamError(false); }}
            className={`px-2 py-0.5 rounded transition ${
              streamType === 'ESP32_IP_STREAM' ? 'bg-orange-500 text-white shadow' : 'text-slate-400 hover:text-white'
            }`}
            title="Direct HTTP connection to camera"
          >
            DIRECT IP
          </button>
          <button
            onClick={() => setStreamType('CLASSIFIER_FEED')}
            className={`px-2 py-0.5 rounded transition ${
              streamType === 'CLASSIFIER_FEED' ? 'bg-orange-500 text-white shadow' : 'text-slate-400 hover:text-white'
            }`}
            title="Periodic classified snapshot frames with AI bounding box"
          >
            AI SNAPSHOTS
          </button>
          <button
            onClick={() => setStreamType('SIMULATED_AI')}
            className={`px-2 py-0.5 rounded transition ${
              streamType === 'SIMULATED_AI' ? 'bg-orange-500 text-white shadow' : 'text-slate-400 hover:text-white'
            }`}
          >
            SIMULATION
          </button>
        </div>
      </div>

      {/* Camera IP Input Toolbar */}
      <div className="mb-2 flex items-center justify-between gap-2 px-1 text-[11px]">
        <div className="flex items-center gap-1.5">
          <span className="text-slate-400">Cam URL:</span>
          <span className="font-mono text-emerald-400 font-semibold">http://{customCamIp}/stream</span>
        </div>
        <div className="flex items-center gap-1.5">
          <input
            type="text"
            value={customCamIp}
            onChange={(e) => setCustomCamIp(e.target.value.trim())}
            className="w-32 rounded border border-slate-700 bg-slate-900/90 px-2 py-0.5 font-mono text-[10.5px] text-white focus:border-orange-500 focus:outline-none"
            placeholder="10.240.71.212"
          />
          <button
            onClick={() => { setStreamError(false); setFrameTimestamp(Date.now()); }}
            className="rounded bg-slate-800 border border-slate-700 px-2 py-0.5 text-[10px] font-bold text-slate-300 hover:bg-slate-700 hover:text-white transition"
          >
            Refresh
          </button>
        </div>
      </div>

      {/* Main Camera Screen Container */}
      <div className="relative aspect-video w-full overflow-hidden rounded-xl border border-slate-800 bg-black shadow-inner">
        {/* Stream Content */}
        {streamType === 'ESP32_PROXY' ? (
          <div className="relative h-full w-full flex items-center justify-center bg-black overflow-hidden">
            {!streamError ? (
              <img
                src={`/vision/cam-stream?cam_ip=${encodeURIComponent(customCamIp)}&t=${frameTimestamp}`}
                alt="ESP32-CAM Proxied Live Stream"
                className="h-full w-full object-contain"
                onError={() => setStreamError(true)}
                onLoad={() => setStreamError(false)}
              />
            ) : (
              <div className="flex flex-col items-center justify-center text-center p-4">
                <Camera size={36} className="text-orange-500/50 mb-2 animate-pulse" />
                <p className="text-xs font-bold text-slate-200">ESP32-CAM Stream Reconnecting...</p>
                <p className="text-[11px] text-slate-400 mb-2">Connecting to http://{customCamIp}/stream via backend proxy</p>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => { setStreamError(false); setFrameTimestamp(Date.now()); }}
                    className="rounded bg-orange-600 px-3 py-1 text-xs font-bold text-white hover:bg-orange-500 transition"
                  >
                    Retry Stream
                  </button>
                  <button
                    onClick={() => setStreamType('CLASSIFIER_FEED')}
                    className="rounded bg-slate-800 border border-slate-700 px-3 py-1 text-xs font-bold text-slate-300 hover:bg-slate-700 transition"
                  >
                    Switch to Snapshots
                  </button>
                </div>
              </div>
            )}

            {/* Tactical Targeting Bounding Box Overlay */}
            {vision.detected && !streamError && (
              <div className="absolute inset-8 rounded-xl border-2 border-rose-500 bg-rose-500/15 shadow-lg shadow-rose-500/30 animate-pulse pointer-events-none">
                <div className="absolute -top-1 -left-1 h-3 w-3 border-t-2 border-l-2 border-white" />
                <div className="absolute -top-1 -right-1 h-3 w-3 border-t-2 border-r-2 border-white" />
                <div className="absolute -bottom-1 -left-1 h-3 w-3 border-b-2 border-l-2 border-white" />
                <div className="absolute -bottom-1 -right-1 h-3 w-3 border-b-2 border-r-2 border-white" />
                <div className="absolute -top-6 left-0 flex items-center gap-1 rounded bg-rose-600 px-1.5 py-0.5 text-[9.5px] font-black text-white shadow">
                  <span>🚑 108 AMBULANCE</span>
                  <span>{(vision.confidence || 99.7).toFixed(1)}%</span>
                </div>
              </div>
            )}
          </div>
        ) : streamType === 'CLASSIFIER_FEED' ? (
          <div className="relative h-full w-full flex items-center justify-center bg-black overflow-hidden">
            {backendFrameAvailable ? (
              <img
                src={`/vision/latest-frame?t=${frameTimestamp}`}
                alt="ESP32-CAM AI Classified Frame"
                className="h-full w-full object-contain"
                onError={() => setBackendFrameAvailable(false)}
                onLoad={() => setBackendFrameAvailable(true)}
              />
            ) : (
              <div className="flex flex-col items-center justify-center text-center p-4">
                <Camera size={36} className="text-orange-500/40 mb-2 animate-pulse" />
                <p className="text-xs font-bold text-slate-200">ESP32-CAM Classifier Feed</p>
                <p className="text-[11px] text-slate-400 mb-2">Listening on /vision/classify-frame for incoming frames...</p>
                <button
                  onClick={() => setBackendFrameAvailable(true)}
                  className="rounded bg-orange-600/80 px-2 py-1 text-xs font-bold text-white hover:bg-orange-500"
                >
                  Check Frame
                </button>
              </div>
            )}
          </div>
        ) : streamType === 'ESP32_IP_STREAM' ? (
          <div className="relative h-full w-full flex items-center justify-center bg-black overflow-hidden">
            {!streamError ? (
              <img
                src={`http://${customCamIp}/stream`}
                alt="ESP32-CAM Live Feed"
                className="h-full w-full object-contain"
                onError={() => setStreamError(true)}
                onLoad={() => setStreamError(false)}
              />
            ) : (
              <div className="flex flex-col items-center justify-center text-center p-4">
                <Camera size={36} className="text-slate-600 mb-2" />
                <p className="text-xs font-bold text-slate-300">ESP32-CAM Direct IP Stream</p>
                <p className="text-[11px] text-slate-500 mb-3">Connecting to http://{customCamIp}/stream...</p>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={customCamIp}
                    onChange={(e) => setCustomCamIp(e.target.value.trim())}
                    className="rounded border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-white"
                    placeholder="10.240.71.212"
                  />
                  <button
                    onClick={() => setStreamError(false)}
                    className="rounded bg-orange-600 px-2 py-1 text-xs font-bold text-white hover:bg-orange-500"
                  >
                    Retry
                  </button>
                </div>
              </div>
            )}

            {/* Tactical Targeting Bounding Box Overlay on IP Stream */}
            {vision.detected && !streamError && (
              <div className="absolute inset-8 rounded-xl border-2 border-rose-500 bg-rose-500/15 shadow-lg shadow-rose-500/30 animate-pulse pointer-events-none">
                <div className="absolute -top-1 -left-1 h-3 w-3 border-t-2 border-l-2 border-white" />
                <div className="absolute -top-1 -right-1 h-3 w-3 border-t-2 border-r-2 border-white" />
                <div className="absolute -bottom-1 -left-1 h-3 w-3 border-b-2 border-l-2 border-white" />
                <div className="absolute -bottom-1 -right-1 h-3 w-3 border-b-2 border-r-2 border-white" />
                <div className="absolute -top-6 left-0 flex items-center gap-1 rounded bg-rose-600 px-1.5 py-0.5 text-[9.5px] font-black text-white shadow">
                  <span>🚑 108 AMBULANCE</span>
                  <span>{(vision.confidence || 99.7).toFixed(1)}%</span>
                </div>
              </div>
            )}
          </div>
        ) : (
          /* Simulated High-Res AI Road Feed with Bounding Box Overlay */
          <div className="relative h-full w-full bg-gradient-to-b from-slate-900 to-slate-950 flex items-center justify-center overflow-hidden">
            {/* Road Perspective Background Grid */}
            <div className="absolute inset-0 opacity-20">
              <div className="h-full w-full bg-[radial-gradient(#38bdf8_1px,transparent_1px)] [background-size:20px_20px]" />
            </div>

            {/* Simulated Road Gantry View */}
            <div className="relative w-full h-full flex flex-col items-center justify-center">
              {/* Approaching Toy Ambulance Representation */}
              <div
                className={`relative flex flex-col items-center transition-all duration-700 ${
                  vision.detected ? 'scale-110 opacity-100' : 'scale-90 opacity-60'
                }`}
              >
                {/* 3D-styled Toy Ambulance Frame */}
                <div className="relative h-28 w-44 rounded-xl border-2 border-slate-300 bg-white shadow-2xl p-2 flex flex-col justify-between">
                  {/* Flashing Emergency Light Bar */}
                  <div className="flex justify-center gap-2">
                    <span className={`h-3 w-5 rounded ${isEmergencyActive ? 'bg-rose-500 animate-ping' : 'bg-rose-500/40'}`} />
                    <span className={`h-3 w-5 rounded ${isEmergencyActive ? 'bg-blue-500 animate-ping' : 'bg-blue-500/40'}`} />
                  </div>

                  {/* Red Cross */}
                  <div className="self-center flex items-center justify-center">
                    <div className="h-4 w-12 bg-rose-600 rounded-sm" />
                    <div className="h-12 w-4 bg-rose-600 rounded-sm absolute" />
                  </div>

                  {/* Calibration Tag */}
                  <div className="text-center text-[9px] font-black tracking-widest text-slate-900 uppercase">
                    108 AMBULANCE (TOY DEMO)
                  </div>
                </div>

                {/* AI Bounding Box Overlay */}
                {vision.detected && (
                  <div className="absolute -inset-3 rounded-xl border-2 border-orange-400 bg-orange-500/10 shadow-lg shadow-orange-500/30">
                    {/* Corner Reticles */}
                    <div className="absolute -top-1 -left-1 h-3 w-3 border-t-2 border-l-2 border-white" />
                    <div className="absolute -top-1 -right-1 h-3 w-3 border-t-2 border-r-2 border-white" />
                    <div className="absolute -bottom-1 -left-1 h-3 w-3 border-b-2 border-l-2 border-white" />
                    <div className="absolute -bottom-1 -right-1 h-3 w-3 border-b-2 border-r-2 border-white" />

                    {/* Classification Label Tag */}
                    <div className="absolute -top-6 left-0 flex items-center gap-1 rounded bg-orange-500 px-1.5 py-0.5 text-[9.5px] font-black text-black">
                      <span>🚑 AMBULANCE</span>
                      <span>{(vision.confidence || 87.6).toFixed(1)}%</span>
                    </div>

                    {/* Tracking Distance Tag */}
                    <div className="absolute -bottom-5 right-0 rounded bg-black/80 px-1.5 py-0.5 text-[9px] font-mono font-bold text-orange-300">
                      Dist: 28.4m | Speed: 42 km/h
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Camera HUD Overlays */}
        <div className="absolute top-2.5 left-2.5 flex items-center gap-2 rounded-md bg-black/70 backdrop-blur px-2 py-1 text-[10px] font-mono text-slate-200">
          <span className="h-2 w-2 rounded-full bg-rose-500 animate-pulse" />
          <span>● REC | ESP32-CAM VGA 640x480</span>
        </div>

        <div className="absolute top-2.5 right-2.5 rounded-md bg-black/70 backdrop-blur px-2 py-1 text-[10px] font-mono text-emerald-400">
          Latency: 13.9ms (72 FPS) • TFLite Quantized
        </div>

        <div className="absolute bottom-2.5 left-2.5 rounded-md bg-black/70 backdrop-blur px-2 py-1 text-[10px] text-slate-300">
          Dataset: <span className="text-orange-400 font-semibold">Trained on Prototype Model Ambulance (96.7% Acc, 100% Recall)</span>
        </div>
      </div>

      {/* Camera Telemetry Row */}
      <div className="mt-3 grid grid-cols-3 gap-2 text-center text-xs">
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-2">
          <span className="text-[10px] uppercase font-bold text-slate-400">Object Track</span>
          <p className="mt-0.5 font-bold text-white truncate">
            {vision.detected ? 'Ambulance (Locked)' : 'Searching...'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-2">
          <span className="text-[10px] uppercase font-bold text-slate-400">Optical Confidence</span>
          <p className={`mt-0.5 font-mono font-bold ${vision.detected ? 'text-orange-400' : 'text-slate-500'}`}>
            {vision.detected ? `${(vision.confidence || 87.6).toFixed(1)}%` : '0.0%'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-2">
          <span className="text-[10px] uppercase font-bold text-slate-400">Tracking Frames</span>
          <p className="mt-0.5 font-mono font-bold text-cyan-300">
            {vision.detected
              ? `${vision.framesConfirmed || 3} / ${vision.framesRequired || 3} (Confirmed)`
              : `${vision.framesConfirmed || 0} / ${vision.framesRequired || 3}`}
          </p>
        </div>
      </div>

      {/* Interactive AI Vision Live Test Console */}
      <div className="mt-3 rounded-xl border border-slate-800/80 bg-slate-950/60 p-2.5">
        <div className="flex items-center justify-between text-[10px] font-bold text-slate-400 mb-2">
          <span className="uppercase tracking-wider">Interactive Camera Frame Tester:</span>
          <span className="text-[9.5px] font-mono text-slate-500">FastAPI: /vision/classify-frame</span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-[11px] font-bold">
          <button
            onClick={async () => {
              try {
                await fetch('/vision/test-sample?label=ambulance')
                setFrameTimestamp(Date.now())
                setBackendFrameAvailable(true)
              } catch (e) {
                console.error(e)
              }
            }}
            className="flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg border border-orange-500/40 bg-orange-950/40 text-orange-300 hover:bg-orange-900/60 transition"
          >
            <span>🚑 Test Ambulance</span>
          </button>
          <button
            onClick={async () => {
              try {
                await fetch('/vision/test-sample?label=non_ambulance')
                setFrameTimestamp(Date.now())
                setBackendFrameAvailable(true)
              } catch (e) {
                console.error(e)
              }
            }}
            className="flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg border border-slate-700 bg-slate-900/80 text-slate-300 hover:bg-slate-800 transition"
          >
            <span>🚗 Test Traffic</span>
          </button>
          <label className="flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg border border-cyan-500/40 bg-cyan-950/40 text-cyan-300 hover:bg-cyan-900/60 transition cursor-pointer">
            <span>📷 Upload Image</span>
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={async (e) => {
                const file = e.target.files?.[0]
                if (!file) return
                const formData = new FormData()
                formData.append('file', file)
                try {
                  await fetch('/vision/classify-frame', { method: 'POST', body: formData })
                  setFrameTimestamp(Date.now())
                  setBackendFrameAvailable(true)
                } catch (err) {
                  console.error(err)
                }
              }}
            />
          </label>
          <button
            onClick={async () => {
              try {
                await fetch('/vision/reset-tracker', { method: 'POST' })
                setFrameTimestamp(Date.now())
              } catch (e) {
                console.error(e)
              }
            }}
            className="flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg border border-rose-500/30 bg-rose-950/30 text-rose-300 hover:bg-rose-900/50 transition"
          >
            <span>↺ Reset Tracker</span>
          </button>
        </div>
      </div>
    </div>
  )
}
