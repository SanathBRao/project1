import { Link } from 'react-router-dom'
import {
  ShieldCheck,
  Radio,
  ArrowRight,
  CheckCircle2,
  Volume2,
  Eye,
  Route,
} from 'lucide-react'

export function LandingPage() {
  return (
    <div className="min-h-screen bg-[#070B13] text-slate-100 antialiased selection:bg-emerald-500 selection:text-slate-950">
      {/* ─── Top Public Navigation ───────────────────────────────────────────── */}
      <header className="sticky top-0 z-50 border-b border-slate-800/80 bg-[#070B13]/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-emerald-500/40 bg-emerald-500/12 text-emerald-400 shadow-lg shadow-emerald-500/10">
              <ShieldCheck size={22} />
            </div>
            <div>
              <span className="text-base font-extrabold tracking-tight text-white sm:text-lg">
                STMS Grid
              </span>
              <span className="hidden text-xs text-slate-400 sm:inline-block sm:ml-2 border-l border-slate-700 pl-2">
                Bengaluru Intelligent Emergency Corridors
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <Link
              to="/admin/dashboard"
              className="rounded-lg bg-emerald-500 px-4 py-2 text-xs font-extrabold text-slate-950 shadow-md shadow-emerald-500/20 transition hover:bg-emerald-400 flex items-center gap-1.5"
            >
              <span>Launch Traffic Control Dashboard</span>
              <ArrowRight size={14} />
            </Link>
          </div>
        </div>
      </header>

      {/* ─── Hero Section ─────────────────────────────────────────────────────── */}
      <section className="relative overflow-hidden pt-12 pb-20 sm:pt-20 sm:pb-28">
        {/* Glow backgrounds */}
        <div
          className="pointer-events-none absolute inset-0 opacity-20"
          style={{
            backgroundImage:
              'radial-gradient(circle at 50% 30%, rgba(59,130,246,0.15) 0%, transparent 60%), radial-gradient(circle at 80% 70%, rgba(34,197,94,0.12) 0%, transparent 50%)',
          }}
        />

        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-3xl text-center">
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-950/60 px-4 py-1.5 backdrop-blur-md">
              <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-300">
                Government of Karnataka • Autonomous Traffic Pre-emption Grid
              </span>
            </div>

            <h1 className="text-4xl font-extrabold tracking-tight text-white sm:text-5xl lg:text-6xl leading-tight">
              AI-Powered Intelligent Traffic &{' '}
              <span className="bg-gradient-to-r from-emerald-400 via-teal-300 to-blue-400 bg-clip-text text-transparent">
                Emergency Response System
              </span>
            </h1>

            <p className="mt-6 text-base text-slate-300 sm:text-lg leading-relaxed">
              Transforming urban congestion with multi-modal acoustic deep learning, 
              fail-safe IR vehicle presence verification, and automated green corridor 
              synchronization across city traffic signals.
            </p>
          </div>

          {/* ─── Traffic Control Command Gateway ────────────────────────────── */}
          <div className="mt-14 max-w-2xl mx-auto">
            <div className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-700/60 bg-gradient-to-b from-slate-900/90 to-[#0F172A] p-8 shadow-2xl backdrop-blur transition-all duration-300 hover:border-emerald-500/60 hover:shadow-emerald-500/10">
              <div>
                <div className="mb-5 flex items-center justify-between">
                  <div className="flex h-14 w-14 items-center justify-center rounded-xl border border-emerald-500/40 bg-emerald-500/12 text-emerald-400 group-hover:scale-105 transition">
                    <ShieldCheck size={30} />
                  </div>
                  <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-black uppercase tracking-wider text-emerald-300">
                    Live Operational Control
                  </span>
                </div>

                <h3 className="text-2xl font-bold text-white group-hover:text-emerald-300 transition">
                  STMS Traffic Control Command Hub
                </h3>
                <p className="mt-2 text-sm text-slate-300 leading-relaxed">
                  Real-time supervisory console for the 3-Signal Synchronized Green Corridor, 
                  acoustic INMP441 FFT siren detection, ESP32-CAM AI vision verification, and live hardware bus status.
                </p>

                <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-slate-300">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 size={15} className="text-emerald-400 shrink-0" />
                    <span>3-Signal Green Corridor Synchronization</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 size={15} className="text-emerald-400 shrink-0" />
                    <span>Master–Slave ESP32 Hardware Bus (GPIO 22/23)</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 size={15} className="text-emerald-400 shrink-0" />
                    <span>ESP32-CAM Live Stream & 96x96 Vision AI</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 size={15} className="text-emerald-400 shrink-0" />
                    <span>Dual-Branch Acoustic Siren Classifier</span>
                  </div>
                </div>
              </div>

              <div className="mt-8 pt-5 border-t border-slate-800">
                <Link
                  to="/admin/dashboard"
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 py-3.5 text-sm font-bold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400"
                >
                  <span>Open Traffic Control Dashboard</span>
                  <ArrowRight size={17} />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ─── System Architecture & Features ─────────────────────────────────── */}
      <section className="border-t border-slate-800 bg-[#0A0F1D] py-16 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto">
            <h2 className="text-xs font-bold uppercase tracking-wider text-emerald-400">
              End-to-End System Architecture
            </h2>
            <p className="mt-2 text-3xl font-extrabold text-white sm:text-4xl">
              Multi-Modal Sensor Fusion & Pre-emption Pipeline
            </p>
            <p className="mt-3 text-sm text-slate-400">
              How acoustic intelligence, physical IR verification, and edge controllers 
              work together to clear roads for emergency vehicles.
            </p>
          </div>

          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 mb-4">
                <Volume2 size={20} />
              </div>
              <h4 className="text-base font-bold text-white">2D Audio CNN</h4>
              <p className="mt-1.5 text-xs text-slate-400 leading-relaxed">
                Processes 128×173 Log-Mel Spectrograms to recognize ambulance sirens with <strong>99.0% recall</strong>, rejecting general traffic noise and car horns.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-500/10 text-blue-400 border border-blue-500/20 mb-4">
                <Radio size={20} />
              </div>
              <h4 className="text-base font-bold text-white">4-MEMS TDOA</h4>
              <p className="mt-1.5 text-xs text-slate-400 leading-relaxed">
                Time-Difference-of-Arrival algorithms calculate the exact directional bearing (±5° precision) to isolate approaching lane direction.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-500/10 text-rose-400 border border-rose-500/20 mb-4">
                <Eye size={20} />
              </div>
              <h4 className="text-base font-bold text-white">IR Gantry Verification</h4>
              <p className="mt-1.5 text-xs text-slate-400 leading-relaxed">
                Hardware IR obstacle sensors on GPIO 27 perform physical lane presence checks, creating a multi-modal fail-safe barrier against false triggers.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/10 text-amber-400 border border-amber-500/20 mb-4">
                <Route size={20} />
              </div>
              <h4 className="text-base font-bold text-white">Green Corridor Wave</h4>
              <p className="mt-1.5 text-xs text-slate-400 leading-relaxed">
                Calculates arrival ETA at upstream junctions $N, N+1, N+2$, executing 3-second yellow clearance before engaging priority green wave.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ─── Technology Stack Section ────────────────────────────────────────── */}
      <section className="border-t border-slate-800/80 py-12 bg-[#070B13]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Technology Stack & Hardware Architecture
            </span>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5 sm:gap-4 text-xs font-semibold text-slate-300">
            <span className="rounded-lg border border-slate-800 bg-slate-900/80 px-3.5 py-1.5">React 19 & Vite</span>
            <span className="rounded-lg border border-slate-800 bg-slate-900/80 px-3.5 py-1.5">TypeScript</span>
            <span className="rounded-lg border border-slate-800 bg-slate-900/80 px-3.5 py-1.5">Tailwind CSS</span>
            <span className="rounded-lg border border-slate-800 bg-slate-900/80 px-3.5 py-1.5">FastAPI Python Backend</span>
            <span className="rounded-lg border border-slate-800 bg-slate-900/80 px-3.5 py-1.5">TensorFlow 2D Audio CNN</span>
            <span className="rounded-lg border border-slate-800 bg-slate-900/80 px-3.5 py-1.5">Librosa Mel-Spectrograms</span>
            <span className="rounded-lg border border-slate-800 bg-slate-900/80 px-3.5 py-1.5">ESP32 & I2S Microphones</span>
            <span className="rounded-lg border border-slate-800 bg-slate-900/80 px-3.5 py-1.5">WebSockets Telemetry</span>
          </div>
        </div>
      </section>

      {/* ─── Footer ─────────────────────────────────────────────────────────── */}
      <footer className="border-t border-slate-800/80 bg-[#05080E] py-8 text-xs text-slate-400">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <ShieldCheck size={16} className="text-emerald-400" />
            <span className="text-slate-300 font-semibold">
              STMS — Acoustic & IR Sensor Fusion for Intelligent Traffic
            </span>
          </div>
          <div className="flex gap-4">
            <Link to="/admin/dashboard" className="hover:text-white transition">Dashboard</Link>
            <Link to="/admin/login" className="hover:text-white transition">Sign In</Link>
          </div>
        </div>
      </footer>
    </div>
  )
}
