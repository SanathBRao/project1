import { Navigate, Route, Routes } from 'react-router-dom'
import { DashboardLayout } from './components/layout/DashboardLayout'
import { AuthProvider, useAuth } from './context/AuthContext'
import { Login } from './pages/Login'
import { Dashboard } from './pages/Dashboard'
import { AssignAmbulance } from './pages/AssignAmbulance'
import { EmergencyQueue } from './pages/EmergencyQueue'
import { LiveTracking } from './pages/LiveTracking'
import { Reports } from './pages/Reports'

function ProtectedShell() {
  const { user, loading } = useAuth()

  if (loading) {
    return (
      <div className="grid min-h-screen place-items-center bg-[#0F172A] text-slate-400 text-xs font-semibold">
        Initializing Dispatch Control Shell...
      </div>
    )
  }

  if (!user) {
    return <Navigate to="/login" replace />
  }

  return <DashboardLayout />
}

function AppRoutes() {
  const { user } = useAuth()

  return (
    <Routes>
      <Route
        path="/login"
        element={user ? <Navigate to="/" replace /> : <Login />}
      />
      <Route element={<ProtectedShell />}>
        <Route path="/" element={<Dashboard />} />
        <Route path="/assign" element={<AssignAmbulance />} />
        <Route path="/queue" element={<EmergencyQueue />} />
        <Route path="/tracking" element={<LiveTracking />} />
        <Route path="/reports" element={<Reports />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <AppRoutes />
    </AuthProvider>
  )
}
