'use client'

import React, { useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import AdminLayout from '@/components/admin/AdminLayout'
import {
  Users,
  Shield,
  TrendingUp,
  LifeBuoy,
  Megaphone,
  Layers,
  Plus,
  type LucideIcon,
} from 'lucide-react'
import { AdminAnalyticsTab } from './components/AdminAnalyticsTab'
import { AdminUsersTab } from './components/AdminUsersTab'
import { AdminMarketingTab, AdminSupportTab, AdminSystemTab } from './components/AdminOperationsTabs'
import type {
  AdminOrderSummary,
  AdminSearchedUser,
  AdminSupportRequest,
  AdminTabId,
  AdminVet,
} from './components/types'

interface AdminDashboardClientProps {
  userName: string
  totalVets: number
  totalPets: number
  totalOwners: number
  totalAppointments: number
  completedAppointments: number
  totalOrders: number
  totalRevenue: number
  recentVets: AdminVet[]
  recentOrders: AdminOrderSummary[]
  recentSupportRequests: AdminSupportRequest[]
  pendingVetVerifications: number
}

const ADMIN_TABS: Array<{ id: AdminTabId; label: string; Icon: LucideIcon }> = [
  { id: 'analytics', label: 'Estadísticas de Negocio', Icon: TrendingUp },
  { id: 'users', label: 'Gestión de Usuarios', Icon: Users },
  { id: 'marketing', label: 'Publicidad & Banners', Icon: Megaphone },
  { id: 'support', label: 'Soporte Técnico', Icon: LifeBuoy },
  { id: 'system', label: 'Seguridad & Sistema', Icon: Shield },
]

export default function AdminDashboardClient({
  userName,
  totalVets,
  totalPets,
  totalOwners,
  totalAppointments,
  completedAppointments,
  totalOrders,
  totalRevenue,
  recentVets,
  recentOrders,
  recentSupportRequests,
  pendingVetVerifications,
}: AdminDashboardClientProps) {
  const router = useRouter()
  const [activeTab, setActiveTab] = useState<AdminTabId>('analytics')

  const [searchQuery, setSearchQuery] = useState('')
  const [searchedUsers, setSearchedUsers] = useState<AdminSearchedUser[]>([])
  const [searchLoading, setSearchLoading] = useState(false)
  const [togglingId, setTogglingId] = useState<string | null>(null)
  const searchAbortRef = useRef<AbortController | null>(null)

  const handleSearch = async (query: string) => {
    setSearchQuery(query)
    if (searchAbortRef.current) searchAbortRef.current.abort()

    if (!query.trim()) {
      setSearchedUsers([])
      setSearchLoading(false)
      return
    }

    const controller = new AbortController()
    searchAbortRef.current = controller
    setSearchLoading(true)

    try {
      const res = await fetch(`/api/admin/search-users?q=${encodeURIComponent(query)}`, {
        signal: controller.signal,
      })
      const data = await res.json()
      if (res.ok) setSearchedUsers(data.users || [])
    } catch (error) {
      if ((error as { name?: string })?.name !== 'AbortError') {
        console.error('[AdminDashboardClient] Error:', error instanceof Error ? error.message : error)
      }
    } finally {
      if (!controller.signal.aborted) setSearchLoading(false)
    }
  }

  const handleToggleTester = async (userId: string, currentStatus: boolean) => {
    setTogglingId(userId)
    try {
      const res = await fetch('/api/admin/toggle-tester', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, isTester: !currentStatus }),
      })

      if (res.ok) {
        setSearchedUsers(prev =>
          prev.map(u =>
            u.user_id === userId || u.id === userId ? { ...u, is_tester: !currentStatus } : u,
          ),
        )
        router.refresh()
      }
    } catch (error) {
      console.error('[AdminDashboardClient] Error:', error instanceof Error ? error.message : error)
    } finally {
      setTogglingId(null)
    }
  }

  const completionRate =
    totalAppointments > 0 ? Math.round((completedAppointments / totalAppointments) * 100) : 100

  return (
    <AdminLayout userName={userName}>
      <div className="max-w-7xl mx-auto space-y-6 pb-20 text-slate-800">
        <div className="bg-white rounded-3xl border border-slate-200/80 p-6 sm:p-8 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="px-2.5 py-0.5 rounded-md bg-rose-50 text-vp-coral text-[10px] font-extrabold tracking-wider uppercase">
                Panel Superadmin
              </span>
              <span className="text-xs text-slate-400 font-mono">v0.4.0-prod</span>
            </div>
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">Centro de Control Global</h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Supervisión de negocio, usuarios, campañas de publicidad y mesa de ayuda.
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <Link
              href="/admin/plans"
              className="py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition-all shadow-sm flex items-center gap-1.5 cursor-pointer text-decoration-none"
            >
              <Layers size={15} />
              <span>Planes & Permisos</span>
            </Link>
            <Link
              href="/admin/invitations/new"
              className="py-2.5 px-4 rounded-xl bg-vp-coral hover:bg-vp-coral-dark text-white text-xs font-bold transition-all shadow-sm flex items-center gap-1.5 cursor-pointer text-decoration-none"
            >
              <Plus size={15} />
              <span>Nueva Invitación (Flujo B)</span>
            </Link>
          </div>
        </div>

        <div className="flex bg-slate-200/80 p-1.5 rounded-2xl gap-1 overflow-x-auto scrollbar-none">
          {ADMIN_TABS.map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`flex-1 min-w-[140px] py-2.5 px-4 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer ${
                activeTab === id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Icon size={15} className={activeTab === id ? 'text-vp-coral' : 'text-slate-400'} />
              <span>{label}</span>
              {id === 'support' && pendingVetVerifications > 0 && (
                <span className="w-2 h-2 rounded-full bg-amber-500" />
              )}
            </button>
          ))}
        </div>

        {activeTab === 'analytics' && (
          <AdminAnalyticsTab
            totalRevenue={totalRevenue}
            totalAppointments={totalAppointments}
            completedAppointments={completedAppointments}
            completionRate={completionRate}
            totalOrders={totalOrders}
            totalPets={totalPets}
            totalOwners={totalOwners}
            recentOrders={recentOrders}
          />
        )}

        {activeTab === 'users' && (
          <AdminUsersTab
            searchQuery={searchQuery}
            searchedUsers={searchedUsers}
            searchLoading={searchLoading}
            togglingId={togglingId}
            totalVets={totalVets}
            recentVets={recentVets}
            onSearch={handleSearch}
            onToggleTester={handleToggleTester}
          />
        )}

        {activeTab === 'marketing' && <AdminMarketingTab />}
        {activeTab === 'support' && <AdminSupportTab recentSupportRequests={recentSupportRequests} />}
        {activeTab === 'system' && <AdminSystemTab />}
      </div>
    </AdminLayout>
  )
}
