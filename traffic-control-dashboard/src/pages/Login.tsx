import { useState, type FormEvent } from 'react'
import { ShieldCheck, Lock, Mail, Eye, EyeOff, Activity } from 'lucide-react'
import { useAuth } from '../context/AuthContext'

export function Login() {
  const { login } = useAuth()
  const [email, setEmail] = useState('admin@stms.gov.in')
  const [password, setPassword] = useState('admin123')
  const [showPw, setShowPw] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')
    if (!email || !password) { setError('Please fill in all fields'); return }
    setLoading(true)
    setTimeout(() => { login(email, password); setLoading(false) }, 900)
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#0F172A] px-4">
      <div className="pointer-events-none absolute inset-0 opacity-30"
        style={{ backgroundImage: 'linear-gradient(rgba(59,130,246,0.08) 1px,transparent 1px),linear-gradient(90deg,rgba(34,197,94,0.06) 1px,transparent 1px)', backgroundSize: '44px 44px' }} />
      <div className="pointer-events-none absolute left-1/4 top-1/4 h-72 w-72 rounded-full bg-[#3B82F6]/10 blur-3xl" />
      <div className="pointer-events-none absolute bottom-1/4 right-1/4 h-64 w-64 rounded-full bg-[#22C55E]/8 blur-3xl" />

      <div className="relative z-10 w-full max-w-md">
        <div className="mb-8 flex flex-col items-center gap-3 text-center">
          <div className="grid h-16 w-16 place-items-center rounded-2xl border border-[#22C55E]/40 bg-[#22C55E]/12 text-[#22C55E] shadow-lg shadow-[#22C55E]/10">
            <ShieldCheck size={32} />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-[#F8FAFC]">Smart Traffic Management</h1>
            <p className="mt-1 text-sm text-slate-400">Bengaluru Emergency Corridor Control — v1.0</p>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-700/60 bg-[#1E293B]/90 p-8 shadow-2xl shadow-black/40 backdrop-blur">
          <div className="mb-6 flex items-center gap-2">
            <Activity size={15} className="text-[#22C55E]" />
            <span className="text-xs font-semibold uppercase tracking-widest text-slate-400">Secure Access Portal</span>
          </div>

          {error && (
            <div className="mb-4 rounded-lg border border-[#EF4444]/40 bg-[#EF4444]/10 px-4 py-3 text-sm text-[#FCA5A5]">{error}</div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label htmlFor="login-email" className="mb-1.5 block text-xs font-semibold uppercase text-slate-400">Email Address</label>
              <div className="relative">
                <Mail size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                <input id="login-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@stms.gov.in"
                  className="h-11 w-full rounded-lg border border-slate-700/70 bg-slate-900/60 pl-10 pr-4 text-sm text-[#F8FAFC] placeholder-slate-600 outline-none transition focus:border-[#3B82F6]/60 focus:ring-2 focus:ring-[#3B82F6]/20" />
              </div>
            </div>
            <div>
              <label htmlFor="login-password" className="mb-1.5 block text-xs font-semibold uppercase text-slate-400">Password</label>
              <div className="relative">
                <Lock size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                <input id="login-password" type={showPw ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="h-11 w-full rounded-lg border border-slate-700/70 bg-slate-900/60 pl-10 pr-10 text-sm text-[#F8FAFC] placeholder-slate-600 outline-none transition focus:border-[#3B82F6]/60 focus:ring-2 focus:ring-[#3B82F6]/20" />
                <button type="button" onClick={() => setShowPw((v) => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300">
                  {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>
            <button id="login-submit" type="submit" disabled={loading}
              className="mt-2 flex h-11 w-full items-center justify-center gap-2 rounded-lg border border-[#22C55E]/50 bg-[#22C55E] font-semibold text-[#0F172A] transition hover:bg-[#86EFAC] disabled:opacity-60">
              {loading ? (<><span className="h-4 w-4 animate-spin rounded-full border-2 border-[#0F172A] border-t-transparent" />Authenticating…</>) : 'Sign In to STMS'}
            </button>
          </form>
          <p className="mt-6 text-center text-xs text-slate-500">Demo credentials pre-filled — press <span className="font-semibold text-slate-300">Sign In</span> to continue.</p>
        </div>
        <p className="mt-4 text-center text-xs text-slate-600">© 2025 Smart Traffic Management System · Bengaluru</p>
      </div>
    </div>
  )
}
