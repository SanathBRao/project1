import { Outlet } from 'react-router-dom'
import { Header } from './Header'
import { Sidebar } from './Sidebar'

export function DashboardLayout() {
  return (
    <div className="min-h-screen bg-[#0F172A] text-[#F8FAFC]">
      <Sidebar />
      <div className="min-h-screen lg:pl-64">
        <Header />
        <main className="dashboard-scroll px-4 py-4 pb-24 sm:px-6 lg:px-8 lg:pb-8">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
