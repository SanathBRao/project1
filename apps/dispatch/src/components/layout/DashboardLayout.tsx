import { Outlet } from 'react-router-dom'
import { Header } from './Header'
import { Sidebar } from './Sidebar'

export function DashboardLayout() {
  return (
    <div className="min-h-screen bg-[#0F172A] text-[#F8FAFC]">
      <Sidebar />
      <div className="min-h-screen lg:pl-64">
        <Header />
        <main className="dashboard-scroll p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
