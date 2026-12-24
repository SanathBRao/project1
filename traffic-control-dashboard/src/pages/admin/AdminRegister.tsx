import { useState, type FormEvent } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import {
  ShieldCheck,
  Lock,
  Mail,
  User as UserIcon,
  Building2,
  BadgeCheck,
  Phone,
  Eye,
  EyeOff,
  ArrowRight,
  Zap,
  CheckCircle2,
  ChevronLeft,
} from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { registerUser } from '../../services/api'
import trafficCommandImg from '../../assets/bengaluru_traffic_command.jpg'

export function AdminRegister() {
  const { register } = useAuth()
  const navigate = useNavigate()

  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [department, setDepartment] = useState('Bengaluru Traffic Police Command Hub')
  const [badgeId, setBadgeId] = useState('')
  const [phone, setPhone] = useState('+91 80 2294 2222')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPw, setShowPw] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')

    if (!name || !email || !password || !badgeId) {
      setError('Please fill in all mandatory fields.')
      return
    }

    if (password.length < 6) {
      setError('Password must be at least 6 characters.')
      return
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match.')
      return
    }

    setLoading(true)
    try {
      try {
        await registerUser({
          name,
          email,
          password,
          role: 'admin',
          badge_id: badgeId,
          department,
          phone,
        })
      } catch {
        // Backend optional / offline dev mode fallback
      }

      register({
        name,
        email,
        password,
        role: 'admin',
        badgeId,
        department,
        phone,
      })

      navigate('/admin/dashboard')
    } catch (err) {
      console.error(err)
      setError('Registration failed. Please verify the information.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex min-h-screen w-full bg-[#070B13] text-slate-100">
      {/* Left 45%: Visual & Authority Branding */}
      <div className="relative hidden w-[45%] flex-col justify-between overflow-hidden p-10 lg:flex">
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

        <div className="relative z-10 max-w-lg space-y-4">
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/40 bg-emerald-950/70 px-3.5 py-1 backdrop-blur-md">
            <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-300">
              Traffic Authority Enrolment
            </span>
          </div>

          <h2 className="text-3xl font-extrabold tracking-tight text-white leading-tight">
            Register Traffic Operations & Enforcement Officer
          </h2>
          <p className="text-sm text-slate-300 leading-relaxed">
            Gain verified supervisory access to the real-time Bengaluru Traffic Management grid, acoustic AI detection telemetry, and multi-corridor pre-emption controls.
          </p>

          <div className="space-y-2 pt-2 text-xs text-slate-300">
            <div className="flex items-center gap-2">
              <CheckCircle2 size={16} className="text-emerald-400 shrink-0" />
              <span>Direct Junction Signal Override & Priority Routing Access</span>
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle2 size={16} className="text-emerald-400 shrink-0" />
              <span>Full Acoustic Spectrogram & IR Verification Audit Trail</span>
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle2 size={16} className="text-emerald-400 shrink-0" />
              <span>Active Fleet Positioning & Emergency Event Logging</span>
            </div>
          </div>
        </div>

        <div className="relative z-10 flex items-center justify-between border-t border-slate-800/80 pt-4 text-xs text-slate-400">
          <div>Bengaluru Traffic Police Command Hub • Officer Clearance Portal</div>
          <div className="flex items-center gap-1.5 font-mono text-emerald-400">
            <Zap size={13} />
            <span>Security Layer 3</span>
          </div>
        </div>
      </div>

      {/* Right 55%: Registration Form */}
      <div className="flex w-full flex-col justify-center px-6 py-8 sm:px-10 lg:w-[55%] lg:px-14 xl:px-16 overflow-y-auto">
        <div className="mx-auto w-full max-w-lg space-y-5">
          <div className="space-y-1">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-emerald-500/40 bg-emerald-500/12 text-emerald-400 shadow-lg shadow-emerald-500/10">
                <ShieldCheck size={24} />
              </div>
              <div>
                <h1 className="text-xl font-bold text-white">Admin Officer Registration</h1>
                <p className="text-xs text-slate-400">Create Official Traffic Control Room Account</p>
              </div>
            </div>
          </div>

          {error && (
            <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-2 text-xs text-rose-300">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="text-slate-400 font-semibold block mb-1">Full Officer Name *</label>
                <div className="relative">
                  <UserIcon size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Ramesh Gowda"
                    className="h-10 w-full rounded-xl border border-slate-700 bg-slate-900/90 pl-9 pr-3 text-xs text-white outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div>
                <label className="text-slate-400 font-semibold block mb-1">Clearance Badge ID *</label>
                <div className="relative">
                  <BadgeCheck size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
                  <input
                    type="text"
                    required
                    value={badgeId}
                    onChange={(e) => setBadgeId(e.target.value)}
                    placeholder="e.g. BTP-CTRL-910"
                    className="h-10 w-full rounded-xl border border-slate-700 bg-slate-900/90 pl-9 pr-3 text-xs text-white outline-none focus:border-emerald-500"
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="text-slate-400 font-semibold block mb-1">Official Police / Command Email *</label>
              <div className="relative">
                <Mail size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="officer.name@stms.gov.in"
                  className="h-10 w-full rounded-xl border border-slate-700 bg-slate-900/90 pl-9 pr-3 text-xs text-white outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="text-slate-400 font-semibold block mb-1">Department / Division</label>
                <div className="relative">
                  <Building2 size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
                  <input
                    type="text"
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    placeholder="Traffic Command Division"
                    className="h-10 w-full rounded-xl border border-slate-700 bg-slate-900/90 pl-9 pr-3 text-xs text-white outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div>
                <label className="text-slate-400 font-semibold block mb-1">Official Contact Phone</label>
                <div className="relative">
                  <Phone size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 80 2294 2222"
                    className="h-10 w-full rounded-xl border border-slate-700 bg-slate-900/90 pl-9 pr-3 text-xs text-white outline-none focus:border-emerald-500"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="text-slate-400 font-semibold block mb-1">Password (min 6 chars) *</label>
                <div className="relative">
                  <Lock size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
                  <input
                    type={showPw ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="h-10 w-full rounded-xl border border-slate-700 bg-slate-900/90 pl-9 pr-9 text-xs text-white outline-none focus:border-emerald-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPw(!showPw)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300"
                  >
                    {showPw ? <EyeOff size={14} /> : <Eye size={14} />}
                  </button>
                </div>
              </div>

              <div>
                <label className="text-slate-400 font-semibold block mb-1">Confirm Password *</label>
                <div className="relative">
                  <Lock size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
                  <input
                    type={showPw ? 'text' : 'password'}
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="••••••••"
                    className="h-10 w-full rounded-xl border border-slate-700 bg-slate-900/90 pl-9 pr-3 text-xs text-white outline-none focus:border-emerald-500"
                  />
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full mt-2 flex items-center justify-center gap-2 rounded-xl bg-emerald-400 py-3 font-bold text-slate-950 shadow-xl shadow-emerald-500/25 transition hover:bg-emerald-300 disabled:opacity-60"
            >
              {loading ? (
                <>
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                  <span>Enrolling Officer…</span>
                </>
              ) : (
                <>
                  <span>Complete Admin Registration</span>
                  <ArrowRight size={15} />
                </>
              )}
            </button>
          </form>

          <div className="flex flex-col items-center gap-2 border-t border-slate-800/80 pt-3.5 text-xs text-slate-400">
            <div>
              <span>Already registered? </span>
              <Link to="/admin/login" className="font-bold text-emerald-400 hover:underline">
                Sign In to Admin Portal
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
