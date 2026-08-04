import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Headphones, Shield, Lock, Phone, AlertCircle, ArrowRight } from 'lucide-react'
import { useAuth } from '../context/AuthContext'

export const Login: React.FC = () => {
  const [phone, setPhone] = useState('+919876543210')
  const [password, setPassword] = useState('dispatch123')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)


  const { login } = useAuth()
  const navigate = useNavigate()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!phone || !password) {
      setError('Please enter both phone number and password.')
      return
    }

    setSubmitting(true)
    setError(null)

    try {
      await login(phone, password)
      navigate('/')
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Login failed. Please check your credentials.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#0F172A] px-4 py-12">
      <div className="w-full max-w-md space-y-8 rounded-2xl border border-slate-700/60 bg-[#1E293B]/90 p-8 shadow-2xl backdrop-blur">
        {/* Header Badge */}
        <div className="text-center">
          <div className="mx-auto grid h-16 w-16 place-items-center rounded-2xl border border-rose-500/40 bg-rose-500/12 text-rose-400 shadow-lg shadow-rose-500/20">
            <Headphones size={32} />
          </div>
          <h2 className="mt-4 text-2xl font-extrabold text-white tracking-tight">STMS Dispatch</h2>
          <p className="mt-1 text-sm font-medium text-slate-400">Emergency Response Control Room</p>
          <div className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-rose-500/30 bg-rose-500/10 px-3 py-0.5 text-xs font-bold text-rose-400 uppercase tracking-widest">
            <Shield size={12} />
            <span>Dispatcher Portal</span>
          </div>
        </div>

        {/* Error Alert */}
        {error && (
          <div className="flex items-center gap-2.5 rounded-xl border border-rose-500/50 bg-rose-500/10 p-3.5 text-xs font-semibold text-rose-300">
            <AlertCircle size={16} className="shrink-0 text-rose-400" />
            <span>{error}</span>
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-1.5">
              Phone / Controller ID
            </label>
            <div className="relative">
              <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-slate-400">
                <Phone size={18} />
              </div>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98765 43210"
                className="w-full rounded-xl border border-slate-700 bg-[#0F172A] py-3 pl-10 pr-4 text-sm font-medium text-white placeholder-slate-500 focus:border-rose-500 focus:outline-none focus:ring-1 focus:ring-rose-500 transition"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-1.5">
              Password / PIN
            </label>
            <div className="relative">
              <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-slate-400">
                <Lock size={18} />
              </div>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-slate-700 bg-[#0F172A] py-3 pl-10 pr-4 text-sm font-medium text-white placeholder-slate-500 focus:border-rose-500 focus:outline-none focus:ring-1 focus:ring-rose-500 transition"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-rose-500 py-3.5 text-sm font-bold text-white shadow-lg shadow-rose-500/25 hover:bg-rose-600 focus:outline-none focus:ring-2 focus:ring-rose-500/50 disabled:opacity-50 transition"
          >
            {submitting ? (
              <span>Authenticating...</span>
            ) : (
              <>
                <span>Sign In to Control Room</span>
                <ArrowRight size={18} />
              </>
            )}
          </button>
        </form>

        <div className="rounded-xl border border-slate-700/50 bg-slate-800/40 p-3 text-center text-xs text-slate-400">
          <p className="font-semibold text-slate-300">Demo Dispatcher Credentials:</p>
          <p className="mt-0.5 font-mono text-rose-400">+919876543210 or dispatch@stms.gov.in</p>
          <p className="font-mono text-slate-400">Password: <span className="text-white">dispatch123</span></p>
        </div>

        <p className="text-center text-xs text-slate-500 font-medium">
          STMS Bengaluru · Central Emergency Dispatch v1.0
        </p>

      </div>
    </div>
  )
}
