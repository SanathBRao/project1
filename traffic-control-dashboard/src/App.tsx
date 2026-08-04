import { Navigate, Route, Routes } from 'react-router-dom'
import { DashboardLayout } from './components/layout/DashboardLayout'
import { AuthProvider, useAuth } from './context/AuthContext'
import { TrafficDataProvider } from './context/TrafficDataContext'
import { AIDetection } from './pages/AIDetection'
import { Ambulances } from './pages/Ambulances'
import { Analytics } from './pages/Analytics'
import { Dashboard } from './pages/Dashboard'
import { EventLogs } from './pages/EventLogs'
import { GreenCorridor } from './pages/GreenCorridor'
import { LiveMap } from './pages/LiveMap'
import { Login } from './pages/Login'
import { Profile } from './pages/Profile'
import { Sensors } from './pages/Sensors'
import { Settings } from './pages/Settings'
import { Signals } from './pages/Signals'

function ProtectedShell() {
  const { user } = useAuth()

  if (!user) {
    return <Navigate to="/login" replace />
  }

  return (
    <TrafficDataProvider>
      <DashboardLayout />
    </TrafficDataProvider>
  )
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
        <Route path="/live-map" element={<LiveMap />} />
        <Route path="/ambulances" element={<Ambulances />} />
        <Route path="/signals" element={<Signals />} />
        <Route path="/ai-detection" element={<AIDetection />} />
        <Route path="/sensors" element={<Sensors />} />
        <Route path="/green-corridor" element={<GreenCorridor />} />
        <Route path="/analytics" element={<Analytics />} />
        <Route path="/event-logs" element={<EventLogs />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/profile" element={<Profile />} />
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
