import { Outlet } from 'react-router-dom'
import { AdminHeader } from './AdminHeader'
import { AdminSidebar } from './AdminSidebar'

export function AdminLayout() {
  return (
    <div className="min-h-screen bg-[#070B13] text-[#F8FAFC]">
      <AdminSidebar />
      <div className="flex min-h-screen flex-col pb-20 lg:pb-0 lg:pl-64">
        <AdminHeader />
        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
