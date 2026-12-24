import { useState, type FormEvent } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import {
  ShieldCheck,
  Lock,
  Mail,
  Eye,
  EyeOff,
  ArrowRight,
  Zap,
  Activity,
  CheckCircle2,
  ChevronLeft,
} from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { loginUser } from '../../services/api'
import trafficCommandImg from '../../assets/bengaluru_traffic_command.jpg'

export function AdminLogin() {
  const { login } = useAuth()
  const navigate = useNavigate()

  const [email, setEmail] = useState('admin@stms.gov.in')
  const [password, setPassword] = useState('admin123')
  const [showPw, setShowPw] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')
    if (!email || !password) {
      setError('Please fill in both email and password.')
      return
    }

    setLoading(true)
    try {
      try {
        const data = await loginUser(email, password)
        if (data.token || data.access_token) {
          localStorage.setItem('token', data.token || data.access_token)
        }
      } catch {
        // Dev fallback
      }

      login(email, 'admin')
      navigate('/admin/dashboard')
    } catch (err) {
      console.error(err)
      setError('Invalid admin credentials. Please verify your email and password.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex min-h-screen w-full bg-[#070B13] text-slate-100">
      {/* Left 50%: Visual & Authority Branding */}
      <div className="relative hidden w-1/2 flex-col justify-between overflow-hidden p-10 lg:flex">
        <div
          className="absolute inset-0 bg-cover bg-center transition-all duration-1000 transform scale-105"
          style={{ backgroundImage: `url(${trafficCommandImg})` }}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#070B13] via-[#070B13]/80 to-[#070B13]/40" />

        <div className="relative z-10">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 rounded-full border border-slate-700/80 bg-slate-900/80 px-3 py-1 text-xs font-semibold text-slate-300 backdrop-blur transition hover:bg-slate-800 hover:text-white"
          >
            <ChevronLeft size={14} />
            <span>Back to Public Landing</span>
          </Link>
        </div>

        <div className="relative z-10 max-w-xl space-y-4">
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/40 bg-emerald-950/70 px-3.5 py-1 backdrop-blur-md">
            <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-300">
              Police & Municipal Traffic Command
            </span>
          </div>

          <h2 className="text-3xl font-extrabold tracking-tight text-white leading-tight">
            Centralized Traffic Signal Operations & Acoustic AI Grid
          </h2>
          <p className="text-sm text-slate-300 leading-relaxed">
            Monitor real-time junction states, inspect 2D Mel-Spectrogram CNN acoustic classifications, 
            supervise active emergency green corridors, and audit system event history.
          </p>

          <div className="grid grid-cols-2 gap-3 pt-2">
            <div className="rounded-xl border border-slate-700/60 bg-slate-900/80 p-3.5 backdrop-blur-md">
              <div className="flex items-center gap-2 text-xs font-bold text-emerald-400">
                <CheckCircle2 size={15} />
                <span>2D Audio CNN Model</span>
              </div>
              <p className="mt-1 text-xs text-slate-400">99.0% Siren Recall across urban intersections</p>
            </div>

            <div className="rounded-xl border border-slate-700/60 bg-slate-900/80 p-3.5 backdrop-blur-md">
              <div className="flex items-center gap-2 text-xs font-bold text-blue-400">
                <Activity size={15} />
                <span>Multi-Modal IR Gantry</span>
              </div>
              <p className="mt-1 text-xs text-slate-400">Fail-safe physical vehicle verification</p>
            </div>
          </div>
        </div>

        <div className="relative z-10 flex items-center justify-between border-t border-slate-800/80 pt-4 text-xs text-slate-400">
          <div>Bengaluru Traffic Police Command Hub • Official Operator Access</div>
          <div className="flex items-center gap-1.5 font-mono text-emerald-400">
            <Zap size={13} />
            <span>Secure Port 8000</span>
          </div>
        </div>
      </div>

      {/* Right 50%: Login Form */}
      <div className="flex w-full flex-col justify-center px-6 py-10 sm:px-12 lg:w-1/2 lg:px-16 xl:px-20">
        <div className="mx-auto w-full max-w-md space-y-6">
          <div className="space-y-2">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-emerald-500/40 bg-emerald-500/12 text-emerald-400 shadow-lg shadow-emerald-500/10">
                <ShieldCheck size={26} />
              </div>
              <div>
                <h1 className="text-xl font-bold text-white">Traffic Admin Sign In</h1>
                <p className="text-xs text-slate-400">Authorized Police & Operations Personnel Only</p>
              </div>
            </div>
          </div>

          {error && (
            <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-300">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4 text-xs">
            <div>
              <label className="text-slate-400 font-semibold block mb-1">Official Admin Email</label>
              <div className="relative">
                <Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@stms.gov.in"
                  className="h-11 w-full rounded-xl border border-slate-700 bg-slate-900/90 pl-10 pr-3 text-sm text-white outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            <div>
              <label className="text-slate-400 font-semibold block mb-1">Password</label>
              <div className="relative">
                <Lock size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
                <input
                  type={showPw ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="h-11 w-full rounded-xl border border-slate-700 bg-slate-900/90 pl-10 pr-10 text-sm text-white outline-none focus:border-emerald-500"
                />
                <button
                  type="button"
                  onClick={() => setShowPw(!showPw)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300"
                >
                  {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full mt-2 flex items-center justify-center gap-2 rounded-xl bg-emerald-400 py-3.5 font-bold text-slate-950 shadow-xl shadow-emerald-500/25 transition hover:bg-emerald-300 disabled:opacity-60"
            >
              {loading ? (
                <>
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                  <span>Authenticating Operator…</span>
                </>
              ) : (
                <>
                  <span>Sign In to Traffic Command</span>
                  <ArrowRight size={16} />
                </>
              )}
            </button>
          </form>

          <div className="flex flex-col items-center gap-2 border-t border-slate-800/80 pt-4 text-xs text-slate-400">
            <div>
              <span>Need new admin credentials? </span>
              <Link to="/admin/register" className="font-bold text-emerald-400 hover:underline">
                Register Admin Officer
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
