import { Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider, useAuth, normalizeRole } from './context/AuthContext'
import { TrafficDataProvider } from './context/TrafficDataContext'
import { STMSProvider } from './context/STMSContext'

// Authentication Pages
import { AdminLogin } from './pages/admin/AdminLogin'
import { AdminRegister } from './pages/admin/AdminRegister'

// Layout
import { AdminLayout } from './components/layout/AdminLayout'

// Implemented STMS Hardware & AI Views
import { Dashboard } from './pages/Dashboard'
import { Signals } from './pages/Signals'
import { AIDetection } from './pages/AIDetection'
import { Sensors } from './pages/Sensors'
import { EventLogs } from './pages/EventLogs'

// Route Guard: STMS Command Role
function AdminRouteGuard() {
  const { user } = useAuth()
  if (!user) return <Navigate to="/admin/login" replace />
  return (
    <TrafficDataProvider>
      <STMSProvider>
        <AdminLayout />
      </STMSProvider>
    </TrafficDataProvider>
  )
}

function AppRoutes() {
  const { user } = useAuth()

  return (
    <Routes>
      {/* 1. Root redirect directly to STMS Traffic Control Dashboard */}
      <Route path="/" element={<Navigate to="/admin/dashboard" replace />} />

      {/* 2. Admin Authentication */}
      <Route
        path="/admin/login"
        element={
          user && normalizeRole(user.role) === 'admin' ? (
            <Navigate to="/admin/dashboard" replace />
          ) : (
            <AdminLogin />
          )
        }
      />
      <Route
        path="/admin/register"
        element={
          user && normalizeRole(user.role) === 'admin' ? (
            <Navigate to="/admin/dashboard" replace />
          ) : (
            <AdminRegister />
          )
        }
      />

      {/* 3. STMS Command & Physical Hardware Operations */}
      <Route path="/admin" element={<AdminRouteGuard />}>
        <Route index element={<Navigate to="/admin/dashboard" replace />} />
        <Route path="dashboard" element={<Dashboard />} />
        <Route path="signals" element={<Signals />} />
        <Route path="ai-detection" element={<AIDetection />} />
        <Route path="sensors" element={<Sensors />} />
        <Route path="event-logs" element={<EventLogs />} />
      </Route>

      {/* 4. Removed & Unimplemented Feature Redirects */}
      <Route path="/ambulance/*" element={<Navigate to="/admin/dashboard" replace />} />
      <Route path="/dispatch/*" element={<Navigate to="/admin/dashboard" replace />} />
      <Route path="/driver/*" element={<Navigate to="/admin/dashboard" replace />} />
      <Route path="/live-map" element={<Navigate to="/admin/dashboard" replace />} />
      <Route path="/ambulances" element={<Navigate to="/admin/dashboard" replace />} />
      <Route path="/green-corridor" element={<Navigate to="/admin/dashboard" replace />} />
      <Route path="/analytics" element={<Navigate to="/admin/dashboard" replace />} />
      <Route path="/users" element={<Navigate to="/admin/dashboard" replace />} />
      <Route path="/settings" element={<Navigate to="/admin/dashboard" replace />} />
      <Route path="/profile" element={<Navigate to="/admin/dashboard" replace />} />
      <Route path="/login" element={<Navigate to="/admin/login" replace />} />
      <Route path="/register" element={<Navigate to="/admin/register" replace />} />

      {/* Catch-all fallback */}
      <Route path="*" element={<Navigate to="/admin/dashboard" replace />} />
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
